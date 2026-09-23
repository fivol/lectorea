/**
 * Scratch: the channels a channel search already paid for, and never read.
 *
 * `_hunt.ts --kind=channel` answers with ids and titles and nothing a rule pass
 * can judge, so every channel question ever asked bought zero bindings on its
 * own (docs/harvest.md, "A channel search answers with channels, and nothing
 * else"). The answers were not lost, though — they sit in `raw_responses`
 * under `endpoint = 'search'` — and since `_adopt.ts` exists the road from an
 * id to a line in channels.yaml is the same one the holes seam walks: vet,
 * read, import. On 2026-09-13 the 770 English channel questions asked three
 * weeks earlier held 20 256 channels in neither channel file, and the first
 * 4 000 of them bought ~310 accepted channels at about 25 units of vetting
 * each.
 *
 *   pnpm tsx scripts/_searched.ts                         # the ranked list, a line per channel
 *   pnpm tsx scripts/_searched.ts --lang=en --candidates=1200 > sc.txt   # vet-ready
 *   pnpm tsx scripts/_searched.ts --lang=en --skip=1600 --candidates=2400  # the next slice
 *
 * Free — a read of the saved bodies and the two YAML files. The rank is the
 * one the answers themselves give: how many *different courses* returned the
 * channel, then how many answers it appeared in. Below that, on the long tail
 * of single hits, the title is the only prior left, so a title carrying a
 * university, a professor or a subject word goes before one carrying an exam
 * or an entertainment word. None of it refuses anything — `_vet.ts` and a
 * reader still decide — it only says what to look at first.
 *
 * Read the caveat before spending a day on it: the top of the ranking is the
 * worst of it. A channel returned for twenty courses is TED, Veritasium or a
 * podcast; the 2-course tier reads cleaner than the 5+ tier, and past rank
 * 4 000 the acceptance is in single figures per hundred vetted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { paths } from './lib/config.js';
import { openDb } from './lib/db.js';

const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith('--'));
const only = flags.find((f) => f.startsWith('--lang='))?.slice(7);
const candidates = Number(flags.find((f) => f.startsWith('--candidates='))?.slice(13) ?? 0);
const skip = Number(flags.find((f) => f.startsWith('--skip='))?.slice(7) ?? 0);

const db = openDb({ readonly: true });

// Both channel files, with the handle-listed lines resolved through the
// channels table — `'@mitocw'` and `UCEBb1b_L6zDS3xTUrIALZOw` are one channel.
const known = new Set<string>();
const handles: string[] = [];
for (const file of ['channels.yaml', 'channels-refused.yaml']) {
  const full = path.join(paths.data, file);
  if (!fs.existsSync(full)) continue;
  for (const entry of (parse(fs.readFileSync(full, 'utf8')) ?? []) as Array<{ id: string }>) {
    known.add(entry.id);
    if (entry.id.startsWith('@')) handles.push(entry.id.toLowerCase());
  }
}
if (handles.length) {
  for (const row of db
    .prepare(`SELECT id FROM channels WHERE lower(handle) IN (${handles.map(() => '?').join(',')})`)
    .all(...handles) as Array<{ id: string }>) {
    known.add(row.id);
  }
}

// And the channels somebody already *looked at* and nobody has filed yet.
// `_vet.ts` pays a playlist page per candidate and saves it under
// `playlists` + `channelId`; `_adopt.ts import` is what moves the verdict into
// a channel file, and between the two — a reader round, an hour, a killed
// session — the channel is in neither file and would be listed here again.
// On 2026-09-18 the second `_searched` of the morning re-listed the 4 766
// channels the first vet had just paid for, and `_vet.ts` was 52 units into
// paying for them twice before it was killed. A saved page is the vet's
// receipt, and it outlives the session that bought it (three days, until
// `prune`); a channel that holds one is *vetted, unread*, not *unvetted*.
const looked = new Set<string>();
for (const row of db
  .prepare(`SELECT request_key FROM raw_responses WHERE endpoint = 'playlists' AND request_key LIKE '%"channelId"%'`)
  .all() as Array<{ request_key: string }>) {
  try {
    const id = (JSON.parse(row.request_key) as { channelId?: string }).channelId;
    if (id && !known.has(id)) looked.add(id);
  } catch {
    /* not a keyed request — nothing to skip */
  }
}

const asked = new Map(
  (
    db.prepare(`SELECT q, course_id FROM searches WHERE kind = 'channel'`).all() as Array<{
      q: string;
      course_id: string;
    }>
  ).map((r) => [r.q.toLowerCase(), r.course_id])
);

