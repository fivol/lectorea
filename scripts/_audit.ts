/**
 * Scratch: is everything the site shows there on a reader's word?
 *
 * Reads the built catalogue (`public/data/playlists/*.json`, what a visitor
 * gets) against `cache.db` and checks every published playlist, not a sample:
 *
 *   provenance  a hand binding, or a verdict of the current `READER_VERSION`
 *               that answers this very pairing — `ok` on the bound course or
 *               `wrong-course` naming it — with a published kind;
 *   curation    `exam` / `collection` are hidden behind their type, `course`
 *               is not;
 *   floor       at least `MIN_VIDEOS` videos, alive;
 *   suspicion   shapes a reader may have waved through — shorts-length
 *               medians, junk words in the title or the lectures, bins.
 *               These are not violations: they are the rows to read again.
 *
 *   pnpm tsx scripts/_audit.ts                    # the table; exit 1 on a violation
 *   pnpm tsx scripts/_audit.ts --out=flagged.json # and the rows to re-read, in batch shape
 *
 * Read-only. Run it after `make data`, or it audits yesterday's build.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from './lib/db.js';
import { paths } from './lib/config.js';
import { loadSources } from './lib/sources.js';
import { MIN_VIDEOS, READER_VERSION } from './lib/review.js';
import { PUBLISHED_KINDS } from './lib/disposition.js';

type Built = {
  id: string;
  courseId: string;
  title: string;
  channelTitle?: string;
  videoCount: number;
  medianSeconds?: number;
  alive?: boolean;
  curation?: 'exam' | 'collection';
  videos?: Array<{ title: string; seconds: number }>;
};
type Verdict = {
  playlist_id: string;
  verdict: string;
  course_id: string | null;
  suggested_course: string | null;
  kind: string | null;
  version: number | null;
};

const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);

const db = openDb({ readonly: true });
const sources = loadSources();
const verdicts = new Map(
  (db.prepare(`SELECT playlist_id, verdict, course_id, suggested_course, kind, version FROM verdicts`).all() as Verdict[]).map(
    (v) => [v.playlist_id, v]
  )
);
const matches = new Map(
  (db.prepare(`SELECT playlist_id, course_id, reviewed FROM matches`).all() as Array<{
    playlist_id: string;
    course_id: string | null;
    reviewed: number;
  }>).map((m) => [m.playlist_id, m])
);

const dir = path.join(paths.root, 'public', 'data', 'playlists');
const built: Built[] = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Built[]);

// Words that name what is not a lecture. Matched on whole words, in the title
// and in the lectures; a lecture list is flagged when a third of it matches.
const JUNK =
  /(#shorts?\b|\bshorts?\b|\btrailer\b|\bteaser\b|\bpromo\b|\bhighlights?\b|\bgameplay\b|\blet'?s play\b|\blyrics?\b|\bofficial (music )?video\b|\bkaraoke\b|\breaction\b|\bvlog\b|\bunboxing\b|\basmr\b|\bsermon\b|\bmotivation(al)?\b|\bpodcast\b|\bepisode\b|\binterview\b|\bwebinar\b|\blive ?stream\b|\bпрямой эфир\b|\bстрим\b|\bпроповедь\b|\bклип\b|\bпесня\b|\bобзор\b|\bвебинар\b|\bподкаст\b|\bинтервью\b)/i;
const BIN =
  /(\buploads\b|\bpopular\b|\bfavou?rites?\b|\bliked videos\b|\bwatch later\b|\bmix\b|\bрандом|\bвсе видео\b|\bпопулярн|\b(19|20)\d\d\b.*\b(lectures|talks|videos)\b)/i;

const violations = new Map<string, Built[]>();
const flagged = new Map<string, { row: Built; why: string[] }>();
const provenance = { hand: 0, current: 0 };
const kinds = new Map<string, number>();
const perCourse = new Map<string, { visible: number; hidden: number }>();

const violate = (what: string, row: Built) => violations.set(what, [...(violations.get(what) ?? []), row]);

for (const row of built) {
  const c = perCourse.get(row.courseId) ?? { visible: 0, hidden: 0 };
  row.curation ? c.hidden++ : c.visible++;
  perCourse.set(row.courseId, c);

  const match = matches.get(row.id);
  const hand = row.id in sources.overrides.matches || match?.reviewed === 1;
  if (hand) {
    provenance.hand++;
    const v = verdicts.get(row.id);
    const chosen = row.id in sources.overrides.matches ? [sources.overrides.matches[row.id]].flat() : [match?.course_id];
    const want = v?.course_id != null && chosen.includes(v.course_id) && (v.kind === 'exam' || v.kind === 'collection') ? v.kind : undefined;
    if ((row.curation ?? undefined) !== want) violate(`hand ${want ?? 'course'} shown as ${row.curation ?? 'visible'}`, row);
    if (!v || v.version !== READER_VERSION) violate('hand binding no current reader has seen', row);
  } else {
    const v = verdicts.get(row.id);
    const onThis =
      v && ((v.verdict === 'ok' && (v.course_id ?? match?.course_id) === row.courseId) ||
        (v.verdict === 'wrong-course' && v.suggested_course === row.courseId));
    if (!v) violate('published without a verdict', row);
    else if (v.version !== READER_VERSION) violate(`published on a v${v.version ?? 1} verdict`, row);
    else if (!onThis) violate('verdict answers another pairing', row);
    else if (!(PUBLISHED_KINDS as readonly string[]).includes(v.kind ?? '')) violate('verdict without a published kind', row);
    else {
      provenance.current++;
      kinds.set(v.kind!, (kinds.get(v.kind!) ?? 0) + 1);
      const want = v.kind === 'course' ? undefined : v.kind;
      if ((row.curation ?? undefined) !== want) violate(`kind ${v.kind} shown as ${row.curation ?? 'visible'}`, row);
    }
    if ((row.videoCount ?? 0) < MIN_VIDEOS) violate(`under ${MIN_VIDEOS} videos`, row);
  }
  if (row.alive === false) violate('dead playlist published', row);
  if (!row.videos?.length) violate('published without its lectures', row);

  // Suspicion, on what a visitor sees without asking for a type.
  if (row.curation) continue;
  const why: string[] = [];
  if ((row.medianSeconds ?? 0) > 0 && row.medianSeconds! < 240) why.push(`median ${row.medianSeconds}s`);
  if (JUNK.test(row.title)) why.push(`title: ${row.title.match(JUNK)![0]}`);
  if (BIN.test(row.title)) why.push(`bin: ${row.title.match(BIN)![0]}`);
  const lectures = row.videos ?? [];
  const junkLectures = lectures.filter((l) => JUNK.test(l.title)).length;
  if (lectures.length >= 6 && junkLectures / lectures.length >= 1 / 3) why.push(`${junkLectures}/${lectures.length} lectures junk-worded`);
  if (row.videoCount > 400) why.push(`${row.videoCount} videos`);
  if (why.length) flagged.set(`${row.id}|${row.courseId}`, { row, why });
}

const pct = (n: number) => `${((100 * n) / built.length).toFixed(2)}%`;
console.log(`▸ ${built.length} published rows (${new Set(built.map((r) => r.id)).size} playlists) in ${perCourse.size} courses`);
console.log(`  provenance: current reader ${provenance.current} · hand ${provenance.hand}`);
console.log(`  kinds: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(' · ')}`);
if (!violations.size) console.log('✓ no violations');
for (const [what, rows] of violations) {
  console.log(`✗ ${what}: ${rows.length} (${pct(rows.length)})`);
  for (const r of rows.slice(0, 5)) console.log(`    ${r.id} ${r.courseId} — ${r.title.slice(0, 80)}`);
}
const thin = [...perCourse].filter(([, c]) => c.visible === 0).map(([id]) => id);
const missing = sources.courses.map((c) => c.id).filter((id) => !perCourse.has(id));
if (thin.length) console.log(`! courses with nothing visible: ${thin.join(', ')}`);
if (missing.length) console.log(`! courses with nothing published: ${missing.join(', ')}`);
const reasons = new Map<string, number>();
for (const { why } of flagged.values())
  for (const w of why) {
    const key = w.replace(/\d+/g, 'N').replace(/: .*/, '');
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }
console.log(`? ${flagged.size} visible rows to re-read (${pct(flagged.size)}): ${[...reasons].map(([k, n]) => `${k} ${n}`).join(' · ')}`);

if (out) {
  const rows = [...flagged.values()].map(({ row, why }) => ({
    id: row.id,
    title: row.title,
    videos: row.videoCount,
    course: row.courseId,
    channel: row.channelTitle ?? '',
    median: row.medianSeconds ?? 0,
    lectures: (row.videos ?? []).slice(0, 6).map((v) => v.title),
    why,
  }));
  fs.writeFileSync(out, JSON.stringify(rows, null, 1));
  console.log(`· ${rows.length} rows written to ${out}`);
}
process.exitCode = violations.size ? 1 : 0;
