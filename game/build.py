"""Build the single-file game: python3 build.py -> dist/primate-suspect.html (assets + every script inlined)."""
import re
from pathlib import Path
HERE = Path(__file__).resolve().parent
html = (HERE / 'index.html').read_text()
start, end = html.index('<!--SCRIPTS-->'), html.index('<!--/SCRIPTS-->') + len('<!--/SCRIPTS-->')
block = html[start:end]
srcs = re.findall(r'<script src="([^"]+)"></script>', block)
parts = []
for s in srcs:
    code = (HERE / s).read_text()
    parts.append(f'<script>\n{code}\n</script>' if not s.endswith('assets.js') else f'<script>{code}</script>')
out = html[:start] + '\n'.join(parts) + html[end:]
dist = HERE / 'dist'; dist.mkdir(exist_ok=True)
(dist / 'primate-suspect.html').write_text(out)
print('built dist/primate-suspect.html', len(out) // 1024, 'KB')
