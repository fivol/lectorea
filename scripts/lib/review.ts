/**
 * The one definition of "this binding is waiting for a reader".
 *
 * It lives here because it used to live in two places. `_review.ts export`
 * selected the rows, `_day.ts` counted them with a second, looser query, and
 * the two drifted: on 2026-09-03 the ledger promised `41 bindings wait on a
 * reader ≈ 1 batches` and the export produced **0**, because `_day.ts` knew
 * nothing about `matches.reviewed`, about `video_count > 0`, or about the 2328
 * hand decisions in `overrides.matches` that outrank every pass. A day that
 * believed the ledger would have gone looking for a review round that did not
 * exist — the same shape as the 2026-09-02 trap where the export silently
 * shrank to nothing and `_day.ts` still promised twelve batches.
 *
 * So: one selector, both callers. A count that disagrees with the export is not
 * possible any more, because the count *is* the export.
 */
import type { Db } from './db.js';
import type { Sources } from './sources.js';

export type ReviewRow = {
  id: string;
  title: string;
  videos: number;
  course: string;
  channel: string;
};

/**
 * Bindings the rules made confidently that nobody has confirmed yet, in the
 * order the batches are cut from.
 *
 * `video_count >= MIN_VIDEOS` sits beside `title IS NOT NULL` for the same
 * reason and was learned the same way, twice: a binding made from a search
 * result before its metadata call has landed carries no count (`0`, not
 * `NULL`), and the brief leans on the count for three of its refusals — empty
 * playlists, 2–5 video fragments, and the thousand-video bin. An unresolved row
 * is not a hard question, it is an unasked one; it waits for
 * `pnpm data:refresh --metadata` instead. And a row under the floor is not a
 * question either — the brief's own answer is `not-a-course`, so it is not
 * asked.
 */
/**
 * The floor the whole project uses for "a course, not a fragment" — `_hunt.ts`
 * refuses a search hit under it, `_refusals.ts` and `_gaps.ts` count from it,
 * and the reading brief tells a reader that 2–5 videos is `not-a-course`. It
 * used to be applied by the reader and not by the export, and on 2026-09-11
 * that was 163 of the first 600 rows read — every one refused, at a reader's
 * cost each — and 75% of the 2375 sub-8 rows ever judged before that. A row
 * that gains lectures becomes reviewable at the next export; nothing is lost
 * by waiting, and an unconfirmed row does not publish.
 *
 * `08-build.ts` applies it too, and that is the gate that matters: until
 * 2026-09-23 it did not, and 563 playlists under the floor were on the site on
 * the strength of verdicts given before the export learnt it, or of lists
 * that shrank after a reader said yes — three of them topping their course.
 */
export const MIN_VIDEOS = 8;

export function reviewableRows(
  db: Db,
  sources: Sources,
  options: { reread?: boolean } = {}
): ReviewRow[] {
  // A hand decision already outranks every pass, so it needs no reader; and a
  // row already judged is not asked twice — unless the binding has moved under
  // it, because the answer was about the pairing. `course_id` is null on the
  // rows written before it existed, and those are taken as still current.
  const settled = new Set(Object.keys(sources.overrides.matches));
  const judged = new Map(
    (
      db.prepare(`SELECT playlist_id, course_id, verdict, kind FROM verdicts`).all() as Array<{
        playlist_id: string;
        course_id: string | null;
        verdict: string;
        kind: string | null;
      }>
    ).map((r) => [r.playlist_id, r])
  );

  const rows = (
    db
      .prepare(
        `SELECT p.id, p.title, p.video_count AS videos, m.course_id AS course,
                COALESCE(c.title, p.channel_id) AS channel, COALESCE(p.views, 0) AS views
           FROM playlists p
           JOIN matches m ON m.playlist_id = p.id
           LEFT JOIN channels c ON c.id = p.channel_id
          WHERE p.alive = 1 AND m.course_id IS NOT NULL AND m.confidence >= 0.75
            AND m.reviewed = 0 AND p.title IS NOT NULL AND p.video_count >= ?`
      )
      .all(MIN_VIDEOS) as Array<ReviewRow & { views: number }>
  ).filter((r) => !settled.has(r.id));

  if (!options.reread) {
    return rows
      .filter((r) => {
        const verdict = judged.get(r.id);
        if (!verdict) return true;
        return verdict.course_id != null && verdict.course_id !== r.course;
      })
      .map(({ views: _views, ...row }) => row);
  }

  /*
   * The second reading: a current verdict given from a title alone. Published
   * ones first (the catalogue is wrong where it shows something), and inside
   * that the top of every course before the tail of any — a course's two
   * most-watched rows were refused twice as often as its middle, and they are
   * what a visitor opens first. `unsure` is left alone: it publishes nothing.
   */
  const rank = new Map<string, number>();
  const byCourse = new Map<string, Array<ReviewRow & { views: number }>>();
  for (const r of rows) byCourse.set(r.course, [...(byCourse.get(r.course) ?? []), r]);
  for (const list of byCourse.values()) {
    list.sort((a, b) => b.views - a.views).forEach((r, i) => rank.set(r.id, i));
  }
  const tier = (verdict: string) => (verdict === 'not-a-course' ? 1 : 0);
  return rows
    .filter((r) => {
      const verdict = judged.get(r.id);
      if (!verdict || verdict.kind || verdict.verdict === 'unsure') return false;
      return verdict.course_id == null || verdict.course_id === r.course;
    })
    .sort(
      (a, b) =>
        tier(judged.get(a.id)!.verdict) - tier(judged.get(b.id)!.verdict) ||
        rank.get(a.id)! - rank.get(b.id)!
    )
    .map(({ views: _views, ...row }) => row);
}
