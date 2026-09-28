import { openDb, READ_THRESHOLD } from './lib/db.js';
import { MIN_VIDEOS } from './lib/review.js';
import { parseLimit } from './lib/config.js';
import { dispositionOf, type Disposition } from './lib/disposition.js';
import { reportRunError } from './lib/exit.js';
import { loadSources } from './lib/sources.js';

/**
 * Marks every playlist that is out of the catalogue for good, and drops the
 * video rows nobody will ever be shown.
 *
 *   pnpm cache:dispose            # what it would mark, purge and restore
 *   pnpm cache:dispose --apply    # do it
 *   pnpm cache:dispose 5000 --apply
 *
 * The fate of each playlist is `dispositionOf` in lib/disposition.ts: a hand
 * refusal, a reader's `not-a-course` (junk is `removed`, the rest
 * `irrelevant`), a refusal by the rules. What is kept is the row itself — the
 * link, title, channel, counts, median — plus `sample_titles`, the first eight
 * lecture titles, which is what a later reader or a keyword study reads. What
 * goes is the `videos` rows: on 2026-09-23 three quarters of 7.8 M of them
 * belonged to playlists refused one way or another, and the build read every
 * one of them into memory to publish none.
 *
 * The walk is parked with the purge, so the crawl does not buy the rows back.
 * And it is reversible by the same pass: a playlist that stops being disposed
 * — a new course claims it, a reader or a person changes their mind — loses
 * its mark, has `videos_fetched_at` cleared and its walk re-queued, at two
 * units per fifty videos.
 *
 * Frees pages inside the file, not disk: `make prune COMPACT=1` hands them
 * back. One writer at a time — not during a crawl.
 */

const APPLY = process.argv.includes('--apply');
const LIMIT = parseLimit();
const SAMPLE = 8;

type Row = {
  id: string;
  disposition: string | null;
  disposition_reason: string | null;
  videos_fetched_at: string | null;
  videos_purged_at: string | null;
  course_id: string | null;
  reviewed: number | null;
  refused: number | null;
  verdict: string | null;
  vcourse: string | null;
  kind: string | null;
};

