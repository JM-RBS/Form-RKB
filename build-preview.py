# รวม dist/ เป็นไฟล์เดียว: preview.html ไว้เปิดดู และ gas/index.html สำหรับ Google Apps Script
import base64, re, pathlib
d = pathlib.Path(__file__).parent / 'dist'
uri = lambda f, m: f"data:{m};base64," + base64.b64encode((d / f).read_bytes()).decode()
css = (d / 'style.css').read_text('utf8')
css = re.sub(r'url\((fonts/[^)]+)\)', lambda m: f"url({uri(m[1], 'font/woff2')})", css).replace('url("arrow.svg")', f"url({uri('arrow.svg', 'image/svg+xml')})")
h = (d / 'index.html').read_text('utf8')
h = h.replace("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:")
h = h.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>').replace('"icon.svg"', f'"{uri("icon.svg", "image/svg+xml")}"')
js = ''.join(f"<script>{(d / f).read_text('utf8')}</script>\n" for f in ('product-data.js', 'address-data.js', 'app.js'))
h = re.sub(r'<script src=.*?</script>\n', '', h).replace('</body>', js + '</body>')
(d.parent / 'preview.html').write_text(h, 'utf8')
# GAS ครอบหน้าเว็บด้วย iframe และสคริปต์ของ Google เอง CSP ของเราอาจบล็อกสคริปต์นั้น จึงเอาออกเฉพาะไฟล์นี้
h = re.sub(r'<meta http-equiv="Content-Security-Policy".*?>\n', '', h)
(d.parent / 'gas/index.html').write_text(h, 'utf8')
