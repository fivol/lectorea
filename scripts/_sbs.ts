/**
 * Scratch: what a rule change would do, measured side by side and read-only.
 *
 * `_probe.ts` answers "what would `data:match --force` write" by comparing the
 * rule pass with the stored `matches` — which makes it a writer (the pass it
 * replays records its verdicts) and makes it lie under a running crawl, since
 * the crawl's own new bindings come out as the rule's
 * (docs/agents/pitfalls.md, «A probe run after a crawl reports the crawl»).
 * This runs the rule pass **twice**, as it stands and as it would stand, over
 * the same live titled playlists from a read-only connection, and diffs the
 * two verdicts. The stored bindings never enter it, so nothing else that is
 * writing can leak in, and it opens no writer of its own.
 *
 *   pnpm tsx scripts/_sbs.ts --keywords=extra.json            # counts, and gained by course
 *   pnpm tsx scripts/_sbs.ts lost --keywords=extra.json       # …and every title in that column
 *   pnpm tsx scripts/_sbs.ts gained --rules=$S/rules-edit.ts  # a copy of lib/rules.ts with the edit
 *   pnpm tsx scripts/_sbs.ts changed --rules=… --keywords=…   # both at once
 *
 * `--keywords` is a JSON object `{ "<course-id>": ["phrase", …] }` appended to
 * the course's bindable names before the second index is built — the shape of
 * a `data/keywords/*.json` addition, tested before the file is touched.
 * `--rules` is a copy of `scripts/lib/rules.ts` carrying the candidate edit;
 * its three relative imports are rewritten here, so the copy can sit anywhere
 * (the scratchpad) and nothing under `scripts/` changes until the probe has
 * been read. Read `lost` first: on 2026-09-18 a NOISE line for the level
 * words gained 1390 and lost 511, and the 511 were every bare «Calculus» —
 * `advanced calculus` is real-analysis' own keyword, and stripping the word
 * made it a tie (docs/agents/practices.md, «A format or level word…»).
 *
 * Three minutes over 256 000 rows, no unit spent, safe beside a crawl.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openDb, type PlaylistRow } from './lib/db.js';
import { loadSources } from './lib/sources.js';
import * as committed from './lib/rules.js';

type RulesModule = typeof committed;

const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith('--'));
const column = argv.find((a) => !a.startsWith('--'));
const keywordsPath = flags.find((f) => f.startsWith('--keywords='))?.slice(11);
const rulesPath = flags.find((f) => f.startsWith('--rules='))?.slice(8);

/**
 * The edited module, importable from wherever the copy sits. Its imports are
 * relative to `scripts/lib/`; rewritten to absolute paths they resolve from a
 * temporary file beside the copy, which is deleted once the module is loaded.
 */
async function loadRules(copy: string): Promise<RulesModule> {
  const lib = path.resolve(import.meta.dirname, 'lib');
  const shared = path.resolve(import.meta.dirname, '..', 'shared');
  const source = fs
    .readFileSync(copy, 'utf8')
    .replace(/from '\.\.\/\.\.\/shared\/([^']+)\.js'/g, (_, file: string) => `from '${path.join(shared, file)}.ts'`)
    .replace(/from '\.\/([^']+)\.js'/g, (_, file: string) => `from '${path.join(lib, file)}.ts'`);
  const temp = path.join(path.dirname(path.resolve(copy)), `.sbs-${process.pid}.ts`);
  fs.writeFileSync(temp, source);
  try {
    return (await import(temp)) as RulesModule;
  } finally {
    fs.unlinkSync(temp);
  }
}

const candidate: RulesModule = rulesPath ? await loadRules(rulesPath) : committed;
if (!rulesPath && !keywordsPath) {
  console.error('nothing to compare: pass --keywords=extra.json and/or --rules=edited-rules.ts');
  process.exit(1);
}

const sources = loadSources();
const before = committed.buildKeywordIndex(sources);
if (keywordsPath) {
  const extra = JSON.parse(fs.readFileSync(keywordsPath, 'utf8')) as Record<string, string[]>;
  for (const [course, phrases] of Object.entries(extra)) {
    const names = sources.courseNames.get(course);
    if (!names) throw new Error(`--keywords names a course the catalogue lacks: ${course}`);
    sources.courseNames.set(course, [...names, ...phrases]);
  }
}
const after = candidate.buildKeywordIndex(sources);

const db = openDb({ readonly: true });
// Hand decisions outrank any pass and are never revisited — by `05-match.ts`,
// by `_probe.ts`, or here.
const overridden = new Set(Object.keys(sources.overrides.matches));
const reviewed = new Set(
  (db.prepare(`SELECT playlist_id FROM matches WHERE reviewed = 1`).all() as Array<{ playlist_id: string }>).map(
    (r) => r.playlist_id
  )
);
const rows = (
  db.prepare(`SELECT * FROM playlists WHERE alive = 1 AND title IS NOT NULL`).all() as PlaylistRow[]
).filter((r) => !overridden.has(r.id) && !reviewed.has(r.id));

const confident = (v: { courseId: string; confidence: number } | null) =>
  v && v.confidence >= 0.75 ? v.courseId : null;
const gained: string[] = [];
const lost: string[] = [];
const changed: string[] = [];
const gainedBy = new Map<string, number>();
for (const row of rows) {
  const a = confident(committed.matchByRules(row, before));
  const b = confident(candidate.matchByRules(row, after));
  if (a === b) continue;
  const line = `${(a ? `${a} → ` : '') + (b ?? '—')}`.padEnd(44) + ` ${row.title}  [${row.video_count ?? '?'}v]`;
  if (!a && b) {
    gained.push(line);
    gainedBy.set(b, (gainedBy.get(b) ?? 0) + 1);
  } else if (a && !b) lost.push(line);
  else changed.push(line);
}
db.close();

console.log(`живых плейлистов с названием: ${rows.length}`);
console.log(`+ привяжется впервые: ${gained.length}`);
console.log(`- потеряет привязку:  ${lost.length}`);
console.log(`~ сменит курс:        ${changed.length}`);
console.log(
  'gained by course: ' +
    [...gainedBy.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 25)
      .map(([c, n]) => `${c} ${n}`)
      .join(' · ')
);
const lines = column === 'gained' ? gained : column === 'lost' ? lost : column === 'changed' ? changed : [];
for (const line of lines) console.log('  ' + line);