function main(): void {
  const db = openDb();
  const overrides = loadSources().overrides.matches;

  const rows = db
    .prepare(
      `SELECT p.id, p.disposition, p.disposition_reason, p.videos_fetched_at, p.videos_purged_at,
              m.course_id, m.reviewed, m.refused, v.verdict, v.course_id AS vcourse, v.kind
         FROM playlists p
         LEFT JOIN matches m ON m.playlist_id = p.id
         LEFT JOIN verdicts v ON v.playlist_id = p.id`
    )
    .all() as Row[];

  const mark: Array<{ id: string; disposition: Disposition; reason: string; purge: boolean }> = [];
  const restore: Array<{ id: string; purged: boolean }> = [];
  const tally: Record<string, number> = {};

  for (const row of rows) {
    const fate = dispositionOf({
      override: overrides[row.id],
      hasOverride: row.id in overrides,
      matchCourse: row.course_id,
      reviewed: row.reviewed,
      refused: row.refused,
      verdict: row.verdict,
      verdictCourse: row.vcourse,
      kind: row.kind,
    });
    if (fate) {
      tally[`${fate.disposition} · ${fate.reason}`] = (tally[`${fate.disposition} · ${fate.reason}`] ?? 0) + 1;
      const purge = row.videos_fetched_at != null && row.videos_purged_at == null;
      if (purge || row.disposition !== fate.disposition || row.disposition_reason !== fate.reason) {
        mark.push({ id: row.id, ...fate, purge });
      }
    } else if (row.disposition != null) {
      restore.push({ id: row.id, purged: row.videos_purged_at != null });
    }
  }

  console.log('· dispositions, whole cache:');
  for (const [key, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(`    ${key.padEnd(30)} ${n}`);
  const toPurge = mark.filter((m) => m.purge).length;
  console.log(`· to mark or re-mark: ${mark.length} (${toPurge} with video rows to purge) · to restore: ${restore.length}`);
  if (!APPLY) {
    console.log('· nothing written — pass --apply');
    db.close();
    return;
  }

  const samples = db.prepare(
    `SELECT title FROM playlist_videos WHERE playlist_id = ? ORDER BY position LIMIT ${SAMPLE}`
  );
  const setMark = db.prepare(
    `UPDATE playlists SET disposition = ?, disposition_reason = ?,
            sample_titles = COALESCE(?, sample_titles),
            videos_purged_at = CASE WHEN ? THEN ? ELSE videos_purged_at END
      WHERE id = ?`
  );
  const dropVideos = db.prepare(`DELETE FROM videos WHERE playlist_id = ?`);
  const dropMembers = db.prepare(`DELETE FROM playlist_videos WHERE playlist_id = ?`);
  const park = db.prepare(
    `INSERT INTO jobs (type, target, status, attempts, last_error, next_retry_at, updated_at)
     VALUES ('videos', ?, 'parked', 0, ?, ?, ?)
     ON CONFLICT(type, target) DO UPDATE SET status = 'parked', last_error = excluded.last_error,
                                             updated_at = excluded.updated_at`
  );
  const unmark = db.prepare(
    `UPDATE playlists SET disposition = NULL, disposition_reason = NULL,
            videos_purged_at = NULL,
            videos_fetched_at = CASE WHEN ? THEN NULL ELSE videos_fetched_at END
      WHERE id = ?`
  );
  const requeue = db.prepare(
    `INSERT INTO jobs (type, target, status, attempts, next_retry_at, updated_at)
     VALUES ('videos', ?, 'pending', 0, ?, ?)
     ON CONFLICT(type, target) DO UPDATE SET status = 'pending', attempts = 0,
                                             next_retry_at = excluded.next_retry_at, updated_at = excluded.updated_at`
  );

  let restored = 0;
  db.transaction(() => {
    for (const r of restore) {
      unmark.run(r.purged ? 1 : 0, r.id);
      if (r.purged) requeue.run(r.id, new Date().toISOString(), new Date().toISOString());
      restored += 1;
    }
  })();

  /*
   * A binding a reader could publish, with no list of its own: walked before
   * `playlist_videos` existed and robbed since by an overlapping playlist, or
   * never walked. A reader judges on the lectures, so it is walked again.
   * Re-queueing on an empty `videos` ping-ponged (2026-09-27, data-traps.md):
   * the walk that fills this playlist robs the next. Its own list stays put,
   * so this settles in one walk.
   */
  const listless = db
    .prepare(
      `SELECT p.id FROM playlists p
         JOIN matches m ON m.playlist_id = p.id
         LEFT JOIN jobs j ON j.type = 'videos' AND j.target = p.id
        WHERE p.alive = 1 AND p.disposition IS NULL AND p.sample_titles IS NULL
          AND m.course_id IS NOT NULL AND m.reviewed = 0 AND m.confidence >= ?
          AND p.video_count >= ? AND COALESCE(j.status, '') <> 'pending'
          AND NOT EXISTS (SELECT 1 FROM playlist_videos x WHERE x.playlist_id = p.id)`
    )
    .all(READ_THRESHOLD, MIN_VIDEOS) as Array<{ id: string }>;
  db.transaction(() => {
    const now = new Date().toISOString();
    for (const { id } of listless) requeue.run(id, now, now);
  })();
  if (listless.length) console.log(`· ${listless.length} bound playlists with no list of their own queued for a walk`);

  // In slices, so a purge of millions of rows neither holds one enormous
  // transaction nor loses everything to a ^C.
  const todo = mark.slice(0, LIMIT);
  let marked = 0;
  let purged = 0;
  let videos = 0;
  const SLICE = 2000;
  for (let at = 0; at < todo.length; at += SLICE) {
    db.transaction(() => {
      const now = new Date().toISOString();
      for (const m of todo.slice(at, at + SLICE)) {
        let sample: string | null = null;
        if (m.purge) {
          const titles = (samples.all(m.id) as Array<{ title: string | null }>)
            .map((v) => (v.title ?? '').trim())
            .filter(Boolean);
          sample = titles.length ? JSON.stringify(titles) : null;
          videos += dropVideos.run(m.id).changes;
          dropMembers.run(m.id);
          park.run(m.id, `parked: ${m.disposition} (${m.reason})`, now, now);
          purged += 1;
        }
        setMark.run(m.disposition, m.reason, sample, m.purge ? 1 : 0, now, m.id);
        marked += 1;
      }
    })();
    if (todo.length > SLICE) console.log(`  … ${Math.min(at + SLICE, todo.length)} of ${todo.length}`);
  }

  console.log(
    `✓ cache:dispose: ${marked} marked, ${purged} purged (${videos} video rows), ${restored} restored` +
      (mark.length > todo.length ? ` · ${mark.length - todo.length} left — run it again` : '')
  );
  console.log('· pages freed inside the file; `make prune COMPACT=1` gives the disk back');
  db.close();
}

try {
  main();
} catch (error) {
  reportRunError(error);
}
