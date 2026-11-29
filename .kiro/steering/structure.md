# Structure Steering — BBS Reborn

```
bbs-reborn/
├── index.html            # Single page shell, loads css + js/app.js
├── css/
│   └── style.css         # CRT theme, themes (amber/green/white), layout
├── js/
│   ├── app.js            # Bootstrap, routing (hash), rendering, events
│   ├── store.js          # Versioned localStorage state, seed-on-first-run
│   ├── boards.js         # Board definitions + seeded archive messages
│   ├── moderators.js     # SYSOP-9000 (heuristics), ARCHIVIST (summariser)
│   └── echomail.js       # Packet export/import + checksum validation
├── tests/
│   └── property.test.mjs # fast-check property tests (node --test)
├── .kiro/
│   ├── steering/         # product.md, tech.md, structure.md
│   ├── specs/bbs-reborn/ # requirements.md, design.md, tasks.md
│   ├── hooks/            # validate-js-on-save, run-tests-on-stop
│   ├── settings/mcp.json # filesystem + fetch MCP servers
│   └── agents/           # custom agent configs (created via kiro-cli)
├── package.json
├── LICENSE               # MIT
└── README.md
```

## Conventions
- File names are lowercase, hyphenated where needed.
- All user-visible strings live in the rendering code, not in CSS.
- State shape is documented in `js/store.js` and versioned (`version: 1`).
- The seed archive is data, not code: it lives in `js/boards.js` as plain
  objects, clearly marked `archive: true`.
