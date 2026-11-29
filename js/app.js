// BBS Reborn — rendering, hash routing, events.
// All user text goes through escapeHtml before it reaches the DOM.

import { BOARDS } from './boards.js';
import {
  initState, saveState, addThread, addPost, findThread,
  logMod, recentPosts,
} from './store.js';
import { checkPost, summarizeThread, dailyDigest } from './moderators.js';
import { exportPacket, validatePacket, importPacket } from './echomail.js';
import { BOOT_LINES, playHandshake, typeLines } from './modem.js';

const state = initState();
const $ = (sel) => document.querySelector(sel);

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const fmtDate = (ms) => new Date(ms).toLocaleString(undefined, {
  year: 'numeric', month: 'short', day: '2-digit',
  hour: '2-digit', minute: '2-digit',
});
const fmtTime = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function boardName(id) {
  return (BOARDS.find((b) => b.id === id) || {}).title || id;
}

function threadLastActivity(th) {
  return Math.max(th.createdAt, ...th.posts.map((p) => p.createdAt));
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function viewBoardList() {
  const rows = BOARDS.map((b) => {
    const threads = state.boards[b.id].threads;
    const posts = threads.reduce((n, t) => n + t.posts.length, 0);
    return `<tr class="rowlink" data-goto="#/board/${b.id}">
      <td>${escapeHtml(b.id)}</td><td>${escapeHtml(b.title)}</td>
      <td>${escapeHtml(b.desc)}</td>
      <td class="num">${threads.length}</td><td class="num">${posts}</td></tr>`;
  }).join('');
  return `<h2>*** BOARD LIST ***</h2>
  <p class="dim">Six echoes. ${state.callers.visits} visit${state.callers.visits === 1 ? '' : 's'} from this node.
  First seen ${fmtDate(state.callers.firstSeen)}.</p>
  <table class="boards"><thead><tr><th>ID</th><th>ECHO</th><th>DESCRIPTION</th><th>THR</th><th>MSG</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p class="dim">Keys: <b>j/k</b> move · <b>Enter</b> open · <b>n</b> new thread · <b>?</b> help ·
  <a href="#/modlog">mod log</a> · <a href="#/digest">daily digest</a></p>
  <div class="archive-note">ARCHIVE: messages dated 1989–1994 are the original board's history,
  preserved verbatim. Messages dated 2026 are from the revival.</div>`;
}

function viewBoard(boardId) {
  const board = BOARDS.find((b) => b.id === boardId);
  if (!board) return `<p>Unknown board. <a href="#/boards">Back to the list</a>.</p>`;
  const threads = [...state.boards[boardId].threads]
    .sort((a, b) => threadLastActivity(b) - threadLastActivity(a));
  const rows = threads.map((th) => {
    const last = threadLastActivity(th);
    return `<tr class="rowlink" data-goto="#/thread/${th.id}">
      <td>${th.archive ? '[ARC] ' : ''}${escapeHtml(th.title)}</td>
      <td>${escapeHtml(th.author)}</td><td class="num">${th.posts.length}</td>
      <td>${fmtDate(last)}</td></tr>`;
  }).join('') || '<tr><td colspan="4" class="dim">No threads yet. Start one — press n.</td></tr>';
  return `<h2>${escapeHtml(board.id)} — ${escapeHtml(board.title)}</h2>
  <p class="dim">${escapeHtml(board.desc)}</p>
  <table class="boards"><thead><tr><th>THREAD</th><th>AUTHOR</th><th>MSG</th><th>LAST ACTIVITY</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p><button data-action="new-thread" data-board="${boardId}">[n] New thread</button>
  <button data-action="export" data-board="${boardId}">Export echomail packet</button>
  <label class="import-label">Import packet <input type="file" data-import="${boardId}" accept=".bbs,application/json" hidden></label>
  <a href="#/boards">← board list</a></p>
  <div id="form-slot"></div>`;
}

function renderPost(p, isAuthor) {
  const held = p.held
    ? `<div class="held">HELD BY SYSOP-9000 — ${escapeHtml(p.holdReason || 'under review')}${isAuthor ? ' <button data-action="edit-held" data-post="${p.id}">Edit &amp; resubmit</button>' : ''}</div>`
    : '';
  return `<article class="post${p.archive ? ' archive' : ''}">
    <header><b>${escapeHtml(p.author)}</b> <span class="dim">${fmtDate(p.createdAt)}${p.archive ? ' · ARCHIVE' : ''}</span></header>
    ${held}<div class="body">${escapeHtml(p.body)}</div></article>`;
}

function viewThread(threadId) {
  const found = findThread(state, threadId);
  if (!found) return `<p>Thread not found. <a href="#/boards">Back to the list</a>.</p>`;
  const { boardId, thread } = found;
  const mine = state.handle;
  const posts = thread.posts.map((p) => renderPost(p, p.author === mine)).join('');
  return `<h2>${thread.archive ? '[ARCHIVE] ' : ''}${escapeHtml(thread.title)}</h2>
  <p class="dim">${escapeHtml(boardId)} · ${escapeHtml(boardName(boardId))} · started by ${escapeHtml(thread.author)} · ${fmtDate(thread.createdAt)}</p>
  <p><button data-action="summarize" data-thread="${thread.id}">Summarise (ARCHIVIST)</button>
  <a href="#/board/${boardId}">← ${escapeHtml(boardId)}</a></p>
  <div id="summary-slot"></div>
  <div class="posts">${posts}</div>
  <h3>Reply</h3>
  <form data-reply="${thread.id}">
    <textarea name="body" rows="5" placeholder="Write your reply… (be kind, the sysop is watching)" required></textarea>
    <div><button type="submit">Post reply</button>
    <span class="dim">Screened by SYSOP-9000 before it appears.</span></div>
  </form>
  <div id="form-slot"></div>`;
}

function viewModlog() {
  const rows = state.modlog.map((e) => `<tr><td>${fmtTime(e.at)}</td><td>${escapeHtml(e.agent || 'SYSOP-9000')}</td>
    <td>${escapeHtml(e.action || '')}</td><td>${escapeHtml(e.detail || '')}</td></tr>`).join('')
    || '<tr><td colspan="4" class="dim">No moderation actions yet. The board is quiet. Too quiet.</td></tr>';
  return `<h2>*** MODERATION LOG ***</h2>
  <p class="dim">Public record. Every hold, release, and packet check, in the open.</p>
  <table class="boards"><thead><tr><th>TIME</th><th>AGENT</th><th>ACTION</th><th>DETAIL</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p><a href="#/boards">← board list</a></p>`;
}

function viewDigest() {
  const since = Date.now() - 24 * 60 * 60 * 1000;
  const grouped = dailyDigest(recentPosts(state, since));
  const sections = Object.entries(grouped).map(([boardId, posts]) => `
    <h3>${escapeHtml(boardId)} — ${escapeHtml(boardName(boardId))}</h3>
    <ul>${posts.map((p) => `<li><b>${escapeHtml(p.author)}</b> in <a href="#/thread/${p.threadId}">${escapeHtml(p.threadTitle)}</a>: ${escapeHtml(p.body.slice(0, 120))}${p.body.length > 120 ? '…' : ''}</li>`).join('')}</ul>`).join('')
    || '<p class="dim">Nothing in the last 24 hours. The board is asleep.</p>';
  return `<h2>*** DAILY DIGEST — by ARCHIVIST ***</h2>
  <p class="dim">Everything posted in the last 24 hours, grouped by echo.</p>${sections}
  <p><a href="#/boards">← board list</a></p>`;
}

function viewHelp() {
  return `<h2>*** HELP ***</h2>
  <pre class="help">
BBS REBORN — a 1980s bulletin board, revived.
Your posts live on YOUR machine (localStorage). No accounts, no server.

KEYS
  j / k      move between rows     Enter  open
  n          new thread            ?      this help
  g          board list            m      mod log

AGENTS (on-device, no cloud)
  SYSOP-9000  screens posts for spam/floods, holds with a reason
  ARCHIVIST   summarises threads, writes the daily digest
  NETRUNNER   validates echomail packets on import

ECHOMAIL
  Export a board as a .bbs packet and carry it to another node —
  that is how BBSes networked in 1989. Import merges new messages
  and skips duplicates. Packets are checksummed (SHA-256).
  </pre>
  <p><a href="#/boards">← board list</a></p>`;
}

// ---------------------------------------------------------------------------
// Router + render
// ---------------------------------------------------------------------------

function currentRoute() {
  const h = location.hash || '#/boards';
  const parts = h.replace(/^#\//, '').split('/');
  return { name: parts[0] || 'boards', arg: parts[1] || null };
}

function render() {
  const { name, arg } = currentRoute();
  let html = '';
  if (name === 'boards') html = viewBoardList();
  else if (name === 'board') html = viewBoard(arg);
  else if (name === 'thread') html = viewThread(arg);
  else if (name === 'modlog') html = viewModlog();
  else if (name === 'digest') html = viewDigest();
  else if (name === 'help') html = viewHelp();
  else html = viewBoardList();
  $('#view').innerHTML = html;
  document.title = `REBORN BBS — ${name}`;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function needHandle() {
  if (state.handle) return true;
  const h = prompt('Choose your handle (2–16 letters, digits, _):');
  if (!h || !/^[A-Za-z0-9_]{2,16}$/.test(h.trim())) return false;
  state.handle = h.trim().toUpperCase();
  saveState(state);
  renderHeader();
  return true;
}

function screenAndPost(boardId, threadId, body) {
  const thread = findThread(state, threadId);
  const existing = thread ? thread.thread.posts : [];
  const reasons = checkPost(body, state.handle, existing);
  if (reasons.length) {
    const post = addPost(state, boardId, threadId, state.handle, body);
    post.held = true;
    post.holdReason = reasons.join('; ');
    saveState(state);
    logMod(state, { agent: 'SYSOP-9000', action: 'HOLD', detail: `${state.handle} in ${boardId}: ${reasons[0]}` });
    alert(`Held by SYSOP-9000:\n${reasons.join('\n')}\n\nYour post is saved and marked HELD. Edit it from the thread to resubmit.`);
    return post;
  }
  return addPost(state, boardId, threadId, state.handle, body);
}

function bindEvents() {
  document.addEventListener('click', async (ev) => {
    const row = ev.target.closest('[data-goto]');
    if (row) { location.hash = row.dataset.goto; return; }
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'new-thread') {
      if (!needHandle()) return;
      const boardId = btn.dataset.board;
      const title = prompt('Thread title:');
      if (!title || !title.trim()) return;
      const body = prompt('First message:');
      if (body === null) return;
      const reasons = checkPost(body || '', state.handle, []);
      if (reasons.length) {
        logMod(state, { agent: 'SYSOP-9000', action: 'HOLD', detail: `new thread in ${boardId} blocked: ${reasons[0]}` });
        alert(`Held by SYSOP-9000:\n${reasons.join('\n')}`);
        return;
      }
      const th = addThread(state, boardId, title.trim(), state.handle, body);
      logMod(state, { agent: 'SYSOP-9000', action: 'PASS', detail: `new thread "${title.trim()}" in ${boardId}` });
      location.hash = `#/thread/${th.id}`;
    }
    if (action === 'export') {
      const packet = await exportPacket(state, btn.dataset.board, state.handle);
      const blob = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bbs-reborn-${btn.dataset.board.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.bbs`;
      a.click();
      URL.revokeObjectURL(a.href);
      logMod(state, { agent: 'NETRUNNER', action: 'EXPORT', detail: `${packet.messages.length} messages from ${btn.dataset.board}` });
    }
    if (action === 'summarize') {
      const found = findThread(state, btn.dataset.thread);
      if (!found) return;
      const points = summarizeThread(found.thread);
      $('#summary-slot').innerHTML = `<div class="summary"><b>ARCHIVIST summary:</b><ul>${
        points.map((s) => `<li>${escapeHtml(s)}</li>`).join('') || '<li>Not enough to summarise yet.</li>'}</ul></div>`;
    }
    if (action === 'edit-held') {
      const postId = btn.dataset.post;
      let target = null;
      for (const th of Object.values(state.boards).flatMap((b) => b.threads)) {
        target = th.posts.find((p) => p.id === postId);
        if (target) break;
      }
      if (!target) return;
      const body = prompt('Edit your held post:', target.body);
      if (body === null) return;
      const reasons = checkPost(body, state.handle, []);
      if (reasons.length) { alert(`Still held:\n${reasons.join('\n')}`); return; }
      target.body = body;
      target.held = false;
      delete target.holdReason;
      saveState(state);
      logMod(state, { agent: 'SYSOP-9000', action: 'RELEASE', detail: `${state.handle} fixed a held post` });
      render();
    }
  });

  document.addEventListener('change', async (ev) => {
    const input = ev.target.closest('[data-import]');
    if (!input || !input.files.length) return;
    const boardId = input.dataset.import;
    try {
      const packet = JSON.parse(await input.files[0].text());
      const v = await validatePacket(packet, boardId);
      if (!v.ok) {
        alert(`NETRUNNER rejected the packet: ${v.reason}`);
        logMod(state, { agent: 'NETRUNNER', action: 'REJECT', detail: `${input.files[0].name}: ${v.reason}` });
        return;
      }
      const res = importPacket(state, packet, (body, author, posts) => checkPost(body, author, posts));
      saveState(state);
      if (res.unknownBoard) {
        logMod(state, { agent: 'NETRUNNER', action: 'REJECT', detail: `${input.files[0].name}: unknown board ${packet.boardId}` });
        alert(`NETRUNNER: no board ${packet.boardId} on this node — nothing imported.`);
      } else {
        logMod(state, { agent: 'NETRUNNER', action: 'IMPORT', detail: `${res.imported} in, ${res.skipped} skipped (${input.files[0].name})` });
        alert(`NETRUNNER: imported ${res.imported} messages, skipped ${res.skipped} duplicates.`);
      }
      render();
    } catch (err) {
      alert(`NETRUNNER: could not read that packet (${err.message})`);
    } finally {
      input.value = '';
    }
  });

  document.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-reply]');
    if (!form) return;
    ev.preventDefault();
    if (!needHandle()) return;
    const body = new FormData(form).get('body');
    const threadId = form.dataset.reply;
    const found = findThread(state, threadId);
    if (!found) return;
    screenAndPost(found.boardId, threadId, String(body || ''));
    form.reset();
    render();
    window.scrollTo(0, document.body.scrollHeight);
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.target.matches('input, textarea')) return;
    const rows = [...document.querySelectorAll('.rowlink')];
    if (ev.key === '?' ) { location.hash = '#/help'; }
    if (ev.key === 'g') { location.hash = '#/boards'; }
    if (ev.key === 'm') { location.hash = '#/modlog'; }
    if (ev.key === 'n' && currentRoute().name === 'board') {
      document.querySelector('[data-action="new-thread"]')?.click();
    }
    if ((ev.key === 'j' || ev.key === 'k') && rows.length) {
      ev.preventDefault();
      const idx = rows.findIndex((r) => r.classList.contains('sel'));
      const next = ev.key === 'j' ? Math.min((idx < 0 ? -1 : idx) + 1, rows.length - 1) : Math.max(idx - 1, 0);
      rows.forEach((r) => r.classList.remove('sel'));
      rows[next].classList.add('sel');
      rows[next].scrollIntoView({ block: 'nearest' });
    }
    if (ev.key === 'Enter') {
      const sel = document.querySelector('.rowlink.sel');
      if (sel) location.hash = sel.dataset.goto;
    }
  });

  window.addEventListener('hashchange', render);
}

// ---------------------------------------------------------------------------
// Header + boot
// ---------------------------------------------------------------------------

function renderHeader() {
  $('#handle').textContent = state.handle || 'GUEST';
  $('#theme').value = state.theme;
  $('#sound').checked = state.sound;
  document.body.dataset.theme = state.theme;
}

async function boot() {
  renderHeader();
  bindEvents();
  const bootEl = $('#boot');
  const skip = () => {
    bootEl.classList.add('hidden');
    render();
    document.removeEventListener('keydown', skip);
    bootEl.removeEventListener('click', skip);
  };
  document.addEventListener('keydown', skip);
  bootEl.addEventListener('click', skip);
  if (state.sound) playHandshake();
  await typeLines(bootEl.querySelector('.lines'), BOOT_LINES, 240);
  bootEl.querySelector('.banner').classList.remove('hidden');
  setTimeout(skip, 900);
}

document.addEventListener('DOMContentLoaded', () => {
  $('#handle').addEventListener('click', () => {
    const h = prompt('Change handle (2–16 letters, digits, _):', state.handle || '');
    if (h && /^[A-Za-z0-9_]{2,16}$/.test(h.trim())) {
      state.handle = h.trim().toUpperCase();
      saveState(state);
      renderHeader();
    }
  });
  $('#theme').addEventListener('change', (ev) => {
    state.theme = ev.target.value;
    saveState(state);
    renderHeader();
  });
  $('#sound').addEventListener('change', (ev) => {
    state.sound = ev.target.checked;
    saveState(state);
  });
  boot();
});
