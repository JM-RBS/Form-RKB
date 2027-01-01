'use strict';
// อ่านหน้าบัตรประชาชนในเครื่องของลูกค้าด้วย tesseract.js 7.0.0 + โมเดลภาษาไทย (dist/ocr) รูปไม่ถูกส่งออกและไม่ถูกเก็บ
const OCR_BASE = new URL('ocr/', document.baseURI).href;
const MONTH_KEYS = [['กพ', 2], ['เมย', 4], ['พค', 5], ['มย', 6], ['กค', 7], ['สค', 8], ['กย', 9], ['ตค', 10], ['พย', 11], ['ธค', 12]];
// ตัดสระบน/ล่างและวรรณยุกต์ ซึ่ง OCR มักอ่านตกหรือเกิน ใช้สำหรับเทียบคำเท่านั้น
const bareThai = s => s.replace(/[ัิ-ฺ็-๎]/g, '');

function idChecksum(id) {
  const sum = [...id.slice(0, 12)].reduce((a, c, i) => a + c * (13 - i), 0);
  return (11 - sum % 11) % 10 === +id[12];
}
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

/* แปลงข้อความ OCR เป็นค่าของช่องต่าง ๆ ช่องที่ไม่มั่นใจจะไม่ใส่มา */
function parseIdCard(text) {
  const lines = text.replace(/ํา/g, 'ำ').split('\n').map(l => l.trim()).filter(Boolean);
  const out = {};

  for (const l of lines) {
    const id = digits(l).match(/\d{13}/)?.[0];
    if (id && idChecksum(id)) { out.idcard = id; break; }
  }

  for (const l of lines) {
    if (l.includes('ประชาชน')) continue;
    const m = l.match(/(นางสาว|น[.,ุ\s]*ส[.,]|นาง|นาย)\s*([ก-๙]{2,}(?:\s{1,3}[ก-๙]+)+)/);
    if (!m) continue;
    out.prefix = /^นา[งย]$/.test(m[1]) ? m[1] : 'นางสาว';
    out.fullname = m[2].split(/\s+/).filter(w => w.length > 1 || w === 'ณ').join(' ');
    break;
  }

  for (const l of lines) {
    const m = thaiDigits(l).match(/เก.{0,6}?ท.{0,3}?(\d{1,2})\s*([ก-๙.,\s]{2,9}?)\s*(2[45]\d\d)/);
    if (!m) continue;
    out['dob-d'] = String(+m[1]); out['dob-y'] = m[3];
    const mon = m[2].replace(/[.,\s]/g, ''), bare = bareThai(mon);
    // "มี.ค." ที่สระหายจะเหมือน "ม.ค." จึงเติมเฉพาะเมื่อเห็นสระ นอกนั้นให้ลูกค้าเลือกเดือนเอง
    const num = bare === 'มค' ? (/[ิ-ื]/.test(mon) ? 3 : 0) : MONTH_KEYS.find(([k]) => k === bare)?.[1];
    if (num) out['dob-m'] = String(num);
    break;
  }

  const at = lines.findIndex(l => /^.{0,3}ท.{0,2}อย/.test(l));
  if (at >= 0) {
    const rest = lines.slice(at, at + 4), end = rest.findIndex(l => /ออก|หมดอาย|\d\s*[ก-๙]{1,3}\.?[ก-๙]\.?\s*2[45]\d\d/.test(l));
    const addr = (end > 0 ? rest.slice(0, end) : rest).join(' ').replace(/^.{0,3}?ท.{0,2}?อย[ู่้๋]*\s*/, '').replace(/\s+/g, ' ');
    const part = re => addr.match(re)?.[1] || '';
    const sub = part(/\s(?:ตำบล|แขวง|ต[.,])\s*([ก-๙]+)/), dist = part(/\s(?:อำเภอ|เขต|อ[.,])\s*([ก-๙]+)/);
    const prov = /กร.?ง?เทพ/.test(addr) ? BKK : part(/\s(?:จังหวัด|จ[.,])\s*([ก-๙]+)/);
    const detail = addr.split(/\s(?:ตำบล|แขวง|ต[.,])/)[0].trim();
    if (/\d/.test(detail) && detail.length < 200) out['home-detail'] = thaiDigits(detail);
    if (sub && dist && prov) {
      let best = Infinity, rows = [];
      for (const r of THAI_ADDRESS_DATA) {
        const d = editDistance(sub, r[0]) + editDistance(dist, r[1]) + editDistance(prov, r[2]);
        if (d < best) { best = d; rows = [r]; } else if (d === best) rows.push(r);
      }
      const same = rows.every(r => r.slice(0, 3).join() === rows[0].slice(0, 3).join());
      if (same && best <= (sub + dist + prov).length * 0.2) {
        [out['home-sub'], out['home-dist'], out['home-prov']] = rows[0];
        out['home-zip'] = rows.length === 1 ? rows[0][3] : ''; // ตำบลเดียวมีหลายรหัส ให้ลูกค้ากรอกเอง
      }
    }
  }
  return out;
}

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('load ' + src)); };
    document.head.append(s);
  });
}

/* คืนค่าที่อ่านได้ progress(ข้อความ, 0-100) signal ใช้ยกเลิก */
async function readIdCard(url, progress, signal) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);

  progress('กำลังโหลดตัวอ่านบัตร ครั้งแรกอาจใช้เวลาสักครู่', 5);
  if (!window.Tesseract) await loadScript(OCR_BASE + 'tesseract.min.js');
  let pass = 0, worker;
  const aborted = new Promise((_, fail) => signal.addEventListener('abort', () => fail(new DOMException('', 'AbortError'))));
  aborted.catch(() => {});
  const making = Tesseract.createWorker('tha', 1, {
    workerPath: OCR_BASE + 'worker.min.js', corePath: OCR_BASE.slice(0, -1), langPath: OCR_BASE.slice(0, -1), cacheMethod: 'none',
    workerBlobURL: new URL(OCR_BASE).origin !== location.origin,
    logger: m => {
      if (m.status === 'recognizing text') progress('กำลังอ่านบัตร', 40 + pass * 30 + Math.round(m.progress * 30));
      else if (m.status === 'loading language traineddata') progress('กำลังโหลดตัวอ่านภาษาไทย', 25);
    },
  });
  making.then(w => { if (signal.aborted) w.terminate(); }, () => {});
  const run = async () => {
    worker = await making;
    if (signal.aborted) return;
    const results = [];
    // อ่าน 2 แบบ (จัดหน้าอัตโนมัติ และหาตัวหนังสือกระจาย) แล้วรวมกัน เพราะแต่ละแบบพลาดคนละจุด
    for (const psm of ['11', '3']) {
      await worker.setParameters({ tessedit_pageseg_mode: psm });
      results.push(parseIdCard((await worker.recognize(c)).data.text)); pass++;
    }
    const [a, b] = results, out = { ...b, ...a };
    if (a.fullname && b.fullname && bareThai(b.fullname).length > bareThai(a.fullname).length) out.fullname = b.fullname; // รอบที่อ่านพยัญชนะได้ครบกว่า
    return out;
  };
  try { return await Promise.race([run(), aborted]); }
  finally { worker?.terminate(); }
}
