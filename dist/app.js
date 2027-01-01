'use strict';
// เปิดหน้าเลือกแชท/กลุ่มของ LINE พร้อมข้อความ ลูกค้าเป็นผู้เลือกและกดส่งเอง
// shortcut: ข้อความทั้งหมดอยู่ใน URL (ยาวหลาย KB), เปลี่ยนเป็น LIFF หากมือถือบางรุ่นเปิดไม่ได้
const LINE_SHARE_URL = 'https://line.me/R/share?text=';

const EMAIL_DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com', 'live.com'];
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const BKK = 'กรุงเทพมหานคร';

// โครง 18 ข้อ: messageLabel ใช้เฉพาะข้อความที่ส่งเข้า LINE
const sections = [
  { short: 'เครื่อง', icon: '📱', title: 'ข้อมูลตัวเครื่อง',
    lead: 'สำหรับลูกค้าที่ยืนยันตัวตน (e-KYC) ระดับ L2.3 เรียบร้อยแล้ว แบบฟอร์มนี้ใช้เตรียมข้อมูลสมัคร ไม่ใช่การอนุมัติสินเชื่อ',
    fields: [
      { n: 1, id: 'model', type: 'model', label: 'รุ่น' },
      { n: 2, id: 'capacity', type: 'capacity', label: 'ความจุ' }] },
  { short: 'ส่วนตัว', icon: '👤', title: 'ข้อมูลส่วนตัวและที่พักอาศัย', lead: 'ถ่ายรูปบัตรเพื่อเติมข้อมูลให้ แล้วกรอกส่วนที่เหลือ หรือกรอกเองทั้งหมดก็ได้', scan: true,
    fields: [
      { n: 3, id: 'prefix', type: 'radio', label: 'คำนำหน้า', options: ['นาย', 'นาง', 'นางสาว'] },
      { n: 4, id: 'fullname', type: 'text', label: 'ชื่อ-นามสกุล', attrs: 'autocomplete="name" maxlength="120"' },
      { n: 5, id: 'idcard', type: 'digits', label: 'เลขบัตรประชาชน', len: 13, attrs: 'inputmode="numeric"' },
      { n: 6, id: 'dob', type: 'dob', label: 'วัน/เดือน/ปีเกิด (พ.ศ.)' },
      { n: 7, id: 'phone', type: 'digits', label: 'เบอร์โทรศัพท์', len: 10, attrs: 'type="tel" inputmode="tel" autocomplete="tel-national"' },
      { n: 8, id: 'email', type: 'email', label: 'อีเมลใหม่ (รับ OTP)', messageLabel: 'อีเมลใหม่' },
      { n: 9, id: 'marital', type: 'radio', label: 'สถานภาพ', options: ['โสด', 'สมรส', 'หย่าร้าง', 'อื่น ๆ'] },
      { n: 10, id: 'home', type: 'address', label: 'ที่อยู่ปัจจุบัน' },
      { n: 11, id: 'residence', type: 'radio', label: 'สถานะที่พักอาศัย', options: ['บ้านตัวเอง', 'บ้านเช่า', 'บ้านครอบครัว', 'อื่น ๆ'] },
      { n: 12, id: 'stay', type: 'duration', label: 'ระยะเวลาที่พักอาศัย' }] },
  { short: 'งาน', icon: '💼', title: 'ข้อมูลการทำงานและรายได้', lead: 'กรอกข้อมูลงานที่ทำอยู่ในปัจจุบัน',
    fields: [
      { n: 13, id: 'occupation', type: 'select', label: 'กลุ่มอาชีพ', options: ['เจ้าของกิจการร้านค้า', 'ลูกค้าที่ไม่มีเงินเดือนประจำ', 'ลูกค้าที่มีเงินเดือนประจำ', 'VIP'] },
      { n: 14, id: 'position', type: 'select', label: 'ตำแหน่งปัจจุบัน', options: ['ระดับผู้จัดการฝ่ายขึ้นไป', 'ระดับผู้จัดการแผนก', 'ระดับพนักงาน / เจ้าหน้าที่', 'ระดับหัวหน้างาน'] },
      { n: 15, id: 'company', type: 'text', label: 'ชื่อบริษัท/สถานที่ทำงาน', attrs: 'autocomplete="organization" maxlength="160"' },
      { n: 16, id: 'work', type: 'address', label: 'ที่อยู่ที่ทำงาน' },
      { n: 17, id: 'tenure', type: 'duration', label: 'อายุงาน' },
      { n: 18, id: 'income', type: 'money', label: 'รายได้ต่อเดือน (บาท)' }] },
];
const REVIEW = sections.length;
const allFields = sections.flatMap(s => s.fields);

