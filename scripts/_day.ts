/**
 * Scratch: what should today buy?
 *
 *   pnpm tsx scripts/_day.ts
 *
 * Every iteration used to start with the same five questions asked five
 * different ways — how much quota is left, is the release ahead of this
 * machine, how much is queued, how many search questions are unasked, how much
 * of the catalogue is waiting on a reader. Each of them is cheap and each of
 * them, got wrong, costs the day: a hunt against an empty pool spends nothing
 * and reports nothing, and a `make pull` over a machine that has been hunting
 * throws the searches away.
 *
 * So this prints the whole state and names the next move. It costs no quota and
 * no network unless `--release` is passed, opens the database **read-only**, and
 * is therefore safe to run beside a crawl — which is the point, since the answer
 * matters most while something long is already running.
 *
 * The question pool is counted through `lib/questions.ts`, the same functions
 * `_hunt.ts` spends it through, so the two cannot drift: a phrasing added to
 * `QUALIFIERS` shows up here as questions to buy on the next run.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dailyQuota, env, paths } from './lib/config.js';
import { openDb, quotaDateKey, type Db } from './lib/db.js';
import { reportRunError } from './lib/exit.js';
import { questionBrief, questionsFor, unaskedQuestions } from './lib/questions.js';
import { READER_VERSION, reviewQueue } from './lib/review.js';
import { loadSources } from './lib/sources.js';
import { CLOSE_RESERVE, TOKEN_BUDGET, kTokens, runUsage, type RunUsage } from './lib/tokens.js';

/** ~2.3 units to walk a playlist's videos; `search.list` is 100 a question. */
const VIDEO_WALK = 2.3;
const SEARCH_COST = 100;

function one<T>(db: Db, sql: string, ...args: unknown[]): T {
  return db.prepare(sql).get(...(args as [])) as T;
}

/* ─────────────────────────────  The ledger  ─────────────────────────────── */

function quota(db: Db): {
  day: string;
  keys: number;
  budget: number;
  spent: number;
  left: number;
  untouched: number;
} {
  const day = quotaDateKey();
  const rows = db.prepare(`SELECT key, spent FROM quota WHERE date = ?`).all(day) as Array<{
    key: string;
    spent: number;
  }>;
  const spent = rows.reduce((sum, row) => sum + row.spent, 0);
  const budget = dailyQuota();
  return {
    day,
    keys: env.youtubeKeys.length,
    budget,
    spent,
    left: Math.max(0, budget - spent),
    // A key with no row today has not been touched at all — and an untouched
    // key is the only thing that makes `search.list` the right call.
    untouched: Math.max(0, env.youtubeKeys.length - rows.length),
  };
}

/**
 * Hours until the ledger resets — midnight in Los Angeles, whatever this
 * machine's clock says. Computed by asking what the Pacific day is now and
 * when it next changes, rather than by adding hours to UTC, because the offset
 * moves twice a year and a day is not a duration.
 */
function hoursToReset(now = new Date()): number {
  const today = quotaDateKey(now);
  let lo = 0;
  let hi = 25 * 3600 * 1000;
  while (hi - lo > 60_000) {
    const mid = (lo + hi) / 2;
    if (quotaDateKey(new Date(now.getTime() + mid)) === today) lo = mid;
    else hi = mid;
  }
  return hi / 3_600_000;
}

/* ──────────────────────────────  The stock  ─────────────────────────────── */

function stock(db: Db): Record<string, number> {
  return {
    playlists: one<{ c: number }>(db, `SELECT count(*) c FROM playlists`).c,
    videos: one<{ c: number }>(db, `SELECT count(*) c FROM videos`).c,
    channels: one<{ c: number }>(db, `SELECT count(*) c FROM channels`).c,
    queued: one<{ c: number }>(
      db,
      `SELECT count(*) c FROM jobs WHERE status = 'pending' AND type = 'videos'`
    ).c,
    // Bound confidently, and nobody has confirmed the pairing — so the site
    // does not show it. This is the review debt, and it is the one number that
    // says a day's crawling has not reached the catalogue yet.
    //
    // Counted with the selector the export actually cuts batches from, never a
    // second query of its own: the two drifted once and the ledger promised a
    // review round that did not exist. See lib/review.ts.
    ...(() => {
      const queue = reviewQueue(db, loadSources());
      return {
        unconfirmed: queue.fresh.length,
        pen: queue.pen.length,
        stale: queue.stale.length,
        unwalked: queue.unwalked,
      };
    })(),
  };
}

