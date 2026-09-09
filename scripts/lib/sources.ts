import fs from 'node:fs';
import path from 'node:path';
import { LineCounter, parseDocument, isSeq } from 'yaml';
import { z } from 'zod';
import { colourOf } from '../../shared/tiles/biomes.js';
import {
  ChannelSchema,
  CourseSchema,
  SourceDomainSchema,
  OverridesSchema,
  ProviderSchema,
  UI_LANGS,
  type Channel,
  type Course,
  type Domain,
  type Overrides,
  type Provider,
} from '../../shared/schema.js';
import { paths } from './config.js';

/**
 * Loading and validating the hand-edited sources.
 *
 * Every failure reports file, line and the offending id. A schema error that
 * only says "expected string" costs ten minutes of grepping in a 900-line YAML.
 */

/** Thrown here, reported by `reportRunError` in `lib/exit.ts` — which is where
 *  the whole of what it means for a script to end is decided. */
export class SourceError extends Error {
  constructor(
    message: string,
    readonly details: string[] = []
  ) {
    super(message);
    this.name = 'SourceError';
  }
}

function formatIssues(issues: z.ZodIssue[]): string {
  return issues
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ');
}

/**
 * Parses a YAML sequence file and validates each item, reporting real line numbers.
 *
 * Typed on the schema rather than on a plain `T` so that zod defaults survive:
 * `deps: z.array(...).default([])` has an optional input and a required output,
 * and collapsing the two makes every defaulted field optional downstream.
 */
export type Located<T> = { value: T; file: string; line: number };

/** Parses a YAML sequence file and validates each item, keeping its real line. */
export function loadYamlListLocated<S extends z.ZodTypeAny>(
  file: string,
  schema: S
): Array<Located<z.output<S>>> {
  const text = fs.readFileSync(file, 'utf8');
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  const rel = path.relative(paths.root, file);

  if (doc.errors.length) {
    throw new SourceError(
      `${rel}: YAML is not parseable`,
      doc.errors.map((e) => `line ${lineCounter.linePos(e.pos[0]).line}: ${e.message}`)
    );
  }

  const raw = doc.toJS() ?? [];
  if (!Array.isArray(raw)) {
    throw new SourceError(`${rel}: expected a list at the top level`);
  }

  const lineOf = (index: number): number => {
    const contents = doc.contents;
    if (!isSeq(contents)) return 0;
    const node = contents.items[index] as { range?: [number, number, number] } | undefined;
    return node?.range ? lineCounter.linePos(node.range[0]).line : 0;
  };

  const problems: string[] = [];
  const result: Array<Located<z.output<S>>> = [];

  raw.forEach((item, index) => {
    const parsed = schema.safeParse(item);
    if (parsed.success) {
      result.push({ value: parsed.data, file: rel, line: lineOf(index) });
    } else {
      const id = (item as { id?: string } | null)?.id ?? `#${index}`;
      problems.push(`${rel}:${lineOf(index)} [${id}] ${formatIssues(parsed.error.issues)}`);
    }
  });

  if (problems.length) {
    throw new SourceError(`${rel}: ${problems.length} invalid entries`, problems);
  }
  return result;
}

export function loadYamlList<S extends z.ZodTypeAny>(file: string, schema: S): Array<z.output<S>> {
  return loadYamlListLocated(file, schema).map((entry) => entry.value);
}

export function loadYamlObject<S extends z.ZodTypeAny>(file: string, schema: S): z.output<S> {
  const rel = path.relative(paths.root, file);
  if (!fs.existsSync(file)) return schema.parse({});

  const text = fs.readFileSync(file, 'utf8');
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  if (doc.errors.length) {
    throw new SourceError(
      `${rel}: YAML is not parseable`,
      doc.errors.map((e) => `line ${lineCounter.linePos(e.pos[0]).line}: ${e.message}`)
    );
  }
  const parsed = schema.safeParse(doc.toJS() ?? {});
  if (!parsed.success) {
    throw new SourceError(`${rel}: invalid`, [formatIssues(parsed.error.issues)]);
  }
  return parsed.data;
}

