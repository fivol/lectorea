/**
 * What a harvest run has spent in tokens, and how much of its budget is left.
 *
 * A run is one Claude Code session, and its budget is one session's worth:
 * **1 000 000 tokens** put into a context, summed over everything the run
 * started — the session itself, any subagent it spawned, and every headless
 * reader `_read.ts` launched on its behalf. "Put into a context" is
 * `input + cache_creation + output`: each token written once. Cache *reads*
 * are the session re-reading a context it already paid for on every turn; they
 * are reported beside the total and not counted against it, because a single
 * session that fills its 1M window reads it back many times over by design.
 *
 * Why this exists: until 2026-09-18 a run spent 6–13 M such tokens, 80–90% of
 * them in 74–137 reader subagents a day, each of which carried ~50 K of system
 * prompt, tools and memory before it read a line of its batch
 * (docs/agents/pitfalls.md, «A reader subagent cost fifty thousand tokens
 * before it read its batch»). The number was nowhere a run could see it, so
 * nothing stopped it.
 *
 * The session's usage is read off its own transcript, found through
 * `CLAUDE_CODE_SESSION_ID` (Claude Code sets it for every command it runs);
 * the readers' usage off a ledger `_read.ts` appends to under `.stats/tokens/`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { paths } from './config.js';

/** The run's ceiling, in tokens put into a context. `HARVEST_TOKEN_BUDGET` overrides it. */
export const TOKEN_BUDGET = Number(process.env.HARVEST_TOKEN_BUDGET) || 1_000_000;

/** Kept back from reading for the close: the commit, the publish, the report. */
export const CLOSE_RESERVE = 100_000;

export type Usage = {
  /** input + cache_creation — what was written into a context. */
  fresh: number;
  output: number;
  cacheRead: number;
  /** The largest single context, which is what the 1M window bounds. */
  peak: number;
  calls: number;
};

export type RunUsage = {
  sessionId: string | null;
  main: Usage;
  subagents: Usage & { count: number };
  readers: Usage;
  /** fresh + output over all three — the number the budget is about. */
  total: number;
  budget: number;
};

const empty = (): Usage => ({ fresh: 0, output: 0, cacheRead: 0, peak: 0, calls: 0 });

/** The id of the Claude Code session this process runs under, if any. */
export function currentSessionId(): string | null {
  return process.env.CLAUDE_CODE_SESSION_ID || null;
}

/** Where Claude Code keeps this project's transcripts. */
function projectDir(): string {
  return path.join(os.homedir(), '.claude', 'projects', paths.root.replace(/[^a-zA-Z0-9]/g, '-'));
}

type Counted = {
  input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
};

function add(into: Usage, u: Counted): void {
  const input = u.input_tokens ?? 0;
  const created = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  into.fresh += input + created;
  into.output += u.output_tokens ?? 0;
  into.cacheRead += read;
  into.peak = Math.max(into.peak, input + created + read);
  into.calls += 1;
}

/**
 * Sum a transcript's assistant turns. A streamed turn is written several times
 * under one message id with the same usage, so each id counts once.
 */
function transcriptUsage(file: string): Usage {
  const usage = empty();
  if (!fs.existsSync(file)) return usage;
  const seen = new Set<string>();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.includes('"usage"')) continue;
    let row: { type?: string; message?: { id?: string; usage?: Counted } };
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const message = row.message;
    if (row.type !== 'assistant' || !message?.usage) continue;
    if (message.id) {
      if (seen.has(message.id)) continue;
      seen.add(message.id);
    }
    add(usage, message.usage);
  }
  return usage;
}

/** The ledger `_read.ts` appends one line per headless call to. */
export function readerLedger(sessionId: string | null): string {
  return path.join(paths.root, '.stats', 'tokens', `${sessionId ?? 'no-session'}.jsonl`);
}

export type ReaderCall = {
  at: string;
  dir: string;
  batch: string;
  rows: number;
  ok: boolean;
  input_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  output_tokens: number;
};

export function recordReaderCall(sessionId: string | null, call: ReaderCall): void {
  const file = readerLedger(sessionId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, JSON.stringify(call) + '\n');
}

function readerUsage(sessionId: string | null): Usage {
  const usage = empty();
  const file = readerLedger(sessionId);
  if (!fs.existsSync(file)) return usage;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      add(usage, JSON.parse(line) as ReaderCall);
    } catch {
      /* a line cut by a kill — the rest of the ledger still counts */
    }
  }
  return usage;
}

/** Everything the run under `sessionId` has spent so far. */
export function runUsage(sessionId = currentSessionId()): RunUsage {
  const main = sessionId ? transcriptUsage(path.join(projectDir(), `${sessionId}.jsonl`)) : empty();
  const subagents = { ...empty(), count: 0 };
  if (sessionId) {
    const dir = path.join(projectDir(), sessionId, 'subagents');
    if (fs.existsSync(dir)) {
      for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl'))) {
        const u = transcriptUsage(path.join(dir, file));
        subagents.fresh += u.fresh;
        subagents.output += u.output;
        subagents.cacheRead += u.cacheRead;
        subagents.peak = Math.max(subagents.peak, u.peak);
        subagents.calls += u.calls;
        subagents.count += 1;
      }
    }
  }
  const readers = readerUsage(sessionId);
  const total = [main, subagents, readers].reduce((sum, u) => sum + u.fresh + u.output, 0);
  return { sessionId, main, subagents, readers, total, budget: TOKEN_BUDGET };
}

/** `412 K` — tokens are read in thousands everywhere a run prints them. */
export function kTokens(n: number): string {
  return `${Math.round(n / 1000)} K`;
}
