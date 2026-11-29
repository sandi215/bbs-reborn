// Property tests for BBS Reborn (node --test + fast-check).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { exportPacket, validatePacket, importPacket } from '../js/echomail.js';
import { checkPost, summarizeThread } from '../js/moderators.js';
import { freshState } from '../js/store.js';

// --- arbitraries -----------------------------------------------------------

const handleArb = fc.string({ minLength: 2, maxLength: 12 })
  .filter((s) => /^[A-Za-z0-9_]+$/.test(s));
const wordArb = fc.string({ minLength: 2, maxLength: 8 })
  .filter((s) => /^[a-z]+$/.test(s));
const sentenceArb = fc.array(wordArb, { minLength: 3, maxLength: 10 })
  .map((ws) => ws.join(' ') + '.');
const messageArb = (i) => fc.record({
  threadId: fc.constantFrom('th-1', 'th-2', 'th-3'),
  threadTitle: fc.constantFrom('Retro talk', 'Modem noise', 'Agent chat'),
  author: handleArb,
  body: sentenceArb,
  createdAt: fc.integer({ min: 1_500_000_000_000, max: 1_800_000_000_000 }).map((n) => n + i * 1000),
});

function stateWithMessages(messages) {
  const state = freshState();
  for (const m of messages) {
    const board = state.boards.GENERAL;
    let th = board.threads.find((x) => x.id === m.threadId);
    if (!th) {
      th = { id: m.threadId, boardId: 'GENERAL', title: m.threadTitle, author: m.author, createdAt: m.createdAt, archive: false, posts: [] };
      board.threads.push(th);
    }
    th.posts.push({ id: `p-${m.createdAt}`, author: m.author, body: m.body, createdAt: m.createdAt, archive: false });
  }
  return state;
}

// --- packet round-trip ------------------------------------------------------

test('packet round-trip: export -> validate -> import preserves every message', async () => {
  await fc.assert(fc.asyncProperty(
    fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 12 }),
    async (seeds) => {
      const messages = seeds.map((s, i) => ({
        threadId: ['th-1', 'th-2'][i % 2],
        threadTitle: i % 2 ? 'Modem noise' : 'Retro talk',
        author: `USER${s % 97}`,
        body: `Hello from message number ${s} about retro boards.`,
        createdAt: 1_700_000_000_000 + i * 1000,
      }));
      const state = stateWithMessages(messages);
      const packet = await exportPacket(state, 'GENERAL', 'TESTER');
      const v = await validatePacket(packet);
      assert.equal(v.ok, true, `packet should validate, got ${v.reason}`);
      const fresh = freshState();
      const res = importPacket(fresh, packet, () => []);
      // The fresh state already holds the seeded archive, so only our
      // test messages are new; the archive ones are skipped as duplicates.
      assert.equal(res.imported, messages.length);
      assert.equal(res.skipped, packet.messages.length - messages.length);
      // importing the same packet again imports nothing (dedup).
      const res2 = importPacket(fresh, packet, () => []);
      assert.equal(res2.imported, 0);
      assert.equal(res2.skipped, packet.messages.length);
    },
  ));
});

test('packet tampering: changing one character breaks the checksum', async () => {
  await fc.assert(fc.asyncProperty(
    fc.string({ minLength: 5, maxLength: 40 }).filter((s) => /^[a-z ]+$/.test(s)),
    async (body) => {
      const state = stateWithMessages([
        { threadId: 'th-1', threadTitle: 'T', author: 'A', body, createdAt: 1_700_000_000_000 },
      ]);
      const packet = await exportPacket(state, 'GENERAL', 'TESTER');
      packet.messages[0].body += '!';
      const v = await validatePacket(packet);
      assert.equal(v.ok, false);
      assert.equal(v.reason, 'checksum-mismatch');
    },
  ));
});

test('packet validation rejects wrong magic and wrong version', async () => {
  const state = stateWithMessages([
    { threadId: 'th-1', threadTitle: 'T', author: 'A', body: 'hi there.', createdAt: 1_700_000_000_000 },
  ]);
  const packet = await exportPacket(state, 'GENERAL', 'TESTER');
  assert.equal((await validatePacket({ ...packet, magic: 'NOPE' })).reason, 'bad-magic');
  assert.equal((await validatePacket({ ...packet, version: 99 })).reason, 'unsupported-version');
  assert.equal((await validatePacket(null)).reason, 'not-an-object');
});

// --- moderation -------------------------------------------------------------

test('SYSOP-9000: 3+ links always hold, a normal post never holds', () => {
  fc.assert(fc.property(
    fc.array(wordArb, { minLength: 4, maxLength: 12 }).map((ws) => ws.join(' ')),
    (clean) => {
      assert.deepEqual(checkPost(`I really enjoyed ${clean}.`, 'USER1', []), []);
    },
  ));
  const spammy = 'Check this out https://a.example.com and https://b.example.com and https://c.example.com now';
  const reasons = checkPost(spammy, 'USER1', []);
  assert.ok(reasons.some((r) => r.startsWith('link-flood')));
});

test('SYSOP-9000: caps flood and duplicates always hold', () => {
  const caps = 'THIS IS A VERY LONG SHOUTED MESSAGE WITH MANY UPPERCASE LETTERS IN IT';
  assert.ok(checkPost(caps, 'USER1', []).some((r) => r.startsWith('caps-flood')));
  const existing = [{ author: 'USER1', body: 'Hello board, nice to be here.' }];
  assert.ok(checkPost('Hello board, nice to be here.', 'USER1', existing).some((r) => r.startsWith('duplicate')));
  assert.deepEqual(checkPost('Hello board, nice to be here.', 'OTHER', existing), []);
});

// --- summariser -------------------------------------------------------------

test('ARCHIVIST: held posts never leak into a summary', () => {
  const thread = {
    title: 'Retro talk',
    posts: [
      { body: 'The amber screen glows softly in the dark room tonight.' },
      { body: 'Check this out https://a.example.com and https://b.example.com and https://c.example.com now', held: true },
      { body: 'I restored my Commodore 64 with new capacitors last weekend.' },
      { body: 'The floppy disks still read after thirty years in a dry box.' },
    ],
  };
  const out = summarizeThread(thread);
  assert.ok(out.length > 0);
  for (const s of out) assert.ok(!s.includes('example.com'), `held spam leaked: ${s}`);
});

test('ARCHIVIST: summary returns at most 3 sentences, all from the thread, in order', () => {
  fc.assert(fc.property(
    fc.array(sentenceArb, { minLength: 4, maxLength: 8 }),
    (sentences) => {
      const thread = {
        title: 'Retro talk',
        posts: sentences.map((s) => ({ body: s })),
      };
      const out = summarizeThread(thread);
      assert.ok(out.length <= 3);
      const full = sentences.join(' ');
      for (const s of out) assert.ok(full.includes(s));
      const idx = out.map((s) => sentences.indexOf(s));
      assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
    },
  ));
});
