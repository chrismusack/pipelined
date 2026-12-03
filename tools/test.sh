#!/usr/bin/env bash
# Build, make fixtures, run every test. Exit non-zero on any failure.
set -u
cd "$(dirname "$0")/.."
python3 tools/build.py >/dev/null && python3 tests/fixtures.py >/dev/null || exit 1
fail=0
for t in t1 t2 t3 t4 t5 v102 v103 draft-delete ops-pdf phone-controls visit-route-line phone-overflow; do
  out=$(timeout 900 node tests/$t.js 2>&1); p=$(echo "$out" | grep -c '^PASS\|^ok \|^no errors'); f=$(echo "$out" | grep -c '^FAIL\|Error:\|TOTAL FAILS [1-9]')
  printf '%-18s pass %-4s fail %s\n' "$t" "$p" "$f"; [ "$f" -gt 0 ] && { echo "$out" | grep 'FAIL\|Error' | head -5; fail=1; }
done
exit $fail
