// รัน: node tests/e2e.js   (ต้องมี playwright) ใช้ข้อมูลสมมติทั้งหมด
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '../dist'), shots = process.env.SHOTS;
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'text/plain' }); r.end(b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/`, br = await chromium.launch();
  const sizes = [[320, 640], [375, 812], [430, 932], [768, 1024], [1280, 800]].filter(s => !process.env.W || s[0] === +process.env.W); // W=375 รันขนาดเดียว
  for (const [w, h] of sizes) {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 800, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(), errs = [], ext = [];
    p.on('console', m => m.type() === 'error' && !/^(Warning: Parameter not found|Estimating resolution)/.test(m.text()) /* คำเตือนของ Tesseract เอง */ && errs.push(m.text())); p.on('pageerror', e => errs.push(String(e)));
    p.on('request', q => !q.url().replace(/^blob:/, '').startsWith(url) && !q.url().startsWith('data:') && ext.push(q.url()));
    await p.goto(url); await p.evaluate(() => document.fonts.ready);
    const shot = async (n, full = true) => {
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `overflow ${n} @${w}`);
      if (shots) { await p.waitForTimeout(350); await p.screenshot({ path: `${shots}/${w}-${n}.png`, fullPage: full }); }
    };
    const next = () => p.click('#form button[type=submit]');
    const err = id => p.textContent(`#${id}-err`);
    const pick = t => p.locator('.chip', { hasText: new RegExp(`^${t}$`) }).click();
    await shot('1-empty');
    await next(); assert(await err('brand')); assert(await err('model')); assert(await err('capacity'));
    await shot('1-errors');
    await pick('INFINIX'); await p.selectOption('#model', 'Infinix Smart 20 + Booster Magnetic Stand Mini'); await pick('4/128GB');
    assert(!(await p.textContent('body')).includes('Rocket Plus+')); assert.equal((await p.textContent('h1')).trim(), 'แบบฟอร์มสมัครสินเชื่อ Rocket Boost'); assert.equal(await p.locator('img').count(), 0);
    await shot('1-filled');
    await pick('APPLE'); assert.equal(await p.inputValue('#model'), ''); assert.equal(await p.locator('input[name=capacity]').count(), 0);
    assert.equal(await p.locator('#model option').count(), 14);
    await p.selectOption('#model', 'iPhone 18 Pro'); await pick('256GB');
    assert(!(await p.textContent('#form')).includes('รายการสินเชื่อ'));
    await next();
    // ขั้น 2
    await next(); assert.equal(await p.locator('.err:not(:empty)').count(), 14); await shot('2-errors');
    // อ่านบัตรจำลอง: รูปเสีย ยกเลิกกลางทาง แล้วอ่านจริง
    await p.setInputFiles('#scan-file', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('ไม่ใช่รูป') }); await p.waitForSelector('.scan-note.bad');
    await p.setInputFiles('#scan-file', path.join(__dirname, 'card-sample.jpg')); await p.click('#scan-btn'); assert.equal(await p.locator('#scan img').count(), 0); assert.equal(await p.inputValue('#idcard'), '');
    // ภาพมืด เอียง มีลายพื้นหลัง: เคยอ่านเลขบัตรและชื่อไม่ได้
    await p.setInputFiles('#scan-file', path.join(__dirname, 'card-hard.jpg')); await p.waitForSelector('.scan-note', { timeout: 60000 }); assert.equal(await p.inputValue('#idcard'), '3570600129870'); assert.equal(await p.inputValue('#fullname'), 'กุลธิดา อินทร์แก้ว');
    await p.setInputFiles('#scan-file', path.join(__dirname, 'card-sample.jpg')); await shot('2-reading', false); await p.waitForSelector('.scan-note', { timeout: 60000 });
    assert.deepEqual(await p.evaluate(() => ['prefix', 'idcard', 'dob-d', 'dob-y', 'home-detail', 'home-sub', 'home-dist', 'home-prov', 'home-zip'].map(k => data[k])), ['นาง', '5340700011127', '17', '2520', '256 หมู่ที่ 12', 'ขามใหญ่', 'เมืองอุบลราชธานี', 'อุบลราชธานี', '34000']);
    assert.equal(await p.inputValue('#fullname'), 'กัลยาณี ศรีสุวรรณ์'); assert.equal(await p.inputValue('#dob-m'), '9'); await shot('2-scanned');
    await pick('นางสาว'); await p.fill('#fullname', 'ทดสอบ ระบบ');
    await p.fill('#idcard', '12345'); await p.press('#idcard', 'Tab'); assert(await err('idcard'));
    await p.fill('#idcard', '1-2345-67890-๑๒-3'); assert.equal(await p.inputValue('#idcard'), '1234567890123');
    for (const [d, m, y, bad] of [['31', '2', '2533', 1], ['29', '2', '2535', 0], ['29', '2', '2534', 1], ['1', '1', '1990', 1], ['1', '1', '2600', 1], ['5', '3', '2533', 0]]) {
      await p.selectOption('#dob-d', d); await p.selectOption('#dob-m', m); await p.fill('#dob-y', y); await p.press('#dob-y', 'Tab');
      assert.equal(!!(await err('dob')), !!bad, `dob ${d}/${m}/${y}`);
    }
    await p.fill('#phone', '081-234-5678'); assert.equal(await p.inputValue('#phone'), '0812345678');
    await p.fill('#email', 'test'); assert.equal(await p.locator('#email-list [role=option]').count(), 6);
    await p.fill('#email', 'test@h'); assert.equal(await p.locator('#email-list [role=option]').count(), 1);
    await p.fill('#email', 'test@'); await p.locator('#email').scrollIntoViewIfNeeded(); await shot('2-email', false);
    await p.press('#email', 'ArrowDown'); await p.press('#email', 'Enter'); assert.equal(await p.inputValue('#email'), 'test@gmail.com');
    await pick('โสด');
    await p.fill('#home-detail', '99/9 หมู่ 1\nถนนทดสอบ');
    await p.fill('#home-search', 'ในเมือง สุรินทร์'); const a = await p.textContent('#home-search-list li >> nth=0'); assert(a.includes('สุรินทร์') && a.includes('32000'), a);
    await p.locator('#home-search').scrollIntoViewIfNeeded(); await shot('3-search', false);
    await p.click('#home-search-list li >> nth=0'); assert.equal(await p.inputValue('#home-zip'), '32000');
    await pick('บ้านตัวเอง'); await p.fill('#stay-y', '0'); await next(); assert(await err('stay')); await p.selectOption('#stay-m', '6');
    await shot('2-filled'); await next(); await p.waitForSelector('#occupation'); await p.goBack(); assert.equal(await p.inputValue('#fullname'), 'ทดสอบ ระบบ'); assert.equal(await p.inputValue('#stay-y'), '0'); assert.equal(await p.locator('#scan img').count(), 0); await next();
    // ขั้น 3
    await p.selectOption('#occupation', 'VIP'); await p.selectOption('#position', 'ระดับหัวหน้างาน'); await p.fill('#company', 'บริษัท <b>ทดสอบ</b> จำกัด');
    await p.fill('#work-detail', '1/1'); await p.fill('#work-search', 'ไม่มีจริงแน่'); assert((await p.textContent('#work-search-list')).includes('ไม่พบ'));
    await p.fill('#work-search', '10330 ลุมพินี'); await p.click('#work-search-list li >> nth=0');
    await p.fill('#tenure-y', '3'); await p.selectOption('#tenure-m', '0');
    for (const v of ['abc', '1,5000', '100.555', '0']) { await p.fill('#income', v); await p.press('#income', 'Tab'); assert(await err('income'), v); }
    await p.fill('#income', '25000.50'); await p.press('#income', 'Tab'); assert.equal(await p.inputValue('#income'), '25,000.50');
    await shot('4-filled'); await next();
    // ตรวจสอบ
    assert.equal(await p.locator('#summary dt').count(), 18); assert((await p.textContent('#summary')).includes('<b>ทดสอบ</b>'));
    await shot('5-locked');
    const dis = () => p.evaluate(() => ['copy', 'open-line', 'share'].map(i => document.getElementById(i).disabled).join());
    const T = '#consent-terms', C = '#consent-personal', off = 'true,true,true', on = 'false,false,false';
    assert.equal(await p.locator('.agree details[open]').count(), 0);
    assert(!(await p.isChecked(T)) && !(await p.isChecked(C)));
    assert.equal(await dis(), off); await p.check(T); assert.equal(await dis(), off); await p.check(C); assert.equal(await dis(), on); await p.uncheck(T); assert.equal(await dis(), off); await p.check(T);
    // แก้ไขแล้วกลับมาต้องติ๊กใหม่
    await p.click('.edit >> nth=1'); await p.fill('#fullname', 'ทดสอบ แก้ไข'); await next(); assert.equal(await dis(), off); assert(!(await p.isChecked(T)));
    await p.check(T); await p.check(C); await p.click('.agree summary >> nth=1');
    await p.click('#copy'); const msg = await p.evaluate(() => navigator.clipboard.readText());
    await shot('5-ready');
    if (w === 375) console.log(msg);
    assert(!msg.includes('OTP')); assert(!/ยินยอม|ยอมรับ|หมายเหตุ/.test(msg)); assert(msg.endsWith('18. รายได้ต่อเดือน (บาท) : 25,000.50')); assert(msg.includes('4. ชื่อ-นามสกุล : ทดสอบ แก้ไข')); assert(msg.includes('แขวงลุมพินี เขตปทุมวัน กรุงเทพมหานคร 10330'));
    assert.deepEqual([...msg.matchAll(/^(\d+)\. /gm)].map(m => +m[1]), Array.from({ length: 18 }, (_, i) => i + 1));
    // clipboard ใช้ไม่ได้ ต้องมีกล่องข้อความสำรอง
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('x')); }); await p.click('#copy');
    assert.equal(await p.inputValue('#manual-text'), msg); await shot('5-fallback', false);
    await ctx.route('https://line.me/**', r => r.fulfill({ body: 'line' }));
    const [pop] = await Promise.all([ctx.waitForEvent('page'), p.click('#open-line')]); await pop.waitForLoadState(); const u = new URL(pop.url()); assert.equal(u.origin + u.pathname, 'https://line.me/R/share'); assert.equal(u.searchParams.get('text'), msg); if (w === 375) console.log('URL length', pop.url().length); await pop.close();
    assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
    // ล้างข้อมูล: แตะสั้นไม่ล้าง กดค้างล้าง
    await p.focus('#clear'); await p.keyboard.down('Enter'); await p.waitForTimeout(200); await p.keyboard.up('Enter'); assert(await p.isVisible('#review'));
    await p.keyboard.down('Enter'); await p.waitForTimeout(1200); await p.keyboard.up('Enter'); assert.equal(await p.locator('#form input:checked').count(), 0); assert(await p.isVisible('#form'));
    assert.equal(await p.inputValue('#manual-text'), '');
    assert.deepEqual(errs, []); assert.deepEqual(ext, []);
    console.log(`PASS ${w}x${h}`); await ctx.close();
  }
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
