"""Pre-publish checks. Usage: python3 tools/release.py "10.2"
Builds dist/pipelined.html, confirms APP_VERSION matches, runs every test, and stamps the release.
Publishing itself happens through the claude-artifacts tools (see CLAUDE.md > Release)."""
import re, subprocess, sys, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
want = sys.argv[1] if len(sys.argv) > 1 else sys.exit('give the version, e.g. 10.2')
subprocess.run([sys.executable, 'tools/build.py'], check=True)
html = open('dist/pipelined.html', encoding='utf-8').read()
m = re.search(r"APP_VERSION = 'Version ([0-9.]+)", html)
if not m or m.group(1) != want: sys.exit('APP_VERSION is %s, expected %s' % (m and m.group(1), want))
if subprocess.run(['bash', 'tools/test.sh']).returncode: sys.exit('Tests failed: do not publish.')
print('Release %s is ready to publish: dist/pipelined.html' % want)
