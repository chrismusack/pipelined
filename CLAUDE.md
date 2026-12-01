# Pipelined — repo rules

Pipelined is a sales CRM that runs as a private Claude artifact with its own database.
This repo holds its source. The live page is built from it.

- Live app: https://claude.ai/artifact/Sd2tLG9mFSkkiBbunwJaZM (artifact slug `cf7c6766-f016-4116-822d-a75ffe3d1620`)
- Rulebook (data model, rules, change log): the claude.ai Project doc `claude/crm-system.md`. Read it before any change. If the rulebook and this repo disagree, the rulebook wins; fix the repo.
- Backlog: OneDrive > Business Development > Pipelined Backlog > `Pipelined_Backlog.xlsx` (Items, Versions, History). Plan versions from it. If the workbook is open in Excel (AutoSave) it overwrites outside edits: ask the owner to close it, and read it back after every write. `claude/crm-backlog.md` in the Project mirrors the current plan.

## How to work
1. Read the backlog and the app's `suggestions` collection before planning a version.
2. Plan first: a short list with the reason for each item and a time estimate. Build only after the owner says go.
3. One version at a time. Keep the owner's live link, data and capabilities.

## Product rules (do not break)
- Role-based labels in the UI, never personal names. Build it so any company could use it.
- Never connect to or write to the company's systems (Outlook, ServiceTitan, Teams, SharePoint). The app copies text; the person pastes.
- No automatic actions: nothing creates a dated action the rep didn't ask for. Use a Next? placeholder instead.
- Suggestions are stored, never built from directly.
- Deletes always ask "are you sure?". Never delete CRM data without the owner's say-so for specific items.
- Phone first: on screens under 900px nothing may be wider than the screen.
- Helper text lives in (i) icons, not under fields.

## Code layout
- `src/manifest.txt` lists the parts in build order. `tools/build.py` joins them with newlines into `dist/pipelined.html` (one self-contained file).
- `src/shell/` page frame and logos, `src/css/base.css` + `src/css/phone.css`, `src/js/*.js` one file per area. All JS runs inside one IIFE (opened in `start.js`, closed in `boot.js`).
- Runtime: `window.claude.use('db')` (collections accounts, actions, deals, drafts, review, requests, reports, system, routes, runs, suggestions), `use('mcp')` for the research trigger, `use('sample')` for drafting.
- Bump `APP_VERSION` in `src/js/help.js` for every release.

## Tests
`bash tools/test.sh` builds, makes fixtures (`tests/fixtures.py`: embeds `tests/data/*.json` and `tests/mock.js`, a fake Claude runtime) and runs every Playwright test. Regression tests use a clock fixed at 2026-11-15. Put a copy of the latest backup at `tests/data/live.json` (git-ignored) to also test against real data. Every new feature gets a test; phone layout must pass `tests/phone-overflow.js` at 320–820px.

## Release (in this order)
1. Backup: fire the weekly backup scheduled task (`trig_01HdCAbj5tmiiwmAr4cSHHU9`) and confirm `claude/crm-v2-backup.json` is fresh.
2. `python3 tools/release.py <version>` must end with "ready to publish".
3. Publish `dist/pipelined.html` as `index.html` with `publish_files` to the slug above, `base_version` = current live version. Confirm the returned capabilities still list db, downloads, mcp (Claude Code Remote fire_trigger), sample, user.
4. Commit with the version in the message ("Release 10.2: …") and push `main` (`git -c push.negotiate=true push origin main`). Tag pushes are refused through the session proxy, so the commit message is the version marker.
5. Update the rulebook change log, the log-sales-call skill if logging changed, and the backlog (Done + Versions row + History).
