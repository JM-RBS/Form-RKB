// ดึงหน้าแบบฟอร์มจาก GitHub มาแสดงเท่านั้น ไม่รับ ไม่บันทึก และไม่ส่งข้อมูลลูกค้า
// repo ต้องเป็น Public
const HTML_URL = 'https://raw.githubusercontent.com/JM-RBS/Form-RKB/main/gas/index.html';

function doGet() {
  let html;
  try {
    html = UrlFetchApp.fetch(HTML_URL).getContentText('UTF-8');
  } catch (err) {
    console.error(err);
    html = '<p style="font:18px sans-serif;padding:24px">เปิดแบบฟอร์มไม่ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง หรือติดต่อพนักงานร้าน</p>';
  }
  return HtmlService.createHtmlOutput(html)
    .setTitle('แบบฟอร์มสมัครสินเชื่อ Rocket Boost | Jaymart สุรินทร์')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