/* ────────────────────────────  The two seams  ───────────────────────────── */

function pool(db: Db): { playlist: number; channel: number; en: number } | null {
  try {
    const targets = questionBrief({ min: Number.MAX_SAFE_INTEGER });
    const count = (kind: 'playlist' | 'channel'): number =>
      unaskedQuestions(db, questionsFor(targets, [kind], 'all')).fresh.length;
    return {
      playlist: count('playlist'),
      channel: count('channel'),
      // The English half on its own, because that is the half a launch needs and
      // the total hides it: the pool can be nearly empty overall while the
      // language somebody is shipping in still has questions left.
      en: unaskedQuestions(
        db,
        questionsFor(questionBrief({ min: Number.MAX_SAFE_INTEGER, lang: 'en' }), ['playlist'], 'all')
      ).fresh.length,
    };
  } catch {
    // No built catalogue on this machine yet: `make data` writes the brief.
    return null;
  }
}

/**
 * How much of the catalogue a reader who speaks only English can see.
 *
 * Read off the built playlists rather than off `playlists.lang`, which is null
 * on most rows — the build is where the language of a recording is decided.
 */
function english(): { playlists: number; total: number; empty: string[]; thin: string[] } | null {
  const dir = path.join(paths.outData, 'playlists');
  if (!fs.existsSync(dir)) return null;
  let playlists = 0;
  let total = 0;
  const empty: string[] = [];
  const thin: string[] = [];
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const rows = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as Array<{
      lang?: string;
    }>;
    const en = rows.filter((row) => row.lang === 'en').length;
    playlists += en;
    total += rows.length;
    const id = file.slice(0, -5);
    if (en === 0) empty.push(id);
    else if (en < 4) thin.push(id);
  }
  return { playlists, total, empty, thin };
}

/* ─────────────────────────  What the units bought  ──────────────────────── */

/** Pacific day keys for yesterday and today, oldest first. */
function lastTwoDays(now = new Date()): string[] {
  return [quotaDateKey(new Date(now.getTime() - 24 * 3_600_000)), quotaDateKey(now)];
}

/**
 * The first `raw_responses` id fetched at or after `cutoff`, by bisection on
 * the primary key. `fetched_at` has no index and the table is a million rows
 * of API bodies, so a `WHERE fetched_at >= ?` is a scan of the whole thing;
 * ids grow with time and pruning removes from the low end, so twenty point
 * lookups find the edge instead.
 */
function sinceId(db: Db, cutoff: string): number | null {
  const edge = one<{ lo: number | null; hi: number | null }>(
    db,
    `SELECT min(id) lo, max(id) hi FROM raw_responses`
  );
  if (edge.lo === null || edge.hi === null) return null;
  const at = (id: number): string | null =>
    one<{ fetched_at: string } | undefined>(
      db,
      `SELECT fetched_at FROM raw_responses WHERE id >= ? ORDER BY id LIMIT 1`,
      id
    )?.fetched_at ?? null;
  let lo = edge.lo;
  let hi = edge.hi + 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const when = at(mid);
    if (when !== null && when < cutoff) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Where the units went, by endpoint and Pacific day, off the saved bodies —
 * every call is one row there, and `search` is the only one that costs more
 * than a unit. This is the "where it went" row of the day's report, read from
 * data instead of assembled from logs by hand: on 2026-09-14 the hand version
 * had `_vet.ts` at "12 377 (one unit each)" and "discovery ≈ 14 000 (by
 * difference)", and the bodies said the vet had paid twice, once for a
 * `channels.list` it read nothing from.
 */
