'use strict';
// อ่านหน้าบัตรประชาชนในเครื่องของลูกค้าด้วย tesseract.js 7.0.0 + โมเดลไทยและอังกฤษ (dist/ocr) รูปไม่ถูกส่งออกและไม่ถูกเก็บ
const OCR_BASE = new URL('ocr/', document.baseURI).href;
const MONTH_KEYS = [['กพ', 2], ['เมย', 4], ['พค', 5], ['มย', 6], ['กค', 7], ['สค', 8], ['กย', 9], ['ตค', 10], ['พย', 11], ['ธค', 12]];
// ตัดสระบน/ล่างและวรรณยุกต์ ซึ่ง OCR มักอ่านตกหรือเกิน ใช้สำหรับเทียบคำเท่านั้น
const bareThai = s => s.replace(/[ัิ-ฺ็-๎]/g, '');

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function idChecksum(id) {
  const sum = [...id.slice(0, 12)].reduce((a, c, i) => a + c * (13 - i), 0);
  return (11 - sum % 11) % 10 === +id[12];
}
// หา name ใน text แบบยอมให้สะกดผิด คืนจำนวนตัวที่ผิดและตำแหน่งที่พบ
function fuzzyFind(text, name) {
  let row = Array.from({ length: text.length + 1 }, (_, i) => [0, i]);
  for (let i = 1; i <= name.length; i++) {
    const next = [[i, 0]];
    for (let j = 1; j <= text.length; j++) {
      const sub = row[j - 1][0] + (name[i - 1] !== text[j - 1]), del = row[j][0] + 1, ins = next[j - 1][0] + 1, d = Math.min(sub, del, ins);
      next[j] = [d, d === sub ? row[j - 1][1] : d === del ? row[j][1] : next[j - 1][1]];
    }
    row = next;
  }
  return row.reduce((a, c) => c[0] < a.d ? { d: c[0], at: c[1] } : a, { d: Infinity, at: 0 });
}

