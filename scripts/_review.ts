/**
 * Scratch: hand the published bindings to a reader, in batches, and take the
 * verdicts back.
 *
 * There is no nightly path: the reading is done by `_read.ts` inside a session
 * (headless `claude -p` on the session's own login, one call a batch), which
 * is why this is a scratch script and not a pipeline step. Until it runs the
 * gate is safe in the right direction — an unconfirmed binding does not
 * publish, so the catalogue goes quiet rather than wrong. Two modes:
 *
 *   pnpm tsx scripts/_review.ts export <dir> [--size=150]   # batches + the course list
 *   pnpm tsx scripts/_review.ts import <dir>                # verdict files → cache.db
 *
 * The export is the whole queue, new bindings first and then every verdict
 * given under an older `READER_VERSION` (lib/review.ts) — so a harvest that
 * reads until its budget runs out settles today's crawl before it spends a
 * token re-reading the past. Every verdict written is stamped with the current
 * version.
 *
 * A batch is deliberately small enough to read whole: the failure mode this
 * catches is a title that names one course and teaches another, which is only
 * visible when the reader is actually reading rather than skimming a wall.
 */
import fs from 'node:fs';
import path from 'node:path';
import { lectureTitles, openDb } from './lib/db.js';
import { kindFits } from './lib/disposition.js';
import { reportRunError } from './lib/exit.js';
import { READER_VERSION, reviewQueue, type ReviewRow } from './lib/review.js';
import { loadSources } from './lib/sources.js';

type Row = ReviewRow;

/** A row as a reader gets it: the binding, and what it actually holds. */
type ExportRow = Row & { median: number | null; lectures: string[] };

function exportBatches(dir: string, size: number): void {
  // Writable on purpose: a readonly open skips the schema pass, so the verdicts
  // table would not exist yet on the first run — see the note in lib/db.ts.
  const db = openDb();
  const sources = loadSources();

  const { fresh, pen, stale, unwalked } = reviewQueue(db, sources);
  const rows = [...fresh, ...pen, ...stale];

  fs.mkdirSync(dir, { recursive: true });

  // The course list is the reader's whole frame of reference: "wrong course"
  // is only answerable against the set of courses that exist.
  const courses = sources.courses
    .map((c) => {
      const names = (sources.courseNames.get(c.id) ?? []).slice(0, 3).join(' / ');
      return `${c.id}\t${names}`;
    })
    .sort();
  fs.writeFileSync(path.join(dir, 'courses.txt'), courses.join('\n') + '\n');

  // What the title cannot say, the lectures do. A reader shown the title, the
  // count and the channel passed everything named like a course: on
  // 2026-09-23 an audit that added the first eight lecture titles and the
  // median length refused 24% of a random sample of the *published* bindings
  // and 46% of each course's top two — compilations of other people's talks,
  // exam walkthroughs, shorts, a word that happened to match. Six titles of
  // seventy characters are enough to see that and are 30 K tokens a batch of
  // 150, where eight of ninety were 40 K. A row whose videos have not been
  // walked yet is not sent at all (lib/review.ts) — it waits for the walk.

  // A playlist `cache:dispose` has purged keeps its first eight titles in
  // `sample_titles`, and a second reading of it reads those instead.
  const own = db.prepare(`SELECT median_seconds, sample_titles FROM playlists WHERE id = ?`);
  const enriched: ExportRow[] = rows.map((row) => {
    const kept = own.get(row.id) as { median_seconds: number | null; sample_titles: string | null } | undefined;
    const walked = lectureTitles(db, row.id, 6);
    const titles = walked.length ? walked : kept?.sample_titles ? (JSON.parse(kept.sample_titles) as string[]) : [];
    return {
      ...row,
      median: kept?.median_seconds ?? null,
      lectures: titles
        .slice(0, 6)
        .map((title) => title.replace(/\s+/g, ' ').trim().slice(0, 70))
        .filter(Boolean),
    };
  });

  let n = 0;
  for (let at = 0; at < enriched.length; at += size) {
    const batch = enriched.slice(at, at + size);
    const file = path.join(dir, `batch-${String(++n).padStart(3, '0')}.json`);
    fs.writeFileSync(file, JSON.stringify(batch, null, 1));
  }
  console.log(
    `· ${rows.length} bindings to review → ${n} batches of ${size} in ${dir} — ` +
      `${fresh.length} new, then ${pen.length} from the 0.72 pen, then ${stale.length} judged under a ` +
      `reader older than v${READER_VERSION} or without the lectures · ${unwalked} wait for their videos to be walked`
  );
  console.log(`· the course list every verdict is judged against: ${dir}/courses.txt`);
  db.close();
}

