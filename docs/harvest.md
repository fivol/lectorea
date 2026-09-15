# Where more material comes from

[← docs](README.md) · [channel-hunt.md](channel-hunt.md) is the record of the
hunts and [agents/iteration.md](agents/iteration.md) the runbook for a whole
iteration; this is the catalogue of seams, spent and unspent.

The catalogue grows in one way only: more playlists that are actually courses.
This page is the list of places they can be dug out of, what each one costs, and
what it is worth — so a hunt starts from what has not been tried rather than
from a blank page.

## The bar

**A structured course on a subject the catalogue has.** That is the whole test,
and it is narrower and wider than it sounds.

It is *not* "a university course". A 25-part series on music theory by a
musician, a language course by a teacher, a bootcamp playlist that builds one
skill in order — all of these are courses, and the catalogue needs them badly,
because the fields it is emptiest in are exactly the ones universities publish
least. It is not "lectures" either: a screencast series, a problem-solving
course, a filmed workshop all qualify if they teach in order.

What fails the bar has nothing to do with production values:

| Refused | Why |
|---|---|
| Standalone videos, however good | Veritasium, Numberphile — there is no course to point at |
| Topic bins | «Physics», "Popular videos", *Harvard Gazette* — a label, not a syllabus |
| Conference and seminar archives | 300 talks by different people on different days |
| Exam prep and homework help | `lib/rules.ts` refuses these outright, so crawling them buys refusals |
| Re-uploads | the playlist is a real course, but the attribution is wrong and the mirror is what disappears |
| Subjects outside the catalogue | cooking, fitness, personal finance — good courses, wrong service |
| **A unit of a course, published as a playlist** | «WKB Approximation ( Quantum Mechanics )», «Anatomy \| The Skeletal System» — one topic out of a syllabus, and the commonest way a channel passes every number and fails the bar |

The shape to look for: **several playlists of roughly ten or more videos whose
titles name a subject rather than a year, a series or the channel itself.**

