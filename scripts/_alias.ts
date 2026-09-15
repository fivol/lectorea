/**
 * Scratch: which *name* is a course missing, and is it worth 100 units a question?
 *
 *   pnpm tsx scripts/_alias.ts                      # the whole catalogue, ranked
 *   pnpm tsx scripts/_alias.ts compilers            # one course, with the titles
 *   pnpm tsx scripts/_alias.ts --lang=ru --min=4
 *
 * The sibling of `_qualifier.ts`, for the other axis of the question pool. The
 * pool is course × **name** × language × phrasing × kind, and by 2026-09-08 the
 * phrasing axis was spent: every English qualifier worth buying had been bought
 * and nothing untried scored near the floor. The name axis had not been touched
 * since the aliases were written by hand for the *card*, and `lib/questions.ts`
 * measures it at 959 novel published titles across 147 courses — against the 92
 * that bought `playlist` and the 15 that refused `lecture videos`.
 *
 * So this asks the same question a phrasing is asked, one course at a time:
 * **how much material does this catalogue already hold that the course's own
 * search names cannot name?** A course titled "Numerical methods" whose shelf is
 * 46 playlists called "Numerical Analysis" is one alias away from a question
 * search has never been asked.
 *
 * The counting rules are `_qualifier.ts`'s, for the same reasons, and one more
 * that only the name axis has:
 *
 * 1. **Word-bounded, never `String.includes`.** Unbounded counts bought two
 *    phrasings on «machine **learn**ing» before anybody read the sample.
 * 2. **Novel means the existing names cannot reach it.** A candidate is counted
 *    only over titles carrying *none* of `searchNames()` for that course — which
 *    is exactly what the hunt would already have asked. Measured against a set
 *    containing itself, a candidate scores zero; that is how the `principles`
 *    round nearly concluded the phrasing axis was spent.
 * 3. **Multi-word only.** `searchNames` drops one-word aliases on purpose:
 *    "Anthropology" is the topic bin every measurement in `QUALIFIERS` says not
 *    to buy, and two words name a subject where one names a shelf. A candidate
 *    that cannot be asked is not a candidate, so it is not printed.
 * 4. **A format word is not a name.** The qualifiers are appended to the name,
 *    so a candidate containing one asks "Compiler Design lectures lectures".
 *    Everything in `QUALIFIERS`/`SCHOOL_QUALIFIERS` is struck out of the n-grams
 *    rather than merely down-ranked.
 *
 * What it cannot do is tell a *name of this subject* from a *name of its
 * neighbour*: "Linear Algebra" is a fine n-gram of a `machine-learning` shelf
 * and a terrible alias for it, because an alias is also what `data:match` binds
 * by — asking under a name is safe, binding under it is not. So the sample is
 * printed and must be read, and anything taken from here goes through
 * `_probe.ts` before it is committed, like any other rule change.
 */
import Database from 'better-sqlite3';
import { paths } from './lib/config.js';
import { QUALIFIERS, SCHOOL_QUALIFIERS, searchNames } from './lib/questions.js';
import { loadDictionary, loadSearchAliases } from './lib/sources.js';
import { detectLang } from './lib/classify.js';

type Row = { title: string; course_id: string; lang: string | null };

/** A word-bounded, case-insensitive test — never `String.includes`. */
function bounded(phrase: string): RegExp {
  return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
}

/**
 * Punctuation is not a name, and reading it as one is this tool's loudest false
 * positive. "Human Computer Interaction" scored 43 novel titles against a course
 * titled "Human-**c**omputer interaction" purely on the hyphen, and search does
 * not see a hyphen: buying that alias would buy the page the hunt already owns.
 * So both sides of the reach test are flattened before they are compared —
 * which is also what turns "Analytic Geometry" vs "Analytical Geometry" into the
 * genuine difference it is, since that one survives the flattening.
 *
 * The conjunction is the same trap one step on. Flattening turns «Anatomy &
 * Physiology» into "anatomy physiology", and the alias «Anatomy and
 * Physiology» — already asked — into "anatomy and physiology", so the two no
 * longer match and on 2026-09-14 the tool's top three candidates (46, 33 and
 * 23 novel titles) were «anatomy physiology», «probability statistics» and
 * «signals systems»: three aliases the hunt already owns, spelled with an
 * ampersand. Search does not tell `&` from "and" any more than it tells a
 * hyphen from a space, so the conjunction is dropped on both sides too — the
 * mirror of what `buildKeywordIndex` does for the rule pass.
 */
function flatten(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/(^|\s)(and|и)(?=\s|$)/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Words that carry no subject on their own, so an n-gram bounded by one is a
 * fragment rather than a name. Kept deliberately short: the sample is what
 * refuses a candidate, and a long stop list hides the evidence for doing so.
 */
const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'with', 'by', 'from',
  'part', 'unit', 'chapter', 'week', 'day', 'module', 'session', 'topic', 'topics',
  'complete', 'full', 'best', 'new', 'all', 'my', 'your', 'this', 'that', 'it',
  'video', 'videos', 'tutorial', 'tutorials', 'playlist', 'series', 'free', 'online',
  'exam', 'gate', 'jee', 'neet', 'cuet', 'net', 'ugc', 'btech', 'bsc', 'msc',
  'sem', 'semester', 'year', 'class', 'grade', 'level', 'notes', 'pdf', 'live',
]);

/** Roman numerals, bare numbers, and the ordinal debris of a numbered upload. */
const NUMERIC = /^(?:\d+|[ivxlcdm]+|\d+(?:st|nd|rd|th))$/i;