function importVerdicts(dir: string): void {
  const db = openDb();
  const sources = loadSources();
  const courseIds = new Set(sources.courses.map((c) => c.id));

  const write = db.prepare(
    `INSERT INTO verdicts (playlist_id, verdict, course_id, suggested_course, note, model, checked_at, kind, version, lectures)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${READER_VERSION}, ?)
     ON CONFLICT(playlist_id) DO UPDATE SET
       verdict = excluded.verdict, course_id = excluded.course_id, kind = excluded.kind,
       version = excluded.version, lectures = excluded.lectures,
       suggested_course = excluded.suggested_course,
       note = excluded.note, model = excluded.model, checked_at = excluded.checked_at`
  );

  /*
   * The course each batch put in front of the reader. Read back off the batch
   * file rather than off `matches`, because between an export and its import
   * the rules may have moved the binding — and what the verdict is *about* is
   * the line the reader actually saw.
   */
  const asked = new Map<string, string>();
  // And how many lecture titles it showed: a verdict on none publishes nothing.
  const shown = new Map<string, number>();
  for (const file of fs.readdirSync(dir).filter((f) => /^batch-.*\.json$/.test(f))) {
    for (const row of JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as ExportRow[]) {
      asked.set(row.id, row.course);
      shown.set(row.id, row.lectures?.length ?? 0);
    }
  }

  const files = fs.readdirSync(dir).filter((f) => /^verdicts-.*\.json$/.test(f));
  const counts: Record<string, number> = {};
  let written = 0;
  let dropped = 0;
  const now = new Date().toISOString();

  for (const file of files) {
    const rows = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as Array<{
      id: string;
      verdict: string;
      kind?: string | null;
      course?: string | null;
      note?: string | null;
    }>;
    for (const row of rows) {
      if (!['ok', 'wrong-course', 'not-a-course', 'unsure'].includes(row.verdict)) {
        dropped += 1;
        continue;
      }
      // A suggested course that is not a course of this catalogue is not a
      // suggestion, it is a typo — and silently storing it would publish a
      // binding to nothing.
      const suggested = row.course && courseIds.has(row.course) ? row.course : null;
      const judged = asked.get(row.id) ?? null;
      // A kind that does not fit the verdict is stored as none — the row then
      // reads like a title-only verdict. It is still stamped current: the reader
      // did answer this version, and asking again would pay for the same answer.
      const kind = kindFits(row.verdict, row.kind) ? (row.kind ?? null) : null;
      if (row.verdict === 'wrong-course' && !suggested) {
        // Real material, but under a subject this catalogue does not have.
        write.run(row.id, 'not-a-course', judged, null, row.note ?? null, 'agent', now, 'offtopic', shown.get(row.id) ?? 0);
        counts['not-a-course'] = (counts['not-a-course'] ?? 0) + 1;
        written += 1;
        continue;
      }
      write.run(row.id, row.verdict, judged, suggested, row.note ?? null, 'agent', now, kind, shown.get(row.id) ?? 0);
      const key = kind ? `${row.verdict} · ${kind}` : row.verdict;
      counts[key] = (counts[key] ?? 0) + 1;
      written += 1;
    }
  }

  console.log(`· ${files.length} verdict files · ${written} verdicts written`);
  for (const [verdict, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    console.log(`   ${String(n).padStart(5)}  ${verdict}`);
  }
  if (dropped) console.log(`· ${dropped} rows dropped: verdict not one of the four`);
  db.close();
}

function main(): void {
  const [mode, dir, ...rest] = process.argv.slice(2);
  const size = Number(rest.find((a) => a.startsWith('--size='))?.slice(7) ?? 150) || 150;
  if (mode === 'export' && dir) return exportBatches(dir, size);
  if (mode === 'import' && dir) return importVerdicts(dir);
  console.log('usage: _review.ts export <dir> [--size=150] | import <dir>');
  process.exitCode = 1;
}

try {
  main();
} catch (error) {
  reportRunError(error);
}
