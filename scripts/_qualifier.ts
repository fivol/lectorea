/**
 * Scratch: is a candidate *phrasing* worth its 100 units × every course?
 *
 *   pnpm tsx scripts/_qualifier.ts principles          # en by default
 *   pnpm tsx scripts/_qualifier.ts лекции --lang=ru
 *   pnpm tsx scripts/_qualifier.ts videos notes tutorial
 *
 * Adding a word to `QUALIFIERS` is a 47 200-unit purchase, and the count that
 * forecasts it is **novel titles**: confirmed titles carrying the candidate that
 * carry *none* of the qualifiers already asked. Measured on the same
 * thinnest-first slice, 92 novel titles bought 3.88 playlists per question
 * (`playlist`, taken), 163 bought 3.43 (`principles`, taken) and 15 bought 1.38
 * (`lecture videos`, refused).
 *
 * This exists because that count is easy to compute wrongly, and every wrong way
 * has already cost something:
 *
 * 1. **Measuring a word against a set that contains it.** On 2026-09-06 the
 *    novel count for `principles` was taken *after* it had been added to
 *    `QUALIFIERS.en`, so every title carrying it was "already covered" and it
 *    scored **0** — which is what produced the conclusion that no untried
 *    English word scores above 41 and the phrasing axis was spent. Excluded from
 *    its own baseline it scores 163, the largest untried count on record, and it
 *    went on to buy 1358 playlists. The candidate is always dropped from the
 *    baseline here, whether or not it is already in the array.
 * 2. **Counting a substring.** Unbounded, `learn` is in 217 titles and `program`
 *    in 116, and nearly every hit is «machine **learn**ing» and
 *    «C++ **program**ming». Bounded, 12 and 5. Every count here is word-bounded.
 * 3. **Counting a subject word.** `theory` scores 450 and is not a phrasing:
 *    appended to a course name it asks «Number theory theory». The count cannot
 *    tell a word that *names* courses from one that *describes their format*, so
 *    a sample is printed and must be read before the number is believed.
 *
 * 4. **Counting an inflection of a phrasing already asked.** `lecture` scored
 *    124 novel titles on 2026-09-11 — the largest untried English count on
 *    record — and bought **0.14 playlists per question** at rehearsal, against
 *    `principles`' 2.24 on the same slice. YouTube stems its query, so «X
 *    lecture» returns the page «X lectures» already paid for; the novel-title
 *    count sees two words where the search engine sees one. A candidate whose
 *    stem is the stem of a qualifier already in the array is flagged below,
 *    and the flag is the answer: do not rehearse it.
 *
 * The course spread is printed too, and it is **not** a reason to refuse. The
 * 163 `principles` titles sit in 20 of 236 courses, 71% of them business, which
 * read as a word that would ask 472 questions to serve twenty courses — and it
 * bought 3.43 per question across the whole catalogue anyway. The spread
 * describes what the catalogue already holds; a search buys what it does not.
 */
import Database from 'better-sqlite3';
import { paths } from './lib/config.js';
import { QUALIFIERS, SCHOOL_QUALIFIERS } from './lib/questions.js';

type Row = { title: string; course_id: string; channel_id: string };

/** A word-bounded, case-insensitive test — never `String.includes`. */
function bounded(word: string): RegExp {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
}

function main(): void {
  const argv = process.argv.slice(2);
  const lang = argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'en';
  const words = argv.filter((a) => !a.startsWith('--'));
  if (!words.length) {
    console.log('Usage: pnpm tsx scripts/_qualifier.ts <word> [more words] [--lang=en]');
    return;
  }

  const db = new Database(paths.cacheDb, { readonly: true });
  const rows = db
    .prepare(
      `SELECT p.title, m.course_id, p.channel_id
         FROM playlists p
         JOIN matches m ON m.playlist_id = p.id
         JOIN verdicts v ON v.playlist_id = p.id AND v.verdict = 'ok'
        WHERE p.alive = 1 AND m.confidence >= 0.75 AND p.title IS NOT NULL`
    )
    .all() as Row[];
  console.log(`· ${rows.length} confirmed titles · lang ${lang}`);

  const table: Array<Record<string, string | number>> = [];
  for (const word of words) {
    // The candidate is dropped from its own baseline — see (1) in the docblock.
    const baseline = [...(QUALIFIERS[lang] ?? []), ...(SCHOOL_QUALIFIERS[lang] ?? [])].filter(
      (q) => q.toLowerCase() !== word.toLowerCase()
    );
    const carries = (title: string): boolean => baseline.some((q) => bounded(q).test(title));

    // (4) in the docblock: the search engine stems, so `lecture` and `lectures`
    // are one question to it however differently the titles count.
    // Crude on purpose: one trailing `s` (not `ss`), then a trailing `e`.
    const stem = (w: string): string => w.toLowerCase().replace(/(?<!s)s$/, '').replace(/e$/, '');
    const sameStem = baseline.find((q) => stem(q) === stem(word));
    if (sameStem) {
      console.log(`! «${word}» is an inflection of «${sameStem}», already asked — a re-ask to YouTube, whatever it counts`);
    }

    const re = bounded(word);
    const hits = rows.filter((row) => re.test(row.title));
    const novel = hits.filter((row) => !carries(row.title));

    const byCourse = new Map<string, number>();
    const byChannel = new Map<string, number>();
    for (const row of novel) {
      byCourse.set(row.course_id, (byCourse.get(row.course_id) ?? 0) + 1);
      byChannel.set(row.channel_id, (byChannel.get(row.channel_id) ?? 0) + 1);
    }
    const topChannel = Math.max(0, ...byChannel.values());

    table.push({
      word,
      titles: hits.length,
      novel: novel.length,
      courses: byCourse.size,
      channels: byChannel.size,
      'biggest channel': topChannel,
      'already asked': QUALIFIERS[lang]?.includes(word) || SCHOOL_QUALIFIERS[lang]?.includes(word) ? 'yes' : '',
    });

    if (words.length === 1) {
      console.log(`\n— ${novel.length} novel titles, the sample that says whether it is a format word:`);
      for (const row of novel.slice(0, 12)) console.log(`   ${row.title.slice(0, 100)}`);
      const spread = [...byCourse.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      console.log(`\n— where they already sit (${byCourse.size} courses, not a reason to refuse):`);
      console.log(`   ${spread.map(([id, n]) => `${id}:${n}`).join(' ')}`);
    }
  }

  console.log();
  console.table(table);
  console.log(
    '· benchmarks, all on the thinnest-first slice: 92 novel → 3.88 per question (taken), ' +
      '163 → 3.43 (taken), 15 → 1.38 (refused)'
  );
  console.log('· read the sample before believing the count, then rehearse with _hunt.ts --budget=5000');
  db.close();
}

main();
