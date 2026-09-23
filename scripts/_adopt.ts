/**
 * Scratch: hand a `_vet.ts` report to readers, in batches, and turn their
 * verdicts into the three files a channel takes.
 *
 * The channel seam is `_holes.ts` → `_vet.ts` → **read the titles** → three
 * YAML files, and the third step was skipped on 2026-09-10: 259 channels were
 * adopted on `courseLike` alone and 54% of what they bought was refused by the
 * playlist readers, nearly all of it one shape — a *unit* of a course published
 * as its own playlist, which clears every number `_vet.ts` prints. The next
 * morning 625 vetted channels were read against that test by fourteen
 * subagents, free, and 342 were refused before a unit of crawl was spent on
 * them. This is that morning as a tool, so the reading is not skipped again.
 *
 *   pnpm tsx scripts/_adopt.ts export <vetted.json> <dir> [--size=48]  # batches + the course list
 *   pnpm tsx scripts/_adopt.ts import <dir>                             # dry run: what would be written
 *   pnpm tsx scripts/_adopt.ts import <dir> --apply                     # → channels.yaml, providers.yaml, channels-refused.yaml
 *
 * `export` drops candidates already in either channel file, refuses outright
 * the ones whose `top` is mostly exam-coaching markers (they cost a reader
 * nothing to refuse and the regex is right about them), and writes the rest as
 * `batch-NNN.json` beside `courses.txt`. `_read.ts <dir>` reads them with
 * [.claude/skills/harvest/references/channel-brief.md](../.claude/skills/harvest/references/channel-brief.md)
 * and writes `verdicts-NNN.json` — `{id, verdict: accept|refuse, lang, reason}`.
 *
 * `import` validates every verdict file against its batch (count, ids,
 * duplicates, the two verdicts) and **appends** to the YAML files — never
 * parses and re-serialises them, because they are hand-ordered and the order
 * is content. The provider id follows the file's convention: the ascii of the
 * title, or the lowercased channel id when the title leaves nothing usable
 * (commit aa66849). Every refusal lands in channels-refused.yaml with its
 * reason, so `_holes.ts` stops proposing it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { paths } from './lib/config.js';
import { openDb } from './lib/db.js';
import { reportRunError } from './lib/exit.js';
import { loadSources } from './lib/sources.js';

type Vetted = {
  candidate: string;
  id?: string;
  title?: string;
  playlists?: number;
  courseLike?: number;
  medianItems?: number;
  top?: Array<{ title: string; items: number }>;
  error?: string;
};

type BatchRow = {
  id: string;
  title: string;
  playlists: number;
  courseLike: number;
  medianItems: number;
  /** `count  title`, the twelve largest — what the reader actually judges. */
  top: string[];
};

type Verdict = { id: string; verdict: 'accept' | 'refuse'; lang?: string; reason?: string };

/**
 * A channel whose largest playlists are mostly exam drill is refused before a
 * reader sees it. The list is the brief's own — PYQ, GATE, NET, boards — and
 * the bar is half of `top`, so a university shelf with one GATE playlist on it
 * still reaches a reader.
 */
const EXAM_RE =
  /\b(pyqs?|gate|jee|neet|upsc|csir|net|ssc|cbse|icse|ncert|mcqs?|exam|previous year|ugc|trb|tnpsc|kvs|ctet|ibps|bank po|class 1[012]|class [6-9]|егэ|огэ)\b/i;

const DATA = path.dirname(paths.cacheDb);
const CHANNELS = path.join(DATA, 'channels.yaml');
const PROVIDERS = path.join(DATA, 'providers.yaml');
const REFUSED = path.join(DATA, 'channels-refused.yaml');

/** The ids a hand-edited YAML list holds, without parsing the whole file. */
function idsIn(file: string): Set<string> {
  const ids = new Set<string>();
  if (!fs.existsSync(file)) return ids;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^- id: '?([^'\s]+)'?/.exec(line);
    if (m) ids.add(m[1]);
  }
  return ids;
}

