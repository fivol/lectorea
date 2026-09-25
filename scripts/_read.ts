/**
 * Scratch: read a directory of batches with headless Claude, inside a token
 * budget, and write the verdict files the importers already validate.
 *
 *   pnpm tsx scripts/_read.ts <dir>                   # every unread batch, until the run's budget
 *   pnpm tsx scripts/_read.ts <dir> --budget=200000   # and at most this many tokens on this dir
 *   pnpm tsx scripts/_read.ts <dir> --parallel=4 --model=<id> --effort=<level>
 *
 * `<dir>` is what `_review.ts export` or `_adopt.ts export` wrote: `batch-NNN.json`
 * beside `courses.txt`. The kind is read off the rows (a channel batch carries
 * `top`, a binding batch `course`) and picks the brief in
 * `.claude/skills/harvest/references/`. Each batch becomes one `claude -p`
 * call with no tools, no MCP, no settings and no CLAUDE.md — the brief and the
 * course list as the system prompt, the rows as numbered lines — and its
 * answer, checked row by row, becomes `verdicts-NNN.json` in the shape
 * `_review.ts import` and `_adopt.ts import` read. A batch that already has a
 * verdict file is skipped, so a killed run resumes; one whose answer fails the
 * check twice is left unread and named.
 *
 * Why not subagents, which is how this was done until 2026-09-18: a subagent
 * carries the session's system prompt, its tools and its memory — 46–56 K
 * tokens before it has read a line — and reading a 7 K-token batch cost it
 * 60–130 K. The day's 74–137 of them were 5–12 M tokens, the whole run 6–13 M
 * against a budget of one session. A call made here carries ~1 K of its own;
 * the brief and the course list are the same prefix every call, cached after
 * the first. See lib/tokens.ts for what is counted.
 *
 * The budget is enforced here, before each call, not remembered by whoever
 * runs this: the run's total so far (the session's transcript, its subagents,
 * every reader it launched) plus the next batch's estimate may not pass
 * `TOKEN_BUDGET − CLOSE_RESERVE`, and `--budget` caps this invocation on top.
 * Outside a Claude Code session there is no transcript to read, and `--budget`
 * is the only cap — default 300 K.
 *
 * `--model` is left to the session's default on purpose. A lighter model was
 * measured on 2026-09-23 against the same batches and refused: Sonnet spent
 * *more* tokens (86 K against 49 K on 150 bindings, 64 K against 24 K on 48
 * channels — three times the output), passed the shapes the brief exists to
 * catch (lectures tagged `#gateexam`, Beethoven performances as music history,
 * a linked-list unit as data structures) and refused channels both earlier
 * readers had accepted (docs/agents/practices.md, «A lighter reader model»).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { paths } from './lib/config.js';
import { kindFits, PUBLISHED_KINDS, REFUSED_KINDS } from './lib/disposition.js';
import { reportRunError } from './lib/exit.js';
import {
  CLOSE_RESERVE,
  TOKEN_BUDGET,
  currentSessionId,
  kTokens,
  recordReaderCall,
  runUsage,
} from './lib/tokens.js';

type Kind = 'review' | 'channel';

type ReviewRow = {
  id: string;
  title: string;
  videos: number;
  course: string;
  channel: string;
  /** Median lecture length in seconds, and the first eight lecture titles — absent on older exports. */
  median?: number | null;
  lectures?: string[];
};
type ChannelRow = {
  id: string;
  title: string;
  playlists: number;
  courseLike: number;
  medianItems: number;
  top: string[];
};

type Answer = {
  n: number;
  v: string;
  kind?: string;
  course?: string;
  note?: string;
  lang?: string;
  reason?: string;
};

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined =>
  argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const dir = argv.find((a) => !a.startsWith('--'));
const sessionId = currentSessionId();
const ownBudget = Number(flag('budget')) || (sessionId ? Infinity : 300_000);
const parallel = Math.max(1, Number(flag('parallel')) || 4);
const model = flag('model');
const effort = flag('effort');

const REFERENCES = path.join(paths.root, '.claude', 'skills', 'harvest', 'references');