/* แปลงข้อความ OCR เป็นค่าของช่องต่าง ๆ ช่องที่ไม่มั่นใจจะไม่ใส่มา */
function findId(text) {
  for (const l of text.split('\n')) {
    const id = digits(l.replace(/^.*ประชาชน/, ''));
    if (id.length === 13 && id[0] !== '0' && idChecksum(id)) return id;
  }
}
// ชื่ออยู่ท้ายบรรทัดเสมอ คำนำหน้ามักอ่านเพี้ยน (นําย บาย บาง ไสี.) จึงดูแค่ตัวท้าย
function findName(line) {
  const m = line.replace(/ํา/g, 'ำ').replace(/^.*ส\S{0,3}ล(?=\s)/, '').match(/(?:^|[\s\W])(นางสาว|[ก-ฮไใเ][ก-๙.,]{0,4}?[.,]?\s?ส[ีิ]?[.,]|[นบป][ก-๙]{0,3}[ยง])\s*([ก-๙]{2,}(?:\s{1,3}[ก-๙]+)+)\W*$/);
  if (!m) return null;
  return { prefix: m[1].endsWith('ย') ? 'นาย' : m[1].endsWith('ง') ? 'นาง' : 'นางสาว', fullname: m[2].split(/\s+/).filter(w => w.length > 1 || w === 'ณ').join(' ') };
}
function findThaiDob(text) {
  for (const l of text.split('\n')) {
    const m = thaiDigits(l).match(/เก.{0,6}?ท.{0,3}?(\d{1,2})\s*([ก-๙.,\s]{2,9}?)\s*(2[45]\d\d)/);
    if (!m) continue;
    const mon = m[2].replace(/[.,\s]/g, ''), bare = bareThai(mon);
    // "มี.ค." ที่สระหายจะเหมือน "ม.ค." จึงเชื่อเฉพาะเมื่อเห็นสระ นอกนั้นใช้บรรทัดภาษาอังกฤษ หรือให้ลูกค้าเลือกเอง
    return { d: +m[1], m: bare === 'มค' ? (/[ิ-ื]/.test(mon) ? 3 : 0) : MONTH_KEYS.find(([k]) => k === bare)?.[1] || 0, y: +m[3] };
  }
}
function findEnglishDob(text) {
  const m = text.match(/b.?r.?[a-z]{0,3}\W{0,4}(\d{1,2})\W{0,3}([a-z]{3})[a-z]*\W{0,3}((?:19|20)\d\d)/i);
  const mon = m && EN_MONTHS.indexOf(m[2].toLowerCase()) + 1;
  return mon ? { d: +m[1], m: mon, y: +m[3] + 543 } : undefined;
}
function findAddress(text) {
  const lines = text.replace(/ํา/g, 'ำ').split('\n').map(l => l.trim()).filter(Boolean), out = {};
  const at = lines.findIndex(l => /^.{0,3}ท.{0,2}อย/.test(l));
  if (at < 0) return out;
  const rest = lines.slice(at, at + 4), end = rest.findIndex((l, i) => i && /ออก|หมดอาย|2[45]\d\d/.test(l));
  const addr = thaiDigits((end > 0 ? rest.slice(0, end) : rest).join(' ').replace(/^.{0,3}?ท.{0,2}?อย[ู่้๋]*\s*/, '')).replace(/\s+/g, ' ').replace(/^[\]|!](?=\d)/, '1');
  // ไล่จากจังหวัด > อำเภอ > ตำบล กับฐานข้อมูล แทนการพึ่งตัวย่อ ต. อ. จ. ซึ่งอ่านหลุดบ่อย
  const names = [...new Set(THAI_ADDRESS_DATA.map(r => r[2]))].map(p => [fuzzyFind(addr, p).d / p.length, p]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
  const memo = {}, find = (n, from = 0) => memo[n + from] ||= fuzzyFind(addr.slice(from), n);
  let best = Infinity, rows = [];
  for (const r of THAI_ADDRESS_DATA) {
    if (!names.includes(r[2]) || find(r[1]).d > r[1].length * 0.35) continue;
    // หาอำเภอหลังชื่อตำบล เพราะบางที่ชื่ออำเภอซ้อนอยู่ในชื่อตำบล เช่น ต.ปราสาททนง อ.ปราสาท
    const s = find(r[0]), score = s.d + Math.min(find(r[1], s.at + r[0].length - 1).d, find(r[1]).d + 3) + find(r[2]).d - r[0].length * 0.1; // ชื่อตำบลที่ยาวกว่าและตรงเท่ากันน่าเชื่อกว่า
    if (score < best - 1e-9) { best = score; rows = [r]; } else if (Math.abs(score - best) < 1e-9) rows.push(r);
  }
  const top = rows[0];
  if (!top || rows.some(r => r[0] !== top[0] || r[1] !== top[1] || r[2] !== top[2])) return out;
  const wrong = top.slice(0, 3).reduce((a, n) => a + find(n).d, 0);
  if (wrong > top.slice(0, 3).join('').length * 0.2 || find(top[0]).d > top[0].length * 0.34) return out;
  [out['home-sub'], out['home-dist'], out['home-prov']] = top;
  out['home-zip'] = rows.length === 1 ? top[3] : ''; // ตำบลเดียวมีหลายรหัส ให้ลูกค้ากรอกเอง
  const detail = addr.slice(0, find(top[0]).at).replace(/\s*(ตำบล|แขว?ร?ง|ต\W?|[.,'-])\s*$/, '')
    .replace(/หม[ู่้]*ท[ี่้]*\s*([\d\]|!]+)/, (_, n) => `หมู่ที่ ${n.replace(/[\]|!]/g, '1')}`).replace(/([ก-๙])(\d)/g, '$1 $2').trim();
  if (/\d/.test(detail)) out['home-detail'] = detail;
  return out;
}

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('load ' + src)); };
    document.head.append(s);
  });
}

