/**
 * Scratch: give back the real channel to rows still carrying a placeholder.
 *
 *   pnpm tsx scripts/_reowner.ts                 # what it would repair, free
 *   pnpm tsx scripts/_reowner.ts --limit=3000 --apply
 *
 * `channel_id` holds a placeholder — `proposed`, `imported`, `searched`,
 * `mined`, `github`, anything that is not `UC` + 22 — from the moment a seam learns a playlist id until the first
 * metadata call answers with its owner. `refreshPlaylistMetadata` overwrites it
 * then, so ordinarily nothing needs this script.
 *
 * It exists for the repair *after* a placeholder has been missing from
 * the old named list for a while, which happened three times: `searched`
 * until 2026-08-30 (22 971 rows), `mined` until 2026-09-08 (88 419 rows,
 * 2073 of them published — an eighth of the catalogue shown with no university
 * against it) and `github` until 2026-09-23 (9228 rows, 716 published). The
 * list is gone now and a placeholder is recognised by shape. Those rows will not fix themselves quickly: they are already
 * `checked_at`, so the scheduler sees no reason to buy them again, and
 * `SCAN_LIMIT` is applied *before* the due filter — marking 88 000 rows due
 * puts a handful of them inside the window and spends the pass on rows that are
 * then filtered away
 * ([pitfalls.md](../docs/agents/pitfalls.md#scan_limit-is-applied-before-the-due-filter-not-after)).
 *
 * So this asks for the ids directly, 50 to a unit, **published rows first**:
 * those are the ones a reader can actually see missing a university.
 */
import { openDb } from './lib/db.js';
import { placeholderChannelSql } from './lib/tasks.js';
import { chunked, createClient, QuotaExceededError } from './lib/youtube.js';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const limit = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? 5000);

const db = openDb();
const api = createClient(db);

// By shape, not by name — the named list missed `github` for its whole life
// (see `placeholderChannelSql` in lib/tasks.ts).
const isPlaceholder = placeholderChannelSql('channel_id');

// Published first — a binding a reader has confirmed is one the site shows, and
// a missing university is visible there and nowhere else. Everything else after.
const rows = db
  .prepare(
    `SELECT p.id,
            CASE WHEN v.verdict = 'ok' AND m.confidence >= 0.75 THEN 1 ELSE 0 END AS published
       FROM playlists p
       LEFT JOIN matches m ON m.playlist_id = p.id
       LEFT JOIN verdicts v ON v.playlist_id = p.id
      WHERE p.alive = 1 AND ${placeholderChannelSql('p.channel_id')}
      GROUP BY p.id
      ORDER BY published DESC, p.views DESC
      LIMIT ?`
  )
  .all(limit) as Array<{ id: string; published: number }>;

const publishedCount = rows.filter((r) => r.published).length;
console.log(
  `· ${rows.length} placeholder rows selected (${publishedCount} of them published) ≈ ${Math.ceil(
    rows.length / 50
  )} units`
);
if (!apply) {
  const byPlaceholder = db
    .prepare(
      `SELECT channel_id, count(*) c FROM playlists
        WHERE alive = 1 AND ${isPlaceholder} GROUP BY channel_id ORDER BY c DESC`
    )
    .all();
  console.table(byPlaceholder);
  console.log('· nothing written — pass --apply');
  db.close();
  process.exit(0);
}

const update = db.prepare(
  `UPDATE playlists SET channel_id = ?
    WHERE id = ? AND ${isPlaceholder}`
);
const learnChannel = db.prepare(
  `INSERT INTO channels (id, title) VALUES (?, ?) ON CONFLICT(id) DO NOTHING`
);

let repaired = 0;
let missing = 0;
try {
  for (const chunk of chunked(
    rows.map((r) => r.id),
    50
  )) {
    const items = await api.playlists(chunk);
    const seen = new Set<string>();
    const write = db.transaction((list: typeof items) => {
      for (const item of list) {
        seen.add(item.id);
        learnChannel.run(item.snippet.channelId, item.snippet.channelTitle);
        repaired += update.run(item.snippet.channelId, item.id).changes;
      }
    });
    write(items);
    // A playlist that has gone private or been deleted answers with nothing.
    // Leave it alone: liveness is the refresh pass's job, not this one's.
    missing += chunk.filter((id) => !seen.has(id)).length;
    if (repaired % 1000 < 50) console.log(`  … ${repaired} repaired`);
  }
} catch (error) {
  if (error instanceof QuotaExceededError) console.log('· quota exhausted — stopping');
  else throw error;
}

console.log(`✓ ${repaired} playlists given their real channel · ${missing} answered with nothing`);
db.close();
