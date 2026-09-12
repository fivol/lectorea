/**
 * Scratch: which channels does the catalogue keep choosing but never crawl?
 *
 * Every playlist bound to a course names a channel. A channel that keeps
 * turning up in those decisions and is missing from `data/channels.yaml` is a
 * hole in that file — it reached the catalogue sideways, through an
 * awesome-list or a mined description, and its other courses were never looked
 * at. That is a far better signal than any «best channels» listicle: it is the
 * catalogue's own revealed preference.
 *
 * Costs nothing — a query over cache.db and the two YAML files.
 *
 *   pnpm tsx scripts/_holes.ts [minimum]
 *   pnpm tsx scripts/_holes.ts 2 --by=bound      # the old order, revealed preference alone
 *   pnpm tsx scripts/_holes.ts 2 --candidates=60 # a vet-ready file on stdout
 *   pnpm tsx scripts/_holes.ts 1 --lang=en       # the single-binding tier, English shelves first
 *
 * **The order is a spending decision, not a verdict.** `_vet.ts` costs
 * `1 + known/50` units a channel, so vetting the list top-down by `bound`
 * alone spends its most expensive units first: on 2026-09-09 that put *Anil
 * Kumar* fourth — 760 known playlists, 44 units — to read back a Toronto
 * nature diary and a Grade 8 bin, while *James Cook Math* («Calculus I:
 * Spring 2024», «Calculus II: Spring 2023») sat below it at 2 units. Eight
 * channels exhausted the day's remaining ledger.
 *
 * So the rank is **value per unit of vetting**: the bindings the channel has
 * already given, weighted by how much of its shelf is semester-shaped, over
 * what it costs to look. Every signal is already on disk.
 *
 * `shape` is the share of a channel's known playlists holding 10–90 videos.
 * [data-traps.md](../docs/agents/data-traps.md#a-course-cannot-be-told-from-a-
 * topic-bin-by-its-size) measured that a *playlist* cannot be refused on its
 * size — the distributions either side of a vetted channel are the same — and
 * that result stands. This does not refuse anything: every candidate is still
 * printed and `_vet.ts` still decides against the API. It only says which one
 * to look at first, and a channel whose whole shelf is 500-video bins is worth
 * looking at after one whose shelf is semesters.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { paths } from './lib/config.js';
import { MATCH_THRESHOLD, openDb } from './lib/db.js';

const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith('--'));
const minimum = Number(argv.find((a) => !a.startsWith('--')) ?? 2);
const orderBy = (flags.find((f) => f.startsWith('--by='))?.slice(5) ?? 'value') as
  | 'value'
  | 'bound';
/** `--candidates=N` prints N ids with the title as a note — the shape _vet.ts reads. */
const candidates = Number(flags.find((f) => f.startsWith('--candidates='))?.slice(13) ?? 0);
/**
 * `--lang=en` puts channels whose bound playlists are titled in Latin script
 * first. `playlists.lang` is null on most rows, so the script of the title is
 * the proxy — crude, and enough to aim a launch-season day at English shelves:
 * once the list is down to single bindings nothing else separates 6000
 * candidates, and on 2026-09-12 the tier ordered this way accepted 38% and
 * 31% against the 26% its unordered tail had read at the day before.
 */
const lang = flags.find((f) => f.startsWith('--lang='))?.slice(7);
const db = openDb({ readonly: true });

const listed = new Set<string>();
for (const entry of (parse(fs.readFileSync(path.join(paths.data, 'channels.yaml'), 'utf8')) ??
  []) as Array<{ id: string }>)
  listed.add(entry.id.toLowerCase());

/**
 * A channel already read and rejected is not a candidate, and it used to be
 * proposed again every hunt — at the *top*, because the ranking likes a channel
 * that gives many bindings, and a refused one gives them for the same reason it
 * was refused. Of the 300 highest-ranked candidates on 2026-09-10, 15 were
 * refusals already written down in docs/channel-hunt.md and they cost 142 units
 * to re-vet. `data/channels-refused.yaml` is that prose in a form this can
 * subtract; deleting a line there is how a refusal is reversed.
 */
const refusedPath = path.join(paths.data, 'channels-refused.yaml');
const refused = new Set<string>();
if (fs.existsSync(refusedPath))
  for (const entry of (parse(fs.readFileSync(refusedPath, 'utf8')) ?? []) as Array<{ id: string }>)
    if (entry?.id) refused.add(entry.id.toLowerCase());

const overrides = parse(fs.readFileSync(path.join(paths.data, 'overrides.yaml'), 'utf8')) as {
  matches?: Record<string, string | null>;
} | null;
const decided = Object.entries(overrides?.matches ?? {})
  .filter(([, course]) => course)
  .map(([playlist]) => playlist);

/**
 * Bound means bound by a person or confidently by a pass — a weak guess is not
 * a preference, it is a coin toss, and counting it would rank the channels the
 * rules are worst at rather than the ones the catalogue wants.
 *
 * And a binding a reader has since refused is not a preference either — it is
 * the catalogue saying no, in the one table that outranks the pass. On
 * 2026-09-12, once every channel with two or more confident bindings had been
 * vetted and read, 9725 channels were left holding one; **2436 of them held
 * nothing but a `not-a-course` verdict**, and this query ranked each of them
 * beside a channel whose one binding a reader had confirmed. A hand decision
 * in overrides.yaml still counts whatever the verdicts table says, because it
 * outranks that too.
 */