/* ลบลายสีพื้นหลังบัตร: ใช้ช่องสีที่สว่างที่สุด ลายฟ้า/ชมพูจะจางไป ตัวหนังสือดำยังดำ */
function cardCanvas(img) {
  const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = Math.max(a[i], a[i + 1], a[i + 2]);
  x.putImageData(d, 0, 0);
  return c;
}
/* ตัดแถบตามแนวเอียงของบรรทัด l จาก x0 ถึง x1 สูง up เหนือเส้นฐานและ down ใต้เส้นฐาน แล้วขยายให้สูง size */
function cropLine(src, l, x0, x1, up, down, size) {
  const { x0: bx, y0: by, x1: ex, y1: ey } = l.baseline, tilt = Math.atan2(ey - by, ex - bx), k = size / (up + down), c = document.createElement('canvas');
  c.width = Math.ceil((x1 - x0) * k) + 40; c.height = size + 40;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.beginPath(); x.rect(20, 20, c.width - 40, size); x.clip();
  x.imageSmoothingQuality = 'high';
  x.translate(20, 20); x.scale(k, k); x.translate(0, up); x.rotate(-tilt); x.translate(-x0, -(by + (x0 - bx) * Math.tan(tilt)));
  x.drawImage(src, 0, 0);
  return c;
}
const mostCommon = list => list.length ? list.reduce((best, v) => list.filter(x => x === v).length > list.filter(x => x === best).length ? v : best) : undefined;

async function readCard(worker, src, tick) {
  const read = async (image, psm, whitelist = '') => {
    await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: whitelist });
    const { data: d } = await worker.recognize(image, {}, { text: true, blocks: true });
    tick();
    return { text: d.text, lines: (d.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ ...l, text: l.text.trim(), h: l.bbox.y1 - l.bbox.y0 })) };
  };
  const out = {};
  const thai = [await read(src, '11'), await read(src, '3')], lines = thai.flatMap(t => t.lines);
  const nameLine = lines.find(l => findName(l.text)) || lines.find(l => /^.{0,4}[ซช].{0,2}อ.{0,2}ต.{0,2}ว/.test(l.text));
  const names = lines.map(l => findName(l.text)).filter(Boolean);
  if (nameLine) {
    const label = nameLine.words.find(w => /ส\S{0,3}ล$/.test(w.text)), x0 = (label ? label.bbox.x1 : nameLine.bbox.x0) - 8;
    const x1 = Math.max(nameLine.bbox.x1 + 20, label ? x0 + 400 : 0), h = names.length ? Math.min(nameLine.h, 90) : 80;
    for (const size of [56, 72, 96]) names.push(findName((await read(cropLine(src, nameLine, x0, x1, h * 0.95, h * 0.4, size), '7')).text.trim()));
  }

  await worker.reinitialize('eng', 1);
  const eng = await read(src, '11');
  const ids = [eng, ...thai].map(t => findId(t.text)).filter(Boolean);
  if (ids.length < 2 || ids.some(v => v !== ids[0])) { // อ่านได้ทางเดียวหรือไม่ตรงกัน ให้อ่านเฉพาะแถวเลขซ้ำ
    const l = [...eng.lines, ...lines].find(x => digits(x.text).length > 8 && !/20\d\d/.test(x.text));
    if (l) {
      const first = l.words.find(w => digits(w.text)), x0 = first.bbox.x0 - 14;
      for (const size of [72, 40, 56]) ids.push(findId((await read(cropLine(src, l, x0 - l.h * 0.6, l.bbox.x1 + l.h * 0.6, l.h * 0.95, l.h * 0.35, size), '7', '0123456789 ')).text));
    }
  }
  // ผ่านสูตรตรวจเลขแล้วยังบังเอิญผิดได้ 1 ใน 10 จึงเอาค่าที่อ่านตรงกันมากที่สุด เสมอกันให้เว้นว่าง
  const valid = ids.filter(Boolean), votes = v => valid.filter(x => x === v).length, id = mostCommon(valid);
  if (id && valid.every(v => v === id || votes(v) < votes(id))) out.idcard = id;

  const good = names.filter(Boolean);
  if (good.length) { out.fullname = mostCommon(good.map(n => n.fullname)); out.prefix = mostCommon(good.map(n => n.prefix)); }
  const title = eng.text.match(/\b(Mrs|Miss|Mr)\b/i)?.[1].toLowerCase();
  if (title) out.prefix = { mr: 'นาย', mrs: 'นาง', miss: 'นางสาว' }[title];

  // วันเกิด: เก็บทุกค่าที่อ่านได้จากสองภาษา แล้วอ่านบรรทัดภาษาอังกฤษซ้ำเป็นตัวยืนยัน
  const inThai = thai.map(x => findThaiDob(x.text)), inEnglish = [findEnglishDob(eng.text)];
  const dl = eng.lines.find(l => /b.?r.?[a-z]{0,3}\W{0,4}\d/i.test(l.text)) || eng.lines.find(l => /dat.{0,4}of.{0,2}b/i.test(l.text));
  if (dl) for (const size of [48, 72]) inEnglish.push(findEnglishDob((await read(cropLine(src, dl, dl.bbox.x0 - 10, dl.bbox.x1 + dl.h, dl.h * 0.95, dl.h * 0.4, size), '7')).text));
  // ต้องตรงกันทั้งสองภาษา หรือภาษาอังกฤษตรงกันครบ 3 ครั้งโดยภาษาไทยไม่ค้าน ไม่งั้นเว้นให้ลูกค้ากรอก
  for (const k of ['d', 'm', 'y']) {
    const th = inThai.map(x => x?.[k]).filter(Boolean), en = inEnglish.map(x => x?.[k]).filter(Boolean), top = mostCommon(en);
    out['dob-' + k] = top && (th.length ? th.every(v => v === top) : en.length === 3 && en.every(v => v === top)) ? String(top) : '';
  }

  const addr = thai.map(x => findAddress(x.text)).sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0];
  Object.assign(out, addr);
  // บ้านเลขที่: อ่านซ้ำด้วยโมเดลอังกฤษ เพราะโมเดลไทยมักเห็น / เป็น 7
  const al = lines.find(l => /^.{0,3}ท.{0,2}อย/.test(l.text)), no = al?.words.find(w => /^\d/.test(thaiDigits(w.text)));
  if (out['home-detail'] && no) {
    const n = (await read(cropLine(src, al, no.bbox.x0 - 8, no.bbox.x1 + 8, al.h * 0.9, al.h * 0.35, 56), '7', '0123456789/')).text.trim();
    // รับเฉพาะเมื่อต่างจากที่โมเดลไทยอ่านแค่ตรงเครื่องหมาย / ไม่ให้ตัวเลขหายหรือเปลี่ยน
    const was = out['home-detail'].match(/^[\d/]+/)?.[0];
    if (was && n.length === was.length && /^\d+\/\d+$/.test(n) && [...n].every((c, i) => c === was[i] || c === '/')) out['home-detail'] = out['home-detail'].replace(was, n);
  }
  return out;
}