/**
 * `+`, `#` and `-` survive because they are letters of a name («C++», «C#»,
 * «Human-computer»); a token that is *only* punctuation is the separator a
 * title was written with («Student lectures - Calculus») and reads as a word
 * in every n-gram it borders — on 2026-09-14 «statistics -», «- calculus» and
 * «machine learning -» were three of the tool's top ten.
 */
function tokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => /[\p{L}\p{N}]/u.test(t));
}

function main(): void {
  const argv = process.argv.slice(2);
  const lang = argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'en';
  const min = Number(argv.find((a) => a.startsWith('--min='))?.slice(6) ?? 6);
  const only = argv.filter((a) => !a.startsWith('--'));

  const db = new Database(paths.cacheDb, { readonly: true });
  const rows = db
    .prepare(
      `SELECT p.title, p.lang, m.course_id
         FROM playlists p
         JOIN matches m ON m.playlist_id = p.id
         JOIN verdicts v ON v.playlist_id = p.id AND v.verdict = 'ok'
        WHERE p.alive = 1 AND m.confidence >= 0.75 AND p.title IS NOT NULL`
    )
    .all() as Row[];

  // The language of the *material*, not of the name: an English alias is only
  // worth asking if English recordings answer it.
  //
  // `playlists.lang` is NULL for 126 413 of 154 279 rows — it is what the API
  // returned, and the API mostly returns nothing. The build does not read it
  // raw either (`08-build.ts:515`): it falls back to `detectLang`, which is why
  // the site counts 14 678 English playlists where this column holds 13 831.
  // Counting off the column alone measures a tenth of the catalogue.
  const mine = rows.filter((r) => (r.lang ?? detectLang(r.title)).toLowerCase().startsWith(lang));
  console.log(`· ${rows.length} confirmed titles · ${mine.length} in ${lang}`);

  const i18n = loadDictionary(lang);
  const aliases = loadSearchAliases(lang);
  const formats = [...(QUALIFIERS[lang] ?? []), ...(SCHOOL_QUALIFIERS[lang] ?? [])].map((q) =>
    q.toLowerCase()
  );
  const formatWords = new Set(formats.flatMap((q) => q.split(/\s+/)));

  const byCourse = new Map<string, string[]>();
  for (const row of mine) {
    if (only.length && !only.includes(row.course_id)) continue;
    const list = byCourse.get(row.course_id) ?? [];
    list.push(row.title);
    byCourse.set(row.course_id, list);
  }

  type Candidate = { courseId: string; phrase: string; novel: number; held: number; sample: string[] };
  const found: Candidate[] = [];

  for (const [courseId, titles] of byCourse) {
    const names = searchNames(
      i18n[`course.${courseId}.title`],
      aliases[`course.${courseId}`] ?? [],
      undefined
    ).map((n) => n.toLowerCase());
    // Rule 2: only the titles the hunt's existing questions cannot name.
    const reach = names.map((n) => bounded(flatten(n)));
    const novelTitles = titles.filter((t) => !reach.some((re) => re.test(flatten(t))));
    if (novelTitles.length < min) continue;

    const counts = new Map<string, string[]>();
    for (const title of novelTitles) {
      const words = tokens(title);
      const seen = new Set<string>();
      for (let n = 2; n <= 3; n += 1) {
        for (let i = 0; i + n <= words.length; i += 1) {
          const gram = words.slice(i, i + n);
          if (gram.some((w) => NUMERIC.test(w))) continue;
          if (STOP.has(gram[0]) || STOP.has(gram[gram.length - 1])) continue;
          // Rule 4: a format word cannot appear inside a name that a format
          // word is going to be appended to.
          if (gram.some((w) => formatWords.has(w))) continue;
          const phrase = gram.join(' ');
          if (seen.has(phrase)) continue;
          seen.add(phrase);
          const list = counts.get(phrase) ?? [];
          list.push(title);
          counts.set(phrase, list);
        }
      }
    }

    for (const [phrase, carrying] of counts) {
      if (carrying.length < min) continue;
      // Already a name of this course, spelled differently in the title.
      if (names.some((n) => n.includes(phrase) || phrase.includes(n))) continue;
      found.push({
        courseId,
        phrase,
        novel: carrying.length,
        held: titles.length,
        sample: carrying.slice(0, 4),
      });
    }
  }

  // A 3-gram and the 2-gram inside it are one candidate; keep the longer name,
  // which is the more specific question, unless the shorter one reaches more.
  const keep = found.filter(
    (c) =>
      !found.some(
        (other) =>
          other !== c &&
          other.courseId === c.courseId &&
          other.novel >= c.novel &&
          other.phrase.includes(c.phrase)
      )
  );

  keep.sort((a, b) => b.novel - a.novel);
  console.log(`· ${keep.length} candidates over ${min} novel titles\n`);

  // The sample is not decoration: rule 3 of `_qualifier.ts` — a count cannot
  // tell a name of this subject from a name of its neighbour — and the only
  // thing that can is reading two of the titles it is counting.
  for (const c of keep) {
    console.log(`${String(c.novel).padStart(4)}/${String(c.held).padEnd(4)} ${c.courseId} — "${c.phrase}"`);
    for (const t of c.sample.slice(0, 2)) console.log(`            ${t}`);
  }

  const courses = new Set(keep.map((c) => c.courseId));
  console.log(
    `\n· ${keep.reduce((s, c) => s + c.novel, 0)} novel titles across ${courses.size} courses`
  );
}

main();