function unitsByEndpoint(db: Db): Map<string, Map<string, number>> {
  const days = lastTwoDays();
  const cutoff = new Date(Date.now() - 50 * 3_600_000).toISOString();
  const from = sinceId(db, cutoff);
  const byDay = new Map<string, Map<string, number>>(days.map((d) => [d, new Map()]));
  if (from === null) return byDay;
  const rows = db
    .prepare(`SELECT endpoint, fetched_at FROM raw_responses WHERE id >= ?`)
    .all(from) as Array<{ endpoint: string; fetched_at: string }>;
  for (const row of rows) {
    const day = byDay.get(quotaDateKey(new Date(row.fetched_at)));
    if (!day) continue;
    const cost = row.endpoint === 'search' ? SEARCH_COST : 1;
    day.set(row.endpoint, (day.get(row.endpoint) ?? 0) + cost);
  }
  return byDay;
}

/**
 * The four tiers a walked or queued playlist can be in, and what each one is
 * worth to the site. Only the first is ever shown; the pen is shown once a
 * reader says so; the other two buy descriptions for `make mine` and nothing
 * else. The crawl of 09-13 and 09-14 was 69% and 91% refused-tier videos and
 * the reports priced it per playlist, where it looked ordinary — this is the
 * reading that would have said so on the first morning.
 */
type Tier = 'bound' | 'pen' | 'refused' | 'unmatched';
const TIERS: Tier[] = ['bound', 'pen', 'refused', 'unmatched'];
// `refused` is every recorded refusal, `unclaimed` (no course named) included —
// that is how `data:match` writes them; `unmatched` has no row at all, which is
// a playlist the rule pass has not seen yet.
const TIER_SQL = `CASE
  WHEN m.course_id IS NOT NULL AND COALESCE(m.refused, 0) = 0 AND m.confidence >= 0.75 THEN 'bound'
  WHEN m.course_id IS NOT NULL AND COALESCE(m.refused, 0) = 0 THEN 'pen'
  WHEN m.playlist_id IS NULL THEN 'unmatched'
  ELSE 'refused' END`;

type TierCount = { playlists: number; videos: number; units: number };
const emptyTiers = (): Record<Tier, TierCount> =>
  Object.fromEntries(TIERS.map((t) => [t, { playlists: 0, videos: 0, units: 0 }])) as Record<
    Tier,
    TierCount
  >;
/** A walk is a page of `playlistItems` and a page of `videos` per fifty, one page at least. */
const walkUnits = (videos: number): number => Math.max(1, Math.ceil(videos / 50)) + Math.ceil(videos / 50);

/** What the crawl walked, by Pacific day and tier. */
function walked(db: Db): Map<string, Record<Tier, TierCount>> {
  const days = lastTwoDays();
  const cutoff = new Date(Date.now() - 50 * 3_600_000).toISOString();
  const byDay = new Map(days.map((d) => [d, emptyTiers()]));
  const rows = db
    .prepare(
      `SELECT p.videos_fetched_at AS at, COALESCE(p.video_count, 0) AS videos, ${TIER_SQL} AS tier
         FROM playlists p LEFT JOIN matches m ON m.playlist_id = p.id
        WHERE p.videos_fetched_at >= ?`
    )
    .all(cutoff) as Array<{ at: string; videos: number; tier: Tier }>;
  for (const row of rows) {
    const day = byDay.get(quotaDateKey(new Date(row.at)));
    if (!day) continue;
    const t = day[row.tier];
    t.playlists += 1;
    t.videos += row.videos;
    t.units += walkUnits(row.videos);
  }
  return byDay;
}

