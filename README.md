# Form-RKB

แบบฟอร์มเตรียมสมัครสินเชื่อ Rocket Boost (Jaymart MOBILE สาขาโรบินสันสุรินทร์)

ต้นแบบ static HTML/CSS/JS ไม่มี backend ใช้ข้อมูลสมมติเท่านั้นจนกว่าบริษัทจะอนุมัติ

เว็บ: https://jm-rbs.github.io/Form-RKB/ (GitHub Pages อัปเดตเองเมื่อ push ขึ้น `main`)

## ลง Google Apps Script (GAS)

HTML อยู่บน GitHub ส่วน GAS มีแค่ `Code.gs` ซึ่งดึง `gas/index.html` จากสาขา `main` มาแสดง repo จึงต้องเป็น Public

1. เปิด https://script.google.com กด "โครงการใหม่" แล้วตั้งชื่อ `Form-RKB`
2. วางเนื้อหา `gas/Code.gs` ทับในไฟล์ `Code.gs` แล้วบันทึก
3. เลือกฟังก์ชัน `doGet` กด "เรียกใช้" แล้วอนุญาตสิทธิ์เชื่อมต่อบริการภายนอก
4. กด "ทำให้ใช้งานได้" > "การทำให้ใช้งานได้รายการใหม่" > ประเภท "เว็บแอป"
5. เรียกใช้ในฐานะ "ฉัน" เลือกผู้มีสิทธิ์เข้าถึง แล้วกด "ทำให้ใช้งานได้" จะได้ลิงก์ที่ลงท้ายด้วย `/exec`

แก้หน้าเว็บครั้งต่อไป: แก้ใน `dist/` รัน `python3 build-preview.py` แล้ว push ขึ้น `main` ไม่ต้องแตะ GAS (อาจรอไม่กี่นาทีเพราะ GitHub มีแคช)

## ไฟล์

- `dist/` ซอร์สหลัก แก้ที่นี่
- `dist/idcard.js` อ่านบัตรประชาชนในเครื่องลูกค้า ใช้ tesseract.js 7.0.0, tesseract.js-core 7.0.0 (Apache-2.0) และ @tesseract.js-data/tha กับ eng 1.0.0 (MIT) ใน `dist/ocr/`
- `tests/card-sample.jpg`, `tests/card-hard.jpg` บัตรจำลอง ข้อมูลสมมติ ห้ามใส่รูปบัตรจริงใน repo
- `gas/` ไฟล์สำหรับ GAS โดย `index.html` สร้างจาก `dist/` ห้ามแก้ตรง ๆ
- `python3 build-preview.py` สร้าง `gas/index.html` และ `preview.html` ใหม่
- `node tests/e2e.js` ทดสอบ (ต้องมี Playwright) ใส่ `W=375` เพื่อรันขนาดเดียว

## จุดแก้ที่ใช้บ่อย

- `dist/product-data.js` รุ่นและความจุ
- `dist/app.js` `LINE_SHARE_URL` ปุ่ม "ส่งเข้า LINE" เปิดหน้าเลือกกลุ่ม/แชทพร้อมข้อความ หากมี LINE OA ที่ยืนยันแล้ว เปลี่ยนเป็น `https://line.me/R/oaMessage/<LINE ID>/?` เพื่อเข้าแชทร้านโดยตรง
- `dist/index.html` แถบเตือน "เว็บต้นแบบ" (`.proto`) เอาออกเมื่อได้รับอนุมัติให้เปิดจริง
