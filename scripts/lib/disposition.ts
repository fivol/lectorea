/**
 * What a reader's verdict does to a playlist — the one place that says it.
 *
 * On 2026-09-23 an audit that showed readers the lectures refused a quarter of
 * the published catalogue, and the refusals were not one thing: a compilation
 * of other people's talks on the right subject, a drill for an exam, one
 * chapter of a course, a vendor's product clips. Treated alike they are either
 * all shown (the catalogue fills with junk) or all dropped (a student before an
 * exam loses the one thing they came for). So the reader names the *kind*, and
 * each kind has one fate:
 *
 * | kind | verdict | fate |
 * |---|---|---|
 * | course | ok / wrong-course | published |
 * | collection | ok / wrong-course | published, hidden until a visitor asks for the type |
 * | exam | ok / wrong-course | published, hidden until a visitor asks for the type |
 * | chapter, fragment, offtopic | not-a-course | `irrelevant` — teaching, but not a course of this catalogue |
 * | junk | not-a-course | `removed` — not teaching at all |
 *
 * A disposed playlist keeps its row — the link, the title, the channel, the
 * counts and a sample of lecture titles — and loses its video rows, which are
 * most of the cache and are never shown. `scripts/cache-dispose.ts` applies it.
 */

export const PUBLISHED_KINDS = ['course', 'collection', 'exam'] as const;
export const REFUSED_KINDS = ['chapter', 'fragment', 'offtopic', 'junk'] as const;
export type ReaderKind = (typeof PUBLISHED_KINDS)[number] | (typeof REFUSED_KINDS)[number];

/** A kind that publishes, but only for a visitor who asks for that type. */
export type Curation = 'collection' | 'exam';

export type Disposition = 'irrelevant' | 'removed';

/** Whether `kind` is a valid answer alongside `verdict`. `unsure` takes none. */
export function kindFits(verdict: string, kind: string | null | undefined): boolean {
  if (verdict === 'ok' || verdict === 'wrong-course') {
    return (PUBLISHED_KINDS as readonly string[]).includes(kind ?? '');
  }
  if (verdict === 'not-a-course') return (REFUSED_KINDS as readonly string[]).includes(kind ?? '');
  return kind == null;
}

/** The type a published playlist is hidden behind, if any. */
export function curationOf(kind: string | null | undefined): Curation | undefined {
  return kind === 'collection' || kind === 'exam' ? kind : undefined;
}

/**
 * Whether a playlist is out of the catalogue for good, and why.
 *
 * Conservative on purpose — this decides what loses its video rows:
 * - a hand refusal in `overrides.yaml` (`null`) is `irrelevant`; a hand binding
 *   is never disposed, whatever any pass said;
 * - a reader's `not-a-course` counts only while it is about the current
 *   binding (or predates the column), the same staleness rule the build uses;
 * - a refusal by the rules is `irrelevant` — reversible, and `cache:dispose`
 *   takes it back when a rule or a course later claims the playlist;
 * - `unsure`, no verdict, or a bound playlist the build merely did not publish
 *   is not a disposition: nothing has been decided about it yet.
 */
export function dispositionOf(input: {
  override: string | string[] | null | undefined;
  hasOverride: boolean;
  matchCourse: string | null;
  reviewed: number | null;
  refused: number | null;
  verdict: string | null;
  verdictCourse: string | null;
  kind: string | null;
}): { disposition: Disposition; reason: string } | null {
  if (input.hasOverride) {
    return input.override === null ? { disposition: 'irrelevant', reason: 'hand' } : null;
  }
  if (input.reviewed === 1 && input.matchCourse) return null;
  const current =
    input.verdictCourse == null || input.matchCourse == null || input.verdictCourse === input.matchCourse;
  if (input.verdict === 'not-a-course' && current) {
    const kind = input.kind ?? 'unknown';
    return { disposition: kind === 'junk' ? 'removed' : 'irrelevant', reason: `reader:${kind}` };
  }
  if (input.refused === 1 && !input.matchCourse) return { disposition: 'irrelevant', reason: 'rules' };
  return null;
}