export function loadJson<S extends z.ZodTypeAny>(file: string, schema: S): z.output<S> {
  const rel = path.relative(paths.root, file);
  if (!fs.existsSync(file)) {
    throw new SourceError(`${rel}: file not found`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new SourceError(`${rel}: not valid JSON`, [(e as Error).message]);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new SourceError(`${rel}: invalid`, [formatIssues(parsed.error.issues)]);
  }
  return parsed.data;
}

/** Keyword files are `{ "course.probability": ["теорвер", …] }` plus `_comment`. */
const KeywordsSchema = z.record(z.string(), z.union([z.string(), z.array(z.string())]));
const I18nSchema = z.record(z.string(), z.string());

/**
 * Courses are split one file per area, named after the course's first domain.
 *
 * The split is only storage — it changes nothing about the graph. What it buys
 * is merge behaviour: two people editing maths and biology never touch the same
 * file, and a file stays short enough to read end to end.
 */
export function loadCourseFiles(): {
  courses: Course[];
  /** courseId → `data/courses/math.yaml:44`, for error messages. */
  locations: Map<string, string>;
  /** courseId → `math.yaml`, for the placement check. */
  fileOf: Map<string, string>;
} {
  if (!fs.existsSync(paths.courses)) {
    throw new SourceError('data/courses/ not found', [
      'Courses live one file per area, e.g. data/courses/math.yaml. See docs/data.md.',
    ]);
  }

  const files = fs
    .readdirSync(paths.courses)
    .filter((name) => name.endsWith('.yaml'))
    .sort(); // alphabetical, so the build is reproducible

  if (!files.length) {
    throw new SourceError('data/courses/ has no .yaml files');
  }

  const courses: Course[] = [];
  const locations = new Map<string, string>();
  const fileOf = new Map<string, string>();
  const duplicates: string[] = [];

  for (const name of files) {
    for (const entry of loadYamlListLocated(path.join(paths.courses, name), CourseSchema)) {
      if (fileOf.has(entry.value.id)) {
        duplicates.push(`[${entry.value.id}] in both ${fileOf.get(entry.value.id)} and ${name}`);
        continue;
      }
      courses.push(entry.value);
      locations.set(entry.value.id, `${entry.file}:${entry.line}`);
      fileOf.set(entry.value.id, name);
    }
  }

  if (duplicates.length) {
    throw new SourceError(`Duplicate course ids (${duplicates.length})`, duplicates);
  }

  return { courses, locations, fileOf };
}

export type Sources = {
  domains: Domain[];
  courses: Course[];
  courseLocations: Map<string, string>;
  courseFiles: Map<string, string>;
  providers: Provider[];
  channels: Channel[];
  overrides: Overrides;
  i18n: Record<string, string>;
  keywords: Record<string, string[]>;
  /** The other names a course is actually called. Shown, unlike `keywords`. */
  aliases: Record<string, string[]>;
  courseNames: Map<string, string[]>;
};

/**
 * The courses one line of `overrides.matches` binds a playlist to.
 *
 * `null` is a refusal and binds to nothing; a bare string is the ordinary case;
 * a list is a recording that teaches several of our courses at once, and its
 * first entry is the one it is filed under.
 */
export function boundCourses(value: string | string[] | null | undefined): string[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function loadSources(lang = 'ru'): Sources {
  // The colour is not in the YAML: it belongs to the domain's biome, and
  // `shared/tiles/biomes.ts` is the one place that decides both what a
  // territory is made of and what it is painted. Filled in here so that every
  // consumer downstream — the build, the map generator, the course art — goes
  // on reading `domain.color` and none of them has to know where it came from.
  const domains: Domain[] = loadYamlList(
    path.join(paths.data, 'domains.yaml'),
    SourceDomainSchema
  ).map((domain) => ({ ...domain, color: colourOf(domain.id, domain.continent) }));
  const { courses, locations, fileOf } = loadCourseFiles();
  const providers = loadYamlList(path.join(paths.data, 'providers.yaml'), ProviderSchema);
  const channels = loadYamlList(path.join(paths.data, 'channels.yaml'), ChannelSchema);
  const overrides = loadYamlObject(path.join(paths.data, 'overrides.yaml'), OverridesSchema);
  const i18n = loadDictionary(lang);
  const keywords = loadKeywords(lang);
  const aliases = loadAliases(lang);

  return {
    domains,
    courses,
    courseLocations: locations,
    courseFiles: fileOf,
    providers,
    channels,
    overrides,
    i18n,
    keywords,
    aliases,
    courseNames: loadCourseNames(courses),
  };
}

/**
 * Every name a course goes by, in every language the interface speaks.
 *
 * `lang` above picks the language a build renders in, and for the rule pass in
 * `lib/rules.ts` that question has no answer: it reads titles written by
 * whoever uploaded the playlist, and the crawl is mostly English while the
 * default build is Russian. Reading one dictionary left every course whose
 * English name nobody had happened to add to `keywords/en.json` unable to
 * recognise itself — «Cognitive Psychology» knew only «когнитивная
 * психология», so an English title fell through to whichever broader course
 * did have an English synonym, and the specific course stayed empty with its
 * material already on disk.
 */
function loadCourseNames(courses: Course[]): Map<string, string[]> {
  const dictionaries = UI_LANGS.map((language) => ({
    i18n: loadDictionary(language.id),
    // Bindable only: a word marked `?` finds the course in the search box and
    // is not allowed to file a playlist under it. See `loadBindableKeywords`.
    keywords: loadBindableKeywords(language.id),
    aliases: loadAliases(language.id),
  }));
  const names = new Map<string, string[]>();
  for (const course of courses) {
    const collected = new Set<string>();
    for (const { i18n, keywords, aliases } of dictionaries) {
      const title = i18n[`course.${course.id}.title`];
      if (title) collected.add(title);
      for (const keyword of keywords[`course.${course.id}`] ?? []) collected.add(keyword);
      // An alias is a whole name of the subject, so it is also the strongest
      // thing the rule pass can match: a full phrase covers its clause and wins
      // over the short words another course shares with it.
      for (const alias of aliases[`course.${course.id}`] ?? []) collected.add(alias);
    }
    names.set(course.id, [...collected]);
  }
  return names;
}

/**
 * The dictionary of one language, on its own.
 *
 * Every language carries the whole thing — the `ui.*` chrome and the `course.*`
 * and `domain.*` catalogue alike. A language that only translated the chrome
 * would show its own buttons around somebody else's course titles, which is a
 * worse page than either language alone.
 */
export function loadDictionary(lang: string): Record<string, string> {
  return loadJson(path.join(paths.i18n, `${lang}.json`), I18nSchema);
}

/**
 * A keyword one file serves two masters with: search, and binding a playlist
 * to a course. They want opposite things from the same word.
 *
 * «genre» is a good thing to type into a search box looking for literary
 * theory, and a catastrophe as a binding rule: «Dance & Electronic Music
 * Playlist | Genre» covers that clause exactly, scores 0.95, and 1310 tracks of
 * house music become a course on literary theory. «classical music» filed a
 * playlist *of* classical music under the history of it; «leadership» filed a
 * podcast under organisational behaviour.
 *
 * The old answer was to delete such words, which is why the catalogue could no
 * longer be searched for half of what it holds. A `?` in front says the word
 * finds the course but never binds it — search keeps it, `loadCourseNames`
 * does not pass it to the rule index.
 */
const SEARCH_ONLY = '?';

/**
 * Search keywords of one language: what a title does not contain but people
 * type anyway — abbreviations, slang, spelling variants, alternative names.
 * The `?` marker is stripped: search is the master that gets every word.
 */
export function loadKeywords(lang: string): Record<string, string[]> {
  const keywords: Record<string, string[]> = {};
  for (const [key, values] of Object.entries(readKeywordFile(lang))) {
    keywords[key] = values.map((value) => bareKeyword(value));
  }
  return keywords;
}

/**
 * The same file read as the rule pass reads it: without the words marked as
 * search-only. `data/keywords/*.json` says at the top which is which.
 */
export function loadBindableKeywords(lang: string): Record<string, string[]> {
  const keywords: Record<string, string[]> = {};
  for (const [key, values] of Object.entries(readKeywordFile(lang))) {
    keywords[key] = values.filter((value) => !value.startsWith(SEARCH_ONLY));
  }
  return keywords;
}

function readKeywordFile(lang: string): Record<string, string[]> {
  const raw = loadJson(path.join(paths.keywords, `${lang}.json`), KeywordsSchema);
  const keywords: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith('_')) continue; // `_comment` and friends
    keywords[key] = Array.isArray(value) ? value : [value];
  }
  return keywords;
}

