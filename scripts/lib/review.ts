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
import { MATCH_THRESHOLD, READ_THRESHOLD, type Db } from './db.js';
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

/**
 * Which reading of the brief a verdict was given under. **Bump it when a change
 * to `.claude/skills/harvest/references/review-brief.md` changes what a verdict
 * means** — not for a reworded sentence, for a new question or a new answer.
 *
 * Every verdict below it stays in force (the catalogue does not go dark while
 * it is re-read) and is asked again *after* the new bindings of the day, inside
 * the same token budget: `reviewQueue` puts it in `stale`, the export cuts it
 * into the batches after `fresh`, and `_read.ts` stops where the day's budget
 * does. So a bump is paid for over days of ordinary harvests, never in one.
 *
 *   1 — title, count and channel (null in the column: before versions existed)
 *   2 — plus the median and the first lecture titles, and a `kind` per row
 *       (2026-09-23: compilations and exam drill hidden, not refused)
 */
export const READER_VERSION = 2;

type Candidate = ReviewRow & { views: number; confidence: number; walked: number };

/**
 * Everything a reader should see, in three parts: `fresh` — confident
 * bindings nobody has judged, or whose course moved since — `pen` — the same
 * for the 0.72 rung under `MATCH_THRESHOLD` (see `READ_THRESHOLD`), Latin
 * titles and the most-watched first — and `stale` — current verdicts given
 * under an older `READER_VERSION`. The export reads them in that order.
 */
export function reviewQueue(
  db: Db,
  sources: Sources
): { fresh: ReviewRow[]; pen: ReviewRow[]; stale: ReviewRow[]; unwalked: number } {
  // A hand decision already outranks every pass, so it needs no reader; and a
  // row already judged is not asked twice — unless the binding has moved under
  // it, because the answer was about the pairing. `course_id` is null on the
  // rows written before it existed, and those are taken as still current.
  const settled = new Set(Object.keys(sources.overrides.matches));
  const judged = new Map(
    (
      db.prepare(`SELECT playlist_id, course_id, verdict, version, lectures FROM verdicts`).all() as Array<{
        playlist_id: string;
        course_id: string | null;
        verdict: string;
        version: number | null;
        lectures: number | null;
      }>
    ).map((r) => [r.playlist_id, r])
  );

  const rows = (
    db
      .prepare(
        `SELECT p.id, p.title, p.video_count AS videos, m.course_id AS course,
                COALESCE(c.title, p.channel_id) AS channel, COALESCE(p.views, 0) AS views,
                m.confidence,
                (p.sample_titles IS NOT NULL
                  OR EXISTS (SELECT 1 FROM playlist_videos x WHERE x.playlist_id = p.id)) AS walked
           FROM playlists p
           JOIN matches m ON m.playlist_id = p.id
           LEFT JOIN channels c ON c.id = p.channel_id
          WHERE p.alive = 1 AND m.course_id IS NOT NULL AND m.confidence >= ?
            AND m.reviewed = 0 AND p.title IS NOT NULL AND p.video_count >= ?`
      )
      .all(READ_THRESHOLD, MIN_VIDEOS) as Candidate[]
  ).filter((r) => !settled.has(r.id));

  /*
   * A reader judges on the lectures, not the title — the title is what the
   * rules already read. So a row whose videos are not walked yet is not sent:
   * it waits for the walk (the queue walks bound rows first) and is counted in
   * `unwalked`. On 2026-09-28 571 `ok`s had been given on a title alone
   * because the export sent such rows «without them»; a verdict like that
   * (`lectures = 0`) publishes nothing and is asked again here — a blind `ok`
   * with the new bindings, a blind refusal with the stale ones.
   */
  const fresh: Candidate[] = [];
  const pen: Candidate[] = [];
  const stale: Candidate[] = [];
  let unwalked = 0;
  for (const r of rows) {
    const verdict = judged.get(r.id);
    const moved = verdict?.course_id != null && verdict.course_id !== r.course;
    const blind = verdict != null && (verdict.lectures ?? 0) === 0;
    const due = !verdict || moved || blind || (verdict.version ?? 1) < READER_VERSION;
    if (!due) continue;
    const open = !verdict || moved || (blind && ['ok', 'wrong-course'].includes(verdict.verdict));
    if (!r.walked) {
      // A refusal whose videos were purged stays a refusal: it publishes
      // nothing, and walking it back costs units for a no a reader gave.
      if (open) unwalked += 1;
      continue;
    }
    if (open) {
      (r.confidence >= MATCH_THRESHOLD ? fresh : pen).push(r);
    } else stale.push(r);
  }
  // English is the launch audience, and a pen of ~9000 rows is read over days.
  const cyrillic = (r: Candidate) => (/[\u0400-\u04FF]/.test(r.title) ? 1 : 0);
  pen.sort((a, b) => cyrillic(a) - cyrillic(b) || b.views - a.views);

  /*
   * The stale part in the order it is worth re-reading: what the site shows
   * first (a wrong `ok` is the one a visitor meets), then refusals (a
   * compilation or an exam drill a title-only reader threw away), then
   * `unsure`. Inside each, the top of every course before the tail of any — a
   * course's two most-watched rows were refused twice as often as its middle,
   * and they are what a visitor opens first.
   */
  const rank = new Map<string, number>();
  const byCourse = new Map<string, Candidate[]>();
  for (const r of stale) {
    const list = byCourse.get(r.course);
    if (list) list.push(r);
    else byCourse.set(r.course, [r]);
  }
  for (const list of byCourse.values()) {
    list.sort((a, b) => b.views - a.views).forEach((r, i) => rank.set(r.id, i));
  }
  const tier = (verdict: string) => (verdict === 'not-a-course' ? 1 : verdict === 'unsure' ? 2 : 0);
  stale.sort(
    (a, b) =>
      tier(judged.get(a.id)!.verdict) - tier(judged.get(b.id)!.verdict) || rank.get(a.id)! - rank.get(b.id)!
  );

  const strip = ({ views: _views, confidence: _confidence, walked: _walked, ...row }: Candidate): ReviewRow => row;
  return { fresh: fresh.map(strip), pen: pen.map(strip), stale: stale.map(strip), unwalked };
}

/** The whole queue in the order the export cuts batches from: fresh, the pen, then stale. */
export function reviewableRows(db: Db, sources: Sources): ReviewRow[] {
  const { fresh, pen, stale } = reviewQueue(db, sources);
  return [...fresh, ...pen, ...stale];
}