const rows = db
  .prepare(
    `SELECT c.id, c.title, c.handle, count(*) AS bound
     FROM matches m
     JOIN playlists p ON p.id = m.playlist_id
     JOIN channels c ON c.id = p.channel_id
     LEFT JOIN verdicts v ON v.playlist_id = m.playlist_id
     WHERE p.alive = 1 AND m.course_id IS NOT NULL
       AND (m.reviewed = 1 OR m.confidence >= ? OR m.playlist_id IN (${decided
         .map(() => '?')
         .join(',') || "''"}))
       AND (v.verdict IS NULL OR v.verdict IN ('ok', 'wrong-course')
            OR m.playlist_id IN (${decided.map(() => '?').join(',') || "''"}))
     GROUP BY c.id
     ORDER BY bound DESC`
  )
  .all(MATCH_THRESHOLD, ...decided, ...decided) as Array<{
  id: string;
  title: string | null;
  handle: string | null;
  bound: number;
}>;

const holes = rows.filter(
  (row) =>
    row.bound >= minimum &&
    !listed.has(row.id.toLowerCase()) &&
    !refused.has(row.id.toLowerCase()) &&
    !(row.handle && listed.has(row.handle.toLowerCase())) &&
    !(row.handle && refused.has(row.handle.toLowerCase()))
);

/**
 * The semester band, in videos. Wide on purpose: it separates a shelf of
 * courses from a shelf of topic bins, and is never asked about one playlist.
 */
const SEMESTER_MIN = 10;
const SEMESTER_MAX = 90;

const shapeOf = db.prepare(
  `SELECT count(*) AS known,
          sum(CASE WHEN video_count BETWEEN ? AND ? THEN 1 ELSE 0 END) AS semesters,
          max(video_count) AS biggest
   FROM playlists WHERE channel_id = ? AND alive = 1`
);

/** The titles the channel is bound by — what `--lang` reads the script off. */
const boundTitles = db.prepare(
  `SELECT p.title FROM matches m JOIN playlists p ON p.id = m.playlist_id
    WHERE p.channel_id = ? AND p.alive = 1 AND m.course_id IS NOT NULL AND m.confidence >= ?`
);
const latinShare = (channelId: string): number => {
  const titles = (boundTitles.all(channelId, MATCH_THRESHOLD) as Array<{ title: string | null }>)
    .map((r) => r.title ?? '')
    .filter(Boolean);
  if (!titles.length) return 0;
  const latin = titles.filter((t) => /[A-Za-z]/.test(t) && !/[\u0400-\u04FF]/.test(t)).length;
  return latin / titles.length;
};

const scored = holes.map((row) => {
  const s = shapeOf.get(SEMESTER_MIN, SEMESTER_MAX, row.id) as {
    known: number;
    semesters: number | null;
    biggest: number | null;
  };
  const known = s.known || 0;
  const shape = known ? (s.semesters ?? 0) / known : 0;
  // What `_vet.ts` will actually charge: one call for the channel, one per
  // page of fifty playlists. `known` understates a channel the crawl has only
  // partly seen, so this is a floor — which is the right side to err on.
  const cost = 1 + Math.ceil(known / 50);
  return {
    ...row,
    known,
    shape,
    semesters: s.semesters ?? 0,
    biggest: s.biggest ?? 0,
    cost,
    value: (row.bound * shape) / cost,
    latin: lang === 'en' ? latinShare(row.id) : 0,
  };
});

// Equal value is common once the list is down to single bindings — every
// «1 bound, 1 known, in band» scores the same — so the channel whose known
// shelf holds more semester-shaped playlists goes first: more evidence of a
// shelf, for the same unit of vetting.
scored.sort((a, b) =>
  orderBy === 'bound'
    ? b.bound - a.bound
    : b.latin - a.latin || b.value - a.value || b.semesters - a.semesters
);

if (candidates > 0) {
  for (const row of scored.slice(0, candidates))
    console.log(`${row.id}  # ${row.title ?? ''} — ${row.bound} bound, shape ${(row.shape * 100).toFixed(0)}%, ~${row.cost}u`);
  db.close();
  process.exit(0);
}

console.log(
  `${holes.length} channels own ${minimum}+ bound playlists, are not in channels.yaml` +
    ` and are not already refused (of ${rows.length} channels with any, ${refused.size} refused)` +
    ` · ordered by ${orderBy}`
);
for (const row of scored) {
  console.log(
    `${String(row.bound).padStart(4)} bound · ${String(row.known).padStart(4)} known · ` +
      `shape ${String(Math.round(row.shape * 100)).padStart(3)}% · biggest ${String(row.biggest).padStart(5)} · ` +
      `~${String(row.cost).padStart(3)}u · ${row.handle ?? row.id}  ${row.title ?? ''}`
  );
}
console.log('\n· check a candidate with `pnpm tsx scripts/_vet.ts`, the bar is docs/harvest.md');
console.log('· `--candidates=N` writes the top N in the shape _vet.ts reads');
db.close();
