// แสดงหน้าแบบฟอร์มเท่านั้น ไม่รับ ไม่บันทึก และไม่ส่งข้อมูลลูกค้า
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('แบบฟอร์มสมัครสินเชื่อ Rocket Boost | Jaymart สุรินทร์')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