/* ---------- state: อยู่ในหน่วยความจำของหน้านี้เท่านั้น ---------- */
let data = {};
let current = 0;
let reachedReview = false;

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const val = k => (data[k] || '').replace(/\s+/g, ' ').trim();
const thaiDigits = s => s.replace(/[๐-๙]/g, c => c.charCodeAt(0) - 0x0E50);
const digits = s => thaiDigits(s).replace(/\D/g, '');

/* ---------- validation: คืนข้อความวิธีแก้ หรือ '' เมื่อถูกต้อง ---------- */
function dobError() {
  const d = +val('dob-d'), m = +val('dob-m'), y = val('dob-y');
  if (!d || !m || !y) return 'เลือกวัน เดือน และกรอกปีเกิดให้ครบ';
  if (y.length !== 4) return 'กรอกปี พ.ศ. 4 หลัก เช่น 2533';
  const now = new Date(), thisBE = now.getFullYear() + 543, ce = +y - 543;
  if (+y < thisBE - 120) return 'กรอกปีเกิดเป็นปี พ.ศ. เช่น 2533';
  const date = new Date(ce, m - 1, d);
  if (date.getMonth() !== m - 1) return `ไม่มีวันที่ ${d} ${MONTHS[m - 1]} ${y} กรุณาตรวจอีกครั้ง`;
  if (date > now) return 'วันเกิดต้องไม่เกินวันที่ปัจจุบัน กรุณาตรวจปี พ.ศ.';
  return '';
}
function moneyError(k) {
  const v = thaiDigits(val(k)).replace(/\s/g, '');
  if (!v) return 'กรอกรายได้ต่อเดือน เช่น 15,000';
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(v)) return 'กรอกเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง เช่น 15,000.50';
  return +v.replace(/,/g, '') > 0 ? '' : 'กรอกรายได้มากกว่า 0 บาท';
}
const formatMoney = v => {
  const [i, f] = thaiDigits(v).replace(/[,\s]/g, '').split('.');
  return i.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',') + (f ? '.' + f : '');
};

