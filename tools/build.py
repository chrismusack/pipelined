"""Build dist/pipelined.html from the parts listed in src/manifest.txt (joined with newlines)."""
import os, sys, hashlib
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
parts = [p.strip() for p in open(os.path.join(root, 'src/manifest.txt')) if p.strip()]
html = '\n'.join(open(os.path.join(root, 'src', p), encoding='utf-8').read() for p in parts)
os.makedirs(os.path.join(root, 'dist'), exist_ok=True)
out = os.path.join(root, 'dist', 'pipelined.html')
open(out, 'w', encoding='utf-8').write(html)
print('built', out, len(html.encode()), 'bytes, sha256', hashlib.sha256(html.encode()).hexdigest()[:12])
