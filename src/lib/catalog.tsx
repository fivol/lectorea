import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { providerTitle, stageRank, type BuiltCourse, type BuiltDomain, type Stage } from '@shared/schema';
import { upstreamOf } from '@shared/graph';
import { loadCatalog, loadLanguage, type Catalog, type Language } from './data';
import { I18nProvider, useT } from '@/i18n';
import { UI_LANG } from '@/lib/lang';
import { Button } from '@/components/ui';

const CatalogContext = createContext<Catalog | null>(null);

export function useCatalog(): Catalog {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error('useCatalog outside CatalogProvider');
  return catalog;
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  /*
   * The address decides, not the profile. A page in `/en/` is English for
   * whoever opens it — the reader who shared the link, a crawler, somebody on a
   * machine that has never been here — which is the whole point of the language
   * having an address at all (src/lib/lang.ts). The profile still records the
   * choice, and the header switch writes it there on its way to the other tree,
   * so an export carries it; nothing renders from it.
   */
  const lang = UI_LANG;
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [language, setLanguage] = useState<Language | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCatalog()
      .then((value) => {
        if (!cancelled) setCatalog(value);
      })
      .catch((cause: Error) => {
        if (!cancelled) setError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * The language follows the setting on its own, and the previous one stays on
   * screen until the new one lands. Switching language is a click in the
   * header, and a click in the header must not blank the page it is on.
   */
  const hasLanguage = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadLanguage(lang)
      .then((value) => {
        if (cancelled) return;
        hasLanguage.current = true;
        setLanguage(value);
      })
      .catch((cause: Error) => {
        // Only the very first language is fatal — without one there is nothing
        // to render but keys. A failed switch keeps the previous one, which is
        // a working page in the wrong language.
        if (!cancelled && !hasLanguage.current) setError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  /**
   * The page itself is part of the interface: the `lang` a screen reader picks
   * its voice from follows the dictionary that is actually on screen, not the
   * setting that may still be loading.
   *
   * The tab's name is not set here any more. It belongs to the view rather than
   * to the catalogue — a course has its own — and a parent's effect runs after
   * its children's, so naming the page here would overwrite whatever the screen
   * had just chosen every time the language changed. See `useDocumentMeta`.
   */
  useEffect(() => {
    if (!language) return;
    document.documentElement.lang = language.lang;
  }, [language]);

  /**
   * The index the screen searches is the two halves joined: courses and fields
   * in the language on screen, then everything YouTube named for us. Courses
   * first, so a tie between a course and a playlist reads the same way it did
   * when the index was one file.
   */
  const value = useMemo(
    () =>
      catalog && language
        ? {
            ...catalog,
            // Named once for the language on screen, so that every place that
            // prints `providers[id].title` — filters, rows, the player, the
            // desk — says "MIPT" on /en/ without having to know about it.
            providers: Object.fromEntries(
              Object.entries(catalog.providers).map(([id, provider]) => [
                id,
                { ...provider, title: providerTitle(provider, language.lang) },
              ])
            ),
            search: [...language.search, ...catalog.search],
          }
        : null,
    [catalog, language]
  );

  if (error) return <FatalError error={error} />;
  if (!value || !language) return <Booting />;

  return (
    <CatalogContext.Provider value={value}>
      <I18nProvider lang={language.lang} dict={language.dict}>
        {children}
      </I18nProvider>
    </CatalogContext.Provider>
  );
}

/**
 * The first screen, before its data exists.
 *
 * The shape of what is coming rather than a spinner in the middle of nothing:
 * the grid lands in the space already reserved for it, so the page does not
 * jump the moment the catalogue arrives.
 */
function Booting() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6" aria-busy="true">
      <span className="sr-only">Загрузка каталога…</span>
      {[0, 1].map((section) => (
        <div key={section} className="mb-10">
          <div className="skeleton mb-2 h-6 w-56 rounded" />
          <div className="skeleton mb-4 h-3 w-full max-w-2xl rounded" />
          <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="surface flex flex-col gap-2 p-3.5 sm:p-4">
                <div className="flex items-center gap-2.5">
                  <span className="skeleton h-[30px] w-[30px] shrink-0 rounded" />
                  <span className="skeleton h-4 flex-1 rounded" />
                </div>
                <span className="skeleton h-3 w-full rounded" />
                <span className="skeleton h-3 w-2/3 rounded" />
                <span className="skeleton mt-1 h-3 w-20 rounded" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function FatalError({ error }: { error: Error }) {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="surface max-w-md p-6 text-center">
        <p className="font-display text-lg">Не удалось загрузить данные</p>
        <p className="mt-2 text-sm text-ink-dim">
          Похоже, каталог ещё не собран. Запустите <code className="num">pnpm data:build</code>.
        </p>
        <p className="mt-3 text-xs text-ink-faint">{error.message}</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Повторить
        </Button>
      </div>
    </div>
  );
}

/* ─────────────────────────────  Graph queries  ─────────────────────────── */

/**
 * Everything that has to be studied before a course, in order.
 *
 * The build guarantees `level(dep) < level(course)`, so sorting the closure by
 * level *is* a correct study order — no topological sort on the client. `row`
 * only breaks ties, so the list does not reshuffle between renders.
 */
export function pathTo(catalog: Catalog, courseId: string): BuiltCourse[] {
  return [...upstreamOf(catalog.courseById, courseId)]
    .map((id) => catalog.courseById.get(id))
    .filter((course): course is BuiltCourse => Boolean(course))
    .sort((a, b) => a.level - b.level || a.row - b.row);
}

/**
 * The ancestors a filter hides that the selected course stands on — all of
 * them, however far back the chain runs. They come back as guests, with the tag
 * naming the field they came from.
 *
 * Two narrower rules were tried and neither held. Connectivity — borrow a
 * hidden ancestor only when something already on the canvas stands behind it —
 * never fired in the ordinary case: with one field chosen, which is how this
 * screen is read, the foreign branch is hidden end to end, and over all 206
 * courses it borrowed exactly zero cards while «Опирается на» in the panel went
 * on naming courses the columns refused to draw. One hop back — the selection's
 * own `deps` and no further — drew the first link and stopped there, which is
 * the same broken promise moved one column to the left: cell biology over
 * general chemistry, and nothing behind general chemistry, on a screen that
 * says reading left to right is reading the order things must be studied in.
 *
 * So: the whole upstream closure. A chain missing its first link is not a
 * weaker version of that promise but a different and false one, and «walk it
 * yourself, one click per step» asks the reader to rebuild by hand the one
 * thing the picture exists to show. The cost is bounded by the chain itself —
 * three cards on average, 17 at the worst, since sequence analysis really does
 * stand on seventeen courses from other fields — it is spent only on an
 * explicit click, and it is dropped the moment the selection changes. A filter
 * with a selection in it is answering a question about that course; the field
 * still decides what the columns hold when nothing is selected.
 */
export function chainAncestors(
  catalog: Catalog,
  courseId: string,
  onCanvas: Set<string>
): Set<string> {
  const borrowed = new Set<string>();
  for (const id of upstreamOf(catalog.courseById, courseId)) {
    if (!onCanvas.has(id)) borrowed.add(id);
  }
  return borrowed;
}

/**
 * What one course has to do with another, in a sentence.
 *
 * A name alone answers «what», never «why this one»: «Органическая химия» under
 * a cell biology course is a fact about the graph, not a reason to open it. The
 * note is the reason, and it is the only place in the product where an *edge*
 * gets to speak rather than a node.
 *
 * Keyed `link.<from>.<to>` in the dictionary, and looked up in both directions:
 * an edge is one fact, and «why B helps with A» reads the same from either end
 * — which also halves the writing for `related`, where there is no from and no
 * to in the first place. Missing is the normal case: a link with nothing worth
 * saying falls back to the card as it was.
 */
export function useLinkNote(): (from: string, to: string) => string | null {
  const { t, has } = useT();
  return useMemo(
    () => (from: string, to: string) => {
      if (has(`link.${from}.${to}`)) return t(`link.${from}.${to}`);
      if (has(`link.${to}.${from}`)) return t(`link.${to}.${from}`);
      return null;
    },
    [t, has]
  );
}

export type Unlock = { id: string; behind: number };

/**
 * What a course opens up: the immediate dependants only, each carrying a count
 * of what sits further behind it. The full forward closure would be a wall of
 * chips nobody reads.
 */
export function unlocksOf(catalog: Catalog, courseId: string): Unlock[] {
  return (catalog.dependants.get(courseId) ?? [])
    .map((id) => ({ id, behind: catalog.behind.get(id) ?? 0 }))
    .sort((a, b) => b.behind - a.behind || a.id.localeCompare(b.id));
}

/* ─────────────────────────────  Derived lookups  ───────────────────────── */

/** Primary domain of a course — the first one, which gives the card its colour. */
export function usePrimaryDomain(course: BuiltCourse | undefined): BuiltDomain | undefined {
  const catalog = useCatalog();
  return course ? catalog.domainById.get(course.domains[0]) : undefined;
}

export function useCourseTitle(): (id: string) => string {
  const { t } = useT();
  return (id: string) => t(`course.${id}.title`);
}

export function useDomainTitle(): (id: string) => string {
  const { t } = useT();
  return (id: string) => t(`domain.${id}.title`);
}

/**
 * Courses that survive the active domain, provider, lecturer and stage filters.
 *
 * A filter means a filter: nothing from outside it is kept as context, not even
 * a prerequisite. Faded foreign cards scattered down the columns read as part of
 * the field you asked for while sitting several levels away from anything that
 * referred to them. Prerequisites are answered where the question is actually
 * asked — in the strip above the columns, and in the panel.
 *
 * The lecturer is answered from `lecturers.json` for the same reason the
 * provider is answered from `providers.json`: the playlists that would say so
 * live in 170 shards nobody is going to load to draw one screen. Naming one
 * used to leave the columns exactly as they were and empty out the list inside
 * every course they never taught — a filter with no visible effect but that.
 */
export function useFilteredCourses(
  domainFilter: string[],
  providerFilter: string[],
  lecturerFilter: string[],
  maxStage: Stage | null = null
): Set<string> {
  const catalog = useCatalog();

  return useMemo(() => {
    // Two sets, not one: each global filter is an OR inside itself and an AND
    // against the other — the same way `applyFilters` combines them over the
    // playlists once a course is open.
    const providerCourses = providerFilter.length
      ? new Set(providerFilter.flatMap((id) => catalog.providers[id]?.courseIds ?? []))
      : null;
    const lecturerCourses = lecturerFilter.length
      ? new Set(lecturerFilter.flatMap((name) => catalog.lecturers[name]?.courseIds ?? []))
      : null;

    const inDomain = (course: BuiltCourse): boolean =>
      !domainFilter.length || course.domains.some((d) => domainFilter.includes(d));

    return new Set(
      catalog.courses
        .filter((course) => !maxStage || stageRank(course.stage) <= stageRank(maxStage))
        .filter(
          (course) =>
            inDomain(course) &&
            (!providerCourses || providerCourses.has(course.id)) &&
            (!lecturerCourses || lecturerCourses.has(course.id))
        )
        .map((course) => course.id)
    );
  }, [catalog, domainFilter, providerFilter, lecturerFilter, maxStage]);
}