type Seen = { title: string; courses: Set<string>; langs: Set<string>; hits: number };
const seen = new Map<string, Seen>();
const vettedUnread = new Set<string>();
const rows = db
  .prepare(`SELECT request_key, body FROM raw_responses WHERE endpoint = 'search'`)
  .all() as Array<{ request_key: string; body: string }>;
for (const row of rows) {
  let request: { q?: string; type?: string; relevanceLanguage?: string };
  try {
    request = JSON.parse(row.request_key);
  } catch {
    continue;
  }
  if (request.type !== 'channel') continue;
  const lang = request.relevanceLanguage ?? 'ru';
  if (only && lang !== only) continue;
  const course = asked.get((request.q ?? '').toLowerCase());
  let body: { items?: Array<{ id?: { channelId?: string }; snippet?: { channelTitle?: string; title?: string } }> };
  try {
    body = JSON.parse(row.body);
  } catch {
    continue;
  }
  for (const item of body.items ?? []) {
    const id = item.id?.channelId;
    if (!id || known.has(id)) continue;
    if (looked.has(id)) {
      vettedUnread.add(id);
      continue;
    }
    const entry = seen.get(id) ?? {
      title: item.snippet?.channelTitle ?? item.snippet?.title ?? '',
      courses: new Set<string>(),
      langs: new Set<string>(),
      hits: 0,
    };
    entry.hits += 1;
    if (course) entry.courses.add(course);
    entry.langs.add(lang);
    seen.set(id, entry);
  }
}

/**
 * The prior for the single-hit tail. Neither list refuses: an exam word only
 * moves a channel behind one with a subject word, and `_adopt.ts export`
 * still applies its own markers to what `_vet.ts` returns.
 */
const EXAMISH =
  /\b(neet|jee|gate|upsc|ssc|cbse|icse|class\s*\d|exam|coaching|academy|classes|pyq|mcq|olympiad|tutorials?|hub|tv|official|shorts|vlog|podcast|news|music|gaming|kids|fun|motivation|entertainment|movie|film|church|ministries|sermon|bible|yoga|fitness|cooking|recipe|beauty|travel|reviews?)\b/i;
const ACADEMIC =
  /\b(univ|university|college|institute|department|dept|school of|faculty|prof\.?|professor|dr\.?|phd|lectures?|courses?|math(ematics|s)?|physics|chemistry|biology|engineering|economics|philosophy|history|linguistics|statistics|calculus|algebra|mechanics|computer science|cs|ece|eee|iit|nptel|mit|stanford|ocw|open ?course|seminar|lecture series)\b/i;

const ranked = [...seen.entries()]
  .map(([id, e]) => {
    let prior = Math.min(e.hits, 3) * 0.3;
    if (EXAMISH.test(e.title)) prior -= 2;
    if (ACADEMIC.test(e.title)) prior += 2;
    return { id, ...e, prior };
  })
  .sort((a, b) => b.courses.size - a.courses.size || b.prior - a.prior || b.hits - a.hits);

const slice = candidates ? ranked.slice(skip, skip + candidates) : ranked.slice(skip);
if (vettedUnread.size) {
  console.error(
    `· ${vettedUnread.size} channels skipped — vetted (a playlist page is saved) and in neither channel file yet; file them with \`_adopt.ts import\` rather than vetting them again`
  );
}
if (candidates) {
  for (const r of slice) {
    const note = r.title.replace(/[\r\n#]+/g, ' ').trim();
    console.log(`${r.id}  # ${note} — ${r.courses.size} courses, ${r.hits} hits`);
  }
} else {
  const byCourses: Record<string, number> = {};
  for (const r of ranked) {
    const k = r.courses.size >= 5 ? '5+' : String(r.courses.size);
    byCourses[k] = (byCourses[k] ?? 0) + 1;
  }
  console.log(
    `${ranked.length} channels a channel search returned${only ? ` (${only})` : ''}, in neither channel file · by courses that returned them: ${JSON.stringify(byCourses)}`
  );
  for (const r of slice.slice(0, 40)) {
    console.log(
      `${String(r.courses.size).padStart(4)} courses · ${String(r.hits).padStart(4)} hits · ${r.id}  ${r.title}`
    );
  }
  console.log(`\n· \`--candidates=N [--skip=M]\` writes the slice in the shape _vet.ts reads`);
}