/** What the pending video queue would buy, by tier — and how many are parked. */
function queued(db: Db): { tiers: Record<Tier, TierCount>; parked: number } {
  const tiers = emptyTiers();
  const rows = db
    .prepare(
      `SELECT COALESCE(p.video_count, 0) AS videos, ${TIER_SQL} AS tier
         FROM jobs j JOIN playlists p ON p.id = j.target
         LEFT JOIN matches m ON m.playlist_id = p.id
        WHERE j.type = 'videos' AND j.status = 'pending'`
    )
    .all() as Array<{ videos: number; tier: Tier }>;
  for (const row of rows) {
    const t = tiers[row.tier];
    t.playlists += 1;
    t.videos += row.videos;
    t.units += walkUnits(row.videos);
  }
  const parked = one<{ c: number }>(
    db,
    `SELECT count(*) c FROM jobs WHERE type = 'videos' AND status = 'parked'`
  ).c;
  return { tiers, parked };
}

/**
 * The 0.72 holding pen: alive, titled, eight videos or more, bound by the
 * rules at 0.70–0.75 and never put to a reader. Opened on 2026-09-28: the
 * export reads it after the new bindings and an `ok` publishes it
 * (`READ_THRESHOLD` in lib/db.ts). The rung is deliberate
 * (data-traps.md, "The 0.72 tier is a holding pen") and was 610 rows when it
 * was sized on 2026-09-03; the channels adopted since have filled it. Nothing
 * here costs a unit — it is a reader's seam, and the crawl has already paid
 * for the videos.
 */
function pen(db: Db): { rows: number; latin: number } {
  const rows = db
    .prepare(
      `SELECT p.title FROM playlists p
         JOIN matches m ON m.playlist_id = p.id
         LEFT JOIN verdicts v ON v.playlist_id = p.id
        WHERE p.alive = 1 AND p.title IS NOT NULL AND p.video_count >= 8
          AND m.course_id IS NOT NULL AND COALESCE(m.refused, 0) = 0
          AND m.confidence >= 0.70 AND m.confidence < 0.75 AND v.playlist_id IS NULL`
    )
    .all() as Array<{ title: string }>;
  return { rows: rows.length, latin: rows.filter((r) => !/[Ѐ-ӿ]/.test(r.title)).length };
}

/**
 * What `main` holds that `origin/main` does not. The nightly builds the site
 * from `origin/main`, so every channel, provider and keyword committed here and
 * not pushed is a day's work the site cannot see — and a provider it lacks
 * files that channel's recordings under `unknown`. Local knowledge only: no
 * fetch, so the count is a floor.
 */
function unpushed(): { commits: number; since: string; providers: { there: number; here: number } } | null {
  const git = (...args: string[]): string =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const commits = Number(git('rev-list', '--count', 'origin/main..main'));
    const since = git('log', '-1', '--format=%ad', '--date=short', 'origin/main');
    const count = (text: string): number => (text.match(/^- id:/gm) ?? []).length;
    return {
      commits,
      since,
      providers: {
        there: count(git('show', 'origin/main:data/providers.yaml')),
        here: count(fs.readFileSync(path.join(paths.data, 'providers.yaml'), 'utf8')),
      },
    };
  } catch {
    return null;
  }
}

/**
 * What the release holds, if asked for. One `gh` call and no quota — but it is
 * network, so it stays behind a flag: a wake-up that only wants to know whether
 * anything is still running should not wait on GitHub.
 */
type Stamp = {
  published_at: string;
  playlists: number;
  videos: number;
  /** The generation the publisher descended from — absent on stamps older than 2026-09-14. */
  parent?: string | null;
  /** What the publisher's own keys spent on its Pacific day. */
  spent?: number;
  /**
   * What the nightly's own log says, read only when the stamp carries no
   * lineage. The runner publishes with origin/main's code, and until main is
   * pushed that code writes the old stamp — so every nightly re-stamp of this
   * cache's generation reads as "a generation this cache does not descend from",
   * and on 2026-09-16 that cost a 2.2 GB download to learn the night had bought
   * 294 videos. The run log had said `потрачено 9505` all along.
   */
  night?: { run: number; restored: number | null; spent: number | null } | null;
};

/**
 * The nightly run that published a stamp, and what its log says it restored and
 * spent. Found by the clock: the publish moment falls inside the run's span.
 */
