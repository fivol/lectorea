/**
 * Scratch: does a candidate channel earn a line in data/channels.yaml?
 *
 * The bar the file states is *structured courses* — several playlists of ~10+
 * lectures that name a subject. This resolves each candidate, lists what it
 * owns and prints the numbers that answer that, so the decision is made against
 * the API rather than against a blurb in somebody's awesome-list.
 *
 *   pnpm tsx scripts/_vet.ts candidates.txt out.json
 *
 * One channel costs 1 unit per 50 of its playlists — a page of `playlists.list`
 * names its owner, so an id is not resolved first. A `@handle` costs one more
 * to resolve, and the ids that own no playlist at all are named afterwards,
 * fifty to the unit. (Until 2026-09-15 every candidate went through
 * `channels.list` first and the title was all that was read from it: 12 377
 * units on 09-14, as much again as the pages, and the ledger called it "1 a
 * channel".) The spend goes through the same ledger as the crawl. The report
 * is flushed every twenty channels and resumed from on the next run, so a
 * killed vet keeps what it bought.
 */
import fs from 'node:fs';
import { openDb } from './lib/db.js';
import { createClient } from './lib/youtube.js';
import { NotFoundError, QuotaExceededError } from './lib/youtube.js';

const [input, output] = process.argv.slice(2);

type Verdict = {
  candidate: string;
  id?: string;
  title?: string;
  playlists?: number;
  courseLike?: number;
  medianItems?: number;
  top?: Array<{ title: string; items: number }>;
  error?: string;
};

// The report is written every few channels and read back on start, so a run
// that is killed — the session on 2026-09-11, a 6000-channel tail stopped by
// hand on 09-13 to let a crawl through — keeps what it paid for, and the same
// command picks up where it left off. A unit spent on a channel is not spent
// again; the list stays the input and the output file is the ledger.
const results: Verdict[] = fs.existsSync(output)
  ? (JSON.parse(fs.readFileSync(output, 'utf8')) as Verdict[])
  : [];
const done = new Set(results.map((r) => r.candidate));
const FLUSH_EVERY = 20;
const flush = () => fs.writeFileSync(output, JSON.stringify(results, null, 2));

// `UC…  # why it is here` — the note is for the reader, the id is for the API.
// Deduplicated: two `_holes.ts` rankings concatenated overlap (24 of 313 on
// 2026-09-23), and a repeated id is paid twice and read twice.
// Only channel ids pass: on 2026-09-27 a list printed without `--candidates`
// fed its header and ranking lines in as ids, and they reached
// channels-refused.yaml as keys the YAML parser then refused to read.
const lines = fs
  .readFileSync(input, 'utf8')
  .split('\n')
  .map((line) => line.split('#')[0].trim())
  .filter(Boolean);
const notIds = lines.filter((l) => !/^UC[\w-]{22}$/.test(l));
if (notIds.length) {
  console.error(`✗ ${notIds.length} lines are not channel ids — was the list printed with --candidates? First: ${notIds[0].slice(0, 80)}`);
  process.exit(1);
}
const candidates = [
  ...new Set(lines),
].filter((c) => !done.has(c));
if (done.size) console.log(`· ${done.size} already in ${output}, ${candidates.length} to go`);

const db = openDb();
const api = createClient(db);

// An id whose page came back empty owns no playlist, or no longer exists —
// the page cannot tell the two apart, and neither needs a unit of its own.
// They are named in batches of fifty at every flush, and a missing id is a
// channel YouTube no longer has.
let bare: string[] = [];
async function nameBare(): Promise<void> {
  if (!bare.length) return;
  const named = new Map((await api.channelTitles(bare)).map((c) => [c.id, c.title]));
  for (const id of bare) {
    const title = named.get(id);
    if (title === undefined) {
      results.push({ candidate: id, error: 'not found' });
      console.log(`✗ ${id}: not found`);
    } else {
      results.push({ candidate: id, id, title, playlists: 0, courseLike: 0, medianItems: 0, top: [] });
      console.log(`? ${id} — ${title} [${id}] 0 playlists, 0 of them 10+`);
    }
  }
  bare = [];
}

let since = 0;
for (const candidate of candidates) {
  if (++since >= FLUSH_EVERY) {
    await nameBare();
    flush();
    since = 0;
  }
  try {
    // A handle has to be resolved to an id first; an id goes straight to its
    // playlist page, which carries the owner's title on every row.
    let channel: { id: string; title: string } | null = null;
    if (candidate.startsWith('@')) {
      channel = await api.channel(candidate);
      if (!channel) {
        results.push({ candidate, error: 'not found' });
        console.log(`✗ ${candidate}: not found`);
        continue;
      }
    }
    const playlists = await api.channelPlaylists(channel?.id ?? candidate);
    if (!channel) {
      if (!playlists.length) {
        bare.push(candidate);
        continue;
      }
      channel = { id: candidate, title: playlists[0].snippet.channelTitle };
    }
    const counts = playlists.map((p) => p.contentDetails.itemCount).sort((a, b) => b - a);
    // "A course" here is a playlist long enough to be a lecture series rather
    // than a topic bin of two videos. The threshold is the same 10 the file
    // states; the top list is printed so a human can see they name subjects.
    const courseLike = counts.filter((n) => n >= 10).length;
    const top = playlists
      .slice()
      .sort((a, b) => b.contentDetails.itemCount - a.contentDetails.itemCount)
      .slice(0, 12)
      .map((p) => ({ title: p.snippet.title, items: p.contentDetails.itemCount }));

    results.push({
      candidate,
      id: channel.id,
      title: channel.title,
      playlists: playlists.length,
      courseLike,
      medianItems: counts.length ? counts[Math.floor(counts.length / 2)] : 0,
      top,
    });
    console.log(
      `${courseLike >= 3 ? '✓' : '?'} ${candidate} — ${channel.title} [${channel.id}] ` +
        `${playlists.length} playlists, ${courseLike} of them 10+`
    );
    for (const t of top.slice(0, 5)) console.log(`      ${String(t.items).padStart(4)}  ${t.title}`);
  } catch (error) {
    if (error instanceof QuotaExceededError) {
      console.log('квота исчерпана, продолжу завтра');
      break;
    }
    const message = error instanceof NotFoundError ? 'not found' : String(error);
    results.push({ candidate, error: message });
    console.log(`✗ ${candidate}: ${message}`);
  }
}

try {
  await nameBare();
} catch (error) {
  // Out of quota on the last batch: the bare ids are simply not in the report
  // and the next run asks about them again, which is what "resumed" means.
  if (!(error instanceof QuotaExceededError)) throw error;
  console.log('квота исчерпана, продолжу завтра');
}
flush();
console.log(`· quota spent today: ${api.spent()}`);
db.close();
