# Data problems, and what they turn out to be

[← agents](README.md) · what the catalogue keeps doing that no amount of reading
the code would predict

Everything below was found the hard way. **None of it is a code bug you can find
by reading code** — they are all properties of the data, or of the fit between
the data and rules that are individually correct. Each entry cost somebody an
hour to find, and most of them look like nothing until you know the shape.

This is the half of an iteration that is worth reading before starting one;
[iteration.md](iteration.md) is the half that says what to run.

---

## A tie silences both courses

Two courses owning the same phrase makes `matchSegment` decline **both**, by
design: an equally specific claim from two courses is exactly the ambiguity a
human should see. It stops being right the moment one of the two copies is
redundant.

`«climate»` sat under both `meteorology` and `climatology`. The visible symptom
was not "climate titles go to review" — it was that no climate title reached
either course, and both looked thinner than they were.

Find them all:

```bash
pnpm exec tsx -e "
import { buildKeywordIndex } from './scripts/lib/rules.ts';
import { loadSources } from './scripts/lib/sources.ts';
const byPhrase = new Map();
for (const e of buildKeywordIndex(loadSources())) {
  const s = byPhrase.get(e.phrase) ?? new Set(); s.add(e.courseId); byPhrase.set(e.phrase, s);
}
for (const [p, s] of byPhrase) if (s.size > 1) console.log('«' + p + '» → ' + [...s].join(', '));
"
```

Fifteen on 2026-08-14, of which eleven remain and **should** — judge each one
rather than clearing the list. `entropy` (thermodynamics / information-theory),
`einstein` (special / general relativity), `parsing` (compilers / computational
linguistics), `prosody` (phonetics / poetics) are genuinely ambiguous, and a
title carrying only that word really is a question for a person.