function nightLog(publishedAt: string): Stamp['night'] {
  try {
    const runs = JSON.parse(
      execFileSync(
        'gh',
        [
          'run',
          'list',
          '--workflow=refresh.yml',
          '--limit',
          '6',
          '--json',
          'databaseId,createdAt,updatedAt',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      )
    ) as Array<{ databaseId: number; createdAt: string; updatedAt: string }>;
    const at = Date.parse(publishedAt);
    const run = runs.find(
      (r) => Date.parse(r.createdAt) <= at && at <= Date.parse(r.updatedAt) + 5 * 60_000
    );
    if (!run) return null;
    const log = execFileSync('gh', ['run', 'view', String(run.databaseId), '--log'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 256 * 1024 * 1024,
    });
    const restored = /restored [\d.]+ MB: (\d+) playlists/.exec(log);
    const spent = /потрачено (\d+) units/.exec(log);
    return {
      run: run.databaseId,
      restored: restored ? Number(restored[1]) : null,
      spent: spent ? Number(spent[1]) : null,
    };
  } catch {
    return null;
  }
}

function release(): Stamp | null {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lectorea-stamp-'));
  try {
    execFileSync(
      'gh',
      ['release', 'download', 'data-cache', '--pattern', 'cache.db.stamp', '-D', dir, '--clobber'],
      { stdio: 'ignore' }
    );
    const stamp = JSON.parse(fs.readFileSync(path.join(dir, 'cache.db.stamp'), 'utf8')) as Stamp;
    if (stamp.parent === undefined) stamp.night = nightLog(stamp.published_at);
    return stamp;
  } catch {
    return null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ─────────────────────────────  What to do  ─────────────────────────────── */

function moves(
  ledger: ReturnType<typeof quota>,
  held: Record<string, number>,
  questions: ReturnType<typeof pool>,
  ahead: ReturnType<typeof release>,
  local: { playlists: number; descends: string | null },
  englishHoles: string[],
  bought: {
    queue: ReturnType<typeof queued>;
    pen: ReturnType<typeof pen>;
    behind: ReturnType<typeof unpushed>;
  },
  tokens: RunUsage
): string[] {
  const list: string[] = [];

  // The token budget outranks everything below it: units expire at the reset,
  // but a run that has spent its session has nothing left to spend them with.
  if (tokens.sessionId && tokens.total >= TOKEN_BUDGET - CLOSE_RESERVE) {
    list.push(
      `the run has spent ${kTokens(tokens.total)} of its ${kTokens(TOKEN_BUDGET)} tokens — close the day ` +
        'now: commit, `pnpm cache:publish`, the report. Nothing more is read, whatever the ledger says'
    );
  } else if (tokens.sessionId && tokens.total >= TOKEN_BUDGET * 0.6) {
    list.push(
      `the run has spent ${kTokens(tokens.total)} of ${kTokens(TOKEN_BUDGET)} tokens — finish what is ` +
        'running, read only through `_read.ts` (it stops itself at the budget), no new seams'
    );
  }
  if (tokens.subagents.count > 0) {
    list.push(
      `${tokens.subagents.count} subagents cost ${kTokens(tokens.subagents.fresh + tokens.subagents.output)} — ` +
        'a subagent carries ~50 K before it reads a line; batches are read by `pnpm tsx scripts/_read.ts <dir>`'
    );
  }

  // Order matters and is the order of the runbook: a restore or a union goes
  // before anything is spent, because both of them replace rows.
  if (ahead && ahead.published_at !== local.descends) {
    if (ahead.parent && ahead.parent === local.descends) {
      // The nightly restored this cache's generation and re-published it. What
      // the union could bring back is what the runner bought on top, and the
      // stamp says how much that was: at 0 the runner's key was already spent
      // (it shares a project with one of the laptop's), and the merge would
      // insert nothing but a stamp — 1.6 GB and three minutes for a no-op.
      list.push(
        `the release (${ahead.published_at}) is this cache's own generation re-published ` +
          `by the nightly, which spent ${ahead.spent ?? '?'} units on it — ` +
          (ahead.spent === 0
            ? 'nothing to merge; publish over it when the day ends'
            : '`pnpm tsx scripts/_merge.ts <snapshot.db>` to take what the night walked')
      );
    } else if (ahead.night) {
      // No lineage on the stamp — origin/main's publisher — but the run log
      // says what the night restored and spent, which is the same two facts.
      const { restored, spent } = ahead.night;
      list.push(
        `the release (${ahead.published_at}) carries no lineage — the runner publishes with ` +
          `origin/main's code until main is pushed — but its run log says it restored ` +
          `${restored ?? '?'} playlists and spent ${spent ?? '?'} units: ` +
          (spent === 0
            ? 'a re-stamp of what it restored, nothing to merge; publish over it when the day ends'
            : restored !== null && restored === ahead.playlists
              ? 'it walked videos onto the generation it restored and added no playlist — ' +
                '`pnpm tsx scripts/_merge.ts <snapshot.db>` says how many, and a day that ' +
                'walked the same queue here already holds most of them (294 of 9505 units on 09-16)'
              : '`pnpm tsx scripts/_merge.ts <snapshot.db>` prints what each side holds alone, and deletes nothing')
      );
    } else {
      const bigger = ahead.playlists > local.playlists;
      list.push(
        `the release is a generation this cache does not descend from ` +
          `(${ahead.published_at}, ${ahead.playlists} playlists against ${local.playlists} here) — ` +
          (bigger
            ? '`make pull` if nothing was crawled here since'
            : 'both sides hold rows the other lacks') +
          '; `pnpm tsx scripts/_merge.ts <snapshot.db>` prints which, and deletes nothing'
      );
    }
  }

  if (held.queued > 0) {
    const t = bought.queue.tiers;
    const units = TIERS.reduce((sum, tier) => sum + t[tier].units, 0);
    const shown = t.bound.units + t.pen.units;
    list.push(
      `${held.queued} playlists queued ≈ ${units} units, ${Math.round((shown / Math.max(1, units)) * 100)}% ` +
        'of it on playlists a course claims — `make pipeline` (and it refills for free: ' +
        '`make mine && make match`)' +
        // Below a third the queue is a mining queue: it buys descriptions, not
        // bindings, and its units come after every seam that binds.
        (shown / Math.max(1, units) < 1 / 3
          ? '; mostly unclaimed — it buys descriptions for `make mine`, not bindings, so ' +
            'the seams that bind go first and this takes the surplus'
          : '')
    );
  } else {
    list.push('the video queue is empty — `make mine && make match` before anything is bought');
  }

  if (englishHoles.length) {
    list.push(
      `${englishHoles.length} courses have fewer than four English recordings ` +
        `(${englishHoles.slice(0, 6).join(', ')}${englishHoles.length > 6 ? ', …' : ''}) — ` +
        '`_hunt.ts --lang=en --min=4 --variant=all --apply` asks only in English and ' +
        'only about them'
    );
  }

  if (questions) {
    if (questions.playlist > 0) {
      list.push(
        `${questions.playlist} playlist questions unasked ≈ ${questions.playlist * SEARCH_COST} ` +
          'units — `pnpm tsx scripts/_hunt.ts out.json --kind=playlist --min=999 --variant=all ' +
          '--budget=<what is left> --apply`'
      );
    } else {
      list.push(
        'the playlist question pool is empty — a phrasing in `QUALIFIERS` reopens 472 of them ' +
          '(47 200 units); choose it with `pnpm tsx scripts/_yield.ts`, never by ear'
      );
    }
    if (questions.channel > 0) {
      // A channel answer binds nothing by itself — every `--kind=channel`
      // phrasing bought zero on its own — but read through `_searched.ts`,
      // `_vet.ts` and a channel reader it is the seam that refills the
      // channel tiers: measured 2026-09-17 on the `lectures` alias questions,
      // ≈23 new channels a question, 3.6 accepted per 100 vetted, and about
      // 106 units a confirmed binding on the thinnest courses. Above the
      // ~100 line, so it takes the surplus after the free seams — not last.
      list.push(
        `${questions.channel} channel questions unasked ≈ ${questions.channel * SEARCH_COST} ` +
          'units — binds nothing by itself; `_hunt.ts --kind=channel --lang=en --min=999 ' +
          '--variant=all --budget=<chunk> --apply`, then `_searched.ts --lang=en` → `_vet.ts` ' +
          '(≈23 channels a question, a unit each) → `_adopt.ts export` → readers; ≈106 units a ' +
          'confirmed binding on 09-17, the surplus seam once the free ones are read'
      );
    }
  }

  if (held.unconfirmed > 0) {
    list.push(
      `${held.unconfirmed} bindings wait on a reader ≈ ${Math.ceil(held.unconfirmed / 150)} ` +
        'batches — `_review.ts export <dir> --size=150`, then `_read.ts <dir>` (≈37 K tokens a ' +
        'batch) and `_review.ts import <dir>`; nothing publishes until they come back'
    );
  }
  if (held.stale > 0) {
    list.push(
      `${held.stale} verdicts were given under a reader older than v${READER_VERSION} ≈ ` +
        `${Math.ceil(held.stale / 150)} batches — the same export carries them after the new ` +
        'bindings, so whatever reading budget the day has left goes to them; they stay in force ' +
        'until re-read'
    );
  }

  if (held.unwalked > 0) {
    list.push(
      `${held.unwalked} bindings wait for their videos before a reader sees them — a reader judges ` +
        'on the lectures, so the export holds them until the walk (the queue walks bound rows first)'
    );
  }

  if (held.pen > 0) {
    list.push(
      `the 0.72 pen holds ${held.pen} unread bindings (${bought.pen.latin} Latin-script) the crawl ` +
        `has already paid for ≈ ${Math.ceil(held.pen / 150)} batches at 0 units — the export cuts ` +
        'them after the new bindings, Latin titles first, and an `ok` publishes them'
    );
  }

  if (bought.behind && bought.behind.commits > 0) {
    list.push(
      `${bought.behind.commits} commits unpushed since ${bought.behind.since} — the nightly builds ` +
        `the site from origin/main, which knows ${bought.behind.providers.there} providers of the ` +
        `${bought.behind.providers.here} here; the rest file under \`unknown\` there. Waits on the user`
    );
  }

  if (ledger.left <= 0) {
    list.push('the ledger is empty — the rest of the day is free work: refusals, keywords, docs');
  }
  return list;
}

/* ──────────────────────────────────────────────────────────────────────── */

function main(): void {
  const wantsRelease = process.argv.includes('--release');
  const db = openDb({ readonly: true });

  const ledger = quota(db);
  const held = stock(db);
  const questions = pool(db);
  const descends =
    (one<{ value: string } | undefined>(
      db,
      `SELECT value FROM meta WHERE key = 'snapshot_published_at'`
    )?.value ?? null);
  const ahead = wantsRelease ? release() : null;

  console.log(
    `▸ ${ledger.day} (Pacific) · ${hoursToReset().toFixed(1)} h to the reset · ` +
      `${ledger.keys} keys, ${ledger.untouched} untouched`
  );
  console.log(
    `  quota ${ledger.spent} spent of ${ledger.budget} · ${ledger.left} left ≈ ` +
      `${Math.round(ledger.left / VIDEO_WALK)} playlists walked or ` +
      `${Math.floor(ledger.left / SEARCH_COST)} questions asked`
  );
  console.log(
    `  ${held.playlists} playlists · ${held.videos} videos · ${held.channels} channels · ` +
      `${held.queued} queued · ${held.unconfirmed} unconfirmed`
  );
  if (questions) {
    console.log(
      `  unasked questions: ${questions.playlist} playlist ` +
        `(${questions.en} of them English), ${questions.channel} channel`
    );
  }
  const en = english();
  if (en) {
    console.log(
      `  English: ${en.playlists} of ${en.total} published playlists ` +
        `(${Math.round((en.playlists / Math.max(1, en.total)) * 100)}%) · ` +
        `${en.empty.length} courses with none, ${en.thin.length} with fewer than four`
    );
  }

  // What the units bought — yesterday and today, off the data. The day's
  // report copies these two lines; they are not assembled from logs.
  const spent = unitsByEndpoint(db);
  const walk = walked(db);
  for (const day of lastTwoDays()) {
    const by = spent.get(day) ?? new Map<string, number>();
    const total = [...by.values()].reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    const parts = [...by.entries()].sort((a, b) => b[1] - a[1]).map(([e, u]) => `${e} ${u}`);
    console.log(`  ${day === ledger.day ? 'today' : day}: ${total} units — ${parts.join(' · ')}`);
    const tiers = walk.get(day);
    if (!tiers) continue;
    const videos = TIERS.reduce((sum, t) => sum + tiers[t].videos, 0);
    if (videos === 0) continue;
    const share = (t: Tier): string => `${Math.round((tiers[t].videos / videos) * 100)}%`;
    console.log(
      `    the walk: ${TIERS.reduce((sum, t) => sum + tiers[t].playlists, 0)} playlists, ` +
        `${videos} videos ≈ ${TIERS.reduce((sum, t) => sum + tiers[t].units, 0)} units — ` +
        `bound ${share('bound')} (${tiers.bound.playlists} playlists) · pen ${share('pen')} · ` +
        `refused ${share('refused')} · unmatched ${share('unmatched')} of the videos`
    );
  }
  const queue = queued(db);
  const pending = TIERS.reduce((sum, t) => sum + queue.tiers[t].playlists, 0);
  if (pending > 0 || queue.parked > 0) {
    console.log(
      `  queued: ${TIERS.map((t) => `${t} ${queue.tiers[t].playlists} (≈${queue.tiers[t].units})`).join(' · ')}` +
        ` · parked ${queue.parked}`
    );
  }
  const held72 = pen(db);
  const behind = unpushed();
  // The run's own tokens, off its transcript: what a quota ledger is for
  // units, this is for the session that spends them (lib/tokens.ts).
  const tokens = runUsage();
  if (tokens.sessionId) {
    const { main: m, subagents: a, readers: r } = tokens;
    console.log(
      `  tokens: ${kTokens(tokens.total)} of ${kTokens(TOKEN_BUDGET)} this run — ` +
        `session ${kTokens(m.fresh + m.output)} (context ${kTokens(m.peak)}) · ` +
        `readers ${kTokens(r.fresh + r.output)} in ${r.calls} calls · ` +
        `subagents ${kTokens(a.fresh + a.output)} in ${a.count} · ` +
        `cache reads ${Math.round((m.cacheRead + a.cacheRead + r.cacheRead) / 1e6)} M, not counted`
    );
  }
  console.log(
    `  the 0.72 pen: ${held72.rows} rows, ${held72.latin} Latin-script — a reader's seam, 0 units` +
      (behind
        ? ` · unpushed: ${behind.commits} commits since ${behind.since} (providers ${behind.providers.there} there / ${behind.providers.here} here)`
        : '')
  );
  if (wantsRelease) {
    console.log(
      ahead
        ? `  release ${ahead.published_at} · ${ahead.playlists} playlists · ${ahead.videos} videos` +
            (descends === ahead.published_at
              ? ' — this cache descends from it'
              : ahead.parent && ahead.parent === descends
                ? ` — it descends from this cache's generation (${ahead.spent ?? '?'} units spent on top)`
                : ahead.night
                  ? ` — no lineage on the stamp; run ${ahead.night.run} restored ` +
                    `${ahead.night.restored ?? '?'} playlists and spent ${ahead.night.spent ?? '?'} units`
                  : '')
        : '  release: could not be read (gh, or no data-cache release)'
    );
  }

  console.log();
  for (const move of moves(
    ledger,
    held,
    questions,
    ahead,
    { playlists: held.playlists, descends },
    en ? [...en.empty, ...en.thin] : [],
    { queue, pen: held72, behind },
    tokens
  )) {
    console.log(`· ${move}`);
  }
  if (!wantsRelease) console.log('\n· --release also asks GitHub what the nightly job published');
}

try {
  main();
} catch (error) {
  reportRunError(error);
}