/* คืนค่าที่อ่านได้ progress(ข้อความ, 0-100) signal ใช้ยกเลิก */
async function readIdCard(url, progress, signal) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const src = cardCanvas(img);
  progress('กำลังโหลดตัวอ่านบัตร ครั้งแรกอาจใช้เวลาสักครู่', 5);
  if (!window.Tesseract) await loadScript(OCR_BASE + 'tesseract.min.js');
  let done = 0, worker;
  const aborted = new Promise((_, fail) => signal.addEventListener('abort', () => fail(new DOMException('', 'AbortError'))));
  aborted.catch(() => {});
  const making = Tesseract.createWorker(['tha', 'eng'], 1, {
    workerPath: OCR_BASE + 'worker.min.js', corePath: OCR_BASE.slice(0, -1), langPath: OCR_BASE.slice(0, -1), cacheMethod: 'none',
    workerBlobURL: new URL(OCR_BASE).origin !== location.origin,
    logger: m => { if (!done && m.status === 'loading language traineddata') progress('กำลังโหลดตัวอ่านภาษาไทยและตัวเลข', 20); },
  });
  making.then(w => { if (signal.aborted) w.terminate(); }, () => {});
  const run = async () => {
    worker = await making;
    if (signal.aborted) return;
    await worker.reinitialize('tha', 1);
    progress('กำลังอ่านบัตร', 40);
    return readCard(worker, src, () => progress('กำลังอ่านบัตร', Math.min(95, 40 + ++done * 7)));
  };
  try { return await Promise.race([run(), aborted]); }
  finally { worker?.terminate(); }
}
