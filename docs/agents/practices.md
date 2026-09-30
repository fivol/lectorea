# Adopted practices

[← agents](README.md)

Not code style — ways of solving **classes** of problem that have been tried
here. Each one is named together with the case it came from, so it is visible
what it is for and when it does not apply.

---

## A rule that has to hold becomes code

«Never call `search.list`» lived as a comment in `lib/youtube.ts`, and a comment
cannot stop anything. Now the method does not exist until the caller says
`createClient(db, { allowSearch: true })`: a pipeline step that reaches for it by
inattention fails on the first call instead of turning up in tomorrow's ledger.

**Generally:** when breaking a rule is expensive and invisible, the rule should
be unavailable by default rather than described. A good sign is a rule written
with the word "never".

## Expensive discovery has to be resumable

Search is the only expensive half of a hunt; judging what it found is free.
`_hunt.ts --from=report.json` re-reads a finished report and **re-judges** it
against the current rules, asking nothing again. That matters because the rules
get written *after* the hunt shows what a seam drags in: a rule written half an
hour after the search has to reach the candidates the search already paid for.

**Generally:** separate "what cost money" from "what we think about it", and be
able to replay the second over a saved first. Asking the same question twice is
the one thing quota must never buy.

## A question that cost money is written down before its answer is judged

`--from` made a hunt's *answers* replayable; it did nothing about asking the same
question twice, because a second run with the same brief is a different process
with an empty memory. The only guard was the person running it passing
`--variant=1` because they remembered what the last one covered — which lasted
exactly as long as the memory did.

The `searches` table is the fix and the shape is general: **one row per paid
question, keyed by the question and not by what it was asked for.** `_hunt.ts`
now drops any query already in it before spending a unit, so two hunts a month
apart divide the catalogue between them instead of overlapping on it, and
`--variant=all` can walk every phrasing until the day's quota is gone. The row is
written on the answer rather than on the charge: a query billed and then failed
leaves nothing behind, because a question nobody holds the answer to is worth
asking again.

