# Wraps admin.html as a JS module for the Worker: python3 build-admin.py  ->  admin-page.js (not committed)
import json, pathlib
d = pathlib.Path(__file__).parent
(d / 'admin-page.js').write_text('export default ' + json.dumps((d / 'admin.html').read_text()) + ';\n')
