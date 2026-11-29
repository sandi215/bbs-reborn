# Design — BBS Reborn

## Architecture
Static single-page app. State lives in `localStorage` (`bbs-reborn-v1`,
versioned). All state mutations go through `store.js`. Rendering is
template-string based with an `escapeHtml` gate on every user string.

```
index.html ──▶ js/app.js ──▶ js/store.js ──▶ localStorage
                  │  ├─ js/boards.js (board defs + seed archive)
                  │  ├─ js/moderators.js (SYSOP-9000, ARCHIVIST)
                  │  ├─ js/echomail.js (packet codec + checksum)
                  │  └─ js/modem.js (boot animation + WebAudio)
                  └─ css/style.css (CRT theme)
```

## State shape
```js
{
  version: 1,
  handle: string | null,
  theme: 'amber' | 'green' | 'white',
  sound: boolean,
  boards: { [boardId]: { threads: Thread[] } },
  modlog: ModEntry[],          // public moderation log
  callers: { firstSeen, visits, lastSeen },
}
Thread = { id, boardId, title, author, createdAt, archive, posts: Post[] }
Post   = { id, author, body, createdAt, archive, held?, holdReason? }
```

## Moderation heuristics (SYSOP-9000)
Each rule returns a reason string or null; any hit holds the post:
- `link-flood`: more than 2 URLs in one post.
- `caps-flood`: >70% uppercase letters on 20+ letters.
- `repeat-flood`: same character 8+ times in a row, or same word 5+ times.
- `profanity`: small curated word list (documented in code).
- `duplicate`: identical body to an existing post by the same author.
- `too-long`: post body over 4000 characters.
- `empty-post`: empty body (returned before the other rules run).
Held posts stay visible to their author with the reason and an edit button;
the mod log records every hold/release.

## Summariser (ARCHIVIST)
Extractive: split thread into sentences, score by keyword overlap with the
thread title + term frequency, return top 3 sentences in original order.
Digest: newest 10 posts in the last 24h, grouped by board.

## Echomail packet format
```json
{ "magic": "BBS-REBORN-PACKET", "version": 1, "boardId": "RETRO",
  "exportedAt": "ISO", "exportedBy": "handle",
  "messages": [ { "threadId", "threadTitle", "author", "body", "createdAt" } ],
  "checksum": "sha-256 hex of canonical messages JSON" }
```
Checksum uses SHA-256 via `crypto.subtle` in the browser; the Node test
implementation uses `node:crypto`. Import verifies magic, version, schema,
and checksum before merging; duplicates (same threadId + body + createdAt)
are skipped, as are same-author same-body re-posts (pure `duplicate` hits);
a packet for a board that does not exist on this node is rejected with an
`unknownBoard` result, and a packet whose boardId differs from the import
target is rejected as `board-mismatch`. Held posts are excluded from
exports by design — the hold itself was already logged when the post was
held, so the export is not a new moderation decision.

## Boot sequence (modem.js)
Text lines with delays (`ATDT 555-0134`, `DIALING…`, `CONNECT 2400`,
`CARRIER DETECTED`), then the ASCII banner. WebAudio handshake: two
oscillators sweeping 1200→2200 Hz for ~1.2s, gain 0.05, only after a user
gesture policy allows it (start muted until first interaction if needed;
sound toggle in header).

## Themes
CSS variables: `--phosphor`, `--dim`, `--bg`, `--scan`. Amber `#ffb000`,
green `#33ff66`, white `#e8e8e8`, all on near-black `#0a0a08`.