/** Rough tokens of a text — three characters a token covers ids, Cyrillic and JSON alike. */
const estimate = (text: string): number => Math.ceil(text.length / 3);
/** What the CLI prints when no reader can start at all — no retry fixes it. */
const AUTH_FAILURE = /failed to authenticate|oauth|not logged in|invalid api key|\/login/i;

/** What one answered row costs in output, generously: the JSON, a reason, a little thought. */
const OUT_PER_ROW: Record<Kind, number> = { review: 58, channel: 70 };

function kindOf(rows: unknown[]): Kind {
  const first = rows[0] as Record<string, unknown> | undefined;
  if (first && Array.isArray(first.top)) return 'channel';
  if (first && typeof first.course === 'string') return 'review';
  throw new Error('a batch row is neither a binding (course) nor a channel (top)');
}

/**
 * The rows as the reader sees them: numbered, one binding per line, or one
 * channel with its twelve largest playlists under it. Numbers rather than ids
 * because a 24-character id copied back by hand is a typo waiting to happen,
 * and the importers reject a batch for one wrong id.
 */
function render(kind: Kind, rows: Array<ReviewRow | ChannelRow>): string {
  if (kind === 'review') {
    return (rows as ReviewRow[])
      .map((r, i) => {
        const length = r.median ? `, median ${Math.max(1, Math.round(r.median / 60))} min` : '';
        const head = `${i + 1}. ${r.title} | ${r.videos} videos${length} | channel: ${r.channel} | rules say: ${r.course}`;
        const body = r.lectures?.length
          ? r.lectures.map((t) => `     · ${t}`).join('\n')
          : '     (lectures not walked yet)';
        return `${head}\n${body}`;
      })
      .join('\n');
  }
  return (rows as ChannelRow[])
    .map(
      (r, i) =>
        `${i + 1}. ${r.title} — ${r.playlists} playlists, ${r.courseLike} of them 10+, median ${r.medianItems}\n` +
        r.top.map((t) => `     ${t.trim()}`).join('\n')
    )
    .join('\n');
}

function schema(kind: Kind): string {
  const item =
    kind === 'review'
      ? {
          type: 'object',
          properties: {
            n: { type: 'integer' },
            v: { type: 'string', enum: ['ok', 'wrong-course', 'not-a-course', 'unsure'] },
            kind: { type: 'string', enum: [...PUBLISHED_KINDS, ...REFUSED_KINDS] },
            course: { type: 'string' },
            note: { type: 'string' },
          },
          required: ['n', 'v'],
        }
      : {
          type: 'object',
          properties: {
            n: { type: 'integer' },
            v: { type: 'string', enum: ['accept', 'refuse'] },
            lang: { type: 'string', enum: ['en', 'ru', 'other'] },
            reason: { type: 'string' },
          },
          required: ['n', 'v', 'lang', 'reason'],
        };
  return JSON.stringify({
    type: 'object',
    properties: { verdicts: { type: 'array', items: item } },
    required: ['verdicts'],
  });
}

type CallResult = { answers: Answer[] | null; usage: Record<string, number>; error?: string };

/** One headless call: the brief and courses as the system prompt, the rows on stdin. */
function ask(kind: Kind, system: string, user: string): Promise<CallResult> {
  const args = [
    '-p',
    '--output-format',
    'json',
    '--system-prompt',
    system,
    '--json-schema',
    schema(kind),
    '--tools',
    '',
    '--strict-mcp-config',
    '--setting-sources',
    '',
    '--no-session-persistence',
  ];
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  return new Promise((resolve) => {
    const child = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), 15 * 60_000);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const body = JSON.parse(out) as {
          is_error?: boolean;
          result?: string;
          structured_output?: { verdicts?: Answer[] };
          usage?: Record<string, number>;
        };
        const usage = body.usage ?? {};
        if (body.is_error) return resolve({ answers: null, usage, error: String(body.result).slice(0, 200) });
        const verdicts =
          body.structured_output?.verdicts ??
          (JSON.parse(body.result ?? '{}') as { verdicts?: Answer[] }).verdicts;
        resolve({ answers: verdicts ?? null, usage, error: verdicts ? undefined : 'no verdicts in the answer' });
      } catch {
        resolve({ answers: null, usage: {}, error: (err || out).trim().slice(0, 200) || 'no output' });
      }
    });
    child.stdin.end(user);
  });
}

