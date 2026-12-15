# Packs the built /tv page (dist/, after `npm run build`) into a self-contained folder with
# relative paths, for static hosting under any path (e.g. GitHub Pages: renee-du/play/tv/).
#   python3 scripts/pack.py <out-dir>   (npm run build does this, into ../tv)
import os, re, shutil, sys

DIST, OUT = 'dist', sys.argv[1]
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(f'{OUT}/_astro')

html = open(f'{DIST}/index.html').read()
need, seen = re.findall(r'/_astro/([\w.\-]+)', html), set()
while need:                                   # every chunk, stylesheet and font the page pulls in
    f = need.pop()
    if f in seen: continue
    seen.add(f)
    src = f'{DIST}/_astro/{f}'
    if f.endswith(('.js', '.css')):
        text = open(src).read()
        need += re.findall(r'["\'(/]\.?/?(?:_astro/)?([\w.\-]+\.(?:js|css|woff2?|ttf|webp|png))', text)
        need = [n for n in need if os.path.exists(f'{DIST}/_astro/{n}')]
        if f.endswith('.css'):
            text = text.replace('/_astro/', './').replace('/tv/', '../')
        else:
            # strings these resolve against the page: assets beside it, chunks in ./_astro/
            text = text.replace('"/_astro/', '"./_astro/').replace("'/_astro/", "'./_astro/")
            text = text.replace('"/tv/', '"./').replace('`/tv/', '`./').replace("'/tv/", "'./")
            text = text.replace('"/fonts/', '"./fonts/').replace("'/fonts/", "'./fonts/").replace('`/fonts/', '`./fonts/')
        open(f'{OUT}/_astro/{f}', 'w').write(text)
    else:
        shutil.copy(src, f'{OUT}/_astro/{f}')

html = html.replace('/_astro/', './_astro/').replace('"/tv/', '"./').replace('(/tv/', '(./')
html = re.sub(r'<link rel="icon"[^>]*>', '', html)
open(f'{OUT}/index.html', 'w').write(html)
for f in os.listdir('public/tv'): shutil.copy(f'public/tv/{f}', f'{OUT}/{f}')
os.makedirs(f'{OUT}/fonts'); shutil.copy('public/fonts/kristi.woff2', f'{OUT}/fonts/kristi.woff2')
print(len(seen), 'files from _astro;', sum(os.path.getsize(os.path.join(d, x)) for d, _, fs in os.walk(OUT) for x in fs) // 1024, 'KB')
