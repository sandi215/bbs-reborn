# BBS Reborn — a 1980s Bulletin Board System, revived

> Built for **Kiroween 2026** (Devpost) — category: **Resurrection**.
> Deadline: 4 Dec 2026, 14:00 PT (5 Dec 2026, 05:00 WIB).

This board first went live in 1989 on a 2400 baud modem in a garage. It went
dark in 1994. Today it is back — as a static web app that runs entirely in
your browser. One visitor = one node. No accounts, no server, no tracking.
Your board lives on your machine; you can carry it to another node as an
echomail packet, exactly like BBSes networked in 1989.

**Live demo:** https://sandi215.github.io/bbs-reborn/ *(after Pages is enabled)*

## What it does

- **Six echoes (boards):** GENERAL, RETRO, AGENTS, MODEM, MARKET, SYSOP —
  with a seeded archive of real message history from 1989–1994, plus the
  2026 revival. Archive messages are labelled as archive, never presented
  as live users.
- **Post, reply, quote:** create threads and replies; everything persists
  in `localStorage` across reloads.
- **On-device moderator agents** (no cloud, no API keys):
  - **SYSOP-9000** screens every post for spam links, caps floods, repeated
    text, profanity, and duplicates. Flagged posts are *held with a visible
    reason*, never silently deleted; the author can edit and resubmit. Every
    decision goes in a public mod log.
  - **ARCHIVIST** summarises any thread (extractive) and writes the daily
    digest.
  - **NETRUNNER** validates echomail packets on import (schema + SHA-256
    checksum) and reports what was accepted, rejected, and why.
- **Echomail packets:** export any board as a `.bbs` JSON packet and import
  packets from other nodes. Duplicates are skipped; invalid packets are
  rejected with a reason. Export → import round-trips losslessly.
- **Retro experience:** modem dial-up boot sequence (synthesised WebAudio
  handshake, no audio files), ASCII banner, CRT scanlines, three phosphor
  themes (amber / green / white), keyboard navigation (`j`/`k`/`Enter`/`n`/`?`).

## What it does NOT do

- No simulated users and no fake live activity. The archive is history;
  new posts are yours.
- No cloud AI. The moderators are documented on-device heuristics — honest
  about what they are.
- No network calls at runtime. The app works offline once loaded.

## Run it

```sh
# any static server, e.g.
python3 -m http.server 8000
# open http://localhost:8000
```

Tests (property-based, `fast-check`):

```sh
npm install
npm test
```

## How it was built with Kiro

- **Spec-driven development:** requirements, design, and a task list live in
  `.kiro/specs/bbs-reborn/`. The build followed the task list.
- **Steering docs** in `.kiro/steering/` hold the product, tech, and
  structure decisions.
- **Hooks** in `.kiro/hooks/`: syntax-check JS on save, run `npm test` when
  the agent stops.
- **Custom agents** in `.kiro/agents/` (created with `kiro-cli agent
  create`): a retro-UI specialist and a moderation tuner.
- **MCP:** filesystem + fetch servers in `.kiro/settings/mcp.json`.
- **Property-based testing:** `fast-check` caught a real bug during the
  build — packet dedup expectations in the first test run were wrong, and
  the failing property forced the correct merge semantics.
- The Kiro CLI (`kiro-cli 3.7.0`) was used for spec review and for
  implementing the moderation and echomail modules via non-interactive chat
  sessions (`kiro-cli chat --no-interactive`); the UI, seed archive, and
  tests were written by hand against the spec.

## License

MIT — see `LICENSE`.