**And the shape to refuse, which no count will show you.** The last row above is
the one that gets through: a unit clears "ten or more videos" easily, names a
subject, and sits on a channel whose median looks healthy — because the failure
is not size, it is that the playlist is not the *whole* of anything. On
2026-09-10, 259 channels were added on `_vet.ts`'s numbers alone and their
bindings came back **54% refused** against the 30–46% band, all of it this
([pitfalls.md](agents/pitfalls.md#courselike-counts-playlists-of-10-videos-which-is-not-the-same-as-courses)).

The tell is in the titles `_vet.ts` already prints, and it is free to read: **a
broader subject in brackets or after a pipe, beside a narrower head.** The
playlist names the topic and then names the course it is a topic of. Read `top`,
not `courseLike`.

Channels already looked at and refused are in
[`data/channels-refused.yaml`](../data/channels-refused.yaml) with a reason each,
and `_holes.ts` subtracts it, so a candidate list no longer re-proposes them.
Deleting a line there is how a refusal gets reversed — by reading the titles
again, not by remembering differently.

## The economics that decide what is worth reading

Vetting a candidate playlist costs **one fiftieth of a unit** — `playlists.list`
resolves fifty ids per unit. A thousand bad ids is twenty units, about two
minutes of a day's quota.

That single number reframes the search. A source does not have to be clean; it
has to be *large*. Reddit threads, Notion dumps, a listicle of questionable
taste — all worth **reading**, because the cost of being wrong rounds to
nothing.

**But only for reading.** Walking a playlist's videos costs ~2.3 units, and the
tiered queue in [pipeline.md](pipeline.md) defends that by crawling unclaimed
playlists last — which protects nothing on the day a wide harvest lands, because
then *everything* is unclaimed and gold and rubbish are crawled in arbitrary
order. The sweep of 2026-08-12 paid real quota for nursery rhymes, music-video
compilations and Indian television, all of them linked in passing from a
description or a reading list. Two things follow, and neither is optional:

1. **Match before you crawl.** Titles are free, `playlists.list` is 1/50 of a
   unit, and matching turns an undifferentiated queue back into tiers. The order
   is metadata → match → videos, never refresh-everything.
2. **Teach `lib/rules.ts` to refuse what a wide seam drags in.** Its
   `NOT_A_COURSE` list knew about homework and open days because every playlist
   used to come from a vetted teaching channel; it now also knows about official
   music videos, nursery rhymes and full episodes. A refusal is tier 4, behind
   every real course, so the quota never reaches it.

So the ranking below is by **yield per unit of effort** — but a new seam is not
finished until the rubbish it brings has a rule that refuses it.

## Seam 1 — what the crawl already bought

Lecturers link their own courses. "Full playlist here", "part 2 of this series",
"prerequisites in my linear algebra course" — these sit in video and playlist
descriptions, and `raw_responses` keeps the API bodies, so they are already on
disk, already paid for — for three days, after which `cache:prune` empties them,
which is why this is run after every crawl rather than when there is time.

```bash
pnpm data:mine
```

Zero quota, zero network. It scans the stored bodies and the playlist
descriptions for playlist ids, drops the ones already known, and queues the
rest. Re-run it after every crawl: each new playlist brings the descriptions of
its videos with it, so the seam refills itself.

This is the cheapest source there is and the only one that grows on its own.

## Seam 2 — the channels behind what was matched

Every playlist bound to a course names a channel, and a channel that keeps
turning up in decisions but is absent from `data/channels.yaml` is a hole in
that file — someone kept choosing it and nobody ever crawled it properly.

```bash
pnpm tsx scripts/_holes.ts
```

Zero quota — it is a query over `cache.db` and the overrides. Output is channels
ranked by how many bound playlists they own, which is a much better signal than
any listicle: it is the catalogue's own revealed preference.

## Seam 3 — catalogues that map course → playlist

The finding from the first hunt was that **lists naming playlists are lists of
courses, while lists naming channels are lists of good videos.** Course
catalogues are the purest form of the first kind: an institution publishing its
own curriculum, one playlist per course, with the subject already stated.

Scraping a web page costs no quota at all — only the final `playlists.list`
check does. `data/sources.yaml` therefore takes plain URLs as well as GitHub
repositories, and `pnpm data:import` reads both.

| Catalogue | Why it is worth reading |
|---|---|
| [Open Yale Courses](https://oyc.yale.edu/courses) | ~40 courses, and humanities throughout — literature, philosophy, political science, classics. Exactly where this catalogue is emptiest |
| [MIT OpenCourseWare](https://ocw.mit.edu/search/?f=Lecture%20Videos) | the channel is already crawled, but the catalogue states department and level, which the channel dump does not |
| [NPTEL](https://nptel.ac.in/courses) | thousands of Indian university courses, filed by discipline. The crawl has many of them by accident and none of them by structure |
| [Open Culture](https://www.openculture.com/freeonlinecourses) | ~1700 free courses, curated for decades, heavily humanities |
| [openedu.ru](https://openedu.ru/course/) | the Russian MOOC platform — ВШЭ, СПбГУ, МФТИ — much of it mirrored to YouTube |
| [Лекториум](https://www.lektorium.tv/mooc), [Teach-in](https://teach-in.ru/courses) | already crawled as channels, but their own catalogues are filed by course and lecturer, which shows what the channel walk missed |

## Seam 4 — beyond the sixteen hand-picked repositories

`pnpm data:import` reads the list in `data/sources.yaml`. Two ways to stop
choosing the lists by hand:

- **GitHub code search** for `youtube.com/playlist` in Markdown across all of
  GitHub — course notes, student repositories, awesome-lists nobody has heard
  of. The API is free and the results are noisy, which by the arithmetic above
  does not matter.
- **Common Crawl or the Wayback index**, queried by domain for playlist URLs on
  `.edu`, `.ac.uk`, `.ac.in`. That is universities publishing themselves, at a
  volume no curated list reaches, for nothing.

## Seam 5 — YouTube's own graph, for one unit

`search.list` costs 100 units and is never what a crawl should reach for
([pipeline.md](pipeline.md)); [seam 8](#seam-8--asking-youtube-itself) is the
one case where it is worth it, and it is a case about the clock rather than
about the search. Two 1-unit endpoints reach sideways for nothing:

- **`channelSections.list`** returns a channel's shelves, including the channels
  its owner chose to feature. A university department featuring another
  department is a recommendation with a person behind it. 1 unit per channel,
  136 for the whole file. Caveat: YouTube has been thinning homepage shelves for
  years and many channels now return nothing — worth one unit to find out.
- **`playlists.list` on ids from anywhere.** The general point: any list of
  playlist ids, from any source on this page, is fifty-to-a-unit to turn into
  titles, sizes and owning channels. That is what makes every other seam cheap.

## Seam 6 — aiming at the holes

The seams above widen the catalogue everywhere. They will not close a specific
gap, because a gap means the fields' channels were never in the file. For that,
`pnpm stats` names the courses with no material, and the fix is hand-picked
channels put through `scripts/_vet.ts` — one unit each to check.

As of the crawl of 2026-08-12 the empty courses cluster hard: linguistics
(morphology, syntax, typology, historical and corpus linguistics), antiquity
(ancient literature, ancient art, Ancient Greek, classical philology),
musicology (music history, ethnomusicology), political science, and parts of
psychology. All humanities, all under-published by the universities the crawl is
built from — and all well covered by individual teachers, which is why the bar
above does not ask for a university.

## Seam 7 — the material already crawled and not bound

The cheapest seam of all, and the last one anybody looks at: a course can be
empty because nothing was crawled for it, or because what was crawled never
bound. The two look identical from `pnpm stats` and want opposite work.

```bash
pnpm tsx scripts/_refusals.ts                 # the counts, by reason
pnpm tsx scripts/_refusals.ts no-phrase       # and the titles in one bucket
```

`matches` records the verdict and never the reason, so ten thousand refusals
read as one problem when they are five. Sorted by the step that stopped them:

| Reason | What it means | What fixes it |
|---|---|---|
| `no-phrase` | no course keyword occurs in the title at all | a keyword, an alias — or a course the catalogue lacks |
| `below-threshold` | matched, under 0.75 | the review queue proper |
| `weak-coverage` | the subject is there but is a minority of its clause | usually a clause the segmenter should split further |
| `ambiguous` | two courses claim it equally | a human, or a tie to break |
| `not-a-course` | `NOT_A_COURSE` caught a clause | usually right |

Two lessons from working the buckets on 2026-08-14, both of which generalise:

**Cluster before reading.** Sorting refusals by video count surfaces topic bins,
because bins are enormous — «Stanford Seminars» is 1140 videos and correctly
refused. Grouping them by their longest cleaned clause instead names the
systematic gaps: eight playlists whose subject clause was «теория колец и полей»,
six «гладкие многообразия», thirteen a genitive form of a course name the
keywords only had in the nominative. One keyword each, about two hundred
playlists bound.

**A tie blocks both courses.** Two courses owning the same phrase is refused by
design — that ambiguity is what a human is for — but it is a *bug* when one of
the two simply has a redundant copy. `«climate»` sat under both `meteorology`
and `climatology`, so no climate title reached either. Find them all with:

```bash
pnpm tsx scripts/_noisy.ts        # keywords that claim clauses and never win
```

which also names the opposite failure: a phrase loose enough to mean something
else in five fields. `«survey»` under `field-archaeology` had claimed land
surveying, geological surveys, drone surveying and four surveys *of English
literature*. It never bound anything — the damage is invisible in the catalogue
and real in the review queue and in the video queue's tiers, which is quota.
Read `overrides.yaml` and not just `matches` when judging one: a hand-bound
playlist keeps whatever stale guess a pass last wrote.

## Seam 8 — asking YouTube itself

Every seam above is cheaper than this one, and this one is the only one that
finds a course nobody has ever written down.

`search.list` costs **100 units** — a hundred playlists resolved, or forty
walked. Against a full video queue that arithmetic is never close, which is why
`lib/youtube.ts` refuses the call unless a caller says `allowSearch` and why the
crawl never does. But the arithmetic inverts once a day, and predictably:

> A key resets at midnight Pacific whether or not the day used it.

At the end of an iteration — the video queue drained, `data:mine` returning
nothing, `discover` reporting `0 of N due` — the choice is not "search or
crawl". It is "search or lose it". On 2026-08-15 that was four untouched keys
and 38 000 units with nothing queued to spend them on.

```bash
pnpm tsx scripts/_hunt.ts out.json --min=4 --budget=6000     # look
pnpm tsx scripts/_hunt.ts out.json --from=out.json --apply   # queue what survived
pnpm tsx scripts/_hunt.ts out.json --min=20 --variant=all    # a whole day of it
```

**A question is asked once, ever.** Every query goes into the `searches` table
with what it returned, and a question already there is skipped before it costs
anything ([pipeline.md](pipeline.md#a-question-is-bought-once-and-the-receipt-is-in-the-database)).
That is what makes the third line above safe: `--variant=all` walks every
phrasing in `QUALIFIERS` — «лекции», «курс», «видеолекции» — first phrasing of
every course before the second phrasing of any of it, and stops when the budget,
the quota or the unasked questions run out. Before the table existed the only
guard against re-buying a previous hunt's answers was whoever ran it remembering
which courses it had covered.

**The phrasings follow the course's `stage`.** All three of those words ask for
a lecture hall, and the seven courses at `stage: school-*` are not filmed in
one: `SCHOOL_QUALIFIERS` in
[lib/questions.ts](../scripts/lib/questions.ts) asks them «для школьников»,
«школьный курс» and «уроки» first, and under the bare subject name as well as
the catalogue's — «Химия» beside «Общая химия», which is the university's word
for it. Measured against one playlist the catalogue was missing, the school
wording moved it from 21st of 50 answers to 1st, and each phrasing is another 50
answers the lecture wording never returns at all.

**The brief writes itself.** The targets are the courses with the fewest
playlists in the *built* catalogue, asked for under every name they have in
every language — which is the whole point for this catalogue, since the fields
it is thinnest in are the ones no English list covers. One page per query and no
paging: page two of a query costs the same 100 units as page one of the next
question and is worth much less.

**And what the seam can bring in is capped by the keywords.** The third filter
below refuses a candidate no course claims by title, correctly — but that makes
the rule pass the ceiling on the search pass. «Полный курс школьной химии» was
the 21st answer to a question this hunt had already paid for and was thrown away
at that filter, because `general-chemistry` knew «общая химия» and nothing else.
Teach the rules first, then spend
([data-traps.md](agents/data-traps.md#a-seams-yield-is-capped-by-the-rule-pass-not-by-the-seam)).

**Then four filters, in rising order of cost.** Search answers a *subject*, not
the question, so most of what comes back is not a course:

| Filter | Cost | What it removes |
|---|---|---|
| already in `cache.db` | free | ~15% — search happily returns what the crawl owns |
| fewer than 8 videos, or `NOT_A_COURSE` | free | fragments and support material |
| names no course of this catalogue | free | 45% — the rule pass reads only the title, so no later run decides differently |
| **who owns the videos** | 1 unit | 36% of what was left |

That last one is the one to know about, and it is [its own
section](#a-playlist-is-not-a-course-because-it-is-called-one) below.

**And channels are the better half of the yield.** 20 of the 319 lines in
`channels.yaml` came from this one hunt, two thirds of them via mirrors rather
than by being found directly — see [channel-hunt.md](channel-hunt.md).

**It saturates per course, and quickly.** A third pass over the same courses
with a different phrasing («курс» rather than «лекции», which is what
`--variant=1` is for) found 154 new playlists against the first pass's 402 —
and 478 of its 1172 candidates were things the first two waves had already
queued. Search has one first page per question; the way to get more out of it
is a different question, not a second page or a second run.

**Budget for what it refills for free.** Resolving 4079 candidates through
`playlists.list` also put 3500 playlist *descriptions* on disk, and `data:mine`
read 2796 new playlist links out of them at no cost — then 4278 more once the
crawl had walked their videos. The expensive seam pays for the cheapest one, so
run `data:mine` again before calling a hunt finished.

### A course thin in one language is invisible in the total

`playlistCount` is what the brief ranks by, and it cannot see the shape that
matters to a reader who speaks one language: a course with forty Russian
recordings and none in English is full by that number and empty to half the
audience. The build now writes `playlistsByLang` beside it, and
`_hunt.ts --lang=en` makes the brief mean **thin in English** — choosing the
courses by their English count and asking only English questions, so a day is
not half spent on the language already covered.

Measured on 2026-08-27, over 12 566 published playlists: **8 809 English (70%)
against 3 702 Russian**, with two courses holding no English recording at all
(`poetics`, `classical-philology`) and nine holding fewer than four. So the
English half is already the larger one and the work is depth on named courses
rather than a general tilt — which is exactly what `--lang=en --min=4` asks for.

`pnpm tsx scripts/_day.ts` prints the coverage and the holes for nothing.

### The pool of questions is finite, and a phrasing is what reopens it

A question asked is a question never asked again, so the seam has a **bottom**,
and it is worth knowing where it is before planning a day around it. The pool is
one question per (course × name × language × phrasing × kind), which for 236
courses and three phrasings is **1542 per kind**. On the morning of 2026-08-24,
with ten untouched keys and 95 000 units to spend, it stood like this:

| | asked | left | and after two phrasings were added |
|---|---|---|---|
| `--kind=playlist` | 1542 | **0** | 972 |
| `--kind=channel` | 1541 | **1** | 973 |

The 2026-08-19 hunt closed the first row — 635 queries in one run, 63 500 units,
every phrasing of every course in both languages — and the nights of 08-22 and
08-23 closed the second. By the morning of 2026-08-24 **the whole pool as it was
then defined had been asked**: 3084 questions, 308 400 units, nothing left to
buy. A hunt in that state spends nothing and reports nothing, which looks
exactly like a hunt that found nothing, so the check comes before the plan:

```bash
pnpm tsx scripts/_hunt.ts /tmp/probe.json --min=999 --variant=all   # prints "N questions skipped"
```

**The lever that reopens it is a phrasing, and it is the only one that scales.**
Adding a course brings six to eight questions with it; adding one word to
[`QUALIFIERS`](../scripts/lib/questions.ts) brings **472** — 236 courses in two
languages — which is 47 200 units, and two of them are a day. That is the
arithmetic 2026-08-24 was planned around: `семинары`, `основы`, `course` and
`introduction` went into the file and the playlist row went from 0 to 972.

**Choose the word by measurement, not by ear.** Two free counts decide it:

```bash
pnpm tsx scripts/_yield.ts        # what every phrasing already asked has bought
```

`_yield.ts` reads the saved search bodies — the ids are all still on disk — and
says what each phrasing returned that no earlier phrasing had, and how much of
it became a binding:

| phrasing | queries | ids no earlier phrasing returned | bound | published | bound per 100u |
|---|---|---|---|---|---|
| en `lectures` | 315 | 10 362 | 6199 | 2900 | **19.7** |
| en `lecture series` | 243 | 5680 | 2825 | 1106 | 11.6 |
| en `full course` | 264 | 5393 | 2660 | 1029 | 10.1 |
| ru `лекции` | 317 | 9487 | 3384 | 2018 | 10.7 |
| ru `курс` | 266 | 6274 | 1503 | 686 | 5.7 |
| ru `видеолекции` | 245 | 5376 | 988 | 533 | 4.0 |
| *every* `--kind=channel` row | 1541 | — | **0** | **0** | **0** |

Two things follow, and both are worth more than the ranking itself. The
phrasings **do not saturate** — the third one asked still returned five thousand
ids the first two never had, at four to twelve bindings per hundred units — so a
fourth is worth buying. And the channel side buys no binding at all *by
construction*: it answers with channels, which have to be vetted and then added
by hand, so a day that wants material rather than candidates spends on
`--kind=playlist` and leaves the other row alone.

The second count says which word to add: how the catalogue's own material is
titled. Over the 9333 published playlists, «семинары» appears in 136 titles and
«основы» in 39; `course` in 550 and `introduction` in 490 — and neither English
word had ever been asked on its own, the hunt having always attached `full` or
`lecture` to it. The words that scored badly were left out for the same reason:
«полный курс» is in six published titles, `university course` in two,
`online course` in four.

**And the count that actually forecasts the purchase is the *novel* one:**
confirmed titles carrying the candidate that carry **none** of the qualifiers
already asked. A word whose titles all also say «course» is a re-ask of a
question already bought — `complete course` is in 80 confirmed titles and
**nought** of them are free of the existing set. Measured on the same
thinnest-first slice, the count predicts the rehearsal closely:

| candidate | novel titles | playlists queued per question | |
|---|---|---|---|
| `playlist` | 92 | 3.88 | taken 2026-08-28 |
| `principles` | 163 | 3.43 | taken 2026-09-06 |
| `advanced` | 69 | 3.46 | taken 2026-09-08 |
| `lecture videos` | 15 | 1.38 | refused 2026-09-06 |

**The novel count is a floor, not a slope.** `advanced` scored 69 — well under
`playlist`'s 92 and less than half `principles`' 163 — and then bought *more*
per question than either. So the count separates a phrasing worth rehearsing
from one that is not (15 is a refusal, 69 is not), and past that it does not
rank them. Rehearse anything that clears the floor rather than picking the
highest number and stopping.

**And read a rehearsal against its slice, twice over.** The same `advanced`
measured **2.68** on its 50-question rehearsal and **3.46** over the 553 that
followed. Nothing changed but the courses: the brief is sorted thinnest-first,
so a rehearsal is always spent on `poetics`, `model-theory`, `field-archaeology`
and the rest of the tail — the hardest fifty questions in the pool, and thin
because the material is scarce rather than because the phrasing is wrong. A
rehearsal that clears 1.38 on that slice is a buy; expecting it to match the
full run's rate is expecting the tail to behave like the body.

**The Russian pool is exhausted in the sense that matters, and the count of
unasked questions does not show it.** On 2026-09-08 the English pool went to
**zero** unasked and 1977 Russian questions remained — 197 700 units, which
reads like a day and a half of work still on the shelf. 60 of them were bought
to find out: 1805 playlists new to the cache, and **34 queued**. That is **0.57
per question** against the same day's English 3.46, and below even the 1.38 that
refused `lecture videos`.

The gap is not the search, it is the rule pass: of 2208 answers, **1279 named no
course of this catalogue** and were discarded free, against 310 collections and
67 mirrors. This is [a seam's yield is capped by the rule pass, not by the
seam](agents/data-traps.md#a-seams-yield-is-capped-by-the-rule-pass-not-by-the-seam)
in its plainest form: the Russian keywords cannot name what Russian search
returns, so more Russian questions buy answers the catalogue throws away. **Do
not spend a day on the remaining 1977.** The unblocking work is Russian
keywords and aliases, and until that is done the pool is worth 175 units a
queued playlist against English's 29.

Measured and **refused** on 2026-09-08, all on the 16 532 confirmed English
titles, so the next day does not re-derive them: `basics` 35, `unit` 32, `notes`
28, `tutorial` 27, `fundamentals` 26, `module` 26, `concepts` 19, `study` 15,
`training` 12, `topics` 11, `practical` 11 — none near the floor. Refused
*despite* a high count, on the sample rather than the number: `methods` 64 and
`part` 46, the first a subject word («Numerical Methods», so the question reads
"Numerical methods methods") and the second a fragment («Part 1»). And scoring
**zero novel titles**, every one of them already covered by the existing eleven:
`complete course` 84, `video lectures` 12, `short course` 3, `open course` 1.

One command does all of it — the bounded count, the novel count, the course
spread and the sample you have to read before believing any of them:

```bash
pnpm tsx scripts/_qualifier.ts principles          # one candidate, with its sample
pnpm tsx scripts/_qualifier.ts videos notes tutorial --lang=en
```

It exists because the count has three ways of lying, and each has cost
something. It must be **word-bounded** (`learn` is 217 titles as a substring and
12 bounded); the word must be a **format** word and not a subject one (`theory`
scores 450 and asks «Number theory theory»); and the candidate must be excluded
from **its own baseline** — measured against a set it is already in, a word
scores 0 and refutes itself
([pitfalls.md](agents/pitfalls.md#a-candidate-qualifier-was-measured-against-a-set-that-already-contained-it)).

The course spread it prints is **not** a reason to refuse. The 163 `principles`
titles sat in 20 of 236 courses, 71% of them business, and it bought 3.43 per
question across the whole catalogue anyway: the spread describes what the
catalogue already holds, and a search buys what it does not.

What that bought, against the run that emptied the pool in the first place:
2026-08-19 asked 635 old-phrasing questions and returned **12 821 playlists new
to the cache against 12 654 the crawl already had**; 2026-08-24 asked 600 in the
two new phrasings and returned **13 664 new against 11 231 known**. Search
returns what the crawl owns about half the time once the crawl is this large,
and the free filter that drops them is what makes the rest affordable — but a
phrasing nobody has asked before is a different question rather than the same
one again, and the ratio says so.

**And when the phrasings run out, the *names* reopen it — twice over.** The
qualifier is one slot of the question; the name is the other, and it varies far
more widely. Adding the multi-word aliases to `searchNames` on 2026-08-29
reopened **5295 questions**, eleven days of quota, against a qualifier's 472. By
2026-09-08 those had been asked too — 1977 left and none of them English — and
the next lever was to *write more names*, which
[`_alias.ts`](agents/iteration.md#the-tools-in-one-place) chooses the way
`_qualifier.ts` chooses a phrasing: from the catalogue's own confirmed titles,
word-bounded, counted only over the titles the course's existing names cannot
reach, and never believed without reading the sample. 47 names on 2026-09-09
reopened **535 English questions** from a pool that was at zero.

**And that axis is now spent too, at four novel titles.** On 2026-09-14, with
the reach test made blind to `&`/and and to a title's separator dash
([pitfalls.md](agents/pitfalls.md#the-alias-reach-test-flattened-the-hyphen-and-not-the-conjunction-and-its-top-three-candidates-were-names-already-asked)),
`_alias.ts --lang=en --min=4` listed 63 candidates and five of them were names
of their subject — «Intro to Philosophy» 10, «Elementary Algebra» 6, «Intro to
Programming» 5, «Ancient Art» 5, «Circuit Analysis» 4. Taken as search-only
aliases they reopened 61 questions, which bought 117 playlists, 44 bindings and
**32 confirmed — 245 units a confirmed binding**, against the 29 the seam
measured when the pool was full. The rest of the list is neighbours («Remote
Sensing» under geodesy, «Brand Management» under marketing, «Supervised
Learning» under ML) and course codes. The next name comes from the catalogue
growing, not from re-reading the list.

A name that would be a good question and a bad label is written with a leading
`?` — asked by the hunt, never shown on a card, never bound by the rule pass —
which is what makes «Group Theory» and «Statistical Rethinking» usable at all.

### A channel search answers with channels, and nothing else

`--kind=channel` is a different question, not a cheaper one, and the answer
arrives in a shape the playlist side never produces. A playlist hit carries a
video count, an owner and a title the rule pass can judge; **a channel hit
carries an id and a title and nothing else.** There is no `playlists` figure on
it, because learning one costs a further call per channel — which is what
`_vet.ts` is for, at a unit each.

So the report cannot rank the channel side the way it ranks the playlist side,
and what it ranks by instead is **how many different courses returned the same
channel**. One subject returning a channel is a coincidence; three subjects
returning it is a faculty channel. On 2026-08-21 the first 731 questions
returned **21 011 distinct channels** the catalogue has never listed, of which
only about one in twenty came back for more than a single course.

That ordering is the whole value of the row, and it was very nearly not
collected at all — see
[pitfalls.md](agents/pitfalls.md#a-channel-hunt-was-run-wide-and-the-report-came-back-unranked).

**Budget the vetting, not just the searching.** 731 questions cost 73 100 units
and hand back a list whose next step costs one unit a line. A day that spends
everything on search and nothing on `_vet.ts` buys a list it cannot read, and
the list keeps: the ids do not go stale the way an unspent key does.

**And the list did keep — for three weeks.** The 770 English channel questions
asked between 08-21 and 09-02 had returned **20 256 channels** not in either
channel file, and every one of them sat in `raw_responses` unread until
2026-09-13, when the reading machine from Seam 2 was pointed at them: ids out
of the saved bodies (ranked by how many courses returned each, then by hits),
`_vet.ts` at ~2.2 units a channel (1.2 since 09-15 — the extra unit was a `channels.list` it read only the title from), `_adopt.ts export` refusing exam markers
and one-course shelves mechanically, a reader per 48. Measured over the first
4 000 of the ranking:

| slice | vetted | refused mechanically | read | accepted | accepted per 100 vetted |
|---|---|---|---|---|---|
| ranks 1–400 (returned for 2–98 courses) | 400 | 195 | 205 | 37 | 9.3 |
| 401–1600 | 1200 | 706 | 494 | 126 | 10.5 |
| 1601–4000 | 2400 | 1490 | 910 | 173 | 7.2 |

Against the holes seam the same day (3 839 vetted → 821 accepted, 21 per 100),
a search-bought channel is worth a third to a half as much per unit of
vetting — which is still about 25 units of vetting per accepted channel, and
the channels it does accept are the ones the revealed-preference list can
never propose (Hajimiri, Wassgren, UNSW, Diestel, Chasnov, Raj Jain: none
of them had a bound playlist in the cache). The top of the ranking is *not*
the best of it: a channel returned for twenty courses is TED, Veritasium or
Jordan Peterson, and the 2-course tier reads cleaner than the 5+ tier. Past
rank 4 000 the list is single hits and a title is the only prior left; the
6 000 vetted on 2026-09-13 for the next day were cut by title (university /
professor / subject words up, exam and entertainment words down).

### A playlist is not a course because it is called one

«Linguistics», 50 videos, by a channel called *A random human*. The title names
a subject, the size is right, the rule pass binds it at 0.95 — and it is
somebody's bookmarks, collected from forty other channels. Nothing in
`playlists.list` can tell it from a course, and it arrives by the hundred the
moment anything asks YouTube a question rather than reading a curated list.

`playlistItems.list` carries the owner of each video beside the owner of the
playlist, so **one page of fifty settles it for one unit**. Three answers:

- **own material** — the channel made what it listed. A course.
- **a collection** — many owners, no author. Dropped. 611 of them on
  2026-08-15, which at ~2.3 units a walk is some 1400 units of quota and, worse,
  a catalogue full of watch lists.
- **a mirror** — one *outside* channel made almost all of it. The playlist is
  the wrong door, because the crawl would file the course under whoever
  collected it — but somebody went to the trouble of collecting a course, which
  is a recommendation with a person behind it, and **the channel that made the
  videos is the best candidate the hunt produces.** Irwin Weil's Northwestern
  lectures on Dostoevsky reached this catalogue exactly this way.

The same signal is worth having outside a hunt: any playlist bound to a course
by a channel that did not make its videos is attributed to the wrong provider.

## The order the seams come in

They are not alternatives — they are a sequence, and the sequence is the price
list above read from the cheap end.

**Seam 1** first, always: `data:mine` costs nothing and refills itself after
every crawl. Then the other free ones — **seam 2** names the channels the
catalogue keeps choosing and never crawls, and **seam 7** binds material already
on disk, which on 2026-08-14 bought about 200 bindings against nine from a whole
channel hunt. Only then the ones that cost: **seams 3 and 4** are a web page and
a fiftieth of a unit per id, **seam 6** is one unit per candidate channel, and
**seam 8** is a hundred units a query and belongs last — it is worth running
only once the queue is empty and the day's keys are not, because by then the
alternative to spending them is losing them.

Two things hold for every seam. **A new seam is not finished until the rubbish it
brings has a rule that refuses it** — and a rule change is a guess about thirty
thousand titles, so `scripts/_probe.ts` prices it against the whole catalogue
before anything is committed. And **what was refused is recorded alongside what
was added**: [channel-hunt.md](channel-hunt.md) explains why that half is the
more useful one.

The runbook that walks these in order, with the commands and what to watch for,
is [agents/iteration.md](agents/iteration.md).