The four that were resolved had a specific course that should simply win:
`climate` → `climatology`, `spectroscopy` → `molecular-spectroscopy`,
`sequence alignment` → `sequence-analysis`, and `algebra` split by language
([matching.md](../scripts/matching.md#how-the-rule-pass-decides)).

The test is not "is this word ambiguous in English" but **"does one of these two
courses own it, with the other holding a redundant copy"**.

### And the tie a *new* course creates is where the old one was standing in

Adding 17 courses on 2026-08-17 took 40 bindings from wrong to nothing on the
first probe, and every one of them was a tie the addition had just made. The
reason is in `data/aliases/*.json` rather than in the keywords: a course the
catalogue lacks does not go unmatched, it gets filed under the nearest one and
somebody writes the missing name down as an alias of it.

| the alias | was standing in as |
|---|---|
| «Гомологическая алгебра» | `category-theory` |
| «Аналитическая геометрия» | `linear-algebra` |
| «Методы математической физики» | `pde` |
| «Тепломассообмен» | `transport-phenomena` |
| «supply chain» / «логистика» | `operations-management` |

So **adding a course means taking its name back**, from `aliases` and from
`keywords` both, and the aliases are the half that is easy to miss because
nothing about a keyword list mentions them.

The last row is 2026-08-20 and shows the check is worth running every time: eight
courses were added and exactly one of them collided, `supply-chain-management`
against the two words `operations-management` had been holding for it. Two
phrases moved, and the probe then read **+81, −1** — the one loss being a
three-subject bin a reader had already refused. One query finds them before the
probe has to:

```bash
pnpm exec tsx -e "
import { buildKeywordIndex } from './scripts/lib/rules.ts';
import { loadSources } from './scripts/lib/sources.ts';
const by = new Map();
for (const e of buildKeywordIndex(loadSources())) {
  const s = by.get(e.phrase) ?? new Set(); s.add(e.courseId); by.set(e.phrase, s);
}
for (const [p, s] of by) if (s.size > 1) console.log('«' + p + '» → ' + [...s].join(', '));
"
``` With the four moved, the same probe
read 364 gained, 8 lost, 37 rebound.

The eight that stayed lost are the honest kind and were left alone: «Data
Analytics with Python» is genuinely claimed as hard by `programming-intro` and
`data-science` at once, which is a question for a person and not for a rule.

One case ran the other way and is worth keeping: «Уравнения математической
физики» **is** the Russian name of the PDE course, not of mathematical physics,
so `pde` kept it and the new course took only «Методы математической физики».
The gap analysis suggests the split; the curriculum decides it.

The eighteenth course, `power-electronics`, was added an hour later with the
rule already known — its name taken back from `power-systems` in the same edit —
and the probe read **0 lost, 28 rebound, nothing emptied** on the first run.
That is what the check costs when it is done in the right order.

## A blank row in the queue is not a hard case, it is a missing title

The review queue is sorted by views and read from the top, so a playlist with no
title at all reads as one nobody has got to yet. 3252 of them were something
else: playlists whose lectures had been crawled — paid for, at two units per
fifty — before the metadata call that buys the title, after which the video pass
pushed `next_refresh_at` a month out and the title could not be bought at all.
Nothing can classify a playlist by its id, so they were permanent.

Two things make it visible rather than fixed-once:

```bash
pnpm tsx scripts/_sweep.ts          # counts them, writes nothing
pnpm tsx scripts/_sweep.ts --write  # makes them due, and drops ids that cannot be ids
```

and the count is worth glancing at whenever the queue looks larger than the work
in it. The pass that caused it no longer does
([pipeline.md](../pipeline.md#a-pass-may-only-defer-the-call-it-makes-itself)),
but the shape recurs: **any step that writes a column another step reads for
due-ness can starve it silently.**

## The other loose keyword: the one that wins, wrongly

`_noisy.ts` finds keywords that never win. The mirror image is worse and was
invisible until `_winners.ts` was written to ask for it: a keyword that wins
confidently on titles that have nothing to do with the course. It costs no
review time at all — it publishes.

```bash
pnpm tsx scripts/_winners.ts
```

Read as a list, the bad ones give themselves away: under a good keyword the
sample titles all name one subject, under a bad one they have nothing in common.
2026-08-15 turned up `genre` holding 1241 tracks of house music under literary
theory, `classical music` holding two record collections under its history,
`stars` holding «Dancing With The Stars», `crime` holding «British Pathé.
Crimea», `motivation` holding a talk on Gaussian multiplicative chaos, and
`micro` holding seven micro:bit playlists under microeconomics.

None of them wanted deleting — all six are things a person might reasonably type
into the search box. They wanted `?` in front, which keeps the word for search
and hides it from the rules
([matching.md](../scripts/matching.md#how-the-rule-pass-decides)).

Before adding a refusal instead, price it:

```bash
pnpm tsx scripts/_markers.ts             # clears / costs, per candidate word
pnpm tsx scripts/_markers.ts tutorial    # and the titles on both sides
```

The second column is what the word would take out of the catalogue as it
stands. `tutorial` would have cleared 345 from the queue and cost 25 published
bindings, which is why it is not a refusal: most of those 25 are programming
courses this catalogue does carry.

## A loose keyword costs nothing visible and plenty invisible

```bash
pnpm tsx scripts/_noisy.ts 6
```

Keywords that claim clauses and never once win confidently. `«survey»` under
`field-archaeology` had claimed land surveying, drone surveying, the Washington
Geological Survey and four surveys *of English literature*. It never bound
anything, so the catalogue looked fine — and the damage was real in two places
the catalogue does not show: the review queue, and the video queue's tiers,
which is quota.

Removing eight such keywords cost **zero** bindings and gained two. If a keyword
has never won, it is not load-bearing.

Two shapes to watch for:

- **A word that is also a refusal.** `«interviews»` was a keyword of
  `social-research-methods` *and* a `NOT_A_COURSE` trigger, so it could never
  match anything by construction.
- **A short English abbreviation.** `«prob»` matched «**Prob**lem Sets» and
  «**Prob**e Microscopy», because `findPhrase` tolerates three trailing letters
  for Russian inflection and that tolerance does not know which language it is
  in. Under about six characters, English keywords are dangerous.

## Russian inflection: the tolerance is three letters *after* the phrase, and that is masculine nouns only

`findPhrase` allows a short tail on the **end of the whole phrase**. That is not
"it handles inflection": it handles inflection whose nominative is a *prefix* of
the oblique form, and in Russian that is the masculine declension and nothing
else.

| stored | reaches | why |
|---|---|---|
| «анализ» | «анализа», «анализом», «анализе» | ✓ the nominative is a prefix |
| «язык» | «языка», «языком» | ✓ |
| «алгебра» | «алгебрах» ✓, «алгебры» ✗ | the final `а` *changes*, so nothing is appended |
| «химия» | «химии» ✗ | the same, and this is every subject in `-ия` |
| «физика», «биология», «логика», «математика» | their genitives ✗ | — |

So the whole feminine half of the catalogue's subject names — which is most of
them — is invisible in the genitive, and the genitive is the case a Russian
title puts the subject in: «Полный курс школьной **химии**», «Основы
**биологии**», «Уроки **математики**». Store the genitive beside the nominative
and stop expecting the tolerance to derive it.

This page said the opposite until 2026-08-19 («so «алгебра» finds «алгебры»»),
which is worth remembering as a shape: a rule's comment describes the case it
was written for, and «short tail» quietly became «inflection» in the retelling.

It does nothing either for a multi-word phrase whose *first* word inflects: the
stored «дискретная математика» does not find «Основы **дискретной математики**»,
and «квантовая механика» does not find «Математические основы **квантовой
механики**».

Measured ceiling for the whole class: **194 playlists, about 4% of the
`no-phrase` bucket** — and a stem-tolerant match also produced visible false
positives («Летняя школа по биоинформатике» → bioinformatics, a summer school).
So the decision stands: **no stemmer; add the oblique form by hand**, exactly as
`data/keywords/*.json` says at the top of the file.

Add the genitive when a course keeps appearing in one:
«дискретной математики», «квантовой механики», «теории чисел», «мировой
литературы», «робототехники».

## A school subject is not published under the university's name for it

Seven courses sit at `stage: school-*` — `school-algebra`, `general-chemistry`,
`general-biology`, `astronomy-intro`, `ancient-history`, `logic-intro`,
`programming-intro` — and every one of them is *named* by a university and
*filmed* by a school. The catalogue calls the course «Общая химия»; the material
is «Полный курс школьной химии», «Химия 8 класс», «Химия для школьников»,
«Уроки химии». Not one of those contains the phrase «общая химия».

The qualifier is also most of the clause, so even where the head noun does
survive, coverage puts the match at 0.6 and it never publishes — the faculty
pattern [below](#the-russian-faculty-title-pattern) with a different qualifier.

`school-algebra` had the whole school vocabulary written out by hand from the
day it was added («школьная алгебра», «алгебра 7 класс», …) and the other six
never got it. That asymmetry is the tell: **anything one course has by hand and
its six siblings lack is a rule that should have been read off a field.** It is
now generated from `stage` in `lib/rules.ts` (`SCHOOL_FORMS`), so a school
course added next year arrives with its vocabulary, and the search seam asks
school-worded questions from `lib/questions.ts` for the same reason.

+56 confident bindings on 2026-08-19, −2, and the two are honest ties. What the
generator cannot supply is the genitive of the noun — see
[above](#russian-inflection-the-tolerance-is-three-letters-after-the-phrase-and-that-is-masculine-nouns-only)
— so «химии», «биологии», «математики», «логики», «астрономии»,
«программирования», «информатики» are written beside their courses in
`data/keywords/ru.json` and every template then reaches them.

### And the level qualifier is not noise, however much it looks like one

The obvious fix is one line: put «школьн\p{L}*» and «N класс» in `NOISE`
beside «введение» and «полный», and every school title collapses to its subject.
It was implemented, measured and reverted the same hour: **−55 bindings.**

Two reasons, and the second is the one worth keeping. Stripping the qualifier
from a *title* strips it from the *keyword* too — `buildKeywordIndex` cleans
both — so «школьная алгебра» became «алгебра», which `abstract-algebra` already
owns, and [a tie silences both](#a-tie-silences-both-courses): 40 МГУ and НМУ
algebra recordings went to nobody. And the discriminator was the thing being
thrown away — «Алгебра 8 класс» is school algebra *because of* the words the
noise pass was about to delete.

**A qualifier is only noise when no course of the catalogue is told apart by
it.** Where two courses share a head noun and differ by level, it is the whole
signal.

## A seam's yield is capped by the rule pass, not by the seam

«Полный курс школьной химии» was **found by search and thrown away by matching**,
and every visible number said otherwise. `_hunt.ts` refuses a candidate whose
title no course claims (`accept: 'unclaimed'`), because the rule pass reads
nothing but the title and no later run decides differently — so an unclaimed
playlist is 2.3 units for something the site can never show. Correct, and it
means the search seam can only bring in what the keywords already recognise.

Measured on 2026-08-19, asking the catalogue's own questions about
`general-chemistry`:

| question | where the playlist ranks |
|---|---|
| «Общая химия лекции» — the only one ever asked | **21st of 50** |
| «Химия школьный курс» | 1st |
| «Общая химия школьный курс» | 4th |
| «Химия для школьников», «Химия уроки» | 7th |
| «Общая химия видеолекции» | absent |

So the seam had done its job a fortnight earlier and the report threw the row
away. Two consequences:

- **Teach the rules before spending on the seam.** A hunt run against keywords
  that cannot name the material buys 100 units a question and files the answer
  under `unclaimed`.
- **"We never found it" and "we found it and dropped it" look identical from
  `cache.db`,** which holds neither. `scripts/_reachable.ts` is the tool that
  separates them, and the separation is the whole diagnosis: one is a phrasing
  in `lib/questions.ts`, the other a keyword.

## Counting how a catalogue words itself: two ways to count it wrong

A new `QUALIFIERS` phrasing is 24 300 units in English, and the count that picks
it — how many of the catalogue's own confirmed titles carry the word — is a
one-line query that lies in two different directions.

**A substring is not a word.** Counted with `includes`, `learn` is in 217
published English titles and `program` in 116, which made them the two largest
candidates on the 2026-08-27 list by a wide margin. Bounded with
`(?<![a-z])word(?![a-z])` they are 12 and 5: nearly every hit was «machine
**learn**ing», «deep **learn**ing» and «C++ **program**ming». Two phrasings were
within one decision of being bought on an artefact of string search. Any count
over titles in this repository wants word boundaries, and the check costs
nothing — run both and look at the ratio.

**A word already inside another phrasing buys nothing.** `complete course` is in
49 published titles and reads like the specific, lecture-hall wording the yield
table rewards. Every one of those 49 also contains «course», which has been asked
of every course in the catalogue since 2026-08-24 — the query is a re-ask, not a
new question. So the number to rank by is not the count but the count *of titles
carrying none of the phrasings already asked*: `semester` is in 90 titles and 70
of them are free of the other six, and that is what made it the seventh entry.

**And a provider's name is not a phrasing at all.** `nptel`, `mit`, `iit` and
`yale` are as specific as a word can be, and all four are worthless as questions
for a reason that has nothing to do with wording: those channels are already in
`data/channels.yaml` and are crawled whole, so search would answer with ids the
cache already holds. A source word is worth 100 units only when the source is one
the crawl cannot reach — which, for the sources this catalogue already knows, is
never.

## A playlist added by hand waits behind everything the crawl mined

`seedManualMatches` makes a hand-bound playlist *due* immediately and its own
comment calls it "the most valuable metadata the next run can buy". Due-ness and
ordering are different things: the metadata scan sorted titleless rows by
`published_at IS NULL` and then by views, and a playlist whose videos had
already been walked has both a `published_at` and a view count — so it sorted
*behind* 3321 anonymous mined rows and could not buy the 1/50th of a unit that
gives it a name. Its videos, at 2.3 units, had been fetched the same minute.

Now `channel_id = 'proposed'` — the hand-added marker, and not `imported`, which
is a wide seam with no claim on the front of the queue — sorts first in
`refreshPlaylistMetadata`. The shape recurs and is the same one
[the blank rows](#a-blank-row-in-the-queue-is-not-a-hard-case-it-is-a-missing-title)
came from: **a step that makes a row eligible has not made it reachable.**

## The Russian faculty title pattern

Every philology faculty titles its courses «X современного русского языка», and
the qualifier is two thirds of the clause — so coverage puts a correct match at
0.6 and it never publishes. «Морфология современного русского языка» is
morphology and had been refused for months.

Add the whole phrase, not the head word. The same applies to any pattern where a
standing qualifier outweighs the subject.

## A thin course is as likely to be a matching problem as a coverage one

`Appreciating linguistics: A typological approach` — 66 lectures, already
crawled, already paid for — sat bound to `linguistics-intro` at 0.68 while
`typology` showed two playlists and got a channel hunt aimed at it.

**Check the cache before hunting.** For any course that looks empty, search its
subject in *both* languages — the material is titled in the language its author
speaks, not the one the course is filed under:

```bash
pnpm exec tsx -e "
import { openDb } from './scripts/lib/db.ts';
const db = openDb({ readonly: true });
for (const term of ['%typolog%', '%типолог%'])
  console.log(db.prepare(\`SELECT p.title, p.video_count, m.course_id, m.confidence
    FROM playlists p LEFT JOIN matches m ON m.playlist_id = p.id
    WHERE p.alive = 1 AND lower(p.title) LIKE ? AND p.video_count >= 8\`).all(term));
"
```

Both of `typology`'s near misses sit at 0.68 — one clause short of publishing,
and invisible to anything that only counts what the course already has.

## `matches` is not the record — `overrides.yaml` is

A hand-bound playlist keeps whatever stale guess a pass last wrote, **for ever**:
`unmatchedPlaylists` filters overridden rows out, so nothing ever revisits them.
«Теоретическая механика» still reads `mechanics @ 0.6` in the table while the
committed answer is `analytical-mechanics`, and both are correct — the table is
simply not where the answer lives.

Any tool that judges bindings must read both. `_noisy.ts` was wrong for exactly
one iteration for want of this, and reported the best keywords in the file as
the worst.

## A course can be empty because nobody looked, not because nothing exists

`field-archaeology` was recorded on 2026-08-13 as having no channel that clears
the bar in either language. It has a forty-lecture ordered course, on an Indian
university's SWAYAM channel, which no search had been pointed at.

Before recording a course as impossible, say **where** you looked. «No Western
field-school channel publishes a method course» is a finding; «field archaeology
does not exist on YouTube» was not.

## …and a course can be genuinely empty, and must be left that way

`poetics` had two channels added for it and stayed at zero. What they teach is
poetry — «Lectures on English Poetry», «A Survey of English Poetry» — and a
poetry survey is a literature course, not a course on verse theory. Binding them
would have closed the number and emptied the meaning.

**Do not fill a course by widening what it means.** `lib/rules.ts` is biased
towards refusing because a wrong binding sits in the catalogue and misleads,
while a refusal costs one person one minute. Hand decisions inherit that bias.

(It was finally filled on 2026-08-15, by a search that found four playlists
actually about poetics — which is the shape the rule predicts: the course waits
until the right material exists, rather than being fed the nearest thing.)

## Refuse a channel for its unit, not for its size

Channels clear the bar on quality and are refused on arithmetic. Vidya-mitra
(1072 playlists of 10+, behind discipline bins of 3100 videos) and МИАН (236,
mostly общеинститутский семинар and летние школы) were refused twice, on
2026-08-14 and again on 2026-08-15.

All of them own material the catalogue wants. The question is not "is this
channel good" but **"is the thing this channel publishes the thing the catalogue
stores"** — one semester, in order. When the answer is no but two playlists are
right, `pnpm playlist:add` costs one unit and the channel costs thousands.

The 2026-08-15 hunt reversed one of these: Virtual University of Pakistan was
refused in August for topic dumps and added after its 466 course-coded playlists
were read again. **A refusal is a judgement about what was seen, not a permanent
verdict** — but reversing one means reading the titles again, not remembering
differently.

## Twenty-four playlists of one course are four semesters read to four streams

`discrete-math` holds 24 ИТМО recordings, and the shape of them is the shape of
a lot of the Russian catalogue. Read as a list they look like a channel dumping
everything it has; they are two independent facts multiplied together.

**The course really is four semesters.** The topics of one run are disjoint,
which is the only proof that settles it — `s1` sets, Boolean functions, Post,
circuits, coding, Burnside–Pólya; `s2` probability, Markov chains, automata,
context-free grammars; `s3` graphs, random graphs, matroids; `s4` generating
functions, computability, Turing machines. 78 ч over 56 lectures, against 33 ч
for MIT 6.042J. Not one term stretched over four: it carries what a Western
curriculum splits into discrete maths, theory of computation and an information
theory course, and drops number theory, which ИТМО reads separately.

**And each of the four semesters is read to several streams at once**, by
different lecturers, all filmed and all published to the same channel. So
`[s1] … Васильев` and `[s1] … Станкевич` are not two parts of anything — they
are the same semester twice, and their lecture titles agree line for line for
the first eight lectures. Васильев, Станкевич, Голиков and Клёпов are four
readings of one programme, not four courses.

**The corollary for anything that counts.** A course with 4 semesters × 4
lecturers × several intakes generates a couple of dozen playlists and one
syllabus, so playlist count says nothing about how much distinct material a
course has. Ask how many *runs* it has, and how long one run is. What broke the
naive read of this course was the assumption that a channel with 24 recordings
of one subject was hoarding duplicates.

## `year` is the first video's date, and that is not the year the part was read

Two different things pull them apart, and only one is a problem.

**The title carries the intake, the videos carry the calendar.** ИТМО writes
`[s2 | 2024]` for semester two of the *2024 intake*, filmed in spring 2025 — so
every even semester's title is a year behind its own videos. 35 of the 240
titles that carry a year in the crawl disagree with the year computed from
their first video, and they are almost all this. **Do not reconcile them.**
`follows()` in `scripts/lib/series.ts` is built on the calendar year — semester
n of an intake starting in Y is read in Y + ⌊n/2⌋ — and reading the year off the
title instead would break every chain at its first spring semester.

**A channel patching a new stream's playlist with old recordings does break the
chain.** `[s4 | 2022] Дискретная математика, А.С. Станкевич` has videos titled
«ДМ y2020-2к-л1» in it, so its first video is dated 2021, so it chains onto the
`s3` of the 2019 intake instead of standing with the 2022 one. The tell is
inside the playlist rather than on it: the lecture titles use two naming
conventions at once, one of them naming a different year. Nothing detectable
from the outside, which is why this is here and not in the build.

## The unit is the semester, in both directions

A channel publishing one playlist per *chapter* binds every fragment as
confidently as the course itself, because each fragment names its course in a
clause of its own: «CPU Scheduling | Chapter 5 | Operating System». The course
then shows sixteen entries that are each a sixteenth of itself. 171 of these
were live before `NOT_A_COURSE` learned the shape.

The mirror image is a channel publishing one playlist per *lecturer* or per
*year* — «Lectures 2019», everything this professor ever gave. Both fail the
same test.

## A playlist's owner is not its author

Search and mined links both bring in playlists that name a subject, run to fifty
videos, and were assembled by somebody who made none of them. The rule pass
cannot see this — it reads the title — and the crawl would file the course under
whoever collected it.

`playlistItems.list` carries the owner of each video for one unit, and 43% of
what passed every free filter on 2026-08-15 failed here: 611 collections and 282
mirrors. The mirrors are worth more than the playlists were:
[harvest.md](../harvest.md#a-playlist-is-not-a-course-because-it-is-called-one).

**Any playlist bound to a course by a channel that did not make its videos is
attributed to the wrong provider** — the signal is worth having outside a hunt.

That last line became a pipeline step on 2026-08-16 — `data:authors`, which asks the same
one-unit question of what is **already published** rather than of candidates.
The catalogue answered far better than search does: of 682 probes, 631 own their
material, 34 are mirrors and 17 were collections. **92% against the hunt's 5%** —
the crawl seams are clean and the search seam is not, which is the argument for
running them in that order and not the other way round.

## The rules are not "12% wrong" — they are blind to unstructured sources

The 2026-08-16 reading of all 5469 published bindings refused 24% of them, and
the useful part is not the average but its **variance by source**:

| Source of the batch | Refused of 150 |
|---|---|
| NPTEL / IIT (coded semester courses) | 0 |
| МГУ, ВШЭ, МФТИ (per-semester recordings) | 3–4 |
| MIT / Stanford (courses plus everything else the channel makes) | 24 |
| mixed and mined | 35–68 |
| Khan Academy | 124 |

So the rule pass is not uniformly unreliable. It is **excellent where a channel
publishes one semester per playlist and blind where it does not** — and the
shapes it cannot see are the same three every time: a *unit* of a course
published as a playlist, a subject that is a homonym of another course, and a
vendor dump or event archive wearing a subject name.

Two consequences worth keeping:

- **Judge a seam by its unit, not by its prestige.** Khan Academy is excellent
  teaching and almost entirely unusable here, because its unit is a topic. MIT
  OpenCourseWare is the same institution as MIT's «How We Teach» talks.
- **A vetted channel is not a clean channel.** `_authors.ts` skips vetted
  channels for free because they own their material — which is true and says
  nothing about whether what they publish is a semester.

### The 2026-08-21 round, which was mined end to end

181 bindings, every one of them `channel: mined`, refused **90** — 46% of the
first batch and 68% of the second. That is not a new failure: it lands squarely
inside the `mixed and mined` row above, and it is the number to expect whenever
a day's new bindings come from `data:mine` rather than from a vetted channel.
**Budget the reading accordingly** — a mined day produces roughly twice the
review work per published binding that a channel day does.

The three blind shapes all turned up, and the homonyms are worth keeping because
they are funnier and more instructive than the definition:

| Title | Bound to | On the word |
|---|---|---|
| «Самолет из бумаги. Сложность: Лёгкая» (paper aeroplanes, by difficulty) | `algorithms` | сложность |
| «СИГНАЛИЗАЦИИ, ДАТЧИКИ ДВИЖЕНИЯ, БЕЗОПАСНОСТЬ» (burglar alarms) | `computer-security` | безопасность |
| «Ремонт АКПП / МКПП … Гидравлика» (gearbox repair) | `fluid-mechanics` | гидравлика |
| "Feedback — Full Stack App Development Mentorship" | `control-theory` | feedback |
| "Law School Admissions — Personal Statement Review, Feedback" | `control-theory` | feedback |
| "Medieval/Steampunk Music" | `medieval-history` | medieval |

Note that **`feedback` produced two of the 181 on its own**, from two unrelated
channels — a single-word English keyword general enough to name a business
practice. That is the shape
[the loose keyword](#the-other-loose-keyword-the-one-that-wins-wrongly) section
describes, and `_noisy.ts` and `_markers.ts` are what price the fix; it was left
for the next iteration rather than done here, because a keyword change drags a
review round of its own behind it and the day's quota was already spent.

The units were mostly one seam: Indian university syllabus modules
(`BMATS201 Module 4 (Numerical Methods 1)`, `PG TRB MATHS — UNIT — 9`), where a
numbered module of a semester wears the name of a whole course. The rule that
separated them from the keepers: **a module whose name is the bound course's
entire subject is a course** («Module 2 — Vector Calculus» → `calculus-3`),
**a module explicitly numbered as a half of one is not** («Numerical Methods 1»).

## English plurals: store the singular, and only when the phrase has two words

`findPhrase` tolerates three letters on the right edge for Russian inflection,
which means a stored **singular finds the plural for free** and a stored plural
can never find the singular. «electrical circuits» could not see any of the
23 «Electrical Circuit I» playlists a Bangladeshi university publishes every
semester.

The fix is one-directional and the trap is that it looks general. **It is safe
only for multi-word phrases**, where the qualifier pins the head noun down. On a
one-word keyword the same three letters walk straight into another word:

| stored | singular | what it then reaches |
|---|---|---|
| `graphs` | `graph` | «Computer **Graph**ics» |
| `genes` | `gene` | «**Gene**ral Biochemistry» |
| `mechanics` | `mechanic` | «**Mechanic**al Vibrations» |
| `statistics` | `statistic` | «**Statistic**al Mechanics» |
| `rocks` | `rock` | «**Rock**et Propulsion» |
| `ethics` | `ethic` | «**Ethic**al Hacking» |
| `flows` | `flow` | «Compressible **Flow**» under graph theory |

Thirteen multi-word singulars added on 2026-08-16 (`data structure`, `computer
network`, `control system`, `complex variable`, `differential equation`,
`neural network`, …) bought about 70 bindings and lost nothing. **Since
2026-08-19 they are generated** rather than remembered — `singularOf` in
`lib/rules.ts` derives the singular of every multi-word English phrase, with the
one-word case refused for the reason the table above gives
([practices.md](practices.md#a-list-somebody-kept-adding-to-by-hand-is-a-rule-waiting-to-be-written));
a keyword written in the plural no longer needs anybody to know this entry
exists. This is the same
rule [above](#a-loose-keyword-costs-nothing-visible-and-plenty-invisible)
already states from the other side — under about six characters, English
keywords are dangerous — and the reason is the same tolerance.

## An ampersand is a conjunction, and the fix is a second phrase, not a shorter one

`normalize` turns `&` into a space, so «Signals & Systems» reaches the matcher
as «signals systems» and a keyword written «signals and systems» never sees it.
Nothing in the refusal buckets says so: the playlist is `no-phrase`, filed next
to the ones that genuinely name no course, and the only way to notice is to
cluster `_refusals.ts no-phrase` by the longest clause and wonder why
«signals systems» (21), «laplace transform», «anatomy physiology» are refused
when the alias file spells all three out. On 2026-09-13 it was **255 titles**
naming a course of this catalogue in its own words — 48 for `anatomy`, 43 for
`probability`, 27 for `signal-processing`, 23 for `metrology` — and a Bangladeshi
university's whole «Probability & Statistics (CSE) … (Fall-2023)» shelf among
them.

Two fixes look equivalent and are not, and the cheaper-looking one is wrong:

| fix | gained | lost | why |
|---|---|---|---|
| treat `and` as noise, on both sides | 579 | **66** | the phrase shrinks against whatever noise stays in the clause: «18EE54 Signals and Systems» measures 0.82 as written and 0.68 without its `and`, because `18ee54` is not a course code the noise pass knows |
| replace `&` with `and` in titles | 251 | **154** | the mirror image: «Information Theory & Coding» is 0.88 as «information theory coding» and 0.72 as «information theory and coding» |
| **index the conjunction-less form beside the written one** | **255** | **9** | the written phrase still scores the written title; the short one scores the ampersand; nothing it lost was right (`mechanics` on «Physics I - Oscillations & Waves», `graph-theory` on «Design & Analysis of Algorithms») |

Coverage is measured in characters, so anything that changes the *length* of a
phrase changes the score of every title that phrase already binds — and a
variant added to the index changes nothing that was already matching. That is
the general shape: **when a keyword needs to reach a second spelling, add the
spelling; do not rewrite the first.** The 66 and the 154 were read off a
readonly side-by-side of two indexes before either was allowed near
`cache.db`, which is how a probe of a rules change should be run beside a crawl
(see the scratch pattern in practices.md).

The siblings were measured the same afternoon and **refused**: `+` as a
conjunction (1734 titles, +2 / −54 — `normalize` keeps `+` as a token, so
«Physics + Chemistry» already splits on it and rewriting it only lengthens
clauses), ` / ` (1689 titles, +4 / −209, it is a `SEGMENT` separator and
should stay one), and ` n ` (30 titles, +1). The ampersand was the one case
because it is the one character `normalize` *deletes* between two words that a
keyword joins with a word of its own.

## A keyword can lose its meaning to the noise pass and keep matching

«full stack» was written into `keywords/en.json` for the new `web-development`
course. `cleanTitle` strips «full» — it is in `NOISE` with «the», «course» and
«part» — so what reached the index was **«stack»**, which bound «Stacker» and
«Stacks - Solved Questions» at 0.88 apiece. The keyword file says one thing and
the index holds another, and nothing in between says so.

`buildKeywordIndex` already guards this for *course names*: a name that comes
out of `cleanTitle` as a single word is dropped when the name had three words or
more. A two-word keyword sits under that floor.

Lowering the floor to two was measured and **rejected** — over the whole
catalogue exactly four keywords collapse from two words to one, and three of
them are the ones you want:

| keyword | becomes | verdict |
|---|---|---|
| «Introductory Astronomy» | «astronomy» | right, for `astronomy-intro` |
| «Introductory Biology» | «biology» | right, for `general-biology` |
| «conic section» | «conic» | specific enough |
| «full stack» | «stack» | the bug |

Three good entries deleted to catch one bad one is a worse file. So the check
stays a check — run it after adding keywords, and write the phrase so its
meaning survives («full stack development» → «stack development»):

```bash
pnpm exec tsx -e "
import { cleanTitle } from './scripts/lib/rules.ts';
import { loadSources } from './scripts/lib/sources.ts';
for (const c of loadSources().courses)
  for (const n of loadSources().courseNames.get(c.id) ?? []) {
    const cleaned = cleanTitle(n);
    if (n.trim().split(/\s+/).length >= 2 && cleaned && !cleaned.includes(' '))
      console.log(c.id, '«' + n + '» → «' + cleaned + '»');
  }
"
```

### …and a word added to `NOISE` rewrites every keyword that carries it

The mirror of the trap above, met on 2026-09-18. The refused segments on
vetted channels held «advanced» **466** times, «basic» 258, «fundamentals»
232, «basics» 143, «elementary» 56 — more than the «complete» (400) that
went into `NOISE` the day before — and by the rule that a *level* word is
noise («Advanced Data Structures» is the data-structures shelf) the six
looked like one line and a thousand bindings. Probed side by side
(`_sbs.ts --rules=`): **+1390 / −511**, and the 511 were every bare
«Calculus» in the catalogue, «Electromagnetic Theory (electrical
engineering)», «Power System 1 - Electrical Engineering», the whole CMU
«Advanced NLP» series.

The reason is not in the titles but in the index. `buildKeywordIndex` cleans
keywords with the same `cleanTitle` that cleans titles, so a new `NOISE` word
is subtracted from every keyword carrying it: real-analysis' «advanced
calculus» became «calculus» and tied calculus-1's «calculus» ([a tie
silences both](#a-tie-silences-both-courses)); electrical-circuits' «basic
electrical engineering» became «electrical engineering» and turned the
department name in every EE title into a second, ambiguous binding; nlp's
«advanced nlp» lost the letters that carried «CMU Advanced NLP» over the
coverage bar. The catalogue's own keywords say where a level word is
*load-bearing*: `advanced calculus`, `basic calculus`, `elementary algebra`,
`basic electrical engineering`, `advanced algorithms`, `elementary number
theory` — twenty-three names in all, and each is a course told from its
neighbour by that one word.

So the test before a word goes into `NOISE` is one scan, and it is the
scan that rejects:

```bash
pnpm exec tsx -e "
import { loadSources } from './scripts/lib/sources.ts';
const re = /(^|\s)(advanced|elementary|basic|basics|fundamentals|essentials)(\s|$)/i;
for (const [c, names] of loadSources().courseNames) {
  const hit = names.filter((n) => re.test(n));
  if (hit.length) console.log(c.padEnd(28), hit.join(' | '));
}"
```

A word that no keyword carries («complete», «crash», «for beginners») can be
noise. A word some keyword is told apart by cannot — and the general answer
for the pairs it would have unlocked is the **keyword** form, one per
(level word, course) where the course is the same: «advanced data
structures» → data-structures, «applied statistics» → statistics,
«elementary linear algebra» → linear-algebra. Twenty-eight of those probed
**+303 / −7** the same morning
([practices.md](practices.md#a-format-or-level-word-in-a-title-is-noise-and-the-same-word-in-a-search-is-a-bin)).

## A channel `_holes.ts` names can be invisible to `discover`

`playlists?channelId=…` returns a channel's **public, channel-owned** playlists,
and for some channels that list is empty however many playlists the catalogue
has from them. *UCI Open* — 10 playlists in `playlists`, 7 of them bound, all of
them the university-course shape («Math 2A: Calculus», «Chem 51C, Organic
Chemistry», «MAE 130A. Intro to Fluid Mechanics») — answers `_vet.ts` with **0
playlists**. A line in `data/channels.yaml` would discover nothing, for ever.

So `_holes.ts` names candidates and `_vet.ts` still decides, and a `?` with zero
playlists is not "small", it is "unreachable from the channel end". What such a
channel is for is `playlist:add` on the playlists that are already known.

## A course cannot be told from a topic bin by its size

The obvious fix for «Biology» with 878 videos is a ceiling: a semester is at
most ninety lectures, so refuse above some number. It was measured on
2026-08-16 and **the distributions are the same on both sides**:

| | median | p90 | p95 | p99 | over 100 | max |
|---|---|---|---|---|---|---|
| on a vetted channel | 16 | 59 | 91 | 250 | 4.5% | 2466 |
| off any vetted channel | 23 | 79 | 111 | 215 | 6.0% | 1432 |

A ceiling would cost as much real material as it removed rubbish, and the
vetted side has the larger maximum. **Size is not the signal; authorship is** —
which is why the answer is `data:authors` and a unit, not a constant.

## YouTube's subtitles: three dead paths and one live one

Measured 2026-08-18, on `YeyrH-Oc2p4` (MIT 18.06SC, manual English captions)
and `Z0sqQzeWzig` (an 87-minute Russian lecture, automatic ones).

| Path | What it does now |
|---|---|
| `api/timedtext?v=…&lang=en` | `200`, and **zero bytes** |
| the signed `baseUrl` out of `captionTracks` on the watch page | the URL is there; fetching it is **zero bytes** — `xml`, `json3` and `vtt` alike |
| `yt-dlp` with its defaults | `has no subtitles`, and says why: *a PO token was not provided* |
| `yt-dlp --extractor-args "youtube:player_client=android"` | **works**, about 4 seconds a video |

The middle row is the one worth remembering: the signed URL *out of the page
itself* is as empty as the naive one, so no amount of scraping gets a browser
the text. Nothing client-side will ever have it, which is why «Спросить» ships
the command rather than the transcript ([interface.md](../interface.md)).

The live path, whole:

```bash
yt-dlp --skip-download --write-auto-subs --write-subs --sub-langs "ru" --sub-format vtt --extractor-args "youtube:player_client=android" -o "%(id)s.%(ext)s" "https://youtu.be/VIDEO_ID"
```

`ios` works as well; `mweb`, `tv_embedded` and `web_embedded` are all refused
outright. **Treat the flag as a moving target** — a year ago bare `timedtext`
worked, and today the *signed* one does not. The fallback not taken is
`--cookies-from-browser`, which reads the developer's own browser session.

### `captions: []` does not mean there is no transcript

The field is filled from `contentDetails.caption`, and the API counts only
tracks **a human uploaded**. `Z0sqQzeWzig` is `captions: []` in the catalogue
and has a complete Russian automatic transcript. So anything asking for
subtitles asks for the recording's own language whatever the field says, and
leans on `--write-auto-subs`; the field is good for the «с субтитрами» filter,
which is about quality, and for nothing else.

### The raw file is several times the text in it

Automatic captions come as a rolling two-line window — each cue repeats the
tail of the one before — with per-word timing tags inside every line:

| | raw VTT | one line per cue, deduped |
|---|---|---|
| 10-minute lecture | 43 KB | 5.7 KB |
| 87-minute lecture | **780 KB** | 144 KB, 2000 lines |

A 2-minute window is about **7 KB**, which is the size worth handing anybody —
and it is taken *behind* the timecode rather than around it, because the reader
has not seen what comes after. Never pass a raw VTT of a long lecture to a
model.

### Why this is not in the pipeline

5800 videos at 144 KB of cleaned text is not a static catalogue any more, and
the extractor flag above would put a nightly cron on a footing that breaks
without anybody noticing. The prompt hands the command to the reader's own
assistant instead, which costs nothing to ship and ages better.

## The mining seam is stale before a purchase, not dry

`make mine` reads playlists linked from API bodies already on disk, and on
2026-08-28 it was run first thing, before anything had been bought, exactly as
the runbook's "refill for free" line suggests. It returned **nothing** — queue
unchanged at 343 — and the obvious conclusion, which the previous day's halving
(2695 → 1326 → 685 → 343) supported, was that the seam was exhausted.

It was not exhausted, it was **stale**. The same command returned **732** an hour
later and **843** after that, without a line of code changing. What changed was
the bodies on disk:

| when | `make mine` returns |
|---|---|
| before anything was bought | 0 |
| after a 193-question hunt | 732 |
| after walking 1559 playlists | 843 |

Both purchases put new descriptions in the raw archive, and the descriptions are
what `mine` reads. A search body is as minable as a crawled one — this had only
ever been written down for the crawl ("the seam refills *after* the crawl"), and
the hunt does it just as well.

**So a dry `mine` measures the archive, not the seam, and it only means anything
immediately after a purchase.** Running it before one is free and fine; concluding
anything from its answer is the trap. The halving is real *within* a round and
says nothing about the next round, because the next purchase resets it.

### And it is dry for good when the purchase was made on the other machine

2026-09-01 is the case the section above does not cover. The laptop had run
nothing the day before; the night had run a full key — 3224 playlists queued,
3090 walked, 8773 units — and the morning's `_merge.ts` brought all 93 537 of
its videos down. Then `make mine` said **`nothing new in what is already
stored`**, which by the rule above should be impossible: a 3090-playlist crawl
is exactly the purchase that refills the seam.

The purchase was real. It simply happened on a disk this laptop never sees.
`mine` reads `raw_responses`, and **the published snapshot has no
`raw_responses` table** — `scripts/cache-snapshot.ts` drops it as "almost the
whole of the cache and none of the value", which is right for a 1.2 GB upload
and wrong about the descriptions inside it. So the union merge cannot carry it
either: compare the two schemas and the table is simply absent.

```bash
sqlite3 <snapshot.db> .tables    # channels jobs matches meta ownership playlists quota searches verdicts videos
sqlite3 -readonly data/cache.db .tables   # …and raw_responses
```

The consequence is a whole seam lost on a schedule: every night the runner
fetches ~3200 descriptions, mines none of them, and throws them away when its
Actions cache rotates. The laptop then wakes to an empty queue *and* an empty
seam, and reads the second one as "the catalogue is spent".

**The fix is on the runner, not here:** `refresh.yml` now runs `pnpm data:mine`
after `data:refresh`. It costs no quota and no network, it reads bodies that are
already on the runner, and it writes into `jobs` — which the snapshot *does*
carry. So the night finally collects the seam it opens, and the queue the laptop
inherits is the night's own crawl rather than only what the laptop queued the
evening before.

**The general shape, worth keeping:** what the snapshot omits is invisible to
every machine but the one that bought it, so any free seam that reads
`raw_responses` must be worked **where the crawl ran**. Publishing moves
conclusions, not evidence.

## Counting a keyword's reach by substring overstates it, sometimes tenfold

The measurement that decides whether a keyword is worth adding is "how many
unbound titles contain it", and the obvious one-liner — `title.includes(word)` —
is not that number. Three candidates were killed by looking at the titles behind
the count on 2026-09-01, and each failed a different way:

| candidate | substring count | what it actually was |
|---|---|---|
| `valuation` | 60 | 54 of them **e**valuation — "Performance Evaluation of Computer Systems", "Evaluation of Textile Materials", "LLM Evaluation". Real reach ≈ 6 |
| `cs50` | 143 | Fairs, Sections, Shorts, Office Hours Reels, Educator Workshops, "48-Hour Film Projects" — bins and events. The genuine courses ("Introduction to Databases with SQL") already carry their own subject word |
| `signals and systems` | 28 (+27 `&`) | mostly "Z-Transform \| Chapter 12 \| Signals and Systems" — `not-a-course` shape #1, a unit of a course, published one chapter per playlist |

The rule pass does not match by substring — it segments the title and weighs the
phrase against its clause — so the count and the matcher disagree in both
directions. The count is still the right *first* filter, because it is one query
over 106 000 titles and it is free. What it is not is a decision.

**So the step between counting and editing is not optional: print the titles.**
Twenty rows settled all three of the above in one command and cost nothing, and
each of the three would otherwise have been an edit, a probe, and a revert.
Sorting the sample by video count is worth doing for the same reason
[the cluster rule](#cluster-before-you-read) gives — the bins go to the top and
name themselves.

## `_hunt --from` on a completed report buys nothing, and its counters say otherwise

The 2026-09-01 report closed with "5748 candidates were never probed —
`--from` re-reads them for ≈1 unit each instead of 100 a question. This is the
cheapest material available tomorrow by two orders of magnitude."

It was not material at all. On 09-02 the re-read cost **13 units** and queued
**0 playlists**:

```
· carrying on from …2026-09-01-hunt-en.json: 12272 candidates, no search
· ownership: 13 probes, 1 unit each
· 2176 would be queued · 1573 mirrors · 2788 collections · 5433 named no course
✓ 0 playlists queued
```

Two things had been misread, and both are properties of the report rather than
of that particular day:

- **Ownership is cached in the `ownership` table, not re-bought.** A run that
  ends mid-probe still keeps every answer it got, so the next `--from` needs
  probes only for what was genuinely never asked — 13 of 12 272 here. A count of
  "candidates without an ownership verdict at the moment the report was written"
  is not a count of work remaining.
- **`N would be queued` is a property of the candidates, not a plan.** Those
  2176 were the same rows the original run had already queued. `--from` re-reads
  the report; it does not re-decide what the cache already holds.

**So `--from` is worth running only when `lib/rules.ts` has changed since the
report** — which is what its docstring actually claims for it. Pointing it at
yesterday's own report on an unchanged rule set is a no-op, and budgeting a
morning around it costs the morning.

## A course *code* that prefixes a family is not a keyword for one course

`_refusals.ts no-phrase`, clustered by longest cleaned clause, put **`cs50` at
16 playlists** with `cs50 seminars` (6) and `cs50 walkthroughs` (5) behind it —
a big, tempting cluster on one famous intro course, and the obvious move is
`"cs50"` into `course.programming-intro`.

It is the wrong move, and the check that says so is one query:

```sql
SELECT m.course_id, count(*) FROM playlists p JOIN matches m ON m.playlist_id = p.id
 WHERE p.title LIKE '%CS50%' GROUP BY 1 ORDER BY 2 DESC
```

which answers `game-development 7 · algorithms 5 · software-engineering 4 ·
web-development 3 · theory-of-computation 3 · databases 2 · computer-security 2
· artificial-intelligence 1`. CS50 is a **family** — CS50x, CS50W (web), CS50G
(games), CS50P (Python), CS50AI, CS50SQL — and those bindings are *correct*. A
blanket `cs50` keyword would claim all of them for `programming-intro` and take
eight courses' material with it.

The general rule: before adding an institutional code or brand as a keyword, ask
what the catalogue **already** binds titles containing it to. A prefix that
already spreads across many courses is a family name, and a family name belongs
in search phrasings, never in the rules.

## A refusal cluster is not automatically unclaimed material

The same pass surfaced `signals systems` (5 playlists, 2 channels) as a clean
candidate for `course.signal-processing`, whose keywords do not contain it. But:

```
'%signals and systems%'  titles: 78  already matched: 78
'%signals & systems%'    titles: 27  already matched: 27
```

Every one was **already bound**. The rows sit in a refusal bucket for a
different reason than the clause the clustering keyed them by, so the cluster
described the *title*, not the gap.

So the reach query comes **before** the keyword edit, and it counts `already
matched`, not just titles — otherwise `_probe.ts` is spent proving a keyword
gains nothing. Rejected on this measurement 2026-09-03: `signals and systems`
(0 gain), `cs50` (family prefix, see above). Related:
[Counting a keyword's reach by substring overstates it, sometimes
tenfold](#counting-a-keywords-reach-by-substring-overstates-it-sometimes-tenfold).

## The 0.72 tier is a holding pen, and it has a standing backlog

`_refusals.ts below-threshold` is the largest bucket (13 955; 4 556 on a vetted
channel), and it is easy to read as "material the keywords miss". Mostly it is
not. The confidences are a short ladder in `confidenceFor()`
([scripts/lib/rules.ts](../../scripts/lib/rules.ts)), and one rung sits
deliberately just under the 0.75 bar:

```
coverage >= 0.45 → leads ? 0.72 : 0.68
```

**0.72 means the keyword opens the clause and covers 45–70% of it** — and on
2026-09-03 that rung held **610 rows, 412 of them English-titled**, all on
vetted channels. Sampled, the cohort is roughly two-thirds real: "Calculus 1
Exercises", "Deep Learning UC Berkeley STAT-157 2019", "Intro to Relational
Databases", "Theory of Computation & Automata Theory" — against misfires that
justify the rung existing: "Electronics Quiz (Solutions)" → `electrical-circuits`,
"MGT513 - Public Administration in Pakistan" → `administrative-law`, "Model
theory talks" → `model-theory`.

**Do not "fix" this by moving the threshold.** The rung is load-bearing: it is
what refuses «Линейное программирование» as programming, `pre-algebra` as
algebra, `tensor calculus` as calculus. Lowering 0.75 to 0.70 adopts the
two-thirds *and* the one-third, unread.

The designed outlets are both **free of YouTube quota** and neither is a crawl:

| path | what it is | who can run it |
|---|---|---|
| `pnpm data:review` | `06-review.ts`, a local keystroke UI on :5174, writes `data/overrides.yaml` | a human at a keyboard |
| `pnpm data:match --llm` | classifies the leftovers, writes `matches` with `method='llm'` | spends API money, so a person decides |

So an unattended day should **size this and hand it over**, not spend it. It is
the one seam where the constraint is neither quota nor rules but somebody's
attention — which is exactly why it accumulates, and why `overrides.yaml`
already holds 2328 hand decisions.

**Opened 2026-09-28, on the user's yes, through the reader rather than the
threshold.** `READ_THRESHOLD = 0.7` (lib/db.ts): `reviewQueue` puts the rung in
`pen` between `fresh` and `stale` (Latin titles, then views, first), the build
and `13-embeds`/`14-authors` take a pen row only with an `ok`/`wrong-course`
verdict. First 900 rows: ok 556 · not-a-course 310 · wrong-course 29 · unsure 5
— 62%, ≈480 tokens a confirmed binding, six times cheaper than a channel batch.
8079 rows (7246 Latin) left, ≈54 batches ≈ 2 M tokens: about a week of review
rounds.

## The big refusal buckets are mostly a coverage answer wearing a matching costume

`_refusals.ts` sorts 95 259 refused playlists into five buckets and the largest
is `no-phrase` at 57 897 — 6640 of them on a channel that has already been
vetted. That number reads like a matching backlog, and the runbook's advice for
it (cluster by the longest cleaned clause, a clause repeating across eight
playlists is one keyword) is what to do about a matching backlog. On 2026-09-10
the clustering was run over the 5584 of those that sit in the 10–90 video band,
and almost none of it was one.

What the clusters actually are, by size:

| cluster | what it turned out to be |
|---|---|
| `khan academy` 107 | the channel's name, on grade-level bins — not courses |
| `по курсу` 44 | a Russian format phrase; the subject is in the quotes after it |
| `noc july` / `noc jan` / `noc january` 66 | NPTEL batch labels |
| `tms archives`, `tms chapel messages` 25 | a seminary's chapel recordings |
| `valuation mba`, `valuation undergraduate` 14 | real courses, and real names |

The NPTEL rows are the instructive ones, because they look exactly like a
prefix-stripping bug and are not. The titles are
`NOC July 2022 : Aerodynamic Design of Axial Flow Compressors & Fans`, and the
obvious diagnosis is that `NOC July 2022 :` is drowning the subject. **The
segmenter already handles it** — it emits `['noc july', 'aerodynamic design
axial flow compressors fans']`, the subject cleanly on its own. So does it for
`soil structure interaction`, `six sigma`, `mining machinery`, `methodology of
educational research`.

They are refused because **the catalogue has no course for any of them**. That
is a `_gaps.ts` question and a decision about `proposed-courses.yaml`, not a
keyword, and no amount of clustering will turn it into one.

**The transferable check, before clustering a refusal bucket at all:** read the
`segments` the tool already prints, not the title. If the subject is sitting
there as its own clean segment, the rules can see it perfectly well and the
answer is that nothing in `data/courses` matches — a coverage decision that
costs a person's judgement, not a phrase. If the subject is *missing* from the
segments, or welded to a lecturer or a semester, that is the matching problem
the clustering advice is written for. On this day the ratio was roughly nine to
one in favour of coverage, which is why the free phase bound almost nothing and
the day's units went to channels instead.

This does not retire the advice — `valuation mba` is a real name on a real
shelf, and [the 0.72 tier](#the-072-tier-is-a-holding-pen-and-it-has-a-standing-backlog)
is a genuine matching backlog. It bounds it: the bucket is big because the
catalogue is 331 courses wide and YouTube is not.

### And the `below-threshold` bucket is not a title-cleaning problem either

The sibling hypothesis, tried the same day and refused on its own measurement.
`below-threshold` holds 31 421 playlists, 4630 of them on a vetted channel, and
`_gaps.ts` makes it look solvable: `accounting` shows **401 waiting against 153
taken**, and its keywords already include `financial accounting`,
`management accounting` and `cost accounting`. So the subject is named, the
keyword exists, and the binding still does not happen — which points straight at
coverage, since `NOISE` strips course codes, terms, years and universities but
has nothing for the Indian and Bangladeshi degree furniture that fills these
shelves: `B.Com Sem 3`, `Semester-1 B.Com 1st year`, `in Tamil`, `(BBA)`.

Counted over the 4630 before writing a single pattern:

| marker | titles carrying it |
|---|---|
| a degree — `b.com`, `bba`, `mba`, `b.tech`, `m.sc`… | **44** |
| `in <Indian language>` | 6 |
| `sem`/`semester` + a number | 2 |

About one per cent. Two reasons it feels bigger than it is: `_gaps.ts` prints
its waiting list **sorted by video count**, so the 211-video topic bins come
first and read as the whole bucket; and the commonest form of the marker is
already handled — `(BBA)` sits in parentheses, and parentheses are in `SEGMENT`,
so it is split into its own clause and never dilutes anything.

**Extending `NOISE` was therefore refused**, and would have been a change to how
100 000 titles are read in exchange for about forty. The bucket is the
[0.72 holding pen](#the-072-tier-is-a-holding-pen-and-it-has-a-standing-backlog)
under another name, and its outlets stay `pnpm data:review` and
`data:match --llm` — a person's attention or a person's money, neither of which
an unattended day can spend.

The general lesson is the cheap one: **count the marker across the bucket before
writing the pattern that strips it.** Both hypotheses here were plausible from
four titles and dead by the fifth thousand, and both cost a two-minute query to
kill instead of a probe, a match --force and a review round to undo.

### But it *is* a keyword-length problem, and clustered by (segment, guess) it names the keyword

The refusal above stands — stripping degree furniture buys forty titles — and
2026-09-15 found the reading that does pay, on the same bucket. Cluster
`below-threshold` by the pair **(longest cleaned segment, guessed course)**
instead of by segment alone, and the top of the list is not furniture at all:

| cluster | guessed | score | what it is |
|---|---|---|---|
| `financial management` 75 | `management-intro` | 0.68 | a corporate-finance course, scored by the word «management» |
| `engineering mechanics` 60 | `mechanics` | 0.60 | the engineering half of the same subject |
| `python programming` 55 · `java programming` 47 | `programming-intro` | 0.68 | CS1, scored by «python» alone |
| `business statistics` 51 | `statistics` | 0.68 | statistics for commerce students |
| `differential calculus` 36 · `integral calculus` 30 | `calculus-1` | 0.60 | the Indian split of Calc I/II |
| `computer organization and architecture` 31 | `computer-architecture` | 0.72 | the course's full name |
| `electronic devices and circuits` 22 | `electrical-circuits` | 0.60 | analog electronics, and the guess is *wrong* |
| `structural analysis` 22 · `network analysis` 16 | `real-analysis` | 0.60 | not maths at all — the guess is a homonym |

The score is low for one reason in every row: the shelf names the course with a
**two- or three-word phrase, and the keyword file holds one word of it** (or a
different two words). Coverage then reads the rest of the phrase as noise, and
the guess is whichever course owns the one word — right for «python», wrong for
«management» and «analysis». That is neither a cleaning problem nor a coverage
one: **the fix is the whole phrase as a keyword of the right course**, and it is
free.

Sixty English phrases over three probes, read against `gained` and `lost`
each time: **+425 / −3, +2212 / −30, +180 / −3** — the losses all bins and units
that had held a single wrong binding («Accounting — Hon's 2nd Year | Macro
Economics» was bound to `accounting`). The three readings that came back,
2328 rows in 18 batches: 15.8%, 15.5% and 11% refused — the band of a
vetted-channel seam, because the phrases are course names and the channels
had already been read; what was refused was the usual per-unit shelf («Unit
01», «Module 2», a chapter behind a pipe) and exam coaching.
The same morning's `no-phrase` pass (eight phrases, +425) came from the same
list read the other way: «web technology», «network theory», «control
engineering», «ring theory», «law of torts» are *names* the file lacked, not
words it had in the wrong length.

**How to read the bucket, then:** the segment alone says what the shelf calls
the subject; the guess beside it says which one word the rules saw. When the
pair is (a course's real name, its neighbour) the keyword is the segment
itself; when the guess is a homonym (`real-analysis` for «structural
analysis») the segment is a course the catalogue lacks and the pair is a
`_gaps.ts` question. Either way the pair is read in a minute and the probe
settles it — which is the check the 09-10 measurement above skipped by
counting furniture instead.

## A title that lists departments binds to the department

«RGPV Data Structure for CSE, Cyber Security, IT, AIML, DS & AIDS — B.Tech 3rd
Sem» is a data-structures course. The rules bound it to `computer-security`
(2026-09-16, the morning «cyber security» became a keyword), and the reason
is the segment logic working as designed: the title splits on commas, «Cyber
Security» is a segment covered 1.0 by a keyword, and «Data Structure for CSE»
is a segment covered 0.5 by another — full coverage wins. Indian
university-stream titles do this routinely: the *branches* a course is taught
to are listed after it, and every branch name (CSE, IT, Cyber Security,
AIML, Data Science, ECE, EEE) is also a course name here. It affects a
handful of titles per keyword round and a reader refuses each as
`wrong-course`, so it has not been worth a rule; but when a keyword that is
also a department name is added («cyber security», «data science»,
«artificial intelligence»), read the probe's `gained` for a comma-list before
a reader has to.


## A roman numeral is an ending the tolerance accepts

`findPhrase` lets a keyword grow up to three letters to its right, so that
«derivative» reaches «derivatives» and «алгебра» reaches «алгебраи…». A
roman numeral is letters: «general physics i» reaches «general physics ii»
and «general physics iii», at coverage 0.94, and files the second and
third semesters under the first. Measured 2026-09-17: the keyword bound
19 playlists of which 6 were «General Physics II».

Two things keep the existing numbered keywords honest, and neither is a
rule: `calculus-1`'s «calculus i» is outranked by `calculus-2`'s «calculus
ii», because the index is sorted longest-first and the longer phrase takes
the segment — so a numbered keyword is safe **only while every sibling
number has its own course and its own longer keyword.** Where the sibling
is a gap the catalogue refused (`general-physics-2`, 163 playlists
waiting), the roman form cannot be written at all. Write the digit («general
physics 1»): a digit after the phrase is "never an ending" in `findPhrase`,
so «general physics 12» is not a match and «general physics 2» is a
different token. The roman-numbered titles are lost to the keyword — «General
Physics I - PHYS 101» stays below threshold — and that is the cheaper side
of the trade.

## The English channel-question seam, 09-27: 40 questions → 531 new channels → 9 accepted

4000 units of `--kind=channel --lang=en` questions + 585 to vet bought 531 channels in
neither file; 429 were refused mechanically, 135 of 144 by the reader (6% accepted,
against 3.6 per 100 vetted on 09-17 — similar). The multi- and single-binding
`_holes.ts` tiers are empty (1 candidate left), so this is now the only unit seam that
binds; its limit is the reader, not the ledger.

## Overlapping playlists steal each other's lectures — `videos` is keyed by video id alone

`fetchPlaylistVideos` upserts `ON CONFLICT(id) DO UPDATE SET playlist_id = …`, so a
video belongs to one playlist at a time: walking «Ring Theory» takes its rows away
from «Complete Course: Group Theory» on the same channel. On 2026-09-27 ~570
published playlists were left with no lecture rows (the site shows hours and count,
an empty list). **Rejected:** re-queueing "hollow" playlists in `cache-dispose.ts` —
tried the same day, it ping-pongs (1848 re-queued right after a full walk). The fix
is a membership table (`playlist_id, video_id, position`); it waits on the user
because the nightly runs `origin/main`'s code against the published cache.

**Half done 2026-09-28:** `playlist_videos (playlist_id, video_id, position,
title)` is written by every walk beside `videos` and seeded from it once; the
reader's export, the «walked» test and `cache-dispose`'s sample read it. The
742 bound playlists with no rows were re-walked (`cache-dispose` now queues any
readable binding without a list — it settles in one walk, no ping-pong). Still
open: the build's lecture lists and hours read `videos`, so the site can still
show a robbed playlist hollow, and a purge of a refused playlist deletes shared
`videos` rows a published one lists.

## A reader was asked about 1735 bindings it could not see the lectures of

`_review.ts export` sent rows «without them» when the videos were not walked
(or had been taken by an overlapping playlist), and the reader answered on the
title — exactly what the rules had already read. Found 2026-09-28 by stamping
`verdicts.lectures` (backfilled: v1 → 0; v2 → titles found before `checked_at`
or `sample_titles`): 1651 `ok` + 84 `wrong-course` on none. The build now
counts such a verdict as absent and the queue re-asks it once walked; the
export sends no row without lectures. The site lost ~1060 rows until re-read.

## 09-28: three channel rounds in one budget — 95 channels, 147 bindings, ≈163 u and ≈3.2 K tokens a binding
- `_holes.ts 2` is spent (17 candidates); tier 1 + `_searched.ts --lang=en` carry the seam.
- Search-found channels are refused mechanically at 65–70% (one course-like playlist) — vetting them is cheap, reading them is not needed.
- Readers accepted 6% (holes) to 9.5% (search) of channels; bindings from them refused 11–30% at review.
- Rounds of ~40–60 questions + ~300 tier-1 holes ≈ 9 batches ≈ 150 K tokens; three fit under 60% with the review rounds.
- `make mine` after each round keeps returning 250–750 (new channels' descriptions) — leave the last for the night.