/**
 * Every row answered exactly once, with a verdict the importer takes — or the
 * reason it is not. A `wrong-course` naming a course the list lacks is asked
 * again once (the importer would file it as `not-a-course`, overruling a
 * reader who meant a real subject); on the second answer it becomes `unsure`.
 */
function check(kind: Kind, answers: Answer[], size: number, courses: Set<string>, lenient: boolean): string | null {
  const seen = new Set<number>();
  for (const a of answers) {
    if (!Number.isInteger(a.n) || a.n < 1 || a.n > size) return `row ${a.n} is not in the batch`;
    if (seen.has(a.n)) return `row ${a.n} answered twice`;
    seen.add(a.n);
    // The kind decides where the row goes — shown, hidden behind its type, or
    // dropped — so a verdict without a fitting one is not an answer. The
    // second time it is `unsure`: refuse when torn, never publish on a guess.
    if (kind === 'review' && !kindFits(a.v, a.kind)) {
      if (!lenient) return `row ${a.n}: ${a.v} with kind «${a.kind ?? ''}»`;
      a.note = `${a.v} with kind «${a.kind ?? ''}»`;
      a.v = 'unsure';
      delete a.kind;
      delete a.course;
    }
    if (kind === 'review' && a.v === 'wrong-course' && !courses.has(a.course ?? '')) {
      if (!lenient) return `row ${a.n}: wrong-course names «${a.course}», which is not a course`;
      a.note = `named «${a.course}», not a course of the list`;
      a.v = 'unsure';
      delete a.course;
      delete a.kind;
    }
  }
  if (seen.size !== size) return `${size - seen.size} of ${size} rows unanswered`;
  return null;
}

function toVerdicts(kind: Kind, rows: Array<ReviewRow | ChannelRow>, answers: Answer[]): unknown[] {
  const byRow = new Map(answers.map((a) => [a.n, a]));
  return rows.map((row, i) => {
    const a = byRow.get(i + 1)!;
    return kind === 'review'
      ? {
          id: row.id,
          verdict: a.v,
          ...(a.kind ? { kind: a.kind } : {}),
          ...(a.v === 'wrong-course' ? { course: a.course } : {}),
          ...(a.note ? { note: a.note } : {}),
        }
      : { id: row.id, verdict: a.v, lang: a.lang, reason: a.reason ?? '' };
  });
}

