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
 */
const rows = db
  .prepare(
    `SELECT c.id, c.title, c.handle, count(*) AS bound
     FROM matches m
     JOIN playlists p ON p.id = m.playlist_id
     JOIN channels c ON c.id = p.channel_id
     WHERE p.alive = 1 AND m.course_id IS NOT NULL
       AND (m.reviewed = 1 OR m.confidence >= ? OR m.playlist_id IN (${decided
         .map(() => '?')
         .join(',') || "''"}))
     GROUP BY c.id
     ORDER BY bound DESC`
  )
  .all(MATCH_THRESHOLD, ...decided) as Array<{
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
  return { ...row, known, shape, biggest: s.biggest ?? 0, cost, value: (row.bound * shape) / cost };
});

scored.sort((a, b) => (orderBy === 'bound' ? b.bound - a.bound : b.value - a.value));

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
