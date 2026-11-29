# Requirements — BBS Reborn (Kiroween 2026, category: Resurrection)

## 1. Boot & identity
- R1.1 On first load the app plays a short modem dial-up sequence (text
  animation + optional WebAudio tones) and shows an ASCII banner. It must be
  skippable with any key/click and never block the board.
- R1.2 The visitor picks a handle (2–16 chars, letters/digits/underscore).
  The handle is stored locally and shown on their posts. It can be changed
  from the header.

## 2. Boards & threads
- R2.1 Six boards (echoes): GENERAL, RETRO, AGENTS, MODEM, MARKET, SYSOP.
  Each board shows its description and thread list (title, author, replies,
  last activity).
- R2.2 A seeded archive ships with the app: real, readable message history
  labelled as archive. Archive messages are never presented as live users.
- R2.3 Visitors can create threads and reply to any post, with quoting.
  Posts persist in localStorage across reloads.
- R2.4 Navigation works by mouse and keyboard (j/k move, Enter opens,
  n new thread, ? help).

## 3. On-device moderator agents
- R3.1 SYSOP-9000 screens every new post with documented heuristics (spam
  links, caps flood, repeated characters, repeated words, profanity list,
  duplicate text, overlong posts, empty posts).
  Flagged posts are HELD, not deleted, with a visible reason and a public
  moderation log entry. The author can edit and resubmit.
- R3.2 ARCHIVIST summarises any thread (extractive, sentence scoring) and
  generates a daily digest from the last 24h of activity.
- R3.3 NETRUNNER validates echomail packets on import (schema + checksum)
  and reports what was accepted, rejected, and why.

## 4. Echomail packets
- R4.1 Any board can be exported as a `.bbs` JSON packet (messages +
  checksum). The file downloads from the browser.
- R4.2 A packet file can be imported: valid new messages merge in,
  duplicates are skipped, invalid packets are rejected with a reason.
- R4.3 Export → import round-trips losslessly (property-tested).

## 5. Presentation
- R5.1 CRT look: scanlines, phosphor glow, three themes (amber/green/white).
- R5.2 The app is a single static page, works offline after first load, and
  makes zero network calls at runtime.
- R5.3 All user text is escaped on render; no `innerHTML` with user input.

## 6. Honesty
- R6.1 No simulated users, no fake live activity, no fake AI claims. The
  moderators are labelled on-device heuristic agents.
- R6.2 The README states what the app does, what it does not do, and how it
  was built with Kiro.
