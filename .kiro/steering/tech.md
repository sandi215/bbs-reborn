# Tech Steering — BBS Reborn

## Stack
- Static web app: plain HTML + CSS + vanilla JavaScript (ES modules). No
  build step, no framework, no bundler. It must run from any static host.
- Persistence: `localStorage` under key `bbs-reborn-v1`. All state changes go
  through `js/store.js` so the format stays versioned and migratable.
- No network calls at runtime. No analytics, no fonts, no CDNs. The app works
  offline once loaded.

## Rules
- Every feature in the UI must have a real implementation behind it. If it
  cannot be implemented honestly without a server, cut it — do not fake it.
- Keep modules small and single-purpose: `store.js` (persistence),
  `boards.js` (seed archive), `moderators.js` (on-device agents),
  `echomail.js` (packet export/import), `modem.js` (boot + sound),
  `app.js` (rendering + events).
- All user text is escaped before rendering (no `innerHTML` with user input).
- Node 20+ for tests. Tests run with `node --test` and `fast-check` for
  property tests. `npm test` must pass before any commit.
- Never commit secrets, tokens, or credentials. The repo is public.

## Kiro usage
- Spec-driven: requirements → design → tasks in
  `.kiro/specs/bbs-reborn/`, tasks checked off as they land.
- Steering files in `.kiro/steering/` are the source of truth for product,
  tech, and structure decisions.
- Hooks in `.kiro/hooks/` enforce syntax checks on save and run tests on stop.
- Custom agents in `.kiro/agents/` specialise in retro UI and moderation.
- MCP: filesystem + fetch servers configured in `.kiro/settings/mcp.json`.