async function main(): Promise<void> {
  if (!dir || !fs.existsSync(dir)) {
    console.log('usage: _read.ts <dir> [--budget=N] [--parallel=4] [--model=<id>] [--effort=<level>]');
    process.exitCode = 1;
    return;
  }

  const batches = fs
    .readdirSync(dir)
    .filter((f) => /^batch-.*\.json$/.test(f))
    .sort()
    .filter((f) => !fs.existsSync(path.join(dir, f.replace(/^batch-/, 'verdicts-'))));
  if (!batches.length) {
    console.log(`· nothing to read in ${dir} — every batch has its verdict file`);
    return;
  }

  const load = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Array<ReviewRow | ChannelRow>;
  const kind = kindOf(load(batches[0]));
  const courseList = fs.readFileSync(path.join(dir, 'courses.txt'), 'utf8');
  const courses = new Set(courseList.split('\n').map((l) => l.split('\t')[0]).filter(Boolean));
  const brief = fs.readFileSync(path.join(REFERENCES, `${kind}-brief.md`), 'utf8');
  const system = `${brief}\n\n## The courses (id<TAB>names)\n\n${courseList}`;

  const ceiling = TOKEN_BUDGET - CLOSE_RESERVE;
  const start = runUsage(sessionId);
  if (sessionId) {
    console.log(
      `· run so far ${kTokens(start.total)} of ${kTokens(TOKEN_BUDGET)}; reading may bring it to ${kTokens(ceiling)}` +
        (Number.isFinite(ownBudget) ? `, and spend at most ${kTokens(ownBudget)} here` : '')
    );
  } else {
    console.log(`· no Claude Code session in the environment — the cap is --budget=${kTokens(ownBudget)}`);
  }

  let spent = 0;
  let inFlight = 0;
  let stopped = 0;
  const unread: string[] = [];
  const counts: Record<string, number> = {};
  let rowsRead = 0;
  let firstDone = false;

  /** Whether a call of this size still fits both caps, counting what is already in flight. */
  const fits = (cost: number): boolean => {
    if (spent + inFlight + cost > ownBudget) return false;
    if (!sessionId) return true;
    return runUsage(sessionId).total + inFlight + cost <= ceiling;
  };

  // An auth failure is the CLI's, not the batch's: every batch after it fails
  // the same way, so the run halts on the first one instead of retrying all.
  let halt: string | null = null;
  const halted: string[] = [];

  const readOne = async (file: string): Promise<void> => {
    if (halt) {
      halted.push(file);
      return;
    }
    const rows = load(file);
    const user = render(kind, rows);
    const cost = estimate(user) + rows.length * OUT_PER_ROW[kind] + (firstDone ? 1_500 : estimate(system));
    if (!fits(cost)) {
      stopped += 1;
      return;
    }
    inFlight += cost;
    try {
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const result = await ask(kind, system, user);
        const u = result.usage;
        const used =
          (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0);
        spent += used;
        const problem = result.answers
          ? check(kind, result.answers, rows.length, courses, attempt === 2)
          : result.error!;
        recordReaderCall(sessionId, {
          at: new Date().toISOString(),
          dir,
          batch: file,
          rows: rows.length,
          ok: !problem,
          input_tokens: u.input_tokens ?? 0,
          cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
          cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
          output_tokens: u.output_tokens ?? 0,
        });
        if (!problem) {
          const verdicts = toVerdicts(kind, rows, result.answers!);
          fs.writeFileSync(path.join(dir, file.replace(/^batch-/, 'verdicts-')), JSON.stringify(verdicts, null, 1));
          for (const v of verdicts as Array<{ verdict: string }>) counts[v.verdict] = (counts[v.verdict] ?? 0) + 1;
          rowsRead += rows.length;
          console.log(`✓ ${file}: ${rows.length} rows, ${kTokens(used)}`);
          return;
        }
        console.log(`✗ ${file} (attempt ${attempt}): ${problem}`);
        if (!result.answers && AUTH_FAILURE.test(problem)) {
          halt = problem;
          break;
        }
        if (!fits(cost)) break;
      }
      unread.push(file);
    } finally {
      inFlight -= cost;
      firstDone = true;
    }
  };

  // The first call alone, so the brief and the course list are cached once
  // rather than written by four calls racing to the same prefix.
  const queue = [...batches];
  await readOne(queue.shift()!);
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      for (let file = queue.shift(); file; file = queue.shift()) await readOne(file);
    })
  );

  const end = runUsage(sessionId);
  console.log(
    `· read ${rowsRead} rows in ${batches.length - stopped - unread.length - halted.length} batches for ${kTokens(spent)} ` +
      `(${rowsRead ? Math.round(spent / rowsRead) : 0} a row) — ` +
      Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([v, n]) => `${v} ${n}`)
        .join(' · ')
  );
  if (sessionId) console.log(`· the run: ${kTokens(end.total)} of ${kTokens(TOKEN_BUDGET)}`);
  if (unread.length) console.log(`· ${unread.length} batches failed the check twice and stay unread: ${unread.join(' ')}`);
  if (halt) {
    console.log(
      `· halted: the \`claude\` CLI cannot authenticate (${halt}) — ${halted.length + 1} batches wait; ` +
        'a person runs `claude` and `/login`, then this command again'
    );
    process.exitCode = 1;
  }
  if (stopped) {
    console.log(
      `· ${stopped} batches left for the next run — the budget is reached; ` +
        'close the day (commit, publish, report) rather than read further'
    );
  }
}

main().catch(reportRunError);
