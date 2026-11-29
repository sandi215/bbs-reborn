// On-device moderator agents. They run entirely in the browser:
// no cloud, no API keys, no data leaves the node. Labelled honestly
// in the UI as heuristic agents, not as a cloud AI model.

// ---------------------------------------------------------------------------
// SYSOP-9000 — screens every new post. Each rule returns a reason string
// or null. Any hit HOLDS the post (never silently deletes it).
// ---------------------------------------------------------------------------

export const PROFANITY = ['spammy', 'freemoney', 'clickhere', 'viagra', 'casino-royale'];

export function checkPost(body, author, existingPosts) {
  const reasons = [];
  if (!body || !body.trim()) return ['empty-post'];
  const text = body.trim();
  // Declared inside the function: a module-level /g regex is stateful
  // (lastIndex) and can miscount across calls.
  const URL_RE = /https?:\/\/[^\s]+|www\.[^\s]+/gi;

  const urls = text.match(URL_RE) || [];
  if (urls.length > 2) reasons.push(`link-flood: ${urls.length} links in one post (max 2)`);

  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 20) {
    const upper = (letters.match(/[A-Z]/g) || []).length;
    if (upper / letters.length > 0.7) reasons.push('caps-flood: more than 70% uppercase');
  }

  if (/(.)\1{7,}/.test(text)) reasons.push('repeat-flood: same character 8+ times');
  const words = text.toLowerCase().split(/\s+/);
  const counts = {};
  for (const w of words) counts[w] = (counts[w] || 0) + 1;
  const repeated = Object.entries(counts).find(([, c]) => c >= 5);
  if (repeated) reasons.push(`repeat-flood: "${repeated[0]}" repeated ${repeated[1]} times`);

  const lower = text.toLowerCase();
  const hit = PROFANITY.find((w) => lower.includes(w));
  if (hit) reasons.push(`profanity-list: contains "${hit}"`);

  const dup = (existingPosts || []).some(
    (p) => p.author === author && p.body.trim() === text,
  );
  if (dup) reasons.push('duplicate: identical to an earlier post of yours');

  if (text.length > 4000) reasons.push('too-long: over 4000 characters');

  return reasons;
}

// ---------------------------------------------------------------------------
// ARCHIVIST — extractive summariser + daily digest.
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  ('a an the and or but if then else for of on in to from with by at as is are was were be been ' +
   'it its this that these those i you he she we they me him her us them my your his our their ' +
   'not no yes do does did have has had will would can could should may might just so very really ' +
   'about into over under after before between through during without within upon per via also than then')
    .split(' '),
);

export function summarizeThread(thread, maxSentences = 3) {
  // Held posts are excluded: moderation decisions must be visible, but a
  // held post is not board content and must never leak into a summary.
  const text = thread.posts.filter((p) => !p.held).map((p) => p.body).join(' ');
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && s.length < 400);
  if (sentences.length === 0) return [];
  if (sentences.length <= maxSentences) return sentences;

  const titleWords = new Set(
    thread.title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOPWORDS.has(w)),
  );
  const freq = {};
  for (const s of sentences) {
    for (const w of s.toLowerCase().split(/[^a-z0-9]+/)) {
      if (w && !STOPWORDS.has(w)) freq[w] = (freq[w] || 0) + 1;
    }
  }
  const scored = sentences.map((s, i) => {
    const words = s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOPWORDS.has(w));
    let score = 0;
    for (const w of words) {
      score += freq[w] || 0;
      if (titleWords.has(w)) score += 3;
    }
    return { s, i, score: words.length ? score / Math.sqrt(words.length) : 0 };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

export function dailyDigest(posts) {
  // posts: recent posts (already sorted newest-first). Group by board.
  // Held posts are excluded here as well as in recentPosts, so a future
  // caller passing an unfiltered list can never leak a held post.
  const byBoard = {};
  for (const p of posts.filter((x) => !x.held).slice(0, 10)) {
    (byBoard[p.boardId] ||= []).push(p);
  }
  return byBoard;
}
