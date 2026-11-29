// Echomail packets — how BBS nodes shared messages in 1989, still working.
// NETRUNNER validates packets on import: magic, version, schema, checksum.

export const PACKET_MAGIC = 'BBS-REBORN-PACKET';
export const PACKET_VERSION = 1;

export function canonicalMessages(messages) {
  return JSON.stringify(
    [...messages].sort((a, b) =>
      String(a.threadId).localeCompare(String(b.threadId)) ||
      a.createdAt - b.createdAt ||
      String(a.body).localeCompare(String(b.body))),
  );
}

// Browser SHA-256 (async). The test file uses node:crypto for the same bytes.
export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function exportPacket(state, boardId, exportedBy) {
  const messages = [];
  for (const th of state.boards[boardId].threads) {
    for (const p of th.posts) {
      if (p.held) continue;
      messages.push({
        threadId: th.id, threadTitle: th.title, author: p.author,
        body: p.body, createdAt: p.createdAt,
      });
    }
  }
  const checksum = await sha256Hex(canonicalMessages(messages));
  return {
    magic: PACKET_MAGIC, version: PACKET_VERSION, boardId,
    exportedAt: new Date().toISOString(), exportedBy: exportedBy || 'anonymous',
    messages, checksum,
  };
}

export async function validatePacket(packet, expectedBoardId) {
  if (!packet || typeof packet !== 'object') return { ok: false, reason: 'not-an-object' };
  if (packet.magic !== PACKET_MAGIC) return { ok: false, reason: 'bad-magic' };
  if (packet.version !== PACKET_VERSION) return { ok: false, reason: 'unsupported-version' };
  if (typeof packet.boardId !== 'string' || !packet.boardId) return { ok: false, reason: 'bad-board' };
  if (expectedBoardId && packet.boardId !== expectedBoardId) return { ok: false, reason: 'board-mismatch' };
  if (!Array.isArray(packet.messages)) return { ok: false, reason: 'bad-messages' };
  for (const m of packet.messages) {
    if (typeof m.threadId !== 'string' || typeof m.threadTitle !== 'string' ||
        typeof m.author !== 'string' || typeof m.body !== 'string' ||
        typeof m.createdAt !== 'number' || !Number.isFinite(m.createdAt) || m.createdAt < 0) {
      return { ok: false, reason: 'bad-message-shape' };
    }
  }
  const checksum = await sha256Hex(canonicalMessages(packet.messages));
  if (checksum !== packet.checksum) return { ok: false, reason: 'checksum-mismatch' };
  return { ok: true };
}

// Merge a validated packet into state.
// Returns { imported, skipped, threads, unknownBoard }.
// A message whose ONLY moderation hit is `duplicate` is counted as skipped
// (R4.2: duplicates are skipped on import), not held — the identical post
// already exists locally, so there is nothing new to hold.
let importSeq = 0;
export function importPacket(state, packet, validateModeration) {
  let imported = 0;
  let skipped = 0;
  const touchedThreads = new Set();
  const board = state.boards[packet.boardId];
  if (!board) {
    return { imported: 0, skipped: packet.messages.length, threads: 0, unknownBoard: true };
  }
  for (const m of packet.messages) {
    let th = board.threads.find((x) => x.id === m.threadId);
    if (!th) {
      th = {
        id: m.threadId, boardId: packet.boardId, title: m.threadTitle,
        author: m.author, createdAt: m.createdAt, archive: false, posts: [],
      };
      board.threads.push(th);
    }
    const exists = th.posts.some(
      (p) => p.body === m.body && p.author === m.author && p.createdAt === m.createdAt,
    );
    if (exists) { skipped += 1; continue; }
    const reasons = validateModeration
      ? validateModeration(m.body, m.author, th.posts) : [];
    if (reasons.length === 1 && reasons[0].startsWith('duplicate')) {
      skipped += 1;
      continue;
    }
    const post = {
      id: `p-import-${Date.now().toString(36)}-${(importSeq++).toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      author: m.author, body: m.body, createdAt: m.createdAt, archive: false,
    };
    if (reasons.length) {
      post.held = true;
      post.holdReason = reasons.join('; ');
    }
    th.posts.push(post);
    touchedThreads.add(th.id);
    imported += 1;
  }
  return { imported, skipped, threads: touchedThreads.size, unknownBoard: false };
}
