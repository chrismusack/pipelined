"""Build test pages from dist/pipelined.html: each embeds a dataset and a mock of the Claude runtime.
out/today.html, out/loaded.html  -> clock fixed at 2026-11-15 10:00 CT (regression tests t1-t5)
out/now-today.html               -> real clock (phone layout and route-line tests)"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '..', 'dist', 'pipelined.html'), encoding='utf-8').read()
mock = open(os.path.join(here, 'mock.js')).read()
clock = open(os.path.join(here, 'clock.js')).read()
os.makedirs(os.path.join(here, 'out'), exist_ok=True)
def make(name, data, fixed):
    inj = '<script>window.__DATA__=' + json.dumps(data) + ';</script><script>' + (clock + '\n' if fixed else '') + mock + '</script>'
    i = src.rfind('<script>')
    open(os.path.join(here, 'out', name), 'w', encoding='utf-8').write(src[:i] + inj + src[i:])
for n in ('today', 'loaded'):
    make(n + '.html', json.load(open(os.path.join(here, 'data', 'test-' + n + '.json'))), True)
live = os.path.join(here, 'data', 'live.json')   # optional, never committed: a copy of the latest backup
if os.path.exists(live): make('live.html', json.load(open(live)), True)
make('now-today.html', json.load(open(os.path.join(here, 'data', 'test-today.json'))), False)
print('fixtures built')