It is merged and never replaced on a restore, for the reason `verdicts` and
`ownership` are — the shape to copy for the next table like it is a single-column
key plus a `checked_at`
([pitfalls.md](pitfalls.md#a-restore-was-read-as-take-what-is-newer-and-it-is-replace-what-is-there)).

**Generally:** if an answer is worth caching, the *question* is worth recording
separately — they expire on different clocks, and only one of them is what the
money bought.

## Nothing is written without `--apply`

The scratch scripts (`_hunt`, `_vet`, `_probe`, `_refusals`) look and print by
default. Writing is a separate explicit flag. That is what makes it possible to
run an expensive step, read the result unhurriedly and decide — rather than
discover the decision already taken.

## A pool that has emptied is a dimension, not a wall

The hunt's questions ran out on 2026-08-24: 3084 of 3084 asked, 308 400 units,
and the next run reported nothing because there was nothing left to ask. That
reads as the end of a seam and is not one. The pool is a product — course × name
× language × **phrasing** × kind — so it has as many dimensions as the product
has factors, and the question is which of them is cheapest to extend. Adding a
course brings 6–8 questions; adding one word to `QUALIFIERS` brings 472, and the
word costs nothing to add.

**Generally:** when something countable is exhausted, write out what defines the
count before concluding it is finished. A limit that is a product of four things
is four different problems, and usually only one of them is expensive.

## What a run spends and what a report counts are one definition

`_hunt.ts` held the brief, the phrasings-into-questions expansion and the
`searches` lookup as private functions, and the only way to learn how much of
the pool was left was to *start a hunt* and read its first line. That is a
question asked of the thing being planned, by the thing being planned, and it
is the shape that produces two counters of one quantity — the failure
[a tenth key](pitfalls.md#a-tenth-key-was-in-env-and-the-crawler-read-nine)
already cost a day of quota to.

`questionBrief`, `questionsFor`, `questionKey` and `unaskedQuestions` now live
in [lib/questions.ts](../../scripts/lib/questions.ts) beside `QUALIFIERS`
itself, so the pool a hunt spends and the pool `_day.ts` reports are the same
lines of code. A phrasing added to the file shows up in the report as questions
to buy, without anybody teaching the report about it.

**Generally:** when a plan is made from a number, the number and the thing it
plans are one definition or they will drift. The tell is a report that has to
reimplement what it reports on — or, worse, one that has to *run* it.

## A day begins with the same five questions, so it is one command

Quota left and the hours left on it; what is queued and what that costs;
whether the release holds a generation this cache does not descend from; how
many search questions are unasked; how many bindings wait on a reader. Every
iteration asked all five, in five different one-liners, and getting any of them
wrong costs the whole day: a hunt against an empty pool spends nothing and
reports nothing — which looks exactly like a hunt that found nothing — and a
`make pull` over a machine that has been hunting deletes the searches silently.

`pnpm tsx scripts/_day.ts --release` answers all five and names the next move.
It opens the database **read-only** on purpose, so it is the one report that can
be run beside a crawl, which is when the answer matters most.

**Generally:** a decision made from the same inputs every time is a command, not
a habit — and the moment it becomes a command, something unattended can make it.

## What ranks a candidate is concentration, not count

The channel side of a hunt returns thousands of channels ranked by how many
courses asked for them, and that ranking puts «ЛЕКЦИИ ДЛЯ СНА» — sixteen
subjects, from electrodynamics to finance — above every university on the list.
It is not a bug in the count: a channel everybody watches really is returned by
every subject, which is precisely what makes the count a popularity signal.

Ranking the same 22 017 candidates by **how many of the asking courses share a
field of knowledge** put Harvard's philosophy department, a Novosibirsk
logician, TLMaths and a big-data professor in the first thirty. Nothing was
filtered and nothing was bought — it is the same list, sorted by a signal that
means what the reader needs it to mean.

**Generally:** a candidate returned by many *unrelated* askers is popular; one
returned by several *related* askers is specialised, and specialisation is what
a catalogue of courses is shopping for. Where a ranking exists, ask what the
ranked-by quantity is a proxy for, and whether the thing you want has a
narrower one.

## A rule change is probed against the whole catalogue

`_probe.ts` shows what an edit to the rules would do to all ~38 000 live
playlists: what binds for the first time, what loses its binding, which courses
stop being empty. A keyword is a guess about thirty thousand titles and cannot be
committed unverified.

Proven on the exam-coaching brands added to `NOT_A_COURSE`: the probe showed a
loss of exactly two bindings, both correct refusals. Without it that would have
been an assumption.

## Filters go in rising order of price

In the hunt: already in the cache (free) → too short or not-a-course (free) →
names no course of this catalogue (free) → **who owns the videos** (1 unit). The
paid filter runs last and only on what is left — 1 unit × 2611 rather than
× 4079.

**Generally:** the order of filters is a budget, not a matter of taste. An
expensive filter placed first pays for what a free one would have removed for
nothing.

## A link that arrives is a sample of a class, and the class is the work

Somebody sends a playlist that is not in the catalogue. Adding it costs one unit
and answers nothing: whatever kept it out is still keeping out everything shaped
like it, and the next link will be the same conversation.

So the link is worked in two halves, and the second one is the deliverable:

1. **Add it.** `pnpm playlist:add <link> --course=<id>` — one unit, and the
   binding is a committed fact in `overrides.yaml`.
2. **Find the class it is a sample of, and close it.** Which gate refused it —
   discovery, the questions, the rule pass, the reader — and what else has the
   same shape.

`scripts/_reachable.ts` exists to make step 2 mechanical, because the gates fail
in ways that look identical from outside and are fixed in different files. On
2026-08-19 the answer for «Полный курс школьной химии» was not the one anybody
predicted: search had returned it a fortnight earlier, 21st of 50, and the hunt
had discarded it because no keyword claimed the title. The class was every
school-level subject, the fix was two lists read off `stage`, and the link
itself was the least of it — 56 further bindings came with the class.

The runbook: [iteration.md](iteration.md#when-somebody-sends-a-link).

## What varies by a field is read off the field, not written out per course

`school-algebra` had its school vocabulary — «школьная алгебра», «алгебра 7
класс», «high school math» — from the day it was added. Its six siblings at
`stage: school-*` had none, and nothing anywhere said they should: the knowledge
lived in whoever typed the first one.

**A property one course has by hand and its siblings lack is a rule that should
have been read off a field.** `stage` was already in `data/courses/*.yaml`, on
every course, validated by the schema — so the school phrasings are generated
from it (`SCHOOL_FORMS` in `lib/rules.ts`) and the school search questions are
chosen by it (`SCHOOL_QUALIFIERS` in `lib/questions.ts`). A school course added
next year arrives with both and nobody has to remember.

The cost of generating is combinations that are not language — «уроки химия»,
«школьная химии» — and they are free: a phrase nothing is titled is a string
that never matches. That trade is worth taking every time it is offered, against
asking a file to know the gender and case of 225 course names.

What generation cannot do is invent a form the language does not derive: the
genitive of «химия» is not «химия» plus letters, so it is written down once per
course and every template then reaches it
([data-traps.md](data-traps.md#russian-inflection-the-tolerance-is-three-letters-after-the-phrase-and-that-is-masculine-nouns-only)).

## A list somebody kept adding to by hand is a rule waiting to be written

Thirteen singular English keywords — «data structure», «computer network»,
«differential equation» — were added by hand on 2026-08-16, because a stored
plural can never find a singular title while the reverse is free
([data-traps.md](data-traps.md#english-plurals-store-the-singular-and-only-when-the-phrase-has-two-words)).
They bought about 70 bindings, and they left the next fourteen to whoever
remembered the trap existed.

On 2026-08-19 the list became `singularOf` in `lib/rules.ts`: every multi-word
English phrase in the index gains its singular, generated, the way `SCHOOL_FORMS`
generates school phrasings off `stage` ([above](#what-varies-by-a-field-is-read-off-the-field-not-written-out-per-course)).
Over a catalogue where the thirteen best cases were already covered by hand it
probes **+9, −0** — small on the day, and the point is that the fourteenth
keyword now arrives with its singular whether or not anybody knows why.

**The shape to look for:** a hand-maintained list whose entries all follow one
derivation from data the repository already holds. It is the same trade as the
school forms — the generator invents some strings nothing is titled, and a
phrase nothing is titled never matches.

**Rejected, and measured before rejecting.** The same rule over *one-word*
keywords probes +63, −2, and reading the gained column is what killed it: three
tolerated letters walk «cells» into a cello recital, «graphs» into GraphQL,
«groups» into «Al Bayan Lectures - Group 1» and «currents» into AC current. The
restriction to multi-word phrases is not caution, it is the measurement — and it
independently reproduced the table `data-traps.md` had already written down from
the hand pass.

## A refusal is a finding, and gets written down

[channel-hunt.md](../channel-hunt.md) keeps the list of **refused** channels with
reasons, and across four hunts that half has been the more useful one: each of
them looks like a hit in a ranked list, and re-checking one costs a unit and a
judgement call. The same in code: `matches` stores the verdict "not a course" as
a decision, so nothing pays for it again on the next run.

## Collect what an expensive step refills for free

Resolving candidates through `playlists.list` also put 3500 playlist descriptions
on disk, out of which the free `data:mine` read 2796 new links — and 4278 more
once their videos had been walked. An expensive step often pays for a free one;
check whether new material has appeared for the cheap seams before calling the
step finished.

## A failed step does not cancel the rest of the day

`make pipeline` does not stop on a failed step: it remembers it, names it at the
end and exits non-zero. The reason is the shape of the order — the expensive
steps in the middle, and the free ones that publish the day's work at the end. To
stop at step six is to throw away five that were already paid for.

**For an agent:** in a long sequence, first finish everything that does not
depend on what failed, and only then report — but **report the failure
explicitly** rather than continuing quietly.

## A row that is upserted needs a column that says when it arrived

Everything the crawl stores is written more than once — a playlist is
re-discovered monthly, a video list is deleted and rewritten on every walk — so
every timestamp in `cache.db` had come to mean *last touched*. Nothing could
answer «what did today find», and the shape of the failure is that nothing looks
broken: `checked_at` is a real date, it moves every night, and a chart drawn
from it is a chart of the crawl re-reading itself.

`found_at` is one nullable column per growing table, written by the insert and
absent from every `ON CONFLICT` clause. Three rules make it mean what it says:

1. **Never in the update clause.** The day the crawl met a row again is not the
   day it found it.
2. **Carried across a delete-and-reinsert.** The video pass drops a playlist's
   whole list before writing the new one; without reading the old stamps back
   first, a refresh of 800 lectures reports 800 discoveries.
3. **Null stays null.** A row from before the column is *unknown*, not "found on
   the day the column was added" — and anything counting by day leaves nulls
   out rather than drawing them as a zero, which would be a claim.

**Generally:** when a table is upserted, "when did this arrive" is a different
question from "when was this last written", and only the second one answers
itself. The column costs one `ALTER TABLE` and is unrecoverable later —
`_found.ts` only exists because `raw_responses` happened to still hold the
receipts.

## What a paid answer still holds, a later question can be asked of

The history above was recoverable at all because every API body is kept with the
time it arrived: the first body that mentions a playlist is the day it was
found, whatever the row now says. That made an eight-day chart possible on the
day the column was added, instead of one that starts empty.

Two details are worth copying, both about **not paying for the reconstruction**.
The keys of `raw_responses` are indexed and the bodies are not: asking only for
`(endpoint, request_key)` is answered out of `idx_raw_key` and never touches the
bodies beside it, which is why the video pass reads 108 000 request keys in
seconds. And `fetched_at` *is* behind the bodies — so the day each row belongs
to is binary-searched by rowid instead, which is exact because the table is only
ever appended to.

**Generally:** a cache kept "so a parser fix costs nothing" answers questions
nobody had when it was written. Before concluding that history is lost, ask what
was written down at the time — and reach for it through an index rather than a
scan.

## A store a schedule writes to is bounded by splitting the row, not by deleting rows

The practice above is why `raw_responses` exists, and it is also how it reached
28.2 GB of a 32 GB cache with a week of disk left
([pitfalls.md](pitfalls.md#the-raw-archive-was-designed-to-grow-and-nothing-was-watching-the-disk)).
Both halves of that are correct at once, which is the interesting part: the
archive was never storing the wrong thing, it was storing two things whose
lifetimes differ by three orders of magnitude in one row.

| | what it is | how long it is worth it |
|---|---|---|
| the ledger | `endpoint`, `request_key`, `fetched_at` — which question was asked, and when | for ever: it is what `_found.ts` rebuilds first sightings out of, and the record of what the quota bought |
| the body | what the answer said | 145 KB a row, and worthless the moment nobody would re-run a parser over it |

Stored together, the permanent half keeps the temporary half alive. So the bound
is not a retention policy over *rows* — deleting rows is what would have cost
the reconstruction — it is **emptying the column that expires and keeping the row
that does not**. `cache:prune` writes `body = NULL` and never a `DELETE`;
`_found.ts` reads request keys out of `idx_raw_key` and bodies only for the one
endpoint that keeps them, so it goes on working over an archive with the
expensive 88% of it gone.

Three things make the split safe, and each is a general move:

- **Take the durable residue out before the window closes.** A body is only
  disposable because everything lasting has left it: `found_at` at insert time,
  linked playlist ids by `data:mine`. The one extraction that a person can
  forget is the one that is a separate command, so it is interlocked —
  `cache:prune` reads `meta.mined_through` and refuses rather than trusting the
  running order.
- **Apply the policy at write time as well as at prune time.** A cleanup that is
  only a cleanup is a cleanup that is due again next week. `saveRaw` strips and
  de-duplicates as it writes, so the prune is maintenance rather than rescue.
- **Free pages, not disk, for the routine case.** SQLite hands emptied pages
  back to itself, so tomorrow's crawl writes into the space yesterday's gave up
  and the file simply stops growing. Rewriting the file is a separate flag for
  the day it is already too big — and on a full disk it is the *only* option,
  because `VACUUM` needs a second copy of what it is shrinking.

**Generally:** before a store goes under a schedule, ask what bounds it, and if
the answer is "how much there is to fetch", look at the row for two facts with
different lifetimes. Costing it is one `GROUP BY` with `sum(length(…))` and one
pass parsing twenty values field by field — which is how 9.1 GB of a duplicated
field and 2.1 GB of derivable URLs were found in a table everyone had only ever
read as an opaque blob.

## A channel takes three files, not one

1. `data/channels.yaml` — the entry, with a comment saying **what it is for**;
2. `data/providers.yaml` — the matching provider, or `resolveProvider` silently
   substitutes `unknown` and the attribution is lost without a single message;
3. `make discover && make refresh && make match && make data`.

The check after editing is one line, and it is not optional:

```bash
pnpm exec tsx -e "import {loadSources} from './scripts/lib/sources.ts'; const s=loadSources(); const ids=new Set(s.providers.map(p=>p.id)); console.log(s.channels.filter(c=>!ids.has(c.providerId)).map(c=>c.id))"
```

**Generally:** where code substitutes a default instead of failing, the failure
will not surface on its own — whoever edits the data writes the check.

## Two questions about a title need two texts

`NOT_A_COURSE` reads the title as written while the keyword pass reads it with
the noise stripped, because `NOISE` removes the very words by which a title
announces it is not a course. On 2026-08-16 the same split answered a second
question.

`DEPARTMENT` drops a clause that is a faculty label — «Computer Science -
Riemann Hypothesis» is a filing prefix, and nine subjects were published under
`programming-intro` because of it. But adding `computer science` to that set on
the cleaned text also deletes CS50 and Princeton COS 126: `NOISE` takes
«Introduction to» out first, and the flagship course's own title *collapses into
the label*. Asked of `rawSegments` instead, the two are distinguishable — and
one more condition, that the label be the **first** clause, keeps «Crash Course:
Computer Science» as well, because a mirror files in front and never behind.

**Generally:** when a normalisation exists to answer one question, any second
question asked of its output has inherited an answer it did not ask for. Check
whether the raw text still distinguishes the cases — and if the rule is about
where a thing sits, say so, rather than about the word alone.

## Ask the expensive question of what is already published, not only of what is new

The ownership probe — `playlistItems.list`, 1 unit, who made the videos — was
written for `_hunt.ts` to filter candidates. Everything bound before it existed
was decided on a title, which is precisely what cannot see a bag of bookmarks.
`data:authors` points the same unit at the live catalogue and found 17 published
collections, among them «Filme» (the films, under film studies) and 752 videos
under one CMU course code.

It also produced the number that justifies the crawl's ordering: **92% of
published bindings own their material, against 5% of search candidates.**

**Generally:** a test written to filter an intake is a test the existing stock
has never been through. When it is cheap and the stock is older than the test,
run it backwards over what is already live — and put the free filters first
(settled by hand, on a vetted channel) so the paid one runs on the remainder:
682 probes rather than 1308.

## Sum the rows; do not infer the whole — and the label is part of the sum

The heading over a run of parts prints **Части одного курса · 78 ч**. Every word
of it was arrived at by asking one question of each piece: *what is this a fact
about?*

The hours are a fact about the rows drawn under the line, so they are printed.
The count of parts is a fact about somebody else's course, taken off the largest
number parsed out of their titles, so a run of `s3, s4` announced four parts
above two rows — it is not printed. A figure summed from what is on screen stays
true when the crawl finds one more part; a figure inferred about the thing the
rows came from is a guess that grows more confident as it grows more wrong.

**The trap is that the label gets audited last, and it carries a claim too.**
The heading first read «Один курс · 78 ч», with an honest number, and was still
wrong: 24% of the 149 runs visibly start at part three, skip a part, or hold one
marked «фрагмент», and the remaining 76% are not *proved* whole either — they
are runs with no hole anybody can see, and a semester that was read and never
filmed leaves nothing to find. The number was measured over the rows; the two
words in front of it were measured over the course, and the reader adds them
together before noticing.

The fix that was **rejected** was two headings, one for the complete-looking
runs and one for the rest. It moves the false claim rather than removing it: the
76% would then be asserting completeness on the strength of us not having
spotted a gap. One modest wording covering every run is what survives — these
rows belong to one course, and together they run this long.

**Generally:** before printing a derived number, say what it is a fact about —
and then ask the same of the words beside it. A caption that outruns its number
is the easier mistake, because it costs nothing to write and reads as
description rather than as a claim. When a distinction cannot be *proved* from
the data, do not encode it in wording either; say the weaker thing once.

Rejected alongside it: putting the lecture count on the same line. Every row
already carries its own «14 лекций», so the group total is a second running sum
the eye has to reconcile against them, and unlike the hours it *is* recoverable
at a glance.

## The rules are the sieve; a reader is the confirmation

Nothing reaches the catalogue on the rule pass's word alone. `lib/rules.ts`
decides from a title and publishes about 13% of the 41 000 candidates; a reader
then judges each of those, and `08-build.ts` publishes only what the reader
confirmed. The verdict lives in the `verdicts` table — `ok`, `wrong-course`
(which republishes under the course the reader named), `not-a-course`, `unsure`
— and **an absent verdict means "not confirmed", never "fine"**.

The first full pass, 2026-08-16, read all 5469 published bindings in 37 batches
of 150: **4148 ok, 1204 not a course, 101 rebound, 16 unsure.** 24% wrong, twice
what a hand-read sample of 120 had estimated.

2026-08-18 read the 2815 bindings a day of crawling had added, in 19 batches:
**2025 ok, 686 not a course, 39 rebound, 65 unsure** — 28% refused, and the
third round in a row to land in the 24–28% band.

2026-08-19 broke the band, and the reason is the interesting part: **2404 ok,
377 not a course, 60 rebound, 31 unsure** of 2872 — **15% refused**, against 24
and 28 before it. The difference is not the reader, it is what was in front of
them. Half that round came from five university channels added the same day
(НМУ, ФОПФ, ВМК МГУ, ФКН ВШЭ), where every playlist is one named lecturer's
semester, and the readers said so unprompted — batch after batch reported an
unusually clean seam and gave the same reason. So **the rate tracks the seam,
not the rules**: a wide search returns exam coaching and chapter-sized
playlists, a faculty channel does not.

The same day then ran the experiment. A second round, an hour later, read the
**415 bindings the day's crawl had added** — the wide-search seam rather than the
faculty one, same brief, same readers: **277 ok, 124 not a course, 12 rebound, 2
unsure — 30% refused.** Two rounds, one day, one reader population, and twice
the refusal rate on the seam that was not a university's own channel.

Which sharpens rather than retires the check below. A batch that comes back 100%
`ok` is still a reason to re-read it — but a *round* that comes back at 15% is a
question about where the material came from, and it now has a measured answer:
**a faculty channel is worth about twice a search result, per binding read.**

**Why a reader rather than more rules.** The three dominant errors are all
legible in the title and none is reachable by a keyword: a *unit* of a course
published as a playlist (99 Khan Academy chemistry units in one batch alone), a
title whose subject is a homonym of another course's («Genesis» → genetics,
«The Greeks» → the Greek *language*, «Learning with Conditional Guarantees» →
learning sciences), and a vendor dump or event archive wearing a subject name.
The complement holds too: a bag of bookmarks is *invisible* in the title, which
is why ownership stays a paid API question ([above](#ask-the-expensive-question-of-what-is-already-published-not-only-of-what-is-new))
and not a reading task.

**Generally:** where a cheap rule has good recall and poor precision, keep it as
the sieve and put the judgement after it — but make the gate say out loud what
silence means, or "not looked at yet" quietly becomes "approved".

## A judgement is about a pairing, and it expires when the pairing moves

A reader was shown «Fluid Mechanics» filed under transport phenomena and said
`ok`. That is not an opinion about the playlist; it is an answer to one
question. Add a fluid mechanics course, let `data:match --force` move the
binding, and the old yes silently becomes a confirmation of a pairing nobody
ever saw — **precisely on the rows a rule change touched, which are the ones
worth looking at.**

So `verdicts` carries `course_id`, the binding that was judged, and
`resolveCourses` treats a verdict stamped with a different course as no verdict:
back out of the catalogue, back into the queue `_review.ts export` reads. The 18
courses added on 2026-08-17 sent 393 bindings back through that door — most of
them new, the rest drifted — and the round came back **282 ok, 106 not a course,
3 rebound, 2 unsure**. 27% refused, in line with the 24% of the first pass, and
the refusals are the shape the new courses attract: GATE and ICAI exam-prep
batches wearing an engineering or accounting subject name, and semesters of
three to five uploaded videos.

**Generally:** when an expensive answer is stored, store *what was asked*
alongside it. An answer keyed only by its subject outlives the question, and the
failure is invisible — the row still says `ok`.

## An answer that cost a unit does not live in a row the next pass rewrites

`14-authors.ts` spends one unit deciding that a playlist is somebody's bookmarks
and writes the refusal into `matches`. Every refusal in `matches` is deliberately
reversible, and `data:match --force` re-reads all of them — so a keyword change
republishes collections that were each paid for, and nothing in either step
knows the other happened.

The fix is not to make the refusal sticky. It is that **the row is the wrong
place**: the evidence is in `ownership`, it does not expire, and `08-build.ts`
now reads `kind = 'collection'` directly and refuses there. The two steps stop
being ordered, `--force` becomes free of consequences again, and the unit is
never re-bought. The same move fixed the mirrors: `kind = 'mirror'` is read in
the build to file the playlist under whoever *made* the videos, instead of an
`overrides.channels` entry per playlist that somebody has to notice and write —
and an override keyed by channel could not have expressed it anyway, since the
same re-uploader also posts material of its own.

**Generally:** a derived judgement belongs in the table that holds its evidence,
and the consumer reads it. Copying it into a mutable working row makes the
answer depend on the order two steps ran in, which is the kind of bug that only
shows up months later as a number that drifted.

## A missing course is counted before it is added

The 2026-08-16 reading kept answering `ok` with a shrug: «Fluid Mechanics» under
transport phenomena, «Аналитическая геометрия» under linear algebra,
«Гомологическая алгебра» under category theory. Those are not matching mistakes
— they are the catalogue being asked for a course it does not have and answering
with the nearest one.

A hole is easy to feel and easy to imagine, so `_gaps.ts` counts it. Each
candidate gets three numbers: **waiting** (playlists naming it that nothing
holds), **taken** (playlists already published under some other course, listed
by which) and **refused** (ones a reader has already thrown out, never added
in). `taken` concentrated in one course is the nearest-fit answer at scale and
the strongest case there is — `fluid-mechanics` was 50 waiting and 17 taken, all
17 from `transport-phenomena`.

Two readings that saved courses from being added on volume alone:

- **`waiting` is not evidence if the material is not coursework.** `cloud-computing`
  showed 53 and was Kubernetes tutorials and CKA exam prep; `web-development`
  showed 40 and was bootcamps. Both refused. The phrase names an industry skill,
  not a curriculum subject, and the reader would have thrown the lot out.
- **A semester is not a subject.** «Physics II» had 32 waiting and two readers
  flagging it independently, and was still refused: what Physics II covers
  depends on the university, and this catalogue's unit is the subject.

**Generally:** before adding a category to a taxonomy, measure what would move
into it and what it would take from its neighbours. Adding on the strength of a
felt gap is how a taxonomy grows entries nothing ever lands in.

## A batch handed to a reader is checked before it is trusted

Every verdict file is validated against its batch before import: same count,
same ids, no duplicates, and a suggested course that is actually a course. The
check earns its keep immediately — one agent's prose reported 151 verdicts for a
150-row batch while the file it wrote was correct, and another proposed a course
id the catalogue does not have. Both would have been silent corruption.

`_review.ts import` turns an unknown course id into `not-a-course` rather than
storing it: a binding to a course that does not exist is not a suggestion, it is
a dangling reference.

**Generally:** a reader that returns structured data is a source like any other.
Reconcile it against what you sent, and never let a free-text field become a key
without checking it resolves.

## A third party is asked what it can do, on a page built to ask it

The speed control needed to know two things about the YouTube embed, and
neither is in its documentation in a form worth believing: which rates it
accepts, and what it does with one it does not. Twenty lines of `postMessage`
in a throwaway page under `public/` answered both in five minutes —
`availablePlaybackRates` is `[0.25 … 2]`, and `setPlaybackRate(3)` **is not
refused**: the player answers with a frame reporting 2. A control built on the
assumption that asking for 3× fails loudly would have shipped a button that
quietly does something else.

The probe is worth more than reading about the API because it also settles the
shape of the answers — which event carries the rate, whether it repeats — and
those are what the code has to be written against. It is deleted before the
commit; what it found goes into the comments, and the list it read goes into
the code as the source of the buttons rather than as a constant.

**Generally:** when a third party's limit decides what an interface may offer,
measure the limit before drawing the interface, and then let the interface be
built from what the thing reports rather than from what was measured. A tool
that silently rounds is worse than one that errors, and only a probe tells the
two apart.

**And measure the stream, not only the answers.** The probe above asked what the
player *can* do and got a straight reply. What it never asked was what the
player *keeps saying* — and the answer, found a day too late, is that its frames
are partial updates: `duration` is absent from every periodic one, so a rule
comparing it against `currentTime` was reading `n / undefined` for the whole
second half of every lecture
([pitfalls](pitfalls.md#a-field-was-read-off-whichever-frame-happened-to-arrive)).
A running tally of which keys each frame carries is ten lines and settles it.

## A «характеристика · значение» list is a shape that was never chosen

The metadata sheet in the player was eight of them in a column: лекций 26,
длительность 3.7 ч, тип «Разная длина», просмотры 770,1 тыс. Nobody designed
that — it is what a `Record<label, value>` looks like when it is printed in the
order it was declared, and the reader pays for it by scanning eight lines to
find the one number they opened the sheet for.

The fix was not to restyle the lines but to ask, of each one, **what kind of
fact it is**: a count, a category, or a number that means nothing without a
comparison. Three shapes, three components, in
[design-system.md](../design-system.md#three-shapes-for-a-fact).

**Generally:** when a block reads as technical, look at whether its shape was
decided or inherited from the data structure behind it. Facts of different kinds
laid out identically is the usual reason a screen feels like a database dump,
and no amount of typography fixes it — the layout has to stop treating a word
and a view count as the same thing.

## Take the keyboard back, and hand every key back with it

A cross-origin iframe that has been clicked owns the keyboard: the page it sits
in receives no `keydown` at all, so the speed control worked until the reader
touched the video and then stopped, with nothing in the console to show for it.
The fix is two halves, and one half alone is worse than neither. Focus is
returned to the dialog the moment it crosses into the frame — and because that
takes YouTube's own shortcuts away with it, every one of them is given back
through the command channel: pause, ∓5 and ∓10 seconds, fullscreen, speed.

The same move then makes the app's own shortcuts dangerous, because they now
always arrive: `m` swaps map and columns and sits one key from the `k` and `l`
the player answers. So a layer that owns the keyboard says so (`keyboardHeld`),
and the global letters stand down while it is up.

**Generally:** when something on the page can take an input channel away from
you, taking it back is a three-part job — take it, replace everything it was
answering, and re-check what your own handlers now receive that they never used
to. A partial version of this is a regression wearing a feature's clothes.

## A colour named against one surface is wrong on every other surface

Three separate complaints about the front-page card — invisible tile borders, an
ugly hover, captions that could not be read — were one bug. `border-line`,
`--c-surface-2` and `--c-ink-faint` are all measured against `--c-surface`, and
that card is a plate cut from the land, floating over the sea. Each token was
correct where it was chosen and wrong where the component actually stood.

The fix is not a fourth token but a **mix**: `.inlay`, `.inlay-hover` and
`.ink-soft` are shares of `--c-ink`, so they follow whatever palette is in force
— including the map's, which restates the inks for the light theme without
telling anybody. See
[design-system.md](../design-system.md#derived-where-a-named-colour-cannot-follow).

**Generally:** before reaching for a palette name, ask what this element will be
standing on — one surface, or several. A component that travels takes a derived
colour; a component that lives in one place may name one. And when a reader
reports two or three ugly things in the same corner of the screen, look for the
single assumption underneath before fixing them one at a time.

## A pointer answers with what is drawn; only a selection draws something new

The course panel names neighbours from wherever they are filed, and hovering one
lifts its card in the columns. Under a field filter «Открывает путь к» almost
never has a card to lift — what a course opens is usually somebody else's
subject — so the echo lands on nothing.

The first answer made the **echo the canvas's claim**: whatever the panel
pointed at got a seat for as long as it was pointed at. It fixed every list in
the panel at the joint rather than one at a time, which is why it was taken over
the narrow fix — and it was withdrawn, because a pointer crossing eight names
then inserted and removed eight cards, shuffled the column under each of them
and stuttered 60–115 ms a time
([pitfalls.md](pitfalls.md#a-pointer-was-given-the-power-to-lay-the-page-out)).
What stands now is the honest limit: a name whose card is not on the canvas
lights nothing, and the click that selects it brings the course in with the
whole chain behind it, in one move.

**Generally:** «fix it at the joint, for every sender at once» is still the right
instinct — but what the receiving view owes a pointer is *paint*, and layout is
the selection's to spend. A fix at the joint that turns out to be a layout
change is the wrong fix in the right place.

The signal still carries both ends. `echo` is `{ id, from }` rather than an
id, because a name in a panel *is* one end of a relation and the panel it stands
in is the other — with both, pointing can be answered with the edge itself and
not only with the card lighting up, which is what «наведи и проведи связь» asked
for. A signal that carries only what the sender was looking at can answer «which
one»; one that carries the relation can answer «why».

That is also why the edge is skipped outright when either end is off the canvas
rather than left to the router to drop after it has measured: a check the caller
can make from a set it already holds costs nothing, and the same answer arrived
at by measuring costs a pass over every card on screen, on every name the
pointer crosses.

The same reading settled the forward curves, which went at the same time. They
could only ever be drawn to the descendants the filter happened to keep, while
the prerequisites behind a course are borrowed in whole — so one half of the
picture was complete and the other half looked it. Now the relation is drawn
when the course is opened, from the end where it is a prerequisite.

**Generally:** when one view signals another, ask what the *receiving* view owes
everything that points into it, not whether this particular sender has its cards
— fixed at the joint, one class of list stops needing its own version. And a
drawing that can only cover what survived a filter is worse than none: it
answers with a subset and does not say that it is one.

## Measurement is keyed to the layout, not to what is drawn

`ChainLinks` walks every card on the canvas for its offsets and then routes the
curves through what it found. Both halves used to run together, on any change of
`links` — and `links` changes on a *pointer*, because a name in the panel draws
its edge while it is pointed at. So hovering a name re-read the position of 225
cards that had not moved a pixel: an 80–96 ms task for a curve that arithmetic
over the previous measurement would have produced.

Now the geometry is state of its own, re-read when the columns may have moved —
the arrangement, a resize of the scroller, a resize of the window — and drawing
a different set of curves over the same cards is a `useMemo` over a map already
in hand. The revision it is keyed to is the same string the shuffle animates on
(`arrangement` in `ColumnsView`): everything on the canvas, in the order it
stands in, which is the definition of "the layout may have changed" and was
already being computed. Counting columns and cards, which is what it used to be,
misses a card that merely changed places — harmless only while every change of
what is drawn re-measured anyway.

**Generally:** when a step reads the world and a step decides what to show, they
answer to different events; keying both to the noisier one pays the price of the
expensive half at the rate of the cheap one. And when a cache like this is
introduced, the key has to be tightened at the same time — the sloppy key was
being covered by the very re-measuring that is going away.

## A derived number carries the rule that produced it, at every place it is printed

«Примерная длительность курса в часах» was a caption that named the number and
said nothing about it. The number is a **median** over the recordings of a
course, and a reader who assumes a sum — the obvious assumption, since a course
is a list of playlists — reads «≈33 ч» as a tenth of what they think it is. Same
for «осталось ≈43 ч»: it drops the courses marked done and counts the one in
hand whole, so it can sit unmoved for a fortnight above a bar that is visibly
filling.

The fix is not one better caption. Each figure gets **one** sentence stating the
rule, kept in `ui.legend.*`, and that same key is attached everywhere the figure
appears — the chip on the panel, the path line, the profile. Two facts never
share a key, however alike the words: «осталось» over a path is the catalogue's
estimate for what is unticked, «осталось» over a recording is its unwatched
seconds, and one sentence covering both would be false in one of the two places.

Three things fell out of it that are the general part:

- **The seam is where the shapes already differ.** `Chip` renders a link, a
  button or a `span`, and only the `span` — a label, which answers nothing when
  pressed — takes the new tap-to-explain. Sorting by "does this element already
  own its press" is what keeps the bubble from stealing one.
- **Hover-only is desktop-only.** `Tooltip` refused touch outright, so every
  sentence in the product was unreadable on a phone; the `tap` prop opens the
  same bubble on a tap and the next touch elsewhere closes it. Before adding one
  more `title=` or hint, check the reader can reach it on the device they are on.
- **Where hover cannot reach, say it in the open.** A goal card in the profile
  is one press with an overlay across the whole card — nothing under it can be
  hovered. Wrapping the line in a tooltip there would have been dead markup, so
  the rule went into the visible line under the section heading instead.

Rejected: explaining it once in a legend popover and leaving the figures bare.
The legend is three screens away by the time the question comes up, and the
question comes up *at the number*.

**Generally:** a figure computed by a rule the reader cannot re-derive is
incomplete until the rule travels with it. Write the sentence once, key it to
the fact rather than to the screen, and attach it at every site — then check the
site can actually show it.

## A layout rule belongs to the container, not to every card in it

Two cards side by side in «Открывает путь к» were different heights: the one
with a two-line title was sixteen pixels taller than its neighbour, and the row
read as a table someone had knocked out of line.

The obvious fix is `h-full` on the card. It is also the fix that has to be
remembered again at the next card, and the next list — and the reason it was
needed at all is invisible from the card: the grid *does* stretch its cells,
but a semantic list is `ul > li > a`, and the `li` swallows the stretch. Only
the container knows there is a wrapper in the way.

So the rule went into the container: `.card-grid` in `index.css`, which makes
every `li` a stretch box that hands the row's height down to whatever it holds
([design-system.md](../design-system.md#a-row-of-cards-is-one-height)). Nothing
in `CourseLinkCard` changed, and the three lists on the panel — prerequisites,
what a course opens, the weak ties — were fixed by one word each.

Rejected: `.card-grid > * { display: grid }`, which would have covered a `div`
wrapper too. Most grids in this codebase hold their cards *directly*, and that
rule turns a card's own block or flex layout into a grid — it survives today
only because Tailwind's utility layer wins on source order, which is a rule
holding by accident. Wrappers are `li` here, so `li` is what the selector says.

**Generally:** when a fix reads as "and remember to do this at every call
site", it is in the wrong file. Ask which element actually knows the reason —
usually the container — and put it there once.

## A live third-party frame may be restyled, never moved

The player dialog now has two shapes — a sheet about a recording and a screen it
is watched on — and the obvious way to build the second is a second layout. It
is also the one way that cannot work: **an iframe reloads when it is moved in
the DOM**, and a reloaded YouTube embed starts the lecture again from the top.
React moves a node whenever its position in the tree changes, so a `? :` around
the whole body, a portal into another container, or one wrapper `div` added on
one branch and not the other are each enough to throw away the reader's hour.

So the two shapes are **one tree wearing different classes**. The frame's
ancestors are the same elements in the same order in both; what differs is
`className`, and everything that genuinely moves between the columns — the
lecture list, the progress line — is markup with no video in it. The test is
one line and worth running after any layout change around a player: mark the
node, switch, and ask whether the mark survived.

```js
document.querySelector('iframe').dataset.mark = 'keepme'; // then switch, then:
document.querySelector('iframe').dataset.mark ?? 'REMOUNTED';
```

Two things fell out of it that generalise past this dialog:

- **A class list that flips between layouts is a place to read Tailwind's
  output order, not just its names.** `shrink-0` and `lg:flex-1` on the same
  element look like the media query wins; `flex-shrink` is a later property
  group than `flex`, so the base class does. Where two utilities in one list
  can contradict each other, build the whole string with a ternary and let only
  one of them exist.
- **A frame that has been replaced can still speak.** The embed posts about four
  frames a second, and the last one from the outgoing player arrives *after* the
  new one has been asked for — so the screen named the lecture that had just
  been left, under a picture already playing the next. `event.source` against
  `iframe.current?.contentWindow` sorts them, and dropping a legitimate frame on
  the way costs nothing at four a second.

**Generally:** anything on the page that holds live state the app cannot rebuild
— a playing frame, a media element, a canvas with a context — is not markup to
be re-arranged. Decide what its container is once, and let the layout change
around it.

## A feature that might be switched off is a flag and a tag, in one file

Five gamification mechanics went into the player at once — stages inside a
recording, the audience curve, the day's numbers, the finished-recording card,
the plan in weeks. Between them they touch a schema field, a build step, two
screens, five components and twenty dictionary keys, and the brief was that any
one of them could be turned off later without an excavation.

The shape that answers it is **one module that owns the mechanic end to end**.
`src/lib/gamification.ts` holds the `GAME` flags, every pure function behind
them and every hook they need; `src/components/game/` holds one component per
mechanic; each component's default export checks its own flag and returns
`null` before any hook runs, so a call site needs no condition of its own. And
every site — component, call site, schema field, build line, test — carries a
`[game:<key>]` tag, which makes the whole of one mechanic a single grep:

```bash
grep -rn "game:audience" src scripts shared tests docs
```

Two details that are load-bearing. The flag check has to be in a **wrapper**
around the component rather than inside it, or the early return sits above
hooks and React refuses it. And the module has to be the *only* new import a
screen takes: PlaylistModal gained five imports and thirty lines, and none of
the arithmetic — what a stage is, where the reader stands against the crowd,
how many weeks are left — is written there, so switching a flag cannot leave a
half-computed value behind.

**Generally:** when a batch of related features lands in code that other
sessions are also editing, the unit to protect is *reversibility*. One owner
module, one flag each, one grep-able tag, and no logic at the call sites — then
"take it out again" is a word and a deletion of files nobody else touched.

**It was collected on.** Stages inside a recording came out again later and were
replaced by the week plan — the same rows, dealt into the reader's own calendar
instead of into three-hour blocks. The whole swap was one flag renamed
(`milestones` → `schedule`), one component file replaced, two call sites, and
four dictionary keys; `grep -rn "game:milestones"` listed every site to visit
before anything was touched, and nothing outside `gamification.ts`,
`components/game/` and the two call sites had to be read at all. The one file
that was not on the grep's list was a shared helper the new mechanic needed —
which is the honest limit of the pattern: a flag isolates a *feature*, not the
utilities it grows on the way out.

## A key assembled at the call site is a key `check:i18n` calls dead

`t(source === 'goal' ? 'ui.game.planGoal' : 'ui.game.planPace', params)` reads
perfectly and is invisible to the checker, which matches `\bt\(\s*'…'` — so the
four keys behind it were reported as orphans, which is the report that gets
somebody to delete them six months later. Writing both branches out
(`fromGoal ? t('ui.game.planGoal', params) : t('ui.game.planPace', params)`)
costs one line and puts them back under the gate.

**Generally:** the dictionary gate reads the source as text, so any key the
code *computes* is a key it cannot see. Template keys are the one exception it
handles (`t(\`course.${id}.title\`)` becomes a wildcard) — everything else has
to appear as a literal directly inside the call.

## A strip that narrates the current row is a second copy of it

The watching screen said the lecture in the frame twice. Under the picture stood
«Лекция 11 из 25», the title, a bar reading «6:13 / 11:40», arrows to the
lecture before and after and a button marking this one off; a centimetre to the
right the queue had that same lecture as a lit row, filled to the same playhead,
carrying the same two figures, opening on a click and ticking off with the
checkbox at its end. Every line of the strip was a restatement and every control
on it a second door to what the row already answered.

The strip went, and the queue kept the job whole. What settles it is not taste
but a question asked of each line: **what does this say that the row cannot?**
The honest answers were two — the title was truncated in the row, and the strip
sat under the picture where the eye already is. The first is a `line-clamp-2` on
the playing row; the second is not worth a panel.

The move has a cost that has to be paid deliberately, and it is the general
part. **A fact moved to a new home inherits that home's data source, and the new
source may have less right to speak than the old one.** The strip read the
position out of the player's own frames; the row read it out of the profile,
which is *allowed to be silent* — «Место остановки» switches the stored position
off, a ticked lecture keeps none, and anything under the fifteen-second resume
floor is not a place worth returning to. Three deliberate silences, all correct
about a lecture somebody left, all wrong about the one playing. So the live
figure is passed down to the row it belongs to and the stored mark is left to
every other row, which is one prop and the difference between a queue that
follows the player and one that shrugs three times a session.

Rejected: keeping the strip and quieting it — smaller type, no bar. It answers
«перетягивает внимание» and not «избыточность», and a muted second copy still
has to be kept in step with the first.

**Generally:** before adding a panel that narrates the selected item of a list
on the same screen, go line by line and ask what it says the row cannot. What
survives usually belongs *in the row*; what does not is state kept in two places
and two sets of controls that must agree. And when the panel goes, check what
its numbers were read from — the row's usual source is often the profile, and a
profile is entitled to silences an on-screen reading is not.

## A rule written to paint something is usually an act waiting to be offered

`VIDEO_DONE_FRACTION` had been in the player for a year with one consumer: past
it, a checkbox turned green. But the threshold is not the end of a lecture — the
last minutes are credits and a Q&A — so the rule fires at exactly the moment the
reader has a question the interface was not answering. *What now?* The answer
was in the queue all along, as a row to find among a hundred while a lecture ran
on; making it a press cost one derived boolean and one capsule, because the
state was already computed.

Three things make it an offer rather than another control:

- **It expires.** It is drawn only while the state that justifies it holds — the
  lecture behind you, a row after it — so it is never a permanent second door to
  something the list already does. That is what separates it from the strip
  above, which was taken down for being exactly that.
- **It is the same call as the automation.** The player already walked to the
  next lecture by itself where the embed had no rail to autoplay along. A button
  that did its own version of "move on" would be two answers to one question,
  and they drift: one of them marks the lecture off, the other forgets to. So
  `advance()` is one function with two callers.
- **The state it reads is the durable one.** "Behind you" is the tick in the
  profile, not the player's own fraction — which makes the threshold, the
  player's `ENDED`, a tick by hand and a lecture finished last week one case,
  and the offer survives the dialog being closed and opened again.

Rejected on the way: drawing it over the picture, where YouTube's chrome lives
and where the whole strip exists precisely to avoid landing; and offering the
next *unwatched* lecture rather than the next row, which is a different act from
the one the queue and the autoplay both perform.

A second reader also **moves the rule**, and that is part of the price. 90% was
chosen when it only had to decide when a bar may complete, where being early is
generous; the same number offering the next lecture is telling somebody to leave
while a long lecture still has ten minutes of teaching in it. It went to 95%
with the offer, and the constant's comment now says both jobs, so the next
person to move it knows what else they are moving.

**Generally:** when a rule is written so that something can be *painted*, ask
what the reader does next once it is true. If the answer is a press they would
have to go and find, the rule is also the trigger for offering it — where the
state was noticed, for as long as it holds, and through whatever function
already performs that act elsewhere.

## Which horizon a number belongs to is fixed by the question, not by the data

The day's goal existed, was chosen as the unit somebody acts in, and was printed
in exactly one place — the player. The front page, which is where the decision
"anything at all tonight" actually gets made, carried the week and nothing else.
Every screen had been settled on its own merits, and the answer to "should the
goal go here too" was being argued from scratch each time, with the same
evidence: the data is in the profile, so it *could* go anywhere.

The rule that settles it in advance is the reader's question. Three of them, and
a number answers exactly one:

| Horizon | The question | Where it may stand |
|---|---|---|
| **the day** | what do I do now | where there is a press that answers it — the front page's card, the course panel's continue block, the recording's sheet, the player between lectures |
| **the week** | how is it going | where looking back is the point — the profile; on the card as standing, never as an ask |
| **the object** — a recording, a course, a field, a path | how far into *this* am I | inside that object and nowhere else |

Four rules fall out of it, and each one deletes an argument that used to be had
per screen:

- **One ask per screen.** A second horizon may be on it as context — the week's
  bar under the day's line is what makes twenty minutes look worth doing — but
  two things asking at once is a screen that has stopped asking anything.
- **Nothing is offered to somebody who did not ask for it.** A goal is the one
  chosen number in the product; with none set, the same slot carries the report
  («Сегодня — 2 лекции, 1,5 часа») or nothing. An *invitation* is allowed only
  where the habit it would describe is already in the log.
- **An object's number never becomes a target,** but it may be divided by the
  reader's own pace: «осталось ≈37 ч · ≈2 месяца», with the sentence saying
  whose pace that is (`horizonFor`, `Forecast`).
- **A goal stops asking once it is met at its own grain.** «45 минут, 5 дней» is
  a week with two days off in it; a sixth day asked for is a target nobody set.

What the rule cost when it was applied: one line added to the front page, one
tile taken off it (the week's hours, which the bar beside it already said in
full), and two screens that cannot disagree because they render the same
component. What it saved is the next screen — the field card and the course
panel got the same question asked of them and the answer was **no**, in a
minute, with a reason that will still be there next time.

**Generally:** when the same kind of number keeps turning up in new places, do
not decide the places one at a time. Name the question each grain of it answers,
and the placement becomes a lookup rather than a debate — including the "no",
which is the half that never gets written down otherwise.

## A printed pair shares a unit, chosen by the larger half

«Сегодня — 2,5 из 45 минут» is what a long afternoon against a short goal came
out as: `span()` picked a unit per value, and each value picked correctly. The
sentence exists so two numbers can be compared, and it was handing the reader a
conversion to do first.

The fix is one optional argument — `span(seconds, scale)`, where `scale` is the
larger of the pair — rather than a rule at the call site, because there were
already two call sites and the third would have got it wrong again. The bar for
the week had solved the same problem years earlier by writing both halves in
hours whatever their size; this is that decision made available to everything
that prints a pair.

**Generally:** a formatter that is right about one value can still be wrong
about two. Where values are printed to be compared, the unit belongs to the
pair, and the cheapest place to hold that is the formatter's own signature.

## An event is taken where the state settles, not where the button is

Wiring analytics by putting a `track()` next to every control is a rule that has
to be remembered thirty times, and it is wrong on the thirty-first — the control
somebody adds next month, and the two changes no control makes at all (a filter
panel reset, the language filter re-seeding itself when another course opens).

Everything on this site already passes through four places, so that is where the
counting went: `useDocumentMeta` for a page view, since it is the one function
that knows the canonical path of every screen there is *and every screen there
will be*; the profile store for every progress write; `useSearchResults` for
every search, since both screens search through it; and one document-level click
listener for every link that leaves the site.

For the store the mechanism is `reporting()` in `src/lib/analytics.ts` — it
wraps an object of actions and asks a table what happened, with the state from
**both sides** of the call. That second half is what makes the table describe
*outcomes*: `cycleCourseStatus` takes an id and no status, and which of the
three it landed on is only knowable afterwards. The same shape covers the twelve
playlist filters as a diff of the panel's state.

**Generally:** count where the state settles. A chokepoint that already has to
be correct for another reason — the canonical URL, the persisted profile — is a
chokepoint that cannot silently stop being called.

## A collector that stores everything and reports nothing is the expensive kind of wrong

GA4 accepts any parameter on any event, keeps it, and then offers **none of
them** in a report unless a custom dimension was registered for that exact name
beforehand. Events arrive, totals go up, and the breakdown the event was added
for is not in the menu — found a month later, when that month is unrecoverable.

So the list of events and parameters lives in `shared/analytics.ts`, read by two
sides: `scripts/ga4-setup.ts` provisions the property from it, and `track()`
warns in development about any event or parameter that is not in it. The rule is
one line — **an event is added to the registry first** — and the check is where
somebody is actually watching.

**Generally:** where a system silently accepts input it will not give back, the
schema has to be declared to it in advance, and the declaration has to be the
same artefact the code is written against. Two lists that must agree, and no
check that they do, is one list that is wrong.

## A view a static host cannot serve a file for is not a page

Found on 2026-08-18, auditing the site for search engines.

A field of knowledge was `/courses?domain=math`. Every screen of the app can be
reached that way and the app names each of them correctly once it has booted, so
nothing looked wrong. What was wrong is invisible from inside the app: Pages
serves one file per **path**, so all thirty-nine fields were `courses.html` —
the same bytes, the same title, the same list of all 225 courses — and thirty-
nine entries in the sitemap pointed at it. A crawler that indexes what it is
served had thirty-nine copies of one page.

The fix is not a canonical link and not a better title. It is that **a view
worth indexing has to have a path of its own**, because a path is the unit a
static host can answer differently. `/fields/<id>` is a route, a prerendered
file and a sitemap entry; `?domain=` keeps working and canonicalises onto it.

The seam that made it cheap: one function decides the address from the filter
(`writeDomains` in `src/lib/url.ts`) and one reads it back (`columnsHref`), so
no screen knows there are two shapes. `params.search` still hands everything
downstream `domain=…` whichever shape the address is in, which is why the change
touched no screen except for the canonical link it declares.

**Generally:** before adding a query parameter that selects *what the page is
about* rather than how it is sorted, ask what file a static host would serve for
it. If the answer is "the same one as for everything else", it is not a page
yet, and no amount of head-rewriting after boot will make search treat it as
one.

A second rule came out of the same change. When a screen has to default
something the address did not say, **derive it during the render, do not correct
it afterwards**. The first attempt set the course's own fields in a `useEffect`
with `navigate(..., { replace: true })`, which is correct and looks fine in a
test — and on a real machine draws all 225 cards, paints them, and rebuilds the
screen into six. The user saw the lurch immediately. Deriving it in
`useCatalogParams` costs one `useMemo`, renders right the first time, and leaves
the URL clean, which the canonical link wanted anyway.

**Rejected, with reasons:**

- *Leave `?domain=` and drop the thirty-nine URLs from the sitemap.* One line,
  and it does remove the duplicate signal — but it also gives up thirty-nine
  landing pages for the shape of question people actually type («курсы по
  математике»), whose titles and descriptions were already written in
  `data/i18n/*.json`. Cheaper than the fix and worth less than nothing.
- *Serve the trailing-slash form as a small redirect stub.* `/courses/x/` was a
  404, and a stub is 600 bytes against a whole page copied. Rejected because
  which of `courses.html` and `courses/index.html` a static host prefers for the
  bare `/courses` is not documented anywhere we control — if it prefers the
  directory, the stub is the file *both* addresses resolve to and the page
  redirects to itself. The full copy cannot fail that way, carries the canonical
  link naming the slashless address, and costs 2 MB against a 35 MB `dist`.
- *Promote the course panel's `<h2>` to the page's `<h1>`.* It is the visible
  title of the open course, so it reads like the right heading. But `CoursePanel`
  is mounted up to three times in `CoursesScreen` — desktop panel, mobile sheet,
  list — and only the breakpoint decides which is showing, so the promotion
  risks a page with three `<h1>`s. One `sr-only` heading in the screen itself is
  always exactly one, in every state.

## An invariant that lives inside an expression cannot be checked, and fails quietly

Every hour this product prints came out of one line inside a React hook:

```ts
Math.max(0, Math.min(playing.sec - start.sec, ((now - start.at) / 1000) * peak.current))
```

It was right. It had been right for months. But the question «do the day's
hours count the lecture or the evening?» could only be answered by reading that
line and reasoning about it, which is exactly what the neighbouring paragraph of
[interface.md](../interface.md#progress-down-to-the-lecture) had failed to do:
the documentation said «capped by how long that took» and dropped the `* rate`,
so the prose described a product that credits a reader watching at 2× with half
of what they watched. Nobody could have caught that, because **nothing fails
when this breaks.** Tighten the ceiling by an honest-looking mistake and the
hours simply come out smaller, on a screen nobody can hold a stopwatch to.

The fix is not a comment. It is a name, a signature and a test:
`watchedBetween(travelled, elapsed, rate)` in `lib/youtube.ts`, six cases in
`tests/watched.test.ts` — one at 1×, one at 2× stated at the scale it is
printed at («half an evening, a whole hour»), one at 0.5×, a seek, a rewind, a
pause. The behaviour did not change by a single second.

**Generally:** when a rule the whole product rests on is spelled as an
expression at its one call site, three things are true at once — it cannot be
tested, it cannot be linked to from the documentation that explains it, and its
failure mode is a number that is merely *wrong* rather than absent. Give it a
name and a test the day you notice, even when it is correct. The test's job is
not to find today's bug; it is to make tomorrow's tightening fail out loud.

The corollary is about the docs beside it: **prose that paraphrases arithmetic
goes stale in the direction nobody checks.** If a sentence in `docs/` restates a
formula, it should name the function, so the next reader can go and see whether
the sentence is still true.

## Two clocks over one evening, and neither converts to the other

The pomodoro counts the wall — twenty-five minutes is twenty-five minutes of
somebody's evening — and the profile counts the lecture, so a session at 2×
comes to fifty minutes of studying. The temptation is to pick one, and both
attempts are wrong: measured in wall clock, a course's bar would have its two
ends in different units («0,1 из 3,4 ч», where the 3,4 is the sum of the
lectures and the 0,1 is the reader's sofa); measured in lecture time, a
pomodoro would run twelve minutes for somebody at 2× and be a timer that lies.

So both stand, neither is converted into the other, and the documentation says
out loud that they are different clocks answering different questions.

**Generally:** when two numbers on one screen measure the same afternoon and
disagree, check whether they are answering the same question before reconciling
them. A unit is fixed by **what the number will be compared against**, not by
what it was measured with — and two numbers with different comparisons are two
facts, not an inconsistency to fix.

## A wall-clock feature is tested by shrinking its unit, once, in one place

A pomodoro's shortest honest setting is fifteen minutes, and the cycle worth
watching is session → rest → chime → next session — an hour of sitting there to
see it once. `const MINUTE = 60_000` became `1_000` for one pass, which made the
whole cycle forty seconds, and went back before the commit.

That works because the constant is **one named thing that every deadline is
multiplied by**. The version of this that goes wrong is a feature where the unit
is spelled `* 60 * 1000` at four call sites: then the test patch is four edits,
three of them get reverted and the fourth ships.

**Generally:** a feature whose behaviour is spread over minutes or hours needs a
single constant standing for its unit — not for tidiness, but because that
constant is the only affordance that makes the feature observable in one sitting.
Write it before the feature is long enough to need it.

## A shared block with holes punched in it for one view belongs to one view

The player dialog has two shapes — the sheet a recording is read about on, and
the screen it is watched on — and the fact sheet under them was written once and
drawn on both. It could not simply be drawn on both, though: three things inside
it had a better home on the watching shape, so the block carried three
`{watching ? null : …}` holes — the progress bar (which stands over the queue
there), the day line (same), and the part navigation for a series (same). A
fourth conditional above it drew the «О ЗАПИСИ» heading that announced the sheet
had followed the queue down.

Four conditionals in one block is the block saying it is not shared. The sheet
went into the branch that reads it, the three holes and the heading went with
it, and each shape now owns its own column outright. The diff is mostly
indentation; what it removed is the standing obligation to check, for every line
added to the sheet from then on, which of the two shapes it was true of.

The evidence that the move is right — and the part worth reusing — is **what the
holes were for.** Each one existed because the fact had already been given a
better place on the other shape. That is not a variation on a shared block; it
is two blocks that were sharing a file. A heading whose job is to say "there is
more below this list" is the same admission one line further on.

Rejected: keeping the sheet and cutting it down for the watching shape — the
lecturer, the length, the rating and nothing else. It keeps both problems, a
second layout to maintain and a column that still does not end where the queue
ends, in exchange for facts nobody was going back to mid-lecture.

**Generally:** count the per-view conditionals inside a block drawn on more than
one view. One is a variation. Three or more, especially when each exists because
the other view already says the thing better, means the block belongs to one
view and the other view is being served a copy with the interesting parts cut
out. Move it whole rather than deepening the holes, and check afterwards that
the branch that lost it is not now missing something the holes were hiding.

## An option on a screen is priced over every screen, not the one in front of you

`steppedLines` and `fullGraph` were both offered as switches because each looked
like a matter of taste on the screen they were tried on. They are not the same
kind of question, and the way to tell them apart was to stop looking at one
screen: `scripts/_columns.ts` replays all 225 of them headlessly — the field's
own cards, the prerequisites borrowed in, `placeGuests` for where the guests
stand, the same cut to a tree that `links` makes — and counts what each option
changes.

What that bought:

- **Steps against curves**: not a taste at all. Lanes are keyed by the card at
  the end of a run, so everything arriving at one course merges into its edge —
  which is the fork a chain actually has, and the thing a curve cannot say. The
  switch was two pictures making different claims, and the second one was worse.
  Removed; steps are the drawing, and `COLUMN_GAP` is the 48px corridor they
  need rather than a number that changed under a setting.
- **Every link against the tree**: a real trade, and the numbers decided it the
  other way from how it looked. The two drawings differ on 87 of the 197 chains
  — +191 lines and crossings 13 → 42 over the whole catalogue, against 184 cards
  drawn with fewer prerequisites than they have. 174 of the 197 screens have no
  crossing either way, so the cost was three busy physics chains and the loss
  was everywhere. Removed; every edge is drawn.

The measurement was cheap only because the deciding is in pure functions —
`placeGuests` in `lib/order.ts`, `routeSteps` in `lib/route.ts` — and not in the
components. **Layout logic that lives outside the component can be replayed over
the whole catalogue; layout logic inside one cannot be measured at all**, and
then every option is settled by whichever screen was open at the time.

And the tie-breaker in both cases was the same, which is the part worth carrying
to the next switch: **a reader cannot press a switch for a loss they cannot
see.** One line into a card reads as «this is its only prerequisite» and nothing
contradicts it; a curve reads as a connection and never says «two of these
arrive at the same place». An option is honest when both settings state their
own claim on screen. When one of them silently states less, it is not an option,
it is a default that has to be right — and then the only question left is which
one, which is the question the script answers.

## Commit an explicit list of files

The working tree is shared with concurrent sessions. `git add` names files one by
one, and `git status --short` is checked before committing. See
[pitfalls.md](pitfalls.md#the-git-index-is-shared-with-other-sessions).

## What a subagent writes is a contract with the reader that consumes it

Handing 2815 bindings to 19 subagents needs a brief, and the brief was written
from the report `_review.ts export` produces. That was the wrong source. The
exporter calls the column `course`, the importer reads `row.course` — and the
first draft of the brief asked for `suggested_course`, because that is what the
field *means*. Nothing would have failed: `import` treats a `wrong-course`
verdict whose suggestion it cannot resolve as `not-a-course`, so all 39
rebindings would have become refusals, and the log would have said `39
not-a-course` in a tone of complete success.

**Read the consumer, not the producer.** The format a delegated worker writes to
is fixed by the code that parses it; a brief derived from anything else is a
guess that fails quietly and in the direction of losing work.

Two more things that batch taught, both cheap to prevent:

- **Verify the output yourself, do not read the self-report.** Every one of the
  19 agents reported its file as verified; that is a claim, and checking all 19
  against their batches — count, ids, membership, duplicates, every suggested
  course against `courses.txt` — is one script and about a second. Same rule as
  [verifying a subagent's claim against the database](../agents/iteration.md#working-with-subagents),
  applied to its output rather than to its findings.
- **Give parallel agents distinct filenames.** Several picked the same obvious
  name for a scratch script in the shared directory and overwrote each other
  mid-run; one noticed and reported it as an anomaly, and the others would not
  have. Anything a fan-out writes wants the batch number in its name, the
  verdict files included.

## A pasted address is answered by its id, and everything else by its words

Search here had one shape for two questions. «Теория вероятностей» asks what the
catalogue has about a subject; a link somebody was sent asks about one recording
the reader already holds. Both were normalised, lower-cased, stripped of
punctuation and matched as a phrase, so the second one found nothing —
`https://www.youtube.com/playlist?list=PL…` became the words `https www youtube
com playlist list pl…`, and the id, which the index already stores as the
playlist entry's own `id`, was never compared against anything.

**The address is read before `normalize` sees it.** Two of that function's three
jobs are fatal here: it lower-cases, and a YouTube id is case-sensitive — `PLxA`
and `plxa` are different playlists, and folding them answers with whichever came
first in the file — and it drops the `?` and `=` the id lives behind. So
`parseYoutubeRef` runs first, and what it returns is looked up with `===`.
Everything after that is the ordinary path: one hit or none, and the sections,
the keyboard walk and the map's highlight are built from it unchanged, which is
why the feature is a branch rather than a second search.

**A link that finds nothing is not «ничего не найдено».** Four different things
can be pasted and only one of them is a question the catalogue can answer. A
playlist it does not hold is worth proposing, and the reader is holding exactly
the field the form requires — so the form opens with the address already in it.
A video, a channel, and one of YouTube's own personal lists (`WL`, `LL`, `RD…`)
are dead ends and say which one they are; proposing a mix that resolves for
nobody but its owner spends a maintainer's attention on nothing.

**Ask the code that already knows the shape.** `scripts/lib/playlist-id.ts`
existed, with three forms counted over 32 914 crawled rows and a header
explaining that its own predecessor was three copies of one wrong regex. Writing
a fourth here was the obvious move and the one that file is an argument against,
so the definition moved to `shared/playlist-id.ts` — both sides read it now — and
the crawl's path stayed valid as a re-export. It decides the *offer*, not the
lookup: a link is found or missed by `===` regardless, but `OLAK5uy…` is an
auto-generated music album that the pipeline would refuse, so it is never
proposed.

**The words pass had to teach the highlighter too.** Half the catalogue's
recordings are titled by whoever published them — the lecturer after the
subject, the university only in the channel name — so a phrase search finds the
catalogue's own titles and misses everybody else's. The fix is a conjunction:
every word of the query has to land somewhere in the entry, and a word that
lands nowhere refuses the row, which keeps a three-word query as precise as its
rarest word. Two invariants hold it in place:

- **A scattered match can never outrank a phrase.** The token score is the mean
  of the words' scores times `TOKEN_FACTOR`, and the factor is chosen so that
  the best possible token score (500) sits below the weakest phrase-at-a-word
  score (600). The loose pass adds answers under the strict one instead of
  rearranging it, and a one-word query skips it entirely — its ranking is
  bit-for-bit what it was.
- **A hit marks what it matched.** `matchRanges` gained the same second pass,
  because an unmarked row reads as a bug — that is the whole reason `MarkedText`
  exists. The one place it stays silent is a link: the id matched, nothing in
  the title did, and the marker would have found something anyway (`com` and
  `list` are substrings of plenty of real titles). There the row says «по
  ссылке» instead.

**And it had to be paid for before it was spent.** The loose pass is one more
scan of 9160 entries per keystroke, on top of a search that already measured
13–24 ms — `normalize` over every entry's display name, three regular
expressions each, once per keystroke per variant. Memoising that in a `WeakMap`
took the same searches to 5–10 ms *with* the second pass. The general shape:
**before adding a pass over the whole index, look for the per-entry work the old
one was repeating** — it is usually the same size as what is being added.

Refused, with the reasons, so the next iteration does not re-derive them:

- **A bare video id is not read as a link.** It is eleven characters of
  base64url, and so is `Probability`. Inside an address it is unambiguous;
  standing alone it would take a real query out of the search for a paste nobody
  makes.
- **Video links resolve to nothing, deliberately.** The index holds playlists;
  the 239 890 videos live in 227 course shards totalling 33 MB, and a
  video→playlist map is ~14 MB of JSON — not something to load on the chance
  that somebody pastes a lecture. If `search_link` says people do, it wants its
  own file sharded by a hash of the id, fetched only when a video link is
  actually pasted.
- **Channel links say «канал» and stop.** `providers.json` carries no
  `channelId`, and a handle (`@name`) is not stored anywhere at all — the crawl
  never asked for one. Resolving them means a build change and a crawl field,
  which is a different iteration.

## A rule that cuts a list is probed at its boundary, not argued about

«Почему в текущей неделе всего 2 видео» is not answerable by reading the code:
`weeksOf` fills the week in hand with what fits, and every plausible story about
the observed split — a wrong budget, a wrong step, an off-by-one at the boundary
— reads as consistent with the source. What settled it in a minute was running
the real function over the five durations visible in the screenshot, against
every goal and every spent value the profile could hold:

```
days=3 week=180м spent=155м left=25м -> #0: 2л/1039s | #1: 3л/2077s
days=5 week=300м spent=280м left=20м -> #0: 2л/1039s | #1: 3л/2077s
```

Only a remainder of 20–25 minutes produces that split, for any number of days.
So the mechanic was right and the week was nearly spent — an answer with a
number in it, where reading the code would have produced an opinion.

**The obstacle is that app-side modules cannot be imported by bare `tsx`.**
`src/lib/lang.ts` reads `import.meta.env.BASE_URL` and `window.location` at
module scope, so anything importing from `src/lib/` throws before a line of the
probe runs. The way in is a vitest config in the scratchpad — never a file in
`tests/`, which is for build logic and which other sessions commit:

```ts
// scratchpad/probe.config.ts
export default defineConfig({
  resolve: { alias: { '@': …'/src', '@shared': …'/shared' } },
  test: {
    environment: 'node',
    root: '/…/lectorea',                 // aliases and vite env resolve from here
    setupFiles: ['…/probe.setup.ts'],    // window.location.pathname = '/ru/', .replace = () => {}
    include: ['…/scratchpad/*.probe.ts'],
  },
});
```

Then the probe holds the *cases*, not the assertion: sweep the inputs, print
what each produces, and read which ones match what the screen did. The same
harness is what proves a change afterwards — the edge that had to keep working
(a lecture longer than the whole goal still opens a week of its own) was one
more case in the sweep, and it caught an expectation of mine that was wrong
before the browser did.


## A union merge cannot carry an erasure, so it is the exception rather than the rule

The profile's merge is a union — a lecture watched on either machine is watched,
a day studied on either is studied — and that is what makes it safe to run on a
device that cannot know whether it has already run: merging in either order
gives the same answer, and merging twice changes nothing. It was written for the
file import, where two profiles arriving is a rare event with a human pressing
the button, and it is exactly right there.

Reaching for it as *the* operation of a sync is the trap, and it is a quiet one,
because the first hundred things it does are correct. A union has no way to
express **removal**. Untick a lecture on the phone, and the laptop — which still
holds the tick — unions it straight back on and pushes the result; the phone
receives its own untick undone. Nothing errors, nothing is lost, and the feature
is broken in the one direction nobody tests.

The answer is git's, and it fits in four words. Keep, per device, which revision
of the shared copy it is standing on and whether it has written anything since,
and read those two facts before deciding:

- the cloud moved and this device did not → **pull**, wholesale. Erasures travel.
- both moved → **merge**, and accept that this is where an erasure can be lost.
- this device moved and the cloud did not → **push**.
- a device that has never seen this account → **merge**, whatever the numbers
  say: two independent histories, and dropping either is unrecoverable.

The union survives, in the one case where losing an erasure is cheaper than
losing the work. What made it affordable was extracting it as a pure function of
two profiles first (`src/lib/profile-merge.ts`) — the store's `mergeProfile` had
it as a draft mutation, and a decision this consequential has to be testable
with two literals and no browser.

## A lazy import is not lazy once a service worker precaches the build

The Firebase SDK is 165 KB gzipped and only a reader with an account should pay
for it, so it sits behind `import()` and its own chunk. That is the whole answer
on the web, and it is half an answer here: `vite-plugin-pwa` precaches
`**/*.{js,…}`, so an installed app downloads every chunk in `dist/` on first
run — including the one that was carefully arranged never to be requested.

Two lines fix it, and neither is discoverable from the failure, because there is
no failure: the site is correct, fast on a laptop, and quietly 300 KB heavier
for every installed reader.

```ts
build: { rollupOptions: { output: { manualChunks: … ? 'firebase' : undefined } } }
workbox: { globIgnores: ['**/firebase-*.js'] }
```

The chunk has to be *named* before it can be excluded — a hashed anonymous chunk
has no pattern to write down. And the check is one grep, worth running whenever
something is deliberately kept out of the main bundle:

```bash
grep -o 'assets/[a-zA-Z0-9_-]*\.js' dist/sw.js | sort -u
```

## A per-keystroke store is a per-keystroke write once it has a server behind it

Every write to the profile store was free while the profile lived in
`localStorage`, and the player leans on that: `recordPosition` fires **every
five seconds** for as long as a lecture runs. Point a Firestore document at the
same subscription and an afternoon of watching is two thousand document writes,
against a free tier of twenty thousand a day for every reader together. The
number is not visible from the code — it is visible from knowing what calls the
store, which is why the first thing to do after wiring a store to a network is
to list its callers and ask which one is in a loop.

The shape that fixed it is a debounce **and** a floor: 4 seconds so a
shift-click over forty lectures is one write, 60 seconds minimum between writes
so a running player is one a minute, and a flush on `pagehide` and on
`visibilitychange → hidden` so the last minute is not the one that is lost. Not
`beforeunload`: it does not fire when an installed app on iOS is swiped away,
which is precisely the reader this feature exists for.

**And a live listener will route around the floor if you let it.** Firestore
answers a write with a snapshot, including the write you just made. Reconcile
that snapshot the same way as one from another device and the loop closes: the
confirmation arrives, the reader is still watching so the profile is still
dirty, the reconciliation decides to push, the push is confirmed, and round it
goes — at whatever rate the server can confirm rather than at the one write a
minute the floor was written for. The throttle is intact the whole time and
never consulted, because nothing on that path goes through it.

The fix is to name the echo — same account, same revision this device recorded
pushing — and hand it back to the scheduler instead of writing. It was caught by
tracing what happens *after* a successful write rather than by testing, which is
the general lesson: a subscription that is both the input and the output of a
loop needs one read of the whole cycle, out loud, before it is believed.

## Two questions on one address is two front doors, not one screen with a badge

The front page answered "what is there" — a map of thirty-nine fields — and a
reader who had watched a lecture the night before arrives asking "where was I".
That answer had been fitted onto the same screen three times, each time smaller:
a plate in the corner on a wide window, one row at the foot of a narrower one,
and on a phone a bar forty pixels tall, sharing the band a thumb covers with the
zoom controls, the map/list switch and the contribute line. The most important
thing on the screen for that reader was the smallest thing on it, and it was
still the map that had been paid for — six thousand SVG nodes drawn to answer a
question nobody was asking.

The move is to stop deciding *what to put on the screen* and decide *which
screen*. `/` renders the map for an empty profile and redirects to `/learn` for
one with a past in it; both are real pages, and the second one has room for the
offer, the day, what the graph has unlocked and the shelves.

Three things make that safe, and each one is the general form of a trap:

- **Decide during the render, never in an effect.** The profile is already in
  memory — the store reads `localStorage` when it is created — so the branch is
  a `useMemo`, not a `navigate` in a `useEffect` that paints the wrong screen
  first. Same rule as deriving a default from the address rather than correcting
  it afterwards, and it fails the same way when broken: a visible lurch.
- **"Once per load" is a fact about the location, not a flag.** The first cut
  was a module-level `claimColdStart()` — first caller gets `true`. `StrictMode`
  renders twice, the second call sees `false`, and React keeps the second
  answer, so the redirect silently never fired. React Router stamps the entry a
  session opens on with the key `default`; reading that is pure, survives the
  double render, and says exactly what was meant — *arrived at* rather than
  *navigated to*. **Anything a render "claims" is claimed twice; put the
  distinction in the input.**
- **Leave the other door open.** The wordmark leads home and home is the map. A
  rule saying "a reader with history never sees the front page" takes that door
  away — press it and the desk you just left reappears — which is why the
  redirect is bound to arrival rather than to the reader.

**Generally:** when one address is serving two questions and the second one is
being answered in a corner, the corner is not too small — the answer is in the
wrong room. Give it an address. What it gains beyond space is everything an
address is: a link, a back button, a home-screen target, and a line in the
analytics saying it was looked at.

## A modal is a drawer; a place needs an address

The same change split the profile modal, and the line that split it was not
"which of these is bigger" but **what a reader does with it**. Everything
studied — the shelves, the numbers, the run of days — is somewhere a reader
*goes*, comes back to, and would send themselves a link to. The theme, the
language, the export file and the account are opened over whatever was on
screen and closed again, leaving the screen where it was.

The first of those cannot be a modal, and the tell is not aesthetic: it has no
URL, so it has no back button, no share, no home-screen target, and it is
invisible to `page_view`, which counts addresses. The second should not be a
page, for the mirror reason: sending somebody to a full screen to change the
theme loses their place.

**And the drawer's tab order is a claim about who opens it.** Signing in lived
as a section halfway down the tab called «Данные», under a heading about
exporting a file. It is the one thing in there a reader comes looking for on a
*second* device — the laptop has the year of study, the phone in their hand has
nothing — so it is now the first tab, and the empty desk asks the question that
fits it: not «всё это есть только в этом браузере», which warns about losing
nothing, but «уже занимались на другом устройстве?».

**Generally:** classify a panel by the verb. *Go* → a route. *Adjust* → a layer.
A panel holding both is two panels, and the half that is a place will be the one
nobody can link to.

## One floating layer per thumb

The foot of a phone screen had four things floating in it: the map's zoom
controls, the resume bar, the map/list switch and the contribute line. Each
arrived reasonably — every one of them is easiest to reach there — and together
they were a stack over the drawing, in the band a thumb covers without the hand
moving, with the two most important of them competing for the same tap.

The rule that unpicks it: **the thumb band holds exactly one control, and it is
the one that decides where in the site you are.** Everything else is re-asked as
"which layer does this belong to":

- the map/list switch changes *what this screen is drawn as*, so it went up
  beside the search field, onto the screen it changes;
- zoom in and out are what a pinch already does, so they left; «показать всё»
  stayed, because nothing on a touch screen puts the world back;
- the resume bar became a tab — it is a place now, not a badge;
- the contribute line is a footnote and lives in the flow.

**Generally:** when a screen accumulates floating chrome, do not shrink it.
Rank each piece by the question it answers — *where am I* / *what is this
screen* / *what does this control do* — and give only the first the thumb.

**And the survivor belongs to the app, not to the screen.** Rendered inside
each screen, the same bar inherited whatever that screen kept under its
scroller: the desk had a contribute line and the map did not, so it stood
forty-one pixels higher on one tab than on the other and *jumped* as a reader
crossed between them. It also sat under the settings sheet, which is exactly
the moment somebody wants it. Fixed to the window, rendered once from `App`,
and drawn above the modal layer, all three go away — and the line that caused
it moved inside the scrolling column, where it is content rather than a band
something else has to clear.

Two smaller rules came out of the same pass, and both generalise:

- **A modal that stops short of the navigation leaves a strip of dimmed page
  under it**, which reads as a panel that failed to close. Let the sheet reach
  the bottom, put the bar *on* it, and pad the sheet's scroller by the bar's own
  height — which is why the band publishes that height as a variable in the
  first place.
- **A control that can be pressed from inside a layer must dismiss the layer.**
  Navigating out from under an open modal is a door that leads back into the
  same room.

## Three near-identical pills in one corner is a header nobody can read

The header grew a third switch — **Обучение | Каталог** — next to **Карта |
Список** and the language-and-theme plate. Every one of them was defensible on
its own: same kit, same size, same corner. Together they were a row of pills a
reader has to *read* before they can tell which is which, and the user's word
for it was "перегружено".

What fixed it was not styling but noticing that one of the three was a
navigation and the other two are not. A site already has two places to put
navigation that need no label at all — **the wordmark goes home, the disc in the
corner goes to "mine"** — so the switch came out and those two took the job. The
map/list switch stayed, because it is genuinely a choice about the screen in
front of you, and on a phone it shrank to one glyph that shows *where the press
leads* — the same rule the theme and language buttons follow, which is what lets
a glyph stand for two states with no label under it.

**Generally:** when controls of one shape pile up in one corner, sort them by
kind before you restyle them. Anything that is navigation should be tried
against the conventions the browser and the web already installed in the
reader — a wordmark, a back arrow, an avatar — and only what is left needs a
control of its own.

**Amended later:** the switch came back — at the *other end* of the header. The
disc-and-wordmark answer left the two places invisible on a wide window (the
phone's two tabs said plainly what the desktop made a reader discover), and the
word on the disc — «Профиль» — named the settings drawer too, one word on two
doors. The lesson above was about the corner, not about the switch: beside the
wordmark it is site navigation next to the site's name, the right corner keeps
the controls about the current screen, and nothing piles up. See `PlaceTabs`.
When re-reading this entry, do not take it as a standing rule against a place
switch on the desktop.

## A modal that owns a URL parameter is a history layer, and opens by pushing

**The case.** The player opens as `?playlist=` written with `replace`, on the
argument that closing it should not take two presses of the back button. What
that bought on a phone was worse than the problem: the course sheet and the
player were one history entry, so the system back gesture — the way a phone
closes layers — threw the reader out of both at once, back into the field list.
The docs promised "the back button behaves"; the code made it behave for the ×
and betray the gesture.

**The practice.** A layer the reader steps *into* pushes an entry; everything
else keeps the entry it is on. Concretely, `setPlaylist` in `src/lib/url.ts`:

- opening pushes, with `{ playlistLayer: true }` in `location.state` — the flag
  travels with the entry, so no module state can go stale on it;
- *switching* content inside the open layer (parts of a run) replaces, carrying
  the state along — however far you leaf, the layer is one entry deep;
- closing reads the flag: pushed → `navigate(-1)`, so the × and the back button
  are the same exit and no duplicate entry is left behind; not pushed (a pasted
  link, nothing underneath) → strip the parameter with `replace`, the one close
  that keeps that reader on the site.

**Generally:** when a dialog's open state lives in the URL, decide its history
behaviour by how the entry was *created*, not by which button closes it — and
keep that fact in `location.state`, where the entry itself remembers it.

## Publish the queue nobody has walked, not the queue you are about to walk

The night restores the release and crawls it, and the laptop crawls its own copy,
so the two budgets collide on exactly one thing: **which playlists are pending at
08:30 UTC.** 2026-08-27 got this wrong in one direction — it crawled the queue
flat and handed the night 343 rows against a 9500-unit key. The obvious
correction, publish early and leave the queue alone, is wrong in the other: the
night then walks 843 playlists that the laptop walks again a minute later, and
the merge the next morning shows a few dozen videos for two full crawls.

What both budgets can be spent once each on is a queue that is **re-made between
them**, and mining is what re-makes it:

```
hunt / crawl  →  make mine  →  the queue is now rows nobody has walked  →  publish
```

On 2026-08-28 that ran as: hunt (193 questions, 3130 new playlists) → mine (732)
→ walk all 1871 → mine again (**843 fresh rows**) → `pnpm cache:publish` at 07:44,
46 minutes before the cron. The laptop kept the 1871 it paid for; the night got
843 it alone would walk. Nothing was crawled twice.

**The ordering rule, then, is not "publish early" and not "stop crawling early"
but publish *last*, after the mine that follows the day's crawling** — and to do
that before 08:30 the crawling has to start early, which is what makes the merge
and the hunt the first things a morning does. The stop rule from
[pitfalls.md](pitfalls.md#the-nights-key-was-left-with-nothing-to-spend-it-on)
still holds on top of it: if the re-mined queue is already larger than the ~3200
the night can walk, the surplus is the laptop's to crawl and the night's share
should be left where it is.

**And once it is published, do not publish again the same day.** `cache:publish`
replaces the snapshot wholesale, so a second publish after 08:30 deletes whatever
the night has crawled by then. Verdicts and rules written locally after the
publish are not lost by waiting — the next morning's `_merge.ts` unions them back
in, which is what it is for.

## The name axis: when the phrasings are spent, change the noun, not the qualifier

Every search question this catalogue asks is `<name> <qualifier>`, and until
2026-08-29 the only half that ever varied was the qualifier. Nine English
phrasings had been bought and measured, and the yields fell the whole way down —
`lectures` 19.7 bindings per 100 units, `full course` 10.1, `playlist` 3.9, and
the last rehearsal, `lecture videos`, refused at 1.38. That curve is not
accidental. Appending a tenth format word to the same noun asks search for the
same first page in a different hat: relevance ranks on the subject, and the
subject has not moved.

**A different name is a different query.** `searchNames` gave non-school courses
exactly one — the i18n title — while `data/aliases/*.json` already held 1.4 more
per course that the *matching rules bind by*. «Compiler Design lectures» and
«Compilers lectures» are two questions; the catalogue's own confirmed titles say
so, because 62 published playlists carry "Compiler Design" and not one of them
carries "Compilers".

Counted the way a phrasing is counted — word-bounded, and only titles the
course's own name cannot name — the English aliases are **959 novel published
titles across 147 of them**, against the 92 that bought `playlist` and the 15
that refused `lecture videos`. Rehearsed at 5000 units on the thinnest-first
slice: **147 playlists queued from 50 questions, 2.94 per question**, against
`playlist`'s 3.88 and `lecture videos`' 1.38 — and on a slice that is thinner
than either of theirs, because `playlist` had already covered the thin end.

Two rules keep the aliases from being the ambiguity that kept them out:

- **multi-word only.** «Алгебра» for `abstract-algebra`, "Anthropology" for
  `anthropology-intro` — a single word names a shelf, and every measurement in
  `QUALIFIERS` says the shelf is what not to buy. This is the same distinction
  that refused the bare course name with no qualifier at all.
- **not already inside the title.** "Calculus I" beside "Calculus 1" survives
  (search really does rank them differently) but "Real analysis" beside
  "Introduction to Real Analysis" does not.

The arithmetic is why it matters more than any phrasing could: a qualifier
reopens 472 questions, one per course per language. The aliases reopened
**5295 — 3258 of them English — 529 500 units, eleven days of quota.**

The transferable shape: when an axis is measurably exhausted, look for the slot
in the query that has never varied at all, and check whether the repository
already holds trustworthy values for it. Here the values had been sitting in
`data/aliases` since the rules were written, used for binding and never for
asking.

### And when *that* pool empties, the aliases are written rather than found

By the evening of 2026-09-08 the reopened pool was spent too: `_day.ts` reported
**1977 unasked playlist questions, 0 of them English**. The axis had not stopped
paying — it had run out of *values*, because the aliases it reads were written
by hand for the card and nobody had ever asked what names the catalogue's own
shelves are worded with.

`scripts/_alias.ts` asks exactly that, and it is `_qualifier.ts` with the loop
inverted: instead of one candidate word measured across 236 courses, it is one
course at a time, and the candidates are the 2- and 3-grams of its own confirmed
titles. The counting rules are the same three — word-bounded, novel against the
names that already reach it, sample read before the count is believed — plus two
the name axis needs on its own:

- **Flatten the punctuation on both sides of the novelty test.** "Human Computer
  Interaction" scored 43 novel titles against a course titled
  "Human-computer interaction" purely on the hyphen, and search does not see a
  hyphen. It was the tool's largest candidate and it was worth nothing.
  "Analytical Geometry" against "Analytic geometry" survives the same flattening,
  which is what makes it a real one.
- **Strike the format words out of the n-grams.** A name has a qualifier appended
  to it, so a candidate containing one asks "Compiler Design lectures lectures".

On 2026-09-09 it read 13 899 confirmed English titles and returned 115 candidates
over four novel titles; 47 names were taken, and they reopened **535 English
questions** from a pool that had been at zero.

### A name has three jobs, and the `?` marker is what lets them differ

The measurement kept producing candidates that were plainly the best questions on
the list and plainly unusable: «Group Theory» is how a third of the
`abstract-algebra` shelf is worded, and as an alias it would print on the card and
let the rule pass drag in every physics group-theory playlist behind it.
«Statistical Rethinking» is the book half of `bayesian-statistics`' material is
named after and is nonsense under a course name. «Organizational Behavior» is the
American spelling of a course whose card already says «behaviour» — 32 novel
titles and nothing to show.

An alias did three jobs or none: it labels the course, it binds a playlist, and it
buys a page of search results. So the `?` convention `data/keywords/*.json` has
carried since the rules were written was extended to `data/aliases/*.json`, and a
name that is a good question and a wrong label can now be written down:

```json
"course.abstract-algebra": ["Modern Algebra", "?Group Theory", "?Galois Theory"]
```

`loadSearchAliases` is the master the hunt reads; `loadAliases` is the filtered
view the card and the rule pass read. **The default-named function is the safe one
here, and that is deliberately the opposite of `loadKeywords`.** For a keyword the
risk of forgetting which you wanted is a bad binding; for an alias it is a
research nickname printed on the page, so a caller that forgets loses a question —
which costs nothing — instead of shipping the mistake to a reader.

Of the 47 names taken that day, 16 were bindable and 31 search-only, and the split
is the point: measured against the whole catalogue the change was **+55 bindings,
−0 lost, 0 re-homed** — a name axis reopened for 53 500 units of English questions
at almost no risk to what was already published.

**The Russian half of the same measurement was refused, and the reason is
structural rather than a matter of effort.** `_alias.ts --lang=ru --min=5` reads
3141 confirmed Russian titles against English's 13 899 and returns candidates
that are almost entirely *not names*: «по курсу квантовая» 25, «алгебра часть»
15, «математика а» 15, and then lecturer surnames — «коновалов с п» 11, «а и
трифанов» 11. That is what МФТИ and ИТМО title conventions look like to an
n-gram: the lecturer, the semester and the word «курс» are in the title and the
subject is the short part. Only «Квантовая физика» (13) and «Теория вероятности»
(13) were real alternative names, and both are already reachable as keywords.

So the name axis is an **English** lever, at least while the Russian corpus is a
quarter the size and titled by four universities. Together with the 09-08
measurement that the remaining Russian questions buy 0.57 playlists each — 175
units apiece against English's 29 — the conclusion for a launch week is that both
Russian axes are closed and neither is worth reopening by hand.

## A reader's inputs are resolved before the batch is written, not after

The reading brief names three signals — title, video count, channel — and a
round is only as good as the weakest one present. So the export gate is
"everything the brief asks for is on the row", not "the rules produced a
binding". `_review.ts export` now requires `p.video_count > 0` next to the
`p.title IS NOT NULL` that was already there, and both are the same rule.

The sequencing that follows, and it is cheap: **run the metadata pass, then
export.** 2 989 playlists' metadata cost 63 units on 2026-08-30 — a fortieth of
what the same day's search spent — against a 668-row round that had to be
thrown away and read twice for want of it.

The general form is worth keeping past this instance. A batch handed to a
reader — human or agent — is a *question*, and a question missing a term is not
a hard question, it is a different one. Readers do not report the gap and stop;
they each fill it in plausibly and disagree, and the disagreement arrives as a
spread in the refusal rate that looks like a judgement about the material. On
that day it was 56% against 16% on adjacent batches of one seam. Whenever a
refusal rate moves outside its band, check the inputs before concluding anything
about the seam.

**And a row the brief already answers is not a question either.** The brief
tells a reader that 2–5 videos is a fragment and 8 is the floor, and the export
was still handing over every confident binding with a count above zero. On
2026-09-11 the first 600 rows of a channel day held **163 under eight videos,
and the readers refused all 163** — a quarter of the reading, at a subagent's
cost each, spent confirming a rule the brief states; the 2375 sub-8 rows judged
before that day had been refused at 75%. `reviewableRows()` now applies the
project's `MIN_VIDEOS = 8` — the same floor `_hunt.ts`, `_refusals.ts` and
`_gaps.ts` already use — so a row under it never reaches a batch. Nothing is
lost: an unconfirmed row does not publish, and a playlist that gains its
eighth lecture becomes reviewable at the next export. The general form is the
same as the paragraph above, one step further: resolve the inputs, and then
**ask only what the brief cannot answer on its own.**

## The review round runs *beside* the hunt, because readers touch files and not the database

The one-writer rule reads like "the day is a queue of writers", and that turns a
90-minute hunt into 90 minutes of nothing else. It is stricter than the rule
requires. The constraint is on `data/cache.db`; the reading pass has no claim on
it at all:

- `_review.ts export` is a writer, and takes seconds;
- the **readers are not** — the brief already forbids them the database, `pnpm`,
  `make`, `tsx` and git, and gives them two file paths in and one out;
- `_review.ts import` is a writer again, and also takes seconds.

So the shape of a day with one long purchase in it is *export → launch the
readers → start the hunt → import when both are done*, and the reading is free
of wall-clock. On 2026-09-01 the hunt ran 88 000 units over about ninety minutes
while a 141-row batch was read in parallel and was waiting when it landed.

The ordering that matters is only this: **export before the hunt starts.** An
export mid-hunt is a second writer, and it is the crawl that dies. If a batch is
not exported by then it waits for the purchase to finish — which is the ordinary
case for the round that judges what the hunt itself bought, and that round is
the *second* one of the day, not the first.

**The general form:** before serialising two steps, ask which of them actually
opens the database. Subagent work, doc edits, `.github/` changes, reading the
saved search bodies and every `openDb({readonly:true})` one-liner are all free of
the lock, and most of a day's non-quota work is in that half.

## A number that describes a step is computed by that step, not beside it

`_day.ts` printed the review debt from its own `SELECT count(*)`; `_review.ts
export` cut the batches from a different query. They agreed for months and then
did not: the ledger promised `41 bindings wait on a reader ≈ 1 batches` and the
export produced **0**, because only the export knew about `matches.reviewed` and
about the hand decisions in `overrides.matches`.

The repair was not to add the two missing filters to `_day.ts` — that is the
same bug with a longer fuse, and it had already been *patched that way once*
for `video_count > 0`. It was to delete the second query. `reviewableRows()` in
[scripts/lib/review.ts](../../scripts/lib/review.ts) is now the single
definition; the export cuts batches from it and the ledger reports its
`.length`.

**The shape to look for:** a summary that *predicts* what a later command will
do — how many batches, how many units, how many rows — and computes the
prediction independently of that command. Every such pair drifts, and the drift
surfaces as a day spent looking for work that does not exist. When you find one,
make the summary call the thing it summarises.

The cost of getting this wrong is asymmetric, which is why it is worth a shared
module rather than a comment: an over-count sends a day hunting for a phantom
round, and an under-count silently drops confirmed bindings that never reach the
site.

## A candidate list ordered by revealed preference spends its dearest units first

`_holes.ts` ranks the channels the catalogue keeps binding from and never
crawls, and it ranked them by how many bindings each had already given — the
revealed preference that makes the tool worth having. Vetting is then done
top-down, which is the obvious reading and the wrong one, because **the ranking
key and the price are correlated**: a channel gives many bindings partly by
being big, and `_vet.ts` charges `1 + known/50`.

On 2026-09-09 that put *Anil Kumar* fourth — 760 known playlists, 44 units — to
read back a Toronto nature diary, 724-video SAT bins and Grade 8 mathematics,
while *James Cook Math* («Calculus I: Spring 2024», «Calculus II: Spring 2023»,
38 playlists, 97% of them semester-shaped) sat below it at 2 units. Eight
channels emptied the ledger's remaining 126 units and three were usable.

The fix is to rank by **value per unit of looking**, out of signals already on
disk: bindings already given × the share of the shelf holding 10–90 videos, over
`1 + known/50`. Anil Kumar moves from 4th to 1120th; the same 126 units now
reach about sixty candidates instead of eight.

Two things make this safe, and both are the general shape rather than details of
this tool:

- **It orders, it never refuses.** [A course cannot be told from a topic bin by
  its size](data-traps.md#a-course-cannot-be-told-from-a-topic-bin-by-its-size)
  was measured and stands — the distributions either side of a vetted channel
  are the same. A size signal that *refuses* would cost as much real material as
  rubbish. The same signal used to decide *what to look at first* costs nothing
  when it is wrong, because every candidate is still printed and `_vet.ts` still
  decides against the API.
- **The cost estimate is a floor and is allowed to be.** `known` counts what
  this cache has seen, so a partly-crawled channel is under-priced. Erring low
  on cost errs towards looking, which is the cheap mistake.

The transferable rule: **when a ranking decides what to spend on, the price
belongs in the ranking.** A list sorted by expected value alone is only correct
when every row costs the same, and the rows here differ by a factor of twenty.

**And a refusal is not a preference, in either direction.** The same ranking
counted every confident binding as a vote for its channel, and by 2026-09-12 —
with every channel of two or more bindings vetted and read — 9725 channels
were left holding one. **2436 of those held nothing but a `not-a-course`
verdict**: a reader had already said the one playlist was not a course, and
the tool still ranked the channel beside one whose one binding a reader had
confirmed. `_holes.ts` now joins `verdicts` and counts only bindings that are
unread or confirmed (a hand decision in `overrides.yaml` counts regardless,
because it outranks the verdicts too), and breaks the ties that a single
binding leaves by how many semester-shaped playlists the channel already has
on disk. The list went from 9725 to 7305, and the top of it changed from
whichever id sorted first to channels with twenty known playlists in the
semester band.

The general form is the one `matches` versus `overrides.yaml` already taught
([data-traps.md](data-traps.md#matches-is-not-the-record--overridesyaml-is)):
**a tool that ranks by the catalogue's own decisions has to read every table
those decisions live in**, and `verdicts` is the one that says no.

## A vetted channel is read before it is adopted, and the reading is a tool

`_vet.ts` answers "does this channel own courses" with numbers, and the numbers
cannot see the one shape that fails the bar most often — a *unit* of a course
published as its own playlist, which clears "ten or more videos", names a
subject and leaves the median healthy. On 2026-09-10, 259 channels were adopted
on `courseLike` alone and the readers refused 54% of what they bought
([pitfalls.md](pitfalls.md#courselike-counts-playlists-of-10-videos-which-is-not-the-same-as-courses)).

The next morning the other 669 vettings — bought with units that would have
expired — were handed to fourteen subagents with a brief written around that
one test: read `top`, refuse a channel whose largest playlists name a topic and
then the course it is a topic of. **342 of 625 were refused before a unit of
crawl was spent on them**, and the refusals were exactly the shapes the
playlist readers had been catching a day late: per-chapter chemistry and
anatomy shelves, exam coaching, mirror hubs, event archives. The 283 accepted
carried 11 309 playlists.

That reading is now `scripts/_adopt.ts`, the `_review.ts` of the channel
seam: `export` cuts a `_vet.ts` report into batches beside `courses.txt` and
refuses the exam-marker channels mechanically; `import` validates every verdict
file against its batch and *appends* to the three YAML files — never parses
them, because they are hand-ordered — writing every refusal into
`channels-refused.yaml` with its reason and checking that every provider
resolves. The brief lives in the harvest skill's references.

**Generally:** a paid measurement that produces a list wants a *reading* step
between it and the purchase it gates, and the reading should be a tool with a
brief — not a habit — or the third time it is skipped is the day it costs a
review round. The shape is the same as the playlist readers: the rules are the
sieve, a reader is the confirmation, and here the confirmation happens to be
free.

## A killed session leaves its work on disk, and the next one files it before buying anything

The scheduled harvest runs unattended and is killed without warning — the
2026-09-11 session ended with `Exit code 137` 1.3 h after it woke, mid-round,
with nine readers' verdict files written and `_review.ts import` never run,
2000 channels vetted for 4000 units and never read, and three source edits
never committed. Nothing about the tree said so: `git status` showed three
modified files that could have been anyone's, `_day.ts` counted 916
unconfirmed bindings as if nobody had read them, and `.stats/harvest/` simply
had no `2026-09-11.md`.

The missing report is the signal, and the scratchpad is the handover. Every
tool that hands work to readers writes its batches *and* reads their answers
from a directory — `_review.ts`, `_adopt.ts` — so a round interrupted between
the two halves is finished by pointing `import` at the same directory a day
later. On 2026-09-12 that was 1251 verdicts imported in four seconds (678 ok,
488 not-a-course, 59 wrong-course, 26 unsure), and the 916 "unconfirmed" the
ledger promised fell to **one**; the vetted channels went to `_adopt.ts export`
as they were.

**Generally:** when a step is expensive on one side and free on the other,
write the expensive side to disk *before* the free side starts, and make the
free side re-runnable from the file — then an interruption costs the free half
only. And when a scheduled run wakes to a day with no report, the previous
session's scratchpad is read before the ledger is spent, because the cheapest
material of the day is what somebody already paid for.

The one tool that broke the rule was `_vet.ts`: it held every verdict in
memory and wrote the file once, at the end, so the 2000 channels of 09-11
survived only because the process finished before the session was killed. On
2026-09-13 a 6000-channel run had to be stopped after 454 to let a crawl
through, and those 454 — about 1100 units — were simply gone. Since then it
flushes every twenty channels and, on start, reads its own output back and
skips what is already there: the same command resumes, and the list stays the
input while the file is the ledger.

## A rules change is probed side by side, read-only, and the crawl keeps running

`_probe.ts` is the right instrument for a keyword change and the wrong one for
a change to `lib/rules.ts` under a running crawl, for two reasons that compound:
it opens the cache writable (a second writer beside the crawl), and it diffs
against `matches` — so with a crawl mid-flight it reports the crawl's own new
bindings as the rule's, which is the trap in
[pitfalls.md](pitfalls.md#a-probe-run-after-a-crawl-reports-the-crawl-and-calls-it-your-rule-change).
Stashing the edit does not help when the thing under test is the module, not
the data.

The shape that worked on 2026-09-13, while `make pipeline` was walking 2295
playlists in the background:

1. **Copy `rules.ts` into the scratchpad with the candidate edit** and its
   three relative imports rewritten to absolute paths.
2. **One script imports both modules**, builds an index from each, and runs
   `matchByRules` twice over every live titled playlist of 8+ videos from a
   `openDb({ readonly: true })` connection. `gained` / `lost` / `changed` are
   then a fact about the two rules and nothing else — the stored `matches`
   never enter it, so the crawl cannot leak in.
3. **Read `lost` before `gained`.** Both candidate fixes for the ampersand
   gained hundreds; only the lost column separated them (66 and 154 against 9,
   [data-traps.md](data-traps.md#an-ampersand-is-a-conjunction-and-the-fix-is-a-second-phrase-not-a-shorter-one)).
4. When the change is only to the index — a variant phrase, a generated form —
   step 1 is unnecessary: build the index once with the real module, append
   the variants, re-sort longest-first, and compare the two indexes with one
   `matchByRules`.

Three minutes a run over 169 000 rows, no unit spent, no writer opened. The
`make match FORCE=1` that lands the change still waits for the pipeline to end
— and it has to be `FORCE=1`, because a refusal is a recorded decision and the
plain pass never revisits one
([matching.md](../scripts/matching.md#a-refusal-is-an-answer-and-is-written-down)).

## A release stamp carries its lineage, so a re-stamp is told from a foreign generation without the download

`_day.ts --release` compares the release's `published_at` to the generation
this cache descends from, and when they differ the runbook's answer is a
1.6 GB download and a three-minute union merge. On the morning of 2026-09-14
they differed — `2026-09-13T13:25:04Z` against a local `10:25:52Z` — and the
merge would have inserted **nothing**: the nightly had restored the morning's
publish, spent 0 units (its key shares a project with one of the laptop's,
which was already at its ceiling), and published the same 239 579 playlists
and 6 686 947 videos under a fresh stamp. The only thing that told the two
apart was the run log — `gh run view <id> --log | grep потрачено` — and the
disk had 8.8 GB free.

The stamp now says so itself. `cache:publish` writes two more fields beside
the counts:

- `parent` — the `snapshot_published_at` this copy held before the publish,
  i.e. the generation the publisher restored or last merged;
- `spent` — what the publisher's **own** keys had spent on its Pacific day,
  summed over the `keyId`s in its environment and not over the whole ledger,
  because a restored snapshot carries the laptop's ten rows onto the runner.

`_day.ts` then has three answers instead of two: *descends from it* (nothing
to do), *the release descends from this cache's generation and its publisher
spent N on top* (N = 0 → publish over it when the day ends; N > 0 → the merge
is worth what the night walked), and the old *foreign generation* only when
neither holds. A stamp written before 2026-09-14 has no `parent` and falls
through to the old message; the run log is the fallback for those.

**And the fallback is read by the tool since 2026-09-16, because "before
2026-09-14" turned out to mean "every nightly until `main` is pushed".** The
runner publishes with origin/main's code, which is 39 commits behind and
writes the old stamp, so each night's re-stamp of the laptop's own generation
comes back as *a generation this cache does not descend from* — and on 09-16
that read cost a 2.2 GB download and a four-minute union to learn the night
had bought **294 videos** onto a queue the laptop had walked itself. The two
facts the lineage would have carried were in the run log all along
(`restored 7146.1 MB: 252345 playlists`, `потрачено 9505 units`), so
`_day.ts` now finds the run whose span holds the publish moment, reads
those two lines off `gh run view --log`, and says: *no lineage; the run
restored N playlists and spent M units — at 0 nothing to merge, at N equal to
the release's count it walked videos onto what it restored and added no
playlist*. The download is still the answer when M > 0 and the videos
matter; the point is that the tool says how much is at stake before it is
paid for. The lineage stamp itself arrives on the runner with the push.

The transferable shape: **when a check compares two identities, and the
cheap way to tell "different" from "descended" is to download the whole
thing, put the lineage in the identity.** A few dozen bytes beside the 617 MB
asset are what make "not the same stamp" answerable without fetching it.

## The refusal buckets are clustered by the pair (segment, guess), and the pair names the fix

`_refusals.ts` writes every refused row with its `segments` and, for
`below-threshold`, the course the rules guessed and the score they gave it.
Clustering by the longest segment alone — the runbook's advice — sorts the
`no-phrase` bucket into the courses the catalogue lacks, which is a coverage
list ([data-traps.md](data-traps.md#the-big-refusal-buckets-are-mostly-a-coverage-answer-wearing-a-matching-costume)).
Clustering by the **pair** sorts the other bucket into keywords: the segment
is what the shelf calls the course, and the guess says which word of it the
rules could see. On 2026-09-15 that read 60 English phrases off the top of
the list in twenty minutes, and three probes bound **+2817** playlists on
vetted channels for **−36**, at no units — the largest free morning on
record, against a runbook line that had measured the bucket at forty titles
and refused to touch it.

The loop, in the order that keeps it safe:

1. `_refusals.ts below-threshold out.json`, then the pair count over Latin
   segments — a ten-line script, and the top forty pairs are the whole answer.
2. Read each pair against `data/courses`: a course's real name under a
   neighbour's guess is a keyword; a homonym guess («structural analysis» →
   `real-analysis`) is a missing course and goes to `_gaps.ts`; a word that
   names a unit («laplace transform», «fourier series») is left alone whatever
   its count, because the reader will refuse it.
3. Baseline probe on the clean tree, edit, probe — and read `lost` first: every
   row it names should be a bin that held one wrong binding.
4. `make match FORCE=1`, `_review.ts export`, one reader per batch, `import`.
   The readings come back in the vetted-channel band (12–21%), not the search
   band, because the channels were read before the phrases were.

Two rules the morning also fixed. **A one-word keyword that is a subject word
is a homonym waiting to happen** — «analysis» owns «structural analysis» and
«network analysis» for `real-analysis`, «management» owns «financial
management» for `management-intro` — and the probe's `changed` column is
where it shows. And **the guess is not the binding**: a 0.68 for a wrong
course publishes nothing, so a wrong guess costs nothing until the day the
one-word keyword is strengthened; the pair count is how to see the homonym
before that day.

**The second pass, 2026-09-16, measured what a repeat of the loop is worth.**
The same pair count the next morning, over 18 746 vetted below-threshold rows,
had its top pair at 59 («object oriented programming») where the first pass
had started at 75, and the first forty pairs split three ways: **44 phrases**
that were a course's name under a neighbour's guess (36 English, 8 Russian —
«mathematical analysis», «microprocessor and microcontroller», «control
system engineering», «literary criticism», «cyber security», «old testament
survey», «семинары по математическому анализу», «алгебраическая топология»);
about as many that were **courses the catalogue lacks**, which is a `_gaps.ts`
list and not a keyword («object oriented programming» 59+7+4 in two
languages, «internet of things» 27, «international economics» 22,
«structural analysis» 22, «гармонический анализ» 24 + «fourier analysis» 8,
«management information systems» 24, «quantum computing» 15); and a few
**units** left alone («probability distributions», «general pharmacology»,
«linear programming problem»). One probe: **+961 / −36 / ~7**, the losses
IB-Business-Management topic playlists, «Reinforcement Learning | Applied
Deep Learning» and other units that had held one binding each, plus three
correct ones lost to ambiguity («Vector analysis || Mathematical physics»
now splits between `calculus-3` and `mathematical-physics`). Readers
confirmed **744 of 909 (18.2% refused)** — the vetted-channel band again.

So the second pass is worth a third of the first and reads in the same
twenty minutes, and the top of the list after it is mostly gaps: the loop
has a floor, and the floor is a list of courses for the user. Two homonyms
the probe's `gained` caught before a reader had to: «Network Analysis: PERT
and CPM» (operations research, bound by the circuits keyword — «pert and
cpm» and its orderings went to `project-management`, and the bare «pert»
did not, because with the three-letter tolerance it binds «Perth»), and
«RGPV Data Structure for CSE, Cyber Security, IT, AIML» — a title that lists
*departments*, where the department name is a whole segment at coverage 1.0
and beats the course name at 0.5
([data-traps.md](data-traps.md#a-title-that-lists-departments-binds-to-the-department)).

**A refused phrasing keeps its row.** `tutorial`, rehearsed on 09-15 (63
questions), read 2.7 bound per 100 units and 28 published — 0.44 a question
against `principles`' 1.85 — and was shelved; the 628 questions it left
unasked were the whole of the English playlist pool `_day.ts` had been
advertising. Refused phrasings now live in `SHELVED_QUALIFIERS`
(`lib/questions.ts`): `questionsFor` never reads it, `_yield.ts` attributes
by it, so «(other)» no longer swallows the measurement that refused a word.

**The third pass, 2026-09-17, found the floor.** The same count the next
morning had its top pair at 63 (still «object oriented programming», still a
gap) and the first ninety Latin pairs split the same three ways, only with
the proportions moved: **14 English phrases** that were a course's own name
under a neighbour's guess («condensed matter theory», «advanced control
theory», «linear control system(s)», «randomized algorithms», «algorithmic
game theory», «ancient greek philosophy», «computer organisation and
architecture», «computer organization and design», «principles of finance»,
«investment management», «investment analysis and portfolio management»,
«power system protection», «elementary differential equations», «formal
languages and automata (theory)», «fundamentals of accounting», «advanced
accounting», «classical electrodynamics», «engineering graphics and
design»), **12 Russian ones** off the Cyrillic tail of the same list — the
dative the tolerance cannot reach («по функциональному анализу»), «мат
анализ» with the space, «линал и ангем», «геометрия и линейная алгебра»,
«комбинаторные алгоритмы», «динамическое программирование» (was guessed as
`programming-intro`), «физическая механика», «строительная механика» →
`strength-of-materials`, «священное писание ветхого/нового завета»,
«лазерная спектроскопия», «технологии машинного обучения»,
«математические основы квантовой механики», «архитектура эвм и язык
ассемблера», «алгоритмы и алгоритмические языки» → `programming-intro` —
and the rest gaps and units. One probe: **+316 / −6**, the losses two
«Corporate A/c» playlists the «corpora» keyword had bound to
`corpus-linguistics` (the three-letter tolerance reaches «corporate»; it is
`?corpora` now) and two accounting-department finance courses that became
ambiguous. Readers on the round: 23.8% refused, but that round also carried
the NOISE change below, whose rows are the mined band.

So the pair count is a three-morning seam: 75 → 59 → 63 at the top, +2817
→ +961 → +316 at the probe, and what is left at the top is the `_gaps.ts`
list the reports already carry. It refills only when new channels bring
new titles; run it again after a channel round, not after a night.

## A format or level word in a title is noise, and the same word in a search is a bin

`NOISE` in `lib/rules.ts` strips `full`, `course`, `introduction`, `videos`,
`playlist` from a title before coverage is measured, and until 2026-09-17
it did not strip `complete`, `crash`, `beginner`, `beginners` or `for
beginners`. Counted over the 18 692 below-threshold rows on vetted channels,
«complete» sat in **400** refused segments and «beginner(s)» in **169** —
«Operating System Complete Course», «Python for Beginners», «Real Analysis
complete course», «Complete Course of Econometrics» — every one of them the
subject's own name plus a word that says nothing about which subject, refused
because the word was a third of the clause. Added to `NOISE` beside `full`:
**+517 / −9** on top of the morning's keywords, the losses «Complete Software
Engineering | Computer Science» (was `programming-intro`, wrong) and a few
GO-Classes discrete-math drills. Readers took the round at **23.8%
refused** — the mined band's lower edge, and what it was made of says why:
the same «for beginners» that unlocks «Haskell for Beginners» unlocks the
GATE/UPSC one-shots and the «Zero to Hero» bootcamps, and the reader is the
only thing that tells them apart. Budget the reading, not the keyword.

**`tutorial` / `tutorials` were measured on the same probe and refused.** They
sit in 398 refused segments — more than «beginners» — and stripping them
bound **+413 / −8** more: «Python Tutorials», «Docker Tutorial Videos», «Lua
Programming Tutorials», «Dictionaries And Sets | Python Tutorials»,
«Machine Learning Tutorial». That is the shape that refused the `tutorial`
*phrasing* two days earlier (28 published of 170 bound, 16% survival): the
how-to genre files by framework and by chapter, and a title that says
«tutorial» is the search engine's topic bin arriving from the other
direction. At 16% survival 413 rows are ~65 confirmed for three readers'
time, and the precedent — a word the search measurement refused should not
be waved through by the title measurement — decided it. The rule that
falls out: **a word goes into `NOISE` when it names a format or a level
(`full`, `complete`, `crash`, `beginners`, `intro`) and stays out when it
names a genre (`tutorial`, `talks`, `podcast`)** — a format word is dropped
from a subject's name, a genre word is the reason the playlist is not one.

**And a roman numeral is three letters the tolerance can grow into.** The
same morning's «general physics i» → `mechanics` bound «General Physics
II» at 0.94 — `findPhrase` lets a phrase pick up three letters to its right,
and `i` is one of them. «calculus i» survives only because `calculus-2`
owns the longer «calculus ii» and the index is longest-first; a course with
no numbered sibling has no such guard (`general-physics-2` is a refused
gap). The keyword kept the digit form only («general physics 1» — a digit
after the phrase is never an ending), and lost the roman-numbered titles
rather than take the wrong semester. Same trap as «pert» → «Perth», in
numerals ([data-traps.md](data-traps.md#a-roman-numeral-is-an-ending-the-tolerance-accepts)).

**Rejected 2026-09-18: the level words — `advanced`, `basic`, `basics`,
`elementary`, `fundamentals`, `essentials` — as one more `NOISE` line.** By
count they were the largest candidates yet (466 refused segments for
«advanced» alone), and by the rule above a level word is a format word. The
side-by-side probe said **+1390 / −511**, and `lost` was the whole answer:
every bare «Calculus», every «… | Electrical Engineering», the CMU «Advanced
NLP» years — because `NOISE` is subtracted from the *keywords* too, and the
catalogue names twenty-three courses by exactly such a word («advanced
calculus» is real-analysis, «basic electrical engineering» is
electrical-circuits, «elementary algebra» is school-algebra). The rule
sharpens to: **a word is noise only when no keyword is told apart by it** —
the scan is one line, in
[data-traps.md](data-traps.md#and-a-word-added-to-noise-rewrites-every-keyword-that-carries-it).
What the six would have unlocked was bought instead as keywords, one per
(word, course) where the course is the same: «advanced data structures»,
«advanced microeconomics», «applied statistics», «applied chemistry»,
«elementary linear algebra», «basic econometrics», «computer system
architecture» and twenty-one more — **+303 / −7**, the losses units and two
wrong econ-intro bindings gone ambiguous, and the readers took the round at
**11.4% refused** (320 of 361 ok; the refusals per-unit CAO chapters and
Sylow packages). The fourth pass of the pair count, which found them, had
the same top as the third (69 «object oriented programming», then IoT,
international economics, structural analysis — the `_gaps.ts` list) and is
now measured as a floor: after a channel round it yields two dozen `level +
same course` keywords, not phrases.

## The day's ledger is read from the saved bodies, the walk is priced by tier, and the wait is priced too

Three readings `_day.ts` prints since 2026-09-15, each the mechanical form
of a lesson the reports had been re-learning by hand:

- **Where the units went, by endpoint.** Every API call is one row in
  `raw_responses` with its endpoint, and `search` is the only one over a unit,
  so yesterday's and today's spend fall out of a group-by (found by bisecting
  the primary key, since `fetched_at` has no index and the table is a million
  bodies). The report copies the line. The hand-assembled version had
  `_vet.ts` at half its price for three weeks
  ([pitfalls.md](pitfalls.md#the-vet-paid-two-units-a-channel-for-three-weeks-and-the-ledger-said-one--because-the-ledger-was-assembled-from-logs)).
- **The walk, by tier.** Walked and queued playlists split into *bound*
  (≥0.75, the only tier the build shows), the *0.72 pen*, *refused* and
  *unmatched*, with videos and units per tier. The share of a day's walk on
  bound playlists is the crawl's yield, and 4% (09-14) is what a day of
  walking bins looks like — the number that would have caught
  [the queue that was ordered, not bounded](pitfalls.md#the-video-queue-was-ordered-not-bounded-and-the-back-of-the-queue-was-most-of-the-crawl)
  on its first morning instead of its fifth.
- **The pen and the push.** The 0.72 pen (alive, titled, 8+ videos, bound at
  0.70–0.75, never read) was 610 rows when it was sized on 09-03 and 8449 on
  09-15, 90% Latin-script: the channels adopted in between filled it, and it
  is a reader's seam at 0 units that only the user can open (the export and
  the build do not take the rung). And `main` ahead of `origin/main` is
  printed with what it costs — the nightly builds the site from there, so
  4 875 providers here against 309 there is 4 500 channels' recordings filed
  under `unknown` on the live site. «Waiting on the user» is written with a
  price, because the unpriced form sat in eight reports and moved nothing.

The rule under all three: **a number the day's decision turns on is printed
by the tool that opens the day, off the data, not carried in a report's
prose.** The report's job is to copy it and say what was done about it.


## A channel question is priced through its vet and its reader, and at that price it is the surplus seam

`--kind=channel` questions were carried in every report as «worth nothing per
binding — every phrasing ever asked bought zero», and `_day.ts` said to spend
on them last. Both were true of the *answer*: a channel search returns ids and
titles, nothing the rule pass can bind. Neither was true of the *seam* once
`_searched.ts`, `_vet.ts` and `_adopt.ts` existed, and 2026-09-17 measured
it end to end, in three chunks, on the round the first 770 channel questions
had never asked — the aliases under `lectures`, then `full course`:

| chunk | questions | new channels (`_searched --lang=en`) | vetted | read | accepted | bound → confirmed | units | per confirmed |
|---|---|---|---|---|---|---|---|---|
| rehearsal, thinnest 50 | 50 | 1 149 (23 a question) | 1 258 | 344 (8 batches) | 41 (3.6 / 100 vetted) | 80 → 62 | ≈6 560 | **≈106** |
| chunk 2, `lectures` aliases | 300 | 7 068 | 7 674 | 2 058 (43) | 366 (5.2) | 535 → 511 | ≈41 600 | **≈81** |
| chunk 3, rest + `full course` | 300 | 6 838 | 7 791 | 2 247 (47) | 315 (4.6) | 557 → 513 | ≈41 400 | **≈81** |

650 questions, 15 055 channels vetted, 4 649 read by 98 readers, **722
channels adopted** (`channels.yaml` 5 325 → 6 047), **1 086 bindings a
reader confirmed the same day** at ≈83 units each — and the readers refused
the channels' bindings at 7.7% and 10.2%, the faculty band, because the
channels had been read before their playlists were. Three things the
numbers say:

- **The rehearsal under-reads the seam by a quarter.** The brief is
  thinnest-first, so 50 questions go to `classical-philology`,
  `field-archaeology`, `model-theory`, `poetics` — and those channels were
  museum archives, dig-society channels and podcasts. The same phrasing on
  the catalogue's middle read 24% accepted per batch against the
  rehearsal's 12%. Read a channel rehearsal against its slice, as the
  playlist rehearsals already are.
- **The readers are the bottleneck, not the units.** A chunk of 300
  questions is ~7 000 channels to vet (an hour of `_vet.ts`) and ~45
  batches to read; the units are gone in two minutes. Ten readers at a time
  beside no crawl took ~4 minutes a batch; the day's 98 batches were about
  four hours of reader time for 722 channels. Budget the day by batches.
- **What the mechanical filter and the readers refuse is the same list
  every batch:** exam coaching (UPSC/NEET/JEE/GATE/CA and their per-chapter
  «Class 11/12» channels), institutional event and seminar archives, podcast
  and «Talks» bins, per-unit filers, and off-catalogue hobbies the alias
  words drag in («Latin» → travel and dance, «logic» → logistics). Every
  eighth line is a single lecturer's whole-semester channel, and that is the
  yield.

So the seam sits at ≈80–106 units a confirmed binding — above the channel
tiers (17–48) and the fresh English phrasing (~29), below the Russian
tail's 484 and the aliases' 245 — and `_day.ts` now prints it that way. The
pool after the day: 8 384 channel questions unasked, the next rounds being
`full course` on the remaining aliases and `lecture series`; expect the
acceptance to fall with the phrasing as it did for playlists, and rehearse
each new phrasing on 50 mid-catalogue questions before buying 300.

**Rejected on the same day:** vetting only the top of `_searched.ts`'s
ranking. The ranking's head is the multi-course hits (TED, Rick Steves,
Mindvalley Talks) and the acceptance on the long tail of single hits was
no lower than at rank 1 000 — the title heuristic below the course count
is what orders it, and it is weak. Vet the whole answer or none of it.

**The second day of the seam, 2026-09-18, measured the wear.** The pool was
walked variant-major: the last 247 `full course` questions, then `lecture
series` — 50 on a mid-catalogue slice as the rehearsal, then 300 and 140 in
brief order. 737 questions, 9 893 channels vetted, 3 599 read by 71
readers, **478 channels accepted**, and the four review rounds behind them
confirmed 1 117 bindings at 11.3% refused (the faculty band again: 320 of
361, 325 of 383, 283 of 302, 183 of 207). Priced through the ledger's
endpoint line (search 73 700 · playlists 11 179 · playlistItems 3 518 ·
videos 3 518 · channels 1 016):

| chunk | questions | new channels / q | accepted per 100 vetted | accepted per read | ≈ units a confirmed binding |
|---|---|---|---|---|---|
| `full course`, the rest | 247 | 19.3 | 4.4 | 14% | **≈111** |
| `lecture series`, rehearsal on 30 mid-catalogue courses | 50 | 7.8 | 4.9 | 15% | ≈210 |
| `lecture series`, brief order | 300 | 10.1 | 4.7 | 13% | **≈133** |
| `lecture series`, the next 140 | 140 | 10.5 | 7.0 | 21% | **≈90** |

So the seam moved from ≈83 (09-17) to **≈117** a confirmed binding over the
day, and the wear is in one column: *new channels a question* — 23 for
`lectures`, 19 for `full course`, 10 for `lecture series` — because every
phrasing after the first returns channels the earlier ones already bought,
and `_searched.ts` subtracts them. The acceptance per vetted channel barely
moved (4.4–7.0 per 100). Two readings of the rehearsal problem: on the
mid-catalogue slice a *third* phrasing found 7.8 new channels a question
against 23 on the thin end for the first, so a mid-slice rehearsal of a
late phrasing under-reads the new-channel rate and the thin-slice one
under-reads the acceptance — read both columns, and price the phrasing by
the chunk, not the rehearsal. And the channel tiers refilled by the day's
own bindings stayed the cheapest seam by an order of magnitude (168
channels vetted, 54 accepted, ≈6 units a confirmed binding) and the
smallest: they are the first look every morning and are dry by 10:20.

What is left in the English channel pool after the day: 8 297 questions,
the next phrasings `course`, `introduction`, `class`, `semester`,
`university`, `playlist`, `principles`, `advanced` — each measured lower
than `lecture series` on the playlist kind, so each is expected above ≈120
a binding on the channel kind. The seam is now the surplus one in fact as
well as in name; the readers (71 batches, about three hours at sixteen at
a time) are still the day's constraint before the units are.

## A lighter reader model was measured and refused: it costs more tokens and catches less

Tried 2026-09-23 on identical input: 150 bindings with six lecture titles each
and 48 channels that the subagent readers had already judged.

| | Opus 5.5 (default) | Sonnet 5 |
|---|---|---|
| tokens, 150 bindings | 49 K (out 8 K) | 86 K (out 24 K) |
| tokens, 48 channels | 24 K | 64 K (out 24 K) |
| bindings published | 114 | 122 |
| channels agreeing with the earlier readers | 44 of 47 | 41 of 47 |

Sonnet published 13 bindings Opus refused. Most were the audit's own shapes:
lectures tagged `#gateexam #csirnet`, Beethoven performances filed as music
history, a linked-list unit filed as data structures, textbook exercise
walkthroughs. It also refused three channels both Opus and the earlier readers
accepted, one of them as «off-catalogue» management. The budget is counted in
tokens, and Sonnet spent more of them, so it saved nothing and read worse.
`_read.ts` keeps the session's default model. Cutting the lectures from eight
titles of 90 characters to six of 70 barely changed Opus: it made the same
publish decision on 140 of 150 rows.

## A refusal names its kind, and one table says what each kind does

**The case:** the 2026-09-23 audit refused a quarter of the published catalogue,
and the refusals were a compilation on the right subject, an exam drill, a
chapter, a vendor's product clips. One `not-a-course` for all of them meant
either showing all of it or losing what a student before an exam came for.

**The practice:** the reader answers a verdict *and* a `kind`
(course / collection / exam / chapter / fragment / offtopic / junk), and
[lib/disposition.ts](../../scripts/lib/disposition.ts) is the only place that
maps a kind to a fate — published, published but hidden (`curation`),
`irrelevant`, `removed`. The build, `cache:dispose`, `_read.ts` and the
importer all read that file; none of them re-states the table. A new fate is a
row there, not a condition in four scripts.

**And what is refused is kept small, not deleted.** `cache:dispose` keeps the
playlist row and eight sample titles and drops the video rows — the analysis a
refusal might need later reads the sample, and the space (5.5 M rows) goes.

## A reader's rules have a version, and old verdicts are re-read by the budget, not by hand

**The case:** the lectures and the kind made 41 000 title-only verdicts out of
date on 2026-09-23. Re-reading them at once is ~10 M tokens; the harvest has
~450 K a day for reading.

**The practice:** `READER_VERSION` (lib/review.ts) is stamped on each verdict;
`reviewQueue` returns `fresh` (never judged, or the binding moved) and `stale`
(an older version, still in force), and the export cuts batches in that
order. `_read.ts` stops at the budget, the importer stamps what it read, the
next day starts after it. A brief change that alters what a verdict means is
a bump — nothing else.

## `_audit.ts` after every `make data` that follows a reading round

Checks every published row, not a sample: current-version verdict on this very
pairing (or a hand binding a current reader has seen), kind ↔ curation, the
8-video floor, alive, and that its lectures are in the cache (the last fails on overlapping playlists until `videos` is keyed per playlist — data-traps.md). Exit 1 on any
violation; `--out=` writes the suspicious visible rows (short medians, junk words,
bins) in batch shape for a second, blind `_read.ts` pass. On 2026-09-27 the blind
second read of 2389 rows agreed on 94% of a random 588; the disagreements were
settled by hand (107 changes) — that pair of numbers is the catalogue's error bar.

## Sonnet 5.5 re-measured as a reader (2026-09-30): closer, still not cheaper in tokens

Pen batch-003 (150 rows, lectures included) read by both. Opus 5.5: 47 K, 77 published.
Sonnet 5.5: 64 K, 68 published; same verdict on 130 of 150. Sonnet published 7 Opus
hid as exam/collection (test prep, «quick tips», exercise walkthroughs) and refused 16
Opus published — mostly exam coaching and single chapters, i.e. it errs strict.
Better than Sonnet 5 on 09-23 (86 K, 13 wrong publishes), but a Sonnet pre-screen with
Opus confirming its passes costs 64 K + ~21 K > 47 K: the input rows dominate, so a
«dirty» first pass saves nothing in tokens. It only pays if the budget is priced by
model (Sonnet's own weekly pool), not by raw tokens.