// หน่วยตรวจของแต่ละข้อ: [id, ฟังก์ชันตรวจ]
function units(f) {
  const need = (k, msg) => [k, () => val(k) ? '' : msg];
  switch (f.type) {
    case 'model': return [need('brand', 'เลือกแบรนด์'), need('model', 'เลือกรุ่น')];
    case 'capacity': return [need('capacity', 'เลือกความจุ')];
    case 'digits': return [[f.id, () => val(f.id).length === f.len ? '' : `กรอก${f.label}เป็นตัวเลข ${f.len} หลัก`]];
    case 'dob': return [['dob', dobError]];
    case 'email': return [['email', () => /^[a-z0-9_%+-]+(\.[a-z0-9_%+-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(val('email')) ? '' : 'กรอกอีเมลให้ครบ เช่น name@gmail.com']];
    case 'money': return [[f.id, () => moneyError(f.id)]];
    case 'duration': return [[f.id, () => val(f.id + '-y') && val(f.id + '-m') ? '' : 'กรอกทั้งปีและเดือน หากไม่ถึง 1 ปีให้ใส่ 0 ปี']];
    case 'address': return [
      need(f.id + '-detail', 'กรอกบ้านเลขที่และรายละเอียดที่อยู่'),
      need(f.id + '-sub', 'กรอกตำบล/แขวง'), need(f.id + '-dist', 'กรอกอำเภอ/เขต'), need(f.id + '-prov', 'กรอกจังหวัด'),
      [f.id + '-zip', () => /^\d{5}$/.test(val(f.id + '-zip')) ? '' : 'กรอกรหัสไปรษณีย์ 5 หลัก']];
    default: return [need(f.id, `${f.options ? 'เลือก' : 'กรอก'}${f.label}`)];
  }
}
const allUnits = Object.fromEntries(allFields.flatMap(units));
const stepValid = i => sections[i].fields.flatMap(units).every(([, check]) => !check());

function paint(id, msg) {
  const box = $(`[data-unit="${id}"]`);
  if (!box) return;
  box.querySelector('.err').textContent = msg;
  box.classList.toggle('bad', !!msg);
  box.querySelectorAll('.in').forEach(el => msg ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'));
  const ok = box.querySelector('[data-ok]');
  if (ok) ok.classList.toggle('ok', !msg && !allUnits[id]());
}

/* ---------- rendering ---------- */
const errEl = id => `<p class="err" id="${id}-err" role="alert"></p>`;
const unit = (id, html) => `<div class="field" data-unit="${id}">${html}${errEl(id)}</div>`;
const input = (k, attrs = '') => `<input class="in" id="${k}" data-key="${k}" value="${esc(data[k] || '')}" aria-required="true" aria-describedby="${k}-err" ${/type=/.test(attrs) ? '' : 'type="text"'} ${attrs}>`;
const select = (k, options, placeholder, attrs = '') => `<select class="in${data[k] ? '' : ' empty'}" id="${k}" data-key="${k}" aria-required="true" ${attrs}><option value="">${placeholder}</option>${options.map(o => {
  const [v, t] = Array.isArray(o) ? o : [o, o];
  return `<option value="${esc(v)}"${data[k] === String(v) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const radios = (k, options, cls) => `<div class="chips ${cls}">${options.map((o, i) => `<label class="chip"><input type="radio" name="${k}" id="${k}-${i}" data-key="${k}" value="${esc(o)}"${data[k] === o ? ' checked' : ''} aria-describedby="${k}-err"><span>${esc(o)}</span></label>`).join('')}</div>`;
const combo = (k, attrs) => `<div class="combo">${input(k, `role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${k}-list" ${attrs}`)}<ul class="list" id="${k}-list" role="listbox" aria-label="รายการแนะนำ" hidden></ul></div>`;

function renderField(f) {
  const text = `<span class="n">${f.n}.</span>${esc(f.label)}`;
  const label = `<label class="label" for="${f.id}">${text}</label>`;
  const group = inner => `<fieldset><legend class="label">${text}</legend>${inner}</fieldset>`;
  const k = f.id;
  switch (f.type) {
    case 'model': {
      const brands = [...new Set(PRODUCT_CATALOG.map(p => p.brand))];
      const models = PRODUCT_CATALOG.filter(p => p.brand === data.brand).map(p => p.model);
      return unit('brand', `<fieldset class="brand"><legend class="label">แบรนด์</legend>${radios('brand', brands, 'even')}</fieldset>`) +
        unit('model', label + select('model', models, data.brand ? `เลือกรุ่น ${esc(data.brand)}` : 'เลือกแบรนด์ก่อน', `aria-describedby="model-err" ${data.brand ? '' : 'disabled'}`));
    }
    case 'capacity': {
      const p = product();
      return unit('capacity', group(p ? radios('capacity', p.capacities, '') : '<p class="hint">เลือกรุ่นก่อน แล้วความจุของรุ่นนั้นจะแสดงที่นี่</p>')) +
        (p && data.capacity ? `<p class="picked">เครื่องที่เลือก<b>${esc(p.model)} ${esc(data.capacity)}</b></p>` : '');
    }
    case 'radio': return unit(k, group(radios(k, f.options, f.options.length === 4 ? 'even four' : '')));
    case 'select': return unit(k, label + select(k, f.options, `เลือก${f.label}`, `aria-describedby="${k}-err"`));
    case 'digits': return unit(k, `${label}<div data-ok>${input(k, `data-digits="${f.len}" ${f.attrs}`)}</div>`);
    case 'dob': return unit('dob', group(`<div class="dob">
      <div><label class="sub" for="dob-d">วัน</label>${select('dob-d', Array.from({ length: 31 }, (_, i) => String(i + 1)), 'วัน', 'aria-describedby="dob-err"')}</div>
      <div><label class="sub" for="dob-m">เดือน</label>${select('dob-m', MONTHS.map((m, i) => [String(i + 1), m]), 'เดือน', 'aria-describedby="dob-err"')}</div>
      <div><label class="sub" for="dob-y">ปี พ.ศ.</label>${input('dob-y', 'data-digits="4" inputmode="numeric" placeholder="เช่น 2533"').replace('dob-y-err', 'dob-err')}</div></div>`));
    case 'email': return unit(k, `${label}<div data-ok>${combo(k, 'type="email" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254"')}</div><p class="hint">ใช้อีเมลที่เปิดรับได้จริง เว็บนี้ไม่ขอรหัส OTP</p>`);
    case 'money': return unit(k, `${label}<div data-ok>${input(k, 'inputmode="decimal" placeholder="เช่น 15,000" maxlength="18"')}</div>`);
    case 'duration': return unit(k, group(`<div class="cols">
      <div><label class="sub" for="${k}-y">ปี</label>${input(k + '-y', 'data-digits="2" inputmode="numeric" placeholder="เช่น 3"').replace(`${k}-y-err`, `${k}-err`)}</div>
      <div><label class="sub" for="${k}-m">เดือน</label>${select(k + '-m', Array.from({ length: 12 }, (_, i) => String(i)), 'เลือกเดือน', `aria-describedby="${k}-err"`)}</div></div>`));
    case 'address': {
      const part = (p, l, attrs = '') => unit(`${k}-${p}`, `<label class="sub" for="${k}-${p}">${l}</label>${input(`${k}-${p}`, attrs)}`);
      return group(`<div class="addr">
        ${unit(`${k}-detail`, `<label class="sub" for="${k}-detail">บ้านเลขที่ หมู่บ้าน หมู่ ซอย ถนน อาคาร / ห้อง</label><textarea class="in" id="${k}-detail" data-key="${k}-detail" rows="2" maxlength="300" aria-required="true" aria-describedby="${k}-detail-err">${esc(data[k + '-detail'] || '')}</textarea>`)}
        <div><label class="sub" for="${k}-search">ค้นหาพื้นที่ด้วยตำบล อำเภอ จังหวัด หรือรหัสไปรษณีย์</label>${combo(`${k}-search`, 'autocomplete="off" placeholder="เช่น ในเมือง สุรินทร์"').replace('aria-required="true"', '').replace(`${k}-search-err`, `${k}-search-hint`)}
        <p class="hint" id="${k}-search-hint">เลือกจากรายการแล้วช่องด้านล่างจะเติมให้ หากไม่พบกรอกเองได้</p></div>
        <div class="cols">${part('sub', 'ตำบล/แขวง')}${part('dist', 'อำเภอ/เขต')}${part('prov', 'จังหวัด')}${part('zip', 'รหัสไปรษณีย์', 'data-digits="5" inputmode="numeric"')}</div></div>`);
    }
    default: return unit(k, `${label}${input(k, f.attrs || '')}`);
  }
}

const product = () => PRODUCT_CATALOG.find(p => p.brand === data.brand && p.model === data.model);

function renderSteps() {
  $('#steps').innerHTML = [...sections.map(s => s.short), 'ตรวจสอบ'].map((t, i) => {
    const done = i < current || (reachedReview && i < REVIEW && i !== current);
    return `<li class="${done ? 'done' : ''}"><button type="button" data-goto="${i}" ${i === current ? 'aria-current="step"' : ''} ${done || i === current ? '' : 'disabled'}><b>${done ? '✓' : i + 1}</b>${t}</button></li>`;
  }).join('');
}

function renderStep() {
  const s = sections[current];
  $('#form').innerHTML = `<div class="enter"><h2 tabindex="-1">${s.title}</h2><p class="lead">${s.lead}</p>
    ${s.scan ? '<div class="card scan" id="scan"></div>' : ''}<div class="card step-card">${s.fields.map(renderField).join('')}</div>
    <div class="actions">${current ? '<button type="button" class="btn ghost" data-back>ย้อนกลับ</button>' : ''}
    <button type="submit" class="btn primary">${reachedReview ? 'บันทึกและไปหน้าสรุป' : 'ถัดไป'}</button></div></div>`;
  if (s.scan) renderScan();
}

/* ---------- อ่านบัตรประชาชน: รูปอยู่ในหน่วยความจำเฉพาะตอนอยู่ขั้นนี้ ---------- */
const CARD_FIELDS = [['คำนำหน้า', ['prefix']], ['ชื่อ-นามสกุล', ['fullname']], ['เลขบัตรประชาชน', ['idcard']], ['วันเกิด', ['dob-d', 'dob-m', 'dob-y']],
  ['ที่อยู่', ['home-detail', 'home-sub', 'home-dist', 'home-prov', 'home-zip']]];
let scan = null; // { url, abort, note, bad }
function dropScan() { if (scan) { scan.abort.abort(); URL.revokeObjectURL(scan.url); scan = null; } }
function renderScan() {
  const busy = scan && !scan.note;
  $('#scan').innerHTML = `<h3>อ่านจากบัตรประชาชน</h3>
    <p class="hint">อ่านในเครื่องนี้เท่านั้น ไม่ส่งรูปออกและไม่เก็บรูป วางบัตรแนวนอนให้เต็มภาพ ไม่ให้มีแสงสะท้อน</p>
    ${scan ? `<img src="${scan.url}" alt="รูปบัตรที่เลือก ใช้เทียบกับข้อมูลด้านล่าง">` : ''}
    ${busy ? '<div><p id="scan-text">กำลังเปิดรูป</p><div class="bar" role="progressbar" aria-label="ความคืบหน้าการอ่านบัตร" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>' : ''}
    ${scan?.note ? `<p class="scan-note${scan.bad ? ' bad' : ''}">${esc(scan.note)}</p>` : ''}
    <input type="file" id="scan-file" accept="image/*" hidden>
    <button type="button" class="btn ${busy || scan?.note && !scan.bad ? 'ghost' : 'primary'}" id="scan-btn">${busy ? 'ยกเลิก' : scan ? 'ถ่ายใหม่' : 'ถ่ายรูปหรือเลือกรูปบัตร'}</button>`;
}
async function startScan(file) {
  dropScan();
  const mine = scan = { url: URL.createObjectURL(file), abort: new AbortController() };
  renderScan();
  $('#scan-btn').focus({ preventScroll: true });
  const timer = setTimeout(() => { mine.slow = true; mine.abort.abort(); }, 90000);
  const progress = (text, pct) => {
    if (scan !== mine || mine.note) return;
    $('#scan-text').textContent = `${text} ${pct}%`;
    $('#scan .bar').setAttribute('aria-valuenow', pct); $('#scan .bar i').style.transform = `scaleX(${pct / 100})`;
  };
  let got = {}, typing;
  try { got = await readIdCard(mine.url, progress, mine.abort.signal); }
  catch (err) { if (scan !== mine) return; console.warn(err.name); mine.bad = true; mine.note = mine.slow ? 'อ่านนานเกินไป ลองใหม่เมื่อสัญญาณดีขึ้น หรือกรอกเองด้านล่าง' : 'เปิดตัวอ่านบัตรไม่ได้ ลองใหม่อีกครั้ง หรือกรอกเองด้านล่าง'; }
  finally { clearTimeout(timer); }
  if (scan !== mine) return;
  if (!mine.note) {
    // อ่านได้บางส่วนของข้อ ให้ล้างส่วนที่เหลือ กันค่าเก่าปนกับค่าจากบัตร
    CARD_FIELDS.forEach(([, keys]) => { if (keys.some(k => got[k])) keys.forEach(k => { data[k] = got[k] || ''; }); });
    const missing = CARD_FIELDS.filter(([, keys]) => !keys.every(k => got[k])).map(([t]) => t);
    mine.bad = missing.length === CARD_FIELDS.length;
    mine.note = mine.bad ? 'อ่านข้อมูลจากรูปนี้ไม่ได้ ลองถ่ายใหม่ให้ชัดและเต็มภาพ หรือกรอกเองด้านล่าง'
      : `เติมข้อมูลจากบัตรแล้ว กรุณาเทียบกับบัตรทุกช่อง โดยเฉพาะตัวสะกดชื่อและบ้านเลขที่ อาจอ่านผิดได้${missing.length ? ` ต้องกรอกหรือเติมเอง: ${missing.join(', ')}` : ''}${got['home-detail'] ? ' หากไม่ได้พักตามที่อยู่ในบัตร ให้แก้ข้อ 10' : ''}`;
    closeList();
    const card = form.querySelector('.step-card');
    if (card.contains(document.activeElement)) typing = document.activeElement.id;
    card.innerHTML = sections[current].fields.map(renderField).join('');
  }
  const onScan = $('#scan').contains(document.activeElement);
  renderScan();
  if (typing) document.getElementById(typing)?.focus({ preventScroll: true }); else if (onScan) $('#scan-btn').focus({ preventScroll: true });
  toast(mine.note, false);
}

/* ---------- ข้อความสรุปและข้อความ LINE ---------- */
function answer(f) {
  const k = f.id;
  switch (f.type) {
    case 'dob': return `${val('dob-d').padStart(2, '0')}/${val('dob-m').padStart(2, '0')}/${val('dob-y')}`;
    case 'duration': return `${+val(k + '-y')} ปี ${val(k + '-m')} เดือน`;
    case 'money': return formatMoney(val(k));
    case 'address': {
      // ผู้กรอกเองอาจพิมพ์คำนำหน้ามาแล้ว ตัดออกก่อนเพื่อไม่ให้ซ้ำ
      const bare = (p, re) => val(`${k}-${p}`).replace(re, '');
      const sub = bare('sub', /^(ตำบล|แขวง|ต\.)\s*/), dist = bare('dist', /^(อำเภอ|เขต|อ\.)\s*/), prov = bare('prov', /^(จังหวัด|จ\.)\s*/);
      const bkk = /^(กรุงเทพ|กทม)/.test(prov);
      return `${val(k + '-detail')} ${bkk ? `แขวง${sub} เขต${dist} ${BKK}` : `ต. ${sub} อ. ${dist} จ. ${prov}`} ${val(k + '-zip')}`;
    }
    default: return val(k);
  }
}
function textMessage() {
  return [`📋 แบบฟอร์มสมัครสินเชื่อ Rocket Boost`,
    ...sections.map(s => `${s.icon} ${s.title}\n` + s.fields.map(f => `${f.n}. ${f.messageLabel || f.label} : ${answer(f)}`).join('\n')),
  ].join('\n\n');
}
function renderReview() {
  $('#summary').innerHTML = sections.map((s, i) => `<div class="card sum"><div class="sum-head"><h3>${s.title}</h3><button type="button" class="edit" data-goto="${i}">แก้ไข<span class="sr"> ${s.title}</span></button></div>
    <dl>${s.fields.map(f => `<div><dt>${f.n}. ${esc(f.label)}</dt><dd>${esc(answer(f))}</dd></div>`).join('')}</dl></div>`).join('');
  $('#consent-terms').checked = $('#consent-personal').checked = false;
  document.querySelectorAll('.agree details').forEach(d => { d.open = false; });
  updateSend();
}
const canSend = () => $('#consent-terms').checked && $('#consent-personal').checked;
function updateSend() {
  const ok = canSend();
  ['#copy', '#open-line', '#share'].forEach(s => { $(s).disabled = !ok; });
  $('#copy').textContent = 'คัดลอกข้อความ';
  $('#manual').hidden = true; $('#manual-text').value = '';
  $('#send-hint').textContent = ok ? 'กดปุ่มเขียว เลือกกลุ่มหรือแชทของร้าน แล้วกดส่ง หากข้อความไม่ขึ้น ให้กดวางเอง' : 'ติ๊กข้อตกลงให้ครบทั้ง 2 ข้อก่อน ปุ่มส่งจึงจะใช้งานได้';
}

/* ---------- navigation: ปุ่มย้อนกลับของเบราว์เซอร์ถอยทีละขั้น ข้อมูลไม่หาย ---------- */
function show(step, push = true, focus = true) {
  let target = Math.max(0, Math.min(step, REVIEW));
  for (let i = 0; i < target; i++) if (!stepValid(i)) { target = i; break; }
  current = target;
  if (current === REVIEW) reachedReview = true;
  dropScan();
  if (push) history.pushState({ step: current }, '');
  $('#form').hidden = current === REVIEW;
  $('#review').hidden = current !== REVIEW;
  if (current === REVIEW) { $('#form').innerHTML = ''; renderReview(); } else renderStep();
  renderSteps();
  if (focus) {
    window.scrollTo(0, $('.steps').offsetTop > 0 && window.scrollY > 0 ? document.querySelector('.top').offsetTop + document.querySelector('.top').offsetHeight : 0);
    $(current === REVIEW ? '#review h2' : '#form h2').focus({ preventScroll: true });
  }
}
function checkStep() {
  const bad = sections[current].fields.flatMap(units).filter(([id, check]) => { const m = check(); paint(id, m); return m; });
  if (!bad.length) return true;
  const box = $(`[data-unit="${bad[0][0]}"]`);
  const el = [...box.querySelectorAll('.in, input')].find(e => !e.disabled && !e.value) || box.querySelector('.in, input');
  (el || box).focus?.({ preventScroll: true });
  box.scrollIntoView({ block: 'center' });
  toast(`ยังมี ${bad.length} ช่องที่ต้องแก้ไข`);
  return false;
}

/* ---------- autocomplete ---------- */
function emailOptions(q) {
  const [name, dom, more] = q.trim().split('@');
  if (!name || more !== undefined || /\s/.test(name)) return [];
  return EMAIL_DOMAINS.filter(d => d.startsWith((dom || '').toLowerCase()) && d !== (dom || '').toLowerCase())
    .map(d => ({ html: esc(`${name}@${d}`), pick: () => setValue('email', `${name}@${d}`) }));
}
const PREFIX = /^(ตำบล|แขวง|อำเภอ|เขต|จังหวัด|ต\.|อ\.|จ\.)/;
function addressOptions(k, q) {
  const raw = thaiDigits(q).replace(/(ตำบล|แขวง|อำเภอ|เขต|จังหวัด|[ตอจ]\.)\s+/g, '$1').split(/[\s,/]+/).filter(Boolean);
  const terms = raw.map(t => /^(กทม\.?|กรุงเทพฯ?)$/.test(t) ? [BKK] : [...new Set([t, t.replace(PREFIX, '')])].filter(Boolean));
  if (!terms.length || terms.join('').length < 2) return [];
  const hits = [];
  for (const r of THAI_ADDRESS_DATA) {
    let score = 0;
    const all = terms.every(alts => {
      let best = -1;
      for (const t of alts) r.forEach((c, i) => { if (c === t) best = Math.max(best, 8 - i); else if (c.startsWith(t)) best = Math.max(best, 4 - i); else if (i < 3 && c.includes(t)) best = Math.max(best, 0); });
      score += best; return best >= 0;
    });
    if (all) hits.push([score, r]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  const list = hits.slice(0, 30).map(([, [s, d, p, z]]) => ({
    html: `${esc(s)}<small>${p === BKK ? `เขต${esc(d)} ${p}` : `อ. ${esc(d)} จ. ${esc(p)}`} ${z}</small>`,
    pick: () => {
      setValue(k + '-search', '');
      [['sub', s], ['dist', d], ['prov', p], ['zip', z]].forEach(([part, v]) => { setValue(`${k}-${part}`, v); paint(`${k}-${part}`, ''); });
      toast(`เติม ${s} ${d} ${p} ${z} แล้ว`, false); // ช่องด้านล่างแสดงผลให้เห็นอยู่แล้ว ประกาศให้โปรแกรมอ่านหน้าจอเท่านั้น
    } }));
  if (hits.length > 30) list.push({ note: `พบ ${hits.length.toLocaleString('en')} รายการ พิมพ์เพิ่มเพื่อให้แคบลง` });
  if (!hits.length) list.push({ note: 'ไม่พบพื้นที่นี้ ลองสะกดใหม่ หรือกรอกช่องด้านล่างเอง' });
  return list;
}
let open = null; // { el, list, items, at }
function setValue(k, v) { data[k] = v; const el = document.getElementById(k); if (el) el.value = v; }
function closeList() {
  if (!open) return;
  open.list.hidden = true; open.list.innerHTML = '';
  open.el.setAttribute('aria-expanded', 'false'); open.el.removeAttribute('aria-activedescendant');
  open = null;
}
function suggest(el) {
  closeList();
  const items = el.id === 'email' ? emailOptions(el.value) : addressOptions(el.id.replace('-search', ''), el.value);
  if (!items.length) return;
  const list = document.getElementById(el.id + '-list');
  list.innerHTML = items.map((it, i) => it.note ? `<li class="note" role="presentation">${it.note}</li>` : `<li role="option" id="${el.id}-o${i}" data-i="${i}" aria-selected="false">${it.html}</li>`).join('');
  list.hidden = false; list.scrollTop = 0;
  el.setAttribute('aria-expanded', 'true');
  open = { el, list, items: items.filter(i => i.pick), at: -1 };
}
function move(step) {
  const n = open.items.length; if (!n) return;
  open.at = open.at < 0 ? (step > 0 ? 0 : n - 1) : (open.at + step + n) % n;
  open.list.querySelectorAll('[role=option]').forEach((li, i) => { li.setAttribute('aria-selected', i === open.at); if (i === open.at) li.scrollIntoView({ block: 'nearest' }); });
  open.el.setAttribute('aria-activedescendant', `${open.el.id}-o${open.at}`);
}
function choose(i) {
  const { el, items } = open;
  closeList(); items[i].pick();
  if (el.id === 'email') paint('email', allUnits.email());
}

/* ---------- events ---------- */
const form = $('#form');
const unitOf = el => el.closest('[data-unit]')?.dataset.unit;

form.addEventListener('input', e => {
  const el = e.target, k = el.dataset.key;
  if (!k || el.type === 'radio') return;
  if (el.dataset.digits) { const v = digits(el.value).slice(0, +el.dataset.digits); if (v !== el.value) el.value = v; }
  $('#live').classList.remove('show');
  data[k] = el.value;
  if (el.tagName === 'SELECT') el.classList.toggle('empty', !el.value);
  const id = unitOf(el);
  if (id) paint(id, '');
  if (el.getAttribute('role') === 'combobox') suggest(el);
});
form.addEventListener('change', e => {
  const el = e.target, k = el.dataset.key;
  if (el.id === 'scan-file' && el.files[0]) return startScan(el.files[0]);
  if (!k) return;
  data[k] = el.value;
  if (k === 'brand') { delete data.model; delete data.capacity; }
  if (k === 'model') delete data.capacity;
  if (['brand', 'model', 'capacity'].includes(k)) {
    const id = document.activeElement.id;
    form.querySelector('.step-card').innerHTML = sections[0].fields.map(renderField).join('');
    document.getElementById(id)?.focus({ preventScroll: true });
  } else if (el.type === 'radio') paint(k, '');
});
form.addEventListener('focusin', e => { if (e.target.getAttribute('role') === 'combobox' && e.target.value) suggest(e.target); });
form.addEventListener('focusout', e => {
  const el = e.target, box = el.closest('[data-unit]');
  if (open && open.el === el) closeList();
  if (!box || box.contains(e.relatedTarget) || !el.dataset.key) return;
  // แตะช่องว่างแล้วผ่านไปไม่ต้องเตือน เตือนเมื่อกรอกแล้วยังไม่ถูก ช่องว่างจะถูกตรวจตอนกดถัดไป
  const touched = [...box.querySelectorAll('.in')].some(i => i.value);
  if (!touched) return;
  const id = box.dataset.unit, msg = allUnits[id]();
  if (id === 'income' && !msg) setValue('income', formatMoney(val('income')));
  paint(id, msg);
});
form.addEventListener('keydown', e => {
  if (!open || open.el !== e.target) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'Enter' && open.at >= 0) { e.preventDefault(); choose(open.at); }
  else if (e.key === 'Escape') closeList();
});
form.addEventListener('mousedown', e => { if (e.target.closest('.list')) e.preventDefault(); });
form.addEventListener('submit', e => { e.preventDefault(); closeList(); if (checkStep()) show(reachedReview ? REVIEW : current + 1); });

document.addEventListener('click', e => {
  const li = e.target.closest('[role=option]');
  if (li && open) return choose(+li.dataset.i);
  if (e.target.closest('#scan-btn')) { if (scan && !scan.note) { dropScan(); renderScan(); $('#scan-btn').focus({ preventScroll: true }); } else $('#scan-file').click(); return; }
  const go = e.target.closest('[data-goto]');
  if (go && +go.dataset.goto !== current) return show(+go.dataset.goto);
  if (e.target.closest('[data-back], #review-back')) show(current - 1);
});
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn:enabled');
  if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'ripple'; s.style.left = `${e.clientX - r.left}px`; s.style.top = `${e.clientY - r.top}px`;
  b.append(s); setTimeout(() => s.remove(), 520);
});
window.addEventListener('popstate', e => show(e.state?.step ?? 0, false));
window.addEventListener('beforeunload', e => { if (Object.values(data).some(Boolean)) e.preventDefault(); });

$('#consent-terms').addEventListener('change', updateSend);
$('#consent-personal').addEventListener('change', updateSend);
$('#copy').addEventListener('click', async () => {
  if (!canSend()) return;
  const text = textMessage();
  try {
    await navigator.clipboard.writeText(text);
    if (!canSend()) return;
    $('#copy').textContent = '✓ คัดลอกแล้ว';
    toast('คัดลอกข้อความแล้ว เปิด LINE แล้ววางในแชทของร้าน');
    setTimeout(() => { $('#copy').textContent = 'คัดลอกข้อความ'; }, 2500);
  } catch {
    if (!canSend()) return;
    $('#manual').hidden = false;
    const t = $('#manual-text'); t.value = text; t.focus(); t.select();
  }
});
$('#open-line').addEventListener('click', () => {
  if (!canSend()) return;
  const text = textMessage();
  navigator.clipboard?.writeText(text).catch(() => {}); // สำรองไว้วางเอง หาก LINE ไม่เติมข้อความให้
  window.open(LINE_SHARE_URL + encodeURIComponent(text), '_blank', 'noopener');
});
if (navigator.share) {
  $('#share').hidden = false;
  $('#share').addEventListener('click', async () => {
    if (!canSend()) return;
    try { await navigator.share({ text: textMessage() }); }
    catch (err) { if (err.name !== 'AbortError') toast('แชร์ไม่ได้ในเบราว์เซอร์นี้ กรุณาใช้ปุ่มคัดลอกข้อความ'); }
  });
}

/* ล้างข้อมูล: กดค้าง 1 วินาที (เมาส์ นิ้ว หรือ Space/Enter) */
const clearBtn = $('#clear');
let holdTimer;
function clearAll() {
  stopHold(); data = {}; reachedReview = false; $('#manual-text').value = '';
  show(0); toast('ล้างข้อมูลทั้งหมดแล้ว');
}
function startHold() { if (holdTimer) return; clearBtn.classList.add('on'); holdTimer = setTimeout(clearAll, 1000); }
function stopHold() { clearTimeout(holdTimer); holdTimer = null; clearBtn.classList.remove('on'); }
let lastInput = 0;
clearBtn.addEventListener('pointerdown', () => { lastInput = Date.now(); startHold(); });
['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(t => clearBtn.addEventListener(t, stopHold));
clearBtn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); lastInput = Date.now(); if (!e.repeat) startHold(); } });
clearBtn.addEventListener('keyup', stopHold);
clearBtn.addEventListener('contextmenu', e => e.preventDefault());
// โปรแกรมอ่านหน้าจอส่งเฉพาะ click จึงถามยืนยันแทนการกดค้าง
clearBtn.addEventListener('click', () => { if (Date.now() - lastInput > 3000 && confirm('ล้างข้อมูลทั้งหมดที่กรอกไว้?')) clearAll(); });

let toastTimer;
function toast(msg, visible = true) {
  const t = $('#live'); t.textContent = msg; t.classList.toggle('show', visible);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

history.replaceState({ step: 0 }, '');
show(0, false, false);
