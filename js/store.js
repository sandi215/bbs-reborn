// Versioned localStorage state. All mutations go through here.
// State shape (version 1):
// {
//   version: 1, handle: string|null, theme: 'amber'|'green'|'white',
//   sound: boolean, boards: { [boardId]: { threads: Thread[] } },
//   modlog: ModEntry[], callers: { firstSeen, visits, lastSeen }
// }

import { BOARDS, SEED_THREADS } from './boards.js';

export const STORAGE_KEY = 'bbs-reborn-v1';
export const VERSION = 1;

export function freshState() {
  const boards = {};
  for (const b of BOARDS) boards[b.id] = { threads: [] };
  for (const th of SEED_THREADS) boards[th.boardId].threads.push(structuredClone(th));
  return {
    version: VERSION,
    handle: null,
    theme: 'amber',
    sound: true,
    boards,
    modlog: [],
    callers: { firstSeen: Date.now(), visits: 0, lastSeen: null },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== VERSION || !s.boards) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function initState() {
  let state = loadState();
  if (!state) {
    state = freshState();
    saveState(state);
  }
  state.callers.visits += 1;
  state.callers.lastSeen = Date.now();
  saveState(state);
  return state;
}

export function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function addThread(state, boardId, title, author, body) {
  const thread = {
    id: uid('th'), boardId, title, author,
    createdAt: Date.now(), archive: false,
    posts: [{ id: uid('p'), author, body, createdAt: Date.now(), archive: false }],
  };
  state.boards[boardId].threads.unshift(thread);
  saveState(state);
  return thread;
}

export function addPost(state, boardId, threadId, author, body) {
  const thread = state.boards[boardId].threads.find((x) => x.id === threadId);
  if (!thread) return null;
  const post = { id: uid('p'), author, body, createdAt: Date.now(), archive: false };
  thread.posts.push(post);
  saveState(state);
  return post;
}

export function findThread(state, threadId) {
  for (const boardId of Object.keys(state.boards)) {
    const th = state.boards[boardId].threads.find((x) => x.id === threadId);
    if (th) return { boardId, thread: th };
  }
  return null;
}

export function logMod(state, entry) {
  state.modlog.unshift({ id: uid('m'), at: Date.now(), ...entry });
  if (state.modlog.length > 200) state.modlog.length = 200;
  saveState(state);
}

export function allThreads(state) {
  return Object.values(state.boards).flatMap((b) => b.threads);
}

export function recentPosts(state, sinceMs) {
  const out = [];
  for (const th of allThreads(state)) {
    for (const p of th.posts) {
      if (p.createdAt >= sinceMs && !p.held) {
        out.push({ boardId: th.boardId, threadId: th.id, threadTitle: th.title, ...p });
      }
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}
