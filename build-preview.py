# รวม dist/ เป็นไฟล์เดียว: preview.html ไว้เปิดดู และ gas/index.html สำหรับ Google Apps Script
import base64, re, pathlib
d = pathlib.Path(__file__).parent / 'dist'
uri = lambda f, m: f"data:{m};base64," + base64.b64encode((d / f).read_bytes()).decode()
css = (d / 'style.css').read_text('utf8')
css = re.sub(r'url\((fonts/[^)]+)\)', lambda m: f"url({uri(m[1], 'font/woff2')})", css).replace('url("arrow.svg")', f"url({uri('arrow.svg', 'image/svg+xml')})")
h = (d / 'index.html').read_text('utf8')
h = h.replace("default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; connect-src 'none'", "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: https://jm-rbs.github.io; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src https://jm-rbs.github.io")
h = h.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>').replace('"icon.svg"', f'"{uri("icon.svg", "image/svg+xml")}"')
js = ''.join(f"<script>{(d / f).read_text('utf8')}</script>\n" for f in ('product-data.js', 'address-data.js', 'idcard.js', 'app.js'))
# ตัวอ่านบัตรไฟล์ใหญ่ ไฟล์เดียวจึงโหลดจาก GitHub Pages
js = js.replace("new URL('ocr/', document.baseURI).href", "'https://jm-rbs.github.io/Form-RKB/dist/ocr/'")
h = re.sub(r'<script src=.*?</script>\n', '', h).replace('</body>', js + '</body>')
(d.parent / 'preview.html').write_text(h, 'utf8')
# GAS ครอบหน้าเว็บด้วย iframe และสคริปต์ของ Google เอง CSP ของเราอาจบล็อกสคริปต์นั้น จึงเอาออกเฉพาะไฟล์นี้
h = re.sub(r'<meta http-equiv="Content-Security-Policy".*?>\n', '', h)
(d.parent / 'gas/index.html').write_text(h, 'utf8')
