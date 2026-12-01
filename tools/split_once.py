# One-time: split the single-file app into source parts (kept for history).
import re, sys
L = open(sys.argv[1], encoding='utf-8').read().split('\n')
def seg(a, b): return '\n'.join(L[a-1:b])   # 1-based inclusive
parts = []
def put(path, a, b): open('src/'+path, 'w', encoding='utf-8').write(seg(a, b)); parts.append(path)
put('shell/01-head.html', 1, 7)
put('css/base.css', 8, 904)
put('css/phone.css', 905, 1066)
put('shell/02-body.html', 1067, 1085)
marks = [i for i in range(1086, 3691) if L[i-1].startswith('// ---------- ')]
starts = [1086] + marks
names = {}
for k, s in enumerate(starts):
    e = (starts[k+1] - 1) if k + 1 < len(starts) else 3690
    title = L[s-1][14:].split(' ----------')[0] if s in marks else 'start'
    slug = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')[:30] or 'part'
    if s == 2891:   # v10 module: split the ZIP table out
        put('js/%02d-%s.js' % (len(parts), 'v10-header'), s, s)
        put('js/%02d-%s.js' % (len(parts), 'zip-table'), s+1, s+1)
        put('js/%02d-%s.js' % (len(parts), 'v10-routes-cards'), s+2, e)
    else:
        put('js/%02d-%s.js' % (len(parts), slug), s, e)
put('shell/03-end.html', 3691, len(L))
open('src/manifest.txt', 'w').write('\n'.join(parts) + '\n')
print(len(parts), 'parts')
