# Tasks — BBS Reborn

- [x] 1. Scaffold repo: steering, spec, hooks, MCP config, LICENSE, README
- [x] 2. `js/store.js`: versioned localStorage state, seed-on-first-run, CRUD
- [x] 3. `js/boards.js`: 6 board definitions + seeded archive (~45 messages)
- [x] 4. `js/moderators.js`: SYSOP-9000 heuristics + mod log; ARCHIVIST
      extractive summariser + daily digest (PBT caught held-post leak, fixed)
- [x] 5. `js/echomail.js`: packet export/import, SHA-256 checksum, merge rules
- [x] 6. `js/modem.js`: boot sequence + WebAudio handshake tones
- [x] 7. `index.html` + `css/style.css`: CRT theme, 3 themes, layout, help
- [x] 8. `js/app.js`: hash routing, render board/thread/post, forms, keyboard
- [x] 9. Property tests (`tests/property.test.mjs`): packet round-trip,
      moderation invariants, store invariants; `npm test` green (7/7)
- [ ] 10. Kiro pass (after login): `kiro-cli chat --no-interactive` review of
      spec + implementation of tasks 4–5 via Kiro; record session notes.
      CLI 3.7.0 installed + verified 28 Nov; login device flow started,
      code waiting on Sandi (app browser, view.awsapps.com device page).
- [ ] 11. GitHub repo `sandi215/bbs-reborn` (public) + push + Pages deploy.
      Repo creation BLOCKED on app-browser step (MCP create 403). Push script
      ready: `~/workspace/hackathons/kiroween/upload-bbs.py`.
- [ ] 12. Live smoke test of the deployed URL end-to-end (local smoke test
      PASSED 28 Nov: board list + thread render, 0 JS errors, screenshots OK)
- [x] 13. Demo video materials: script + screen recording (60.1s) + narration
      (Gemini TTS, 54.3s) muxed → `video/bbs-reborn-demo-final.mp4` (1280x720).
      YouTube UPLOAD is Sandi's phone step.
- [x] 14. Devpost submission packet ready (`~/workspace/hackathons/kiroween/devpost-packet.md`).
      Submit via app browser; target 4 Dec evening WIB.
