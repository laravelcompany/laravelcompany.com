// Build-time related posts for the blog archive.
// Almost no posts carry tags, so similarity is based on title words.
// Each post gets up to `limit` links to other posts that share rare title
// words. Words that appear in more than `maxShare` of all titles are ignored.
// Deterministic: ties are broken by id.

const STOP = new Set(
  "a an the of to in on for and or is are was be how what why when which with from by at as it its this that i my do does can not no vs using use get set make into after before without work works working error issue problem laravel php".split(
    " ",
  ),
);

export function titleTokens(title) {
  const words = String(title || "").toLowerCase().match(/[a-z0-9_]+/g) || [];
  return new Set(
    words.filter((w) => w.length > 1 && !/^\d+$/.test(w) && !STOP.has(w)),
  );
}

export function buildRelatedPosts(posts, { limit = 5, maxShare = 0.03, rareDocs = 60 } = {}) {
  const n = posts.length;
  const tokens = new Map();
  const df = new Map();
  for (const p of posts) {
    const t = titleTokens(p.title);
    tokens.set(p.id, t);
    for (const w of t) df.set(w, (df.get(w) || 0) + 1);
  }
  const postings = new Map();
  for (const p of posts) {
    for (const w of tokens.get(p.id)) {
      if (df.get(w) <= n * maxShare) {
        if (!postings.has(w)) postings.set(w, []);
        postings.get(w).push(p.id);
      }
    }
  }
  const result = new Map();
  for (const p of posts) {
    const score = new Map();
    const shared = new Map();
    for (const w of tokens.get(p.id)) {
      const list = postings.get(w);
      if (!list) continue;
      const idf = Math.log(n / df.get(w));
      for (const other of list) {
        if (other === p.id) continue;
        score.set(other, (score.get(other) || 0) + idf);
        const s = shared.get(other) || { count: 0, rare: false };
        s.count += 1;
        if (df.get(w) <= rareDocs) s.rare = true;
        shared.set(other, s);
      }
    }
    const ranked = [...score.entries()]
      .filter(([o]) => shared.get(o).count >= 2 || shared.get(o).rare)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, limit)
      .map(([o]) => o);
    result.set(p.id, ranked);
  }
  return result;
}