/**
 * The oldest lines of channels.yaml name a channel by its handle — `'@mitocw'`
 * — and a candidate arrives from `_vet.ts` under its `UC…` id, so the two
 * never meet as strings. `_holes.ts` resolves the handle through the
 * `channels` table before it proposes anything, which is why the seam never
 * noticed; a list that reaches this file by any other road (the channel ids
 * a search bought, 2026-09-13) would have put MIT OpenCourseWare in front of
 * a reader and, on «accept», given it a second line. Read-only, so it is safe
 * beside a crawl.
 */
function withHandlesResolved(ids: Set<string>): Set<string> {
  const handles = [...ids].filter((id) => id.startsWith('@')).map((h) => h.toLowerCase());
  if (!handles.length) return ids;
  const db = openDb({ readonly: true });
  const out = new Set(ids);
  for (const row of db
    .prepare(`SELECT id FROM channels WHERE lower(handle) IN (${handles.map(() => '?').join(',')})`)
    .all(...handles) as Array<{ id: string }>) {
    out.add(row.id);
  }
  return out;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** A YAML double-quoted scalar. */
function yq(s: string): string {
  // Line breaks and other control characters are folded to spaces rather than
  // escaped: a YAML double-quoted scalar may span lines, but the blank lines a
  // channel title can carry («Arshadchogata • 3M Views • 20 hour ago\n\n\n.»,
  // 2026-09-12) broke the parse of channels-refused.yaml for every tool that
  // reads it, and a title is a label — nothing in it needs the newline.
  return '"' + s.replace(/[\p{Cc}\s]+/gu, ' ').trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

function exportBatches(vettedFile: string, dir: string, size: number): void {
  // One row per id: a vetted file built from overlapping candidate lists holds
  // repeats, and a batch with a repeat fails its own import check.
  const vetted = [
    ...new Map((JSON.parse(fs.readFileSync(vettedFile, 'utf8')) as Vetted[]).map((v) => [v.candidate, v])).values(),
  ];
  const known = withHandlesResolved(new Set([...idsIn(CHANNELS), ...idsIn(REFUSED)]));
  const sources = loadSources();

  fs.mkdirSync(dir, { recursive: true });

  const courses = sources.courses
    .map((c) => `${c.id}\t${(sources.courseNames.get(c.id) ?? []).slice(0, 3).join(' / ')}`)
    .sort();
  fs.writeFileSync(path.join(dir, 'courses.txt'), courses.join('\n') + '\n');

  const rows: BatchRow[] = [];
  const mechanical: Array<{ id: string; title: string; reason: string }> = [];
  let skipped = 0;
  for (const v of vetted) {
    if (known.has(v.id ?? '') || known.has(v.candidate)) {
      skipped += 1;
      continue;
    }
    // A candidate the API no longer resolves — a terminated channel whose
    // playlists still sit in the cache — is a hole `_holes.ts` would name every
    // morning and `_vet.ts` would spend a unit on every time. Three of the 3839
    // vetted on 2026-09-13 were, and two of them had headed the list since the
    // day before. Filed as refused, with the API's own reason, so the list
    // stops proposing them.
    if (v.error) {
      mechanical.push({ id: v.candidate, title: v.title ?? v.candidate, reason: `api: ${v.error}` });
      continue;
    }
    if (!v.id || !v.title || !v.top) continue;
    const exam = v.top.filter((p) => EXAM_RE.test(p.title)).length;
    if (exam * 2 >= v.top.length) {
      mechanical.push({
        id: v.id,
        title: v.title,
        reason: `exam coaching: ${exam} of ${v.top.length} largest playlists carry an exam marker`,
      });
      continue;
    }
    // The bar is *several* whole courses, and a channel with at most one
    // playlist of ten or more videos cannot clear it whatever the titles say —
    // by the time it reaches this list that one playlist is usually the
    // binding the catalogue already holds. On 2026-09-12 the single-binding
    // tier of `_holes.ts` was a fifth such channels, and every reader who met
    // one refused it with the same sentence.
    if ((v.courseLike ?? 0) <= 1) {
      mechanical.push({
        id: v.id,
        title: v.title,
        reason: `thin: ${v.courseLike ?? 0} playlist of 10+ videos among ${v.playlists ?? 0} — nothing beyond the binding already held`,
      });
      continue;
    }
    rows.push({
      id: v.id,
      title: v.title,
      playlists: v.playlists ?? 0,
      courseLike: v.courseLike ?? 0,
      medianItems: v.medianItems ?? 0,
      top: v.top.map((p) => `${String(p.items).padStart(4)}  ${p.title}`),
    });
  }

  fs.writeFileSync(path.join(dir, 'refused-mechanically.json'), JSON.stringify(mechanical, null, 1));
  let n = 0;
  for (let at = 0; at < rows.length; at += size) {
    const file = path.join(dir, `batch-${String(++n).padStart(3, '0')}.json`);
    fs.writeFileSync(file, JSON.stringify(rows.slice(at, at + size), null, 1));
  }
  console.log(`· ${rows.length} channels to read → ${n} batches of ${size} in ${dir}`);
  console.log(`· ${mechanical.length} refused mechanically (exam markers, one course-like playlist at most, or unresolved by the API), ${skipped} already in a channel file`);
  console.log(`· the brief: .claude/skills/harvest/references/channel-brief.md · verdicts go to ${dir}/verdicts-NNN.json`);
}

function importVerdicts(dir: string, apply: boolean): void {
  const batches = new Map<string, BatchRow>();
  for (const file of fs.readdirSync(dir).filter((f) => /^batch-.*\.json$/.test(f))) {
    for (const row of JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as BatchRow[]) {
      batches.set(row.id, row);
    }
  }

  // Every verdict file is checked against its batch before anything is
  // believed: a reader's prose says "48 verdicts" whatever the file holds.
  const verdicts: Verdict[] = [];
  for (const file of fs.readdirSync(dir).filter((f) => /^verdicts-.*\.json$/.test(f))) {
    const n = /verdicts-(.*)\.json$/.exec(file)![1];
    const batchFile = path.join(dir, `batch-${n}.json`);
    if (!fs.existsSync(batchFile)) throw new Error(`${file} has no batch-${n}.json beside it`);
    const batch = new Set((JSON.parse(fs.readFileSync(batchFile, 'utf8')) as BatchRow[]).map((r) => r.id));
    const rows = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as Verdict[];
    const ids = rows.map((r) => r.id);
    if (rows.length !== batch.size || new Set(ids).size !== ids.length || ids.some((id) => !batch.has(id))) {
      throw new Error(`${file}: ${rows.length} verdicts against a batch of ${batch.size}, or ids that are not its`);
    }
    for (const r of rows) {
      if (r.verdict !== 'accept' && r.verdict !== 'refuse') throw new Error(`${file}: ${r.id} says «${r.verdict}»`);
    }
    verdicts.push(...rows);
  }
  const mechanical = fs.existsSync(path.join(dir, 'refused-mechanically.json'))
    ? (JSON.parse(fs.readFileSync(path.join(dir, 'refused-mechanically.json'), 'utf8')) as Array<{
        id: string;
        title: string;
        reason: string;
      }>)
    : [];

  const known = withHandlesResolved(new Set([...idsIn(CHANNELS), ...idsIn(REFUSED)]));
  const providerIds = idsIn(PROVIDERS);
  const day = today();

  // The file's convention for a provider id, and its fallback for a title that
  // is Cyrillic, Tamil or punctuation: the lowercased channel id (aa66849).
  const slug = (title: string, channelId: string): string => {
    let s = title
      .normalize('NFKD')
      .replace(/[^\x20-\x7e]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 24);
    if (s.length < 3 || /^\d+$/.test(s) || providerIds.has(s)) s = channelId.toLowerCase();
    providerIds.add(s);
    return s;
  };

  const accepted = verdicts.filter((v) => v.verdict === 'accept' && !known.has(v.id));
  const refused = verdicts.filter((v) => v.verdict === 'refuse' && !known.has(v.id));
  const mech = mechanical.filter((m) => !known.has(m.id));

  const ch: string[] = [
    '',
    `# ─────────────  Holes the catalogue named itself, ${day}  ─────────────`,
    '#',
    '# Vetted by _vet.ts and read against the unit test — "is each playlist the',
    '# whole of a course?" — from the `top` titles, not from `courseLike`. What was',
    '# refused is in data/channels-refused.yaml with the shape each failed on.',
  ];
  const pr: string[] = ['', `# Channels adopted from _holes.ts on ${day} — one provider each, the file's convention.`];
  let playlists = 0;
  for (const v of accepted) {
    const b = batches.get(v.id)!;
    const pid = slug(b.title, v.id);
    const lang = v.lang === 'ru' ? 'ru' : 'en';
    ch.push(`- id: ${v.id}`, `  title: ${yq(b.title.trim())}`, `  providerId: ${pid}`, `  lang: ${lang}`);
    pr.push(`- id: ${pid}`, `  title: ${yq(b.title.trim())}`, '  type: individual');
    playlists += b.playlists;
  }
  const rf: string[] = ['', `# ── read against the unit test on ${day}`];
  for (const v of refused) {
    const reason = (v.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
    rf.push(`- id: ${v.id}`, `  title: ${yq(batches.get(v.id)!.title.trim())}`, `  reason: ${yq(reason)}`, `  seen: ${day}`);
  }
  for (const m of mech) {
    rf.push(`- id: ${m.id}`, `  title: ${yq(m.title.trim())}`, `  reason: ${yq(m.reason)}`, `  seen: ${day}`);
  }

  console.log(
    `· accept ${accepted.length} (${playlists} playlists) · refuse ${refused.length} + ${mech.length} mechanically`
  );
  if (!apply) {
    console.log(ch.slice(0, 14).join('\n'));
    console.log('· nothing written — pass --apply');
    return;
  }
  if (accepted.length) {
    fs.appendFileSync(CHANNELS, ch.join('\n') + '\n');
    fs.appendFileSync(PROVIDERS, pr.join('\n') + '\n');
  }
  if (refused.length + mech.length) fs.appendFileSync(REFUSED, rf.join('\n') + '\n');

  // Parse back what was appended before anything else trusts it. loadSources()
  // covers channels.yaml and providers.yaml; channels-refused.yaml is read only
  // by _holes.ts and export above, which is how one title with line breaks in
  // it sat unparseable until the next hunt went looking (2026-09-12).
  const refusedBack = parse(fs.readFileSync(REFUSED, 'utf8')) as unknown[] | null;
  if (!Array.isArray(refusedBack)) throw new Error(`${REFUSED} does not parse back as a list`);

  // The check practices.md calls not optional: a channel whose provider does
  // not resolve is filed under `unknown` without a word.
  const sources = loadSources();
  const ids = new Set(sources.providers.map((p) => p.id));
  const unresolved = sources.channels.filter((c) => !ids.has(c.providerId)).map((c) => c.id);
  console.log(`✓ written · ${sources.channels.length} channels, ${sources.providers.length} providers`);
  if (unresolved.length) console.log(`! providers that do not resolve: ${unresolved.join(', ')}`);
  console.log('· then: make discover && make match && make refresh && make match — and a review round');
}

function main(): void {
  const argv = process.argv.slice(2);
  const [mode, a, b] = argv.filter((x) => !x.startsWith('--'));
  const size = Number(argv.find((x) => x.startsWith('--size='))?.slice(7) ?? 48) || 48;
  if (mode === 'export' && a && b) return exportBatches(a, b, size);
  if (mode === 'import' && a) return importVerdicts(a, argv.includes('--apply'));
  console.log('usage: _adopt.ts export <vetted.json> <dir> [--size=48] | import <dir> [--apply]');
  process.exitCode = 1;
}

try {
  main();
} catch (error) {
  reportRunError(error);
}