const bareKeyword = (value: string): string =>
  value.startsWith(SEARCH_ONLY) ? value.slice(SEARCH_ONLY.length).trim() : value;

/**
 * The other names a course goes by — the ones a person would recognise as the
 * name of their own course.
 *
 * Kept apart from `keywords` because these are shown. Half the catalogue's
 * recordings carry a title that is not our name for the course: someone who
 * took ТФКП at МФТИ has no way to tell that «Комплексный анализ» is the same
 * thing unless the page says so. `keywords` cannot do that job — it holds
 * «анализ», «поля», «числа», bait for the matcher that reads as noise on a
 * card. So: an alias is a name, a keyword is a crumb, and only names go out.
 *
 * A missing file is not an error — a language may simply have none yet.
 *
 * The `?` marker means the same thing it means in `keywords`, and this is the
 * half that does *not* get it: what is returned here is shown on the card and
 * bound by the rule pass. `loadSearchAliases` is the master.
 */
export function loadAliases(lang: string): Record<string, string[]> {
  return readAliasFile(lang, (values) => values.filter((v) => !v.startsWith(SEARCH_ONLY)));
}

/**
 * Every name the *hunt* may ask a question under — including the search-only ones.
 *
 * A name has three jobs and they do not want the same list. It labels the course
 * on the card, it binds a playlist in the rule pass, and it buys a page of search
 * results for 100 units. Until 2026-09-09 an alias did all three or none, so a
 * name that is a good *question* and a bad *label* could not be written down at
 * all — and those are precisely the names worth buying once the phrasing axis is
 * spent. «Statistical Rethinking» is the book half of `bayesian-statistics`'
 * material is titled after and is nonsense printed under a course name; «Group
 * Theory» is how a third of `abstract-algebra`'s shelf is worded and would drag
 * every physics group-theory playlist in behind it if the rules could bind on it.
 *
 * So the `?` marker is read here exactly as `loadKeywords` reads it — this is the
 * master, `loadAliases` is the filtered view — and the asymmetry with keywords is
 * deliberate: there the plain name returns the permissive set, here it returns
 * the safe one. A caller that forgets which it wanted loses a question, which
 * costs nothing, instead of printing a research nickname on the card.
 */
export function loadSearchAliases(lang: string): Record<string, string[]> {
  return readAliasFile(lang, (values) => values.map((v) => bareKeyword(v)));
}

function readAliasFile(
  lang: string,
  select: (values: string[]) => string[]
): Record<string, string[]> {
  const file = path.join(paths.aliases, `${lang}.json`);
  if (!fs.existsSync(file)) return {};
  const raw = loadJson(file, KeywordsSchema);
  const aliases: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith('_')) continue;
    aliases[key] = select(Array.isArray(value) ? value : [value]);
  }
  return aliases;
}
