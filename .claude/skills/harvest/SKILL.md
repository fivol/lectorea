---
name: harvest
description: >-
  Spend a whole day of YouTube quota on the Lectorea catalogue and leave it
  confirmed and published. Use for "прогони пайплайн", "добей лимиты",
  "сделай итерацию данных", "наполни базу курсами", or when a loop wakes up
  after the quota reset at 10:00 MSK / midnight Pacific. Covers the crawl, the
  free seams, the search hunt, the reader pass that confirms bindings, and the
  publish the nightly job depends on.
version: 1
---

# A day of the catalogue

95 000 units arrive at **midnight Pacific — 10:00 MSK** and expire at the next
one, whether or not anything used them. This skill spends them, and spends them
on material a reader has confirmed, because a binding nobody confirmed never
reaches the site.

This page is the loop: what to check, in what order, and when to stop — and it
is the whole of what a run reads before it starts. The reasoning behind each
step is in [docs/agents/iteration.md](../../../docs/agents/iteration.md) and
[data-traps.md](../../../docs/agents/data-traps.md); grep them for the step you
are on, never read them through (the budget below is why).

## The budget — one session, 1 000 000 tokens

A run is one Claude Code session and gets one session's worth: **1 000 000
tokens put into a context** — `input + cache writes + output`, summed over the
session, any subagent it starts and every reader it launches. Cache reads are
printed beside the total, not counted in it: a session re-reads its own context
every turn by design. Until 2026-09-18 a run spent **6–13 M**, 80–90% of it in
74–137 reader subagents a day, each carrying ~50 K of system prompt, tools and
memory before it had read a line of its 7 K batch
([pitfalls.md](../../../docs/agents/pitfalls.md#a-reader-subagent-cost-fifty-thousand-tokens-before-it-read-its-batch)).
`_day.ts` prints the run's total on its `tokens:` line, read off the session's
own transcript ([lib/tokens.ts](../../../scripts/lib/tokens.ts)), and names the
close when it is due.

- **No subagents.** Batches are read by `pnpm tsx scripts/_read.ts <dir>` — one
  headless `claude -p` per batch whose whole prompt is the brief, the course
  list and the rows: ≈37 K tokens a 150-row review batch — its first six
  lecture titles included — and ≈24 K a 48-channel batch, against 80–130 K and
  60–80 K as subagents that saw no lectures. On title-only rows it agreed with
  the subagent readers on 91% of 150 bindings and 94% of 48 channels; with the
  lectures it refuses ~15% of what they had passed, which is the point
  ([references/review-brief.md](references/review-brief.md), «Read the
  lectures»). It checks every answer row by row, writes the
  `verdicts-NNN.json` the importers already read, resumes past a batch that has
  one, and **stops itself** before the run's total passes 900 K.
- **The split, roughly:** the session ≤ 450 K, reading ≤ 450 K, 100 K kept for
  the close. Reading goes to the review round first — ≈250 tokens a binding it
  confirms, on material the crawl has already paid for — and to channel batches
  with what is left, ≈500 tokens a channel of which one in six to ten is
  accepted. So a day reads its bindings and **a few hundred channels, not 6 000**:
  the channel seams are now paced by tokens, not by units, and a vetted list
  the day cannot read waits in its `vetted.json` for tomorrow.
- **The session stays small.** This page and yesterday's report — `sed -n
  '/^## Left for tomorrow/,$p' .stats/harvest/<yesterday>.md` — are the whole
  start. The notebook in `docs/agents/` is ~70 K tokens; it is consulted by
  `grep -n '^## ' docs/agents/<page>.md` and one entry read with `sed -n`, when
  a symptom names it. Every command's output is capped (`2>&1 | tail -n 15`),
  logs are read with `tail -n 5` or `grep -c`, and a long step runs in the
  background with one waiter and is not polled.
- **At 60% of the budget no new seam starts; at 90% the day closes** —
  commit, `pnpm cache:publish`, the report — whatever the ledger says. Units
  that expire unspent cost nothing tomorrow; a run past its budget costs the
  user's week.

## Ground rules — these are not style

1. **One writer on `data/cache.db` at a time.** A crawl and a hunt at once kills
   the crawl with `SQLITE_BUSY_SNAPSHOT` and the busy timeout does not cover it.
   Reading alongside is safe and is how you watch progress — but check which
   half a tool is in, because the price of guessing is the crawl:

   | safe during a crawl (`readonly`) | a second writer — wait |
   |---|---|
   | `_refusals` `_noisy` `_winners` `_markers` `_gaps` `_holes` `_yield` `_sbs` `_searched` `_read` | `_probe` `_hunt` `_vet` `_merge` `_review` `_adopt import`* `_sweep --write` |
   | `pnpm stats`, `data:build`, any `openDb({readonly:true})` one-liner | `make match`, `make mine`, `playlist:add`, `data:*` |

   `_probe.ts` is the surprising one: it opens a writable connection because the
   rule pass it replays writes its verdicts — and it diffs against `matches`,
   so under a crawl it reports the crawl. `_sbs.ts` asks the same question
   read-only, side by side (`--keywords=extra.json` for a keyword change,
   `--rules=<copy of lib/rules.ts>` for a module edit), and is the one to
   reach for while anything else is writing. \*`_adopt import` writes the
   YAML files only and reads the cache read-only — safe beside a vet.
2. **The day is the Pacific one.** `quotaDateKey()`, never `date()`, never the
   local date.
3. **Nothing is written without `--apply`.** `_probe`, `_merge`, `_vet`,
   `_refusals` look by default. **`_hunt` is the exception:** it *asks* its
   questions with or without the flag — 100 units each, written to `searches`
   either way — and `--apply` gates only the queueing. So there is no free
   dry run of a hunt; run it with `--apply` on the path you mean to keep, and
   a second run on the same path carries the first one's candidates forward
   ([pitfalls.md](../../../docs/agents/pitfalls.md#_huntts-without---apply-is-not-a-look--it-buys-the-answers-and-the-report-was-their-only-copy)).
4. **Never commit** `data/cache.db`, `.env`, `public/data/`. Commit an explicit
   list of files — the working tree is shared with other sessions.
5. **A keyword change is a guess about 100 000 titles.** Baseline → edit →
   `_probe.ts` → read both `gained` and `lost`. No probe, no commit.
6. **The free seams run before the paid ones.** Matching is free and decides
   what the expensive video walk buys first.

## 0 · Orient — one command, free

```bash
pnpm tsx scripts/_day.ts --release
```

Read-only and safe beside anything already running. It prints the ledger and the
hours left on it, what is queued and what that would cost, how many search
questions are still unasked, how many bindings wait on a reader, whether the
release is a generation this cache does not descend from — and then names the
next move for each.

Since 2026-09-15 it also prints **what the units bought**, off the data rather
than off the logs: yesterday's and today's spend by endpoint (the report's
«where it went» row — copy it, never assemble it by hand; the hand version had
`_vet.ts` at one unit a channel for three weeks while the bodies said two), the
walk split by tier — how much of what was walked is on a playlist a course
claims, and how much on the refused bins that are never shown — the pending
queue by the same tiers, the size of the 0.72 pen, and how far `main` is ahead
of `origin/main`. **The tier line is the one to read before spending a unit:**
on 09-13 and 09-14 the crawl walked 59 000 units a day of which 89% of the
videos were refused-tier, and the reports priced it «12 units a playlist»,
which looked ordinary
([pitfalls.md](../../../docs/agents/pitfalls.md#the-video-queue-was-ordered-not-bounded-and-the-back-of-the-queue-was-most-of-the-crawl)).

**If yesterday has no report, yesterday's session died — read its scratchpad
before spending.** The scheduled session is killed without warning (exit 137
on 2026-09-11, 1.3 h in), and what it leaves behind is not lost, only
unfiled: `verdicts-*.json` its readers wrote and `_review.ts import` never
ran, a `vetted*.json` bought with units and never read, an export nobody
handed out. On 2026-09-12 the previous scratchpad held **1251 verdicts and
2000 vetted channels** — a reading round and 4000 units, free for the
importing. The scratchpads are session-keyed:

```bash
ls -lt ~/.claude/projects/-Users-fiobond-Documents-Projects-lectorea/*.jsonl | head -3   # the last session's uuid
ls /private/tmp/claude-501/-Users-fiobond-Documents-Projects-lectorea/<uuid>/scratchpad/  # its verdicts, vetted, review, adopt
```

`_review.ts import <dir>` and `_adopt.ts export <vetted.json> <dir>` read
them as they are; both validate against the batch files beside them.

**A session the user stopped is the same case, and it is not a sibling.** On
2026-09-14 the day session was interrupted one command short of the close
(`make mine → make data → _day.ts --release` refused at 14:25 MSK); it
reported its state, said «жду указаний», and its `claude` process was still
alive seventeen hours later with a dead `until … make pipeline` waiter under
it. Every cheap signal read as "somebody is here". The transcript tail is the
tie-breaker: a session that has been waiting on the user for hours owns
nothing, and the next wake closes its day — walks the tail, commits its
tree, publishes, writes its report — exactly as it would for a killed one.
Do not message it; a message wakes it, and then there are two. Also
check `git status --short` for the edits it never committed — they are the
harvest's own, documented in `docs/agents/`, and belong in the day's commit
once `pnpm typecheck` passes.

**If the release has moved, settle that before spending a unit.** `pull`
deletes the playlists a search bought here; `publish` deletes the videos the
nights walked; both do it silently. When both sides hold rows the other lacks
the answer is the union, which deletes nothing.

**Unless the release is this cache's own generation, re-stamped.** The nightly
restores whatever was published, crawls it and publishes the result under a
new `published_at` — and on a laptop day its one key shares a project with
one of the laptop's, so it crawls nothing and the release is the morning's
publish with a new stamp on it. Since 2026-09-14 the stamp carries `parent`
(the generation the publisher restored) and `spent` (what its own keys bought
on top), and `_day.ts --release` reads both: *"this cache's own generation
re-published by the nightly, which spent 0 units on it — nothing to merge"*
is the whole answer, and the 1.6 GB download below is not worth the disk it
takes. A stamp older than that has no lineage; then the nightly's run log
says the same thing — `gh run view <id> --log | grep потрачено` — and
`потрачено 0` means the union would insert nothing. Otherwise:

```bash
S=<scratch dir>
gh release download data-cache --repo fivol/lectorea --pattern cache.db.gz -D "$S" --clobber && gunzip -f "$S/cache.db.gz"
pnpm tsx scripts/_merge.ts "$S/cache.db"           # the table of what each side holds alone
pnpm tsx scripts/_merge.ts "$S/cache.db" --apply   # ~3 min, and it stamps the generation
rm -f "$S/cache.db"                                # 1.6 GB a day, and three days of it killed a publish
```

The merge is a writer. Finish it before anything else starts. **And delete
the download once it is merged** — the scratchpad is session-keyed, so a copy
left behind is invisible to every later session, and on 2026-09-13 three of
them had filled the volume to 611 MB free before `cache:publish` found out
([pitfalls.md](../../../docs/agents/pitfalls.md#the-publish-died-on-a-full-disk-and-the-disk-was-full-of-the-release-itself)).

## 1 · Spend — `make pipeline`, in the background

```bash
nohup make pipeline > "$S/pipeline.log" 2>&1 & echo "pid $!"
```

`import → discover → mine → match → refresh → subscribers → match → authors →
embeds → build`. It outlives the 600 s tool timeout; watch `cache.db` rather
than the log, which buffers:

```bash
pnpm exec tsx -e "import {openDb,quotaDateKey} from './scripts/lib/db.ts';const db=openDb({readonly:true});console.log(db.prepare(\"SELECT count(*) c FROM jobs WHERE status='pending' AND type='videos'\").get(),db.prepare('SELECT COALESCE(sum(spent),0) s FROM quota WHERE date=?').get(quotaDateKey()));"
```

Two lines in the log are not failures: `pagination repeats after N pages —
stopping` is the guard working, and `0 of N channels due` means the 30-day
discovery window is closed. A failed step does not stop the run; it is named at
the end and the exit code carries it.

**Do nothing else that writes while this runs.** The reading half of phase 2 is
what the wait is for; its writing half — `_probe`, `make match FORCE=1` — waits
for the pipeline to end.

**Price the walk per binding, not per playlist.** Tier 4 — refused, or huge and
unclaimed — is parked since 09-15 and no longer walked, but the reading stays
mandatory: if `_day.ts` says less than a third of the queued units sit on
playlists a course claims, the crawl is a *mining* crawl — it buys
descriptions for `make mine`, not bindings — and it takes the day's surplus
after the seams that bind, not the first 50 000 units. A day's crawl is judged
by the bindings it published, and a crawl that published few is the reason to
read the tier line, not a normal day.

## 2 · While it spends — bind what is already on disk (free)

The cheapest phase and the one most often skipped. A course is thin either
because nothing was crawled for it or because what was crawled never bound, and
the two want opposite work.

```bash
pnpm tsx scripts/_refusals.ts                 # the five buckets, by count
pnpm tsx scripts/_refusals.ts no-phrase out.json
```

Cluster by the **longest cleaned clause**, never by video count — video count
ranks topic bins to the top and real courses are 10–90 videos in the middle. A
clause that repeats across eight playlists is one keyword.

Then, for every keyword or `NOT_A_COURSE` word considered:

```bash
git stash push -- data/keywords data/aliases   # baseline if the tree is dirty
pnpm tsx scripts/_probe.ts                     # gained / lost / changed
pnpm tsx scripts/_probe.ts gained              # and read the titles
pnpm tsx scripts/_probe.ts lost
```

Also free, and each answers a different failure:

| | |
|---|---|
| `_noisy.ts 6` | keywords that claim and never win — removing them costs nothing |
| `_winners.ts` | keywords that win **wrongly**; the fix is `?` in front, which keeps the word for search and hides it from the rules |
| `_markers.ts <word>` | what a refusal word would clear, and what it would cost |
| `_gaps.ts` | is a missing course worth adding — waiting / taken / refused |
| `_holes.ts` | channels the catalogue keeps choosing and never crawls |
| `_sweep.ts` | rows no rule can reach: impossible ids, titleless deferred playlists |

Russian traps that keep coming back: the inflection tolerance is three letters
**after** the phrase, so every feminine subject in `-ия` is invisible in the
genitive — store «химии», «биологии», «математики» by hand. A level qualifier
(«школьн…», «8 класс») is **not** noise: it is the only thing telling
`school-algebra` from `abstract-algebra`.

Nothing here reaches the catalogue until:

```bash
make match FORCE=1 && make data
```

Without `--force`, a keyword change reaches nothing already bound — which is
usually the half it was written to correct. Run it after the pipeline, not
during.

### The channel seam — `_holes.ts` → `_vet.ts` → readers → `_adopt.ts`

The one seam that has beaten search per published binding (48 units against
the late English qualifiers' 62–94 on 2026-09-10) and the one that punishes a
skipped step hardest. `_vet.ts` costs a unit a channel — a page of its
playlists, which names its owner; until 09-15 it paid a second unit for a
`channels.list` it read only the title from, 12 377 of them on 09-14, and the
ledger called it one — and prints the twelve largest playlists; **the decision is made on those titles, never on
`courseLike`** — a *unit* of a course («WKB Approximation ( Quantum
Mechanics )») clears every number and is what a reader then refuses at 54%.
So the vet output is read before a unit of crawl is spent on it:

```bash
pnpm tsx scripts/_holes.ts 2 --candidates=300 > "$S/holes.txt"        # free: value per unit of looking, vet-ready
pnpm tsx scripts/_vet.ts "$S/holes.txt" "$S/vetted.json"              # 1 unit a channel — spend expiring units on it
pnpm tsx scripts/_adopt.ts export "$S/vetted.json" "$S/adopt"         # batches of 48 + courses.txt, exam drill refused mechanically
pnpm tsx scripts/_read.ts "$S/adopt" 2>&1 | tail -n 5                 # ≈24 K tokens a batch; brief: references/channel-brief.md
pnpm tsx scripts/_adopt.ts import "$S/adopt" --apply                  # → channels.yaml, providers.yaml, channels-refused.yaml
make discover && make match && make refresh && make match             # then the review round
```

The readers cost no unit and ≈500 tokens a channel, touch no database, and
about half of what `_vet.ts` passes is refused on the titles — 342 of 625 on 2026-09-11, 1177 of 1882 on
09-12. A batch that comes back mostly accepted wants re-reading. `_adopt.ts
import` writes every refusal to `channels-refused.yaml` with its reason, so
`_holes.ts` never proposes it again, and checks that every provider resolves —
a channel whose provider is missing is filed under `unknown` in silence (UCI
Open was, for a fortnight).

**When the multi-binding list is spent, the single-binding tier is next, and
it is worth it ordered.** `_holes.ts 1 --lang=en` ranks the channels holding
one confirmed binding by shelf evidence and Latin-script titles; on 2026-09-12
two rounds of 1200 accepted 38% and 31%, and the bindings they bought were
refused at 21% and 15% by the playlist readers — the seam's whole day came to
about 20 units a published binding. Three things keep it that cheap: a
reader-refused binding no longer counts as a hole, a channel with one
course-like playlist at most is refused before a reader sees it, and the
verdict files are validated back through YAML before anything trusts them.
The loop is `_holes.ts 1 --lang=en --candidates=1200 → _vet.ts (≈1300 units
since 09-15; 2500 before it)
→ _adopt.ts export → _read.ts → import --apply → make pipeline`, about ninety
minutes a round, and a round vetted on the day's last units is tomorrow's
first discovery. **Vet what the day can read:** 1200 candidates are ~25
batches after the mechanical refusals, ≈600 K tokens — more than a day's
reading. Vet ~400 (≈350 units) a round, and leave the rest of the ranking
for tomorrow rather than a `vetted.json` nobody reads.

## 3 · The hunt — only on quota the crawl cannot spend

`search.list` is 100 units against a video walk's 2.3, so it is worth it in
exactly one case: **units that would otherwise expire.** When phase 1 ends with
the video queue empty and the ledger still has room, that case is here.

First refill the queue for free — the seam refills *after* the crawl, not only
before it, because the crawl just put fresh descriptions on disk:

```bash
make mine && make match
```

Repeat while it returns thousands. Only when it returns little:

```bash
pnpm tsx scripts/_hunt.ts "$S/hunt.json" --kind=playlist --min=999 --variant=all --budget=<left − 6500> --apply
```

- **`--budget` is the questions, not the run.** The ownership probe that
  follows is bounded by the candidates and spends *past* the flag — 5584 units
  on 2026-09-02, on top of a 76 000-unit budget, which took the day five units
  over its ceiling. Reserve the previous day's candidate count plus a little:
  `--budget ≈ left − 6500`. The 65 questions that costs are what keeps the
  90 units the review round needs
  ([pitfalls.md](../../../docs/agents/pitfalls.md#_hunt---budget-bounds-the-questions-not-the-run-and-the-metadata-pass-is-what-gets-squeezed-out)).
- **`--kind=playlist` first.** Every `--kind=channel` phrasing ever asked has
  bought **zero** bindings *on its own* — it answers with ids, not playlists.
  Read through the channel seam it is a different thing: `_searched.ts
  --lang=en` lists what the answers hold in neither channel file, `_vet.ts`
  prices them at a unit each, `_adopt.ts export` cuts them for readers.
  Measured 2026-09-17 on the `lectures` alias questions (the round the
  first 770 channel questions never asked): ≈23 new channels a question,
  3.6 accepted per 100 vetted, **≈106 units a confirmed binding** on the
  thinnest courses, and about a reader-batch of 48 channels for every 9
  bindings. So it is the surplus seam once the English playlist pool is
  spent — above the ~100 line, below the Russian tail's 484 — and it wants
  the readers more than the units: 300 questions is 7 000 channels to vet
  and ~45 batches to read, ≈1.1 M tokens — more than a whole run. Ask
  ~40 questions a day (≈900 channels, ≈10 batches), not 300.
- A question is asked once, ever. `N questions skipped — already bought` is the
  `searches` table doing its job, not a bug.
- Run it **alone**: it writes to `cache.db` on every call.

### Aim it at English first

The launch audience reads English, and `playlistCount` cannot see that: a course
with forty Russian recordings and none in English is full by the total and empty
to half the readers. `--lang=en` makes the brief mean **thin in English** and
asks only English questions, so a day is not half spent on the language that is
already covered:

```bash
pnpm tsx scripts/_hunt.ts "$S/hunt-en.json" --lang=en --min=8 --kind=playlist --variant=all --budget=<left − 6500> --apply
```

`_day.ts` prints the coverage and names the holes, and the number to watch is the
count of courses under four English recordings rather than the overall share.
Two things follow from how the catalogue is actually built:

- **English is already the larger half** — 8115 of 11 816 published playlists on
  2026-08-27, with two courses holding none (`poetics`, `classical-philology`)
  and nine under four. The work is depth on named courses, not a general tilt.
- **The English seams are different ones.** The material is on NPTEL/IIT, MIT
  OCW, Open Yale, university channels and individual teachers, and the phrasings
  that pay for it are `lectures`, `lecture series` and `full course` — the three
  that measure highest. `--lang=en` and the `en` half of `QUALIFIERS` are the two
  levers; a Russian phrasing added on a launch week is the wrong 47 200 units.

### When the pool is empty

An exhausted pool is a dimension, not a wall. The pool is
course × name × language × **phrasing** × kind, and the cheap dimension is the
phrasing: one word in `QUALIFIERS` ([scripts/lib/questions.ts](../../../scripts/lib/questions.ts))
is 472 questions and 47 200 units, so two of them are a day.

Choose it by measurement, never by ear:

```bash
pnpm tsx scripts/_yield.ts     # what every phrasing already asked has bought
```

and count how the catalogue's own confirmed titles are worded — a word that
appears in a hundred of them is a question worth 100 units, one that appears in
six is not:

```bash
pnpm exec tsx -e "import {openDb} from './scripts/lib/db.ts';const db=openDb({readonly:true});const t=db.prepare(\"SELECT p.title FROM playlists p JOIN matches m ON m.playlist_id=p.id JOIN verdicts v ON v.playlist_id=p.id AND v.verdict='ok' WHERE p.alive=1 AND m.confidence>=0.75 AND p.title IS NOT NULL\").all().map(r=>r.title.toLowerCase());for (const w of ['класс','практикум','tutorial','series']) console.log(t.filter(x=>x.includes(w)).length, w);"
```

**Yield falls with vagueness, and that is the rule for choosing.** en `lectures`
bought 19.7 bindings per 100 units, `for high school` 13.6, `lessons` 12.4,
`lecture series` 11.7, ru «лекции» 10.7, `full course` 10.1 — against the bare
`course` 3.9 and «основы» 2.7. So the word to add is a *specific, lecture-hall*
one, not the biggest untried dimension. A bare course name with no qualifier at
all is 472 unasked questions and was left out for exactly this: it is the
vaguest phrasing there is, and a vague phrasing returns the topic bin rather
than the semester. Rejected on the title count: «полный курс»,
`university course`, `online course`.

**Two corrections measured on 2026-09-02, before the next phrasing is chosen.**

- `lessons`, `for high school` and `crash course` sit in **`SCHOOL_QUALIFIERS`**,
  not `QUALIFIERS` — they are asked only for the seven `stage: school-*` courses,
  which is why `_yield.ts` shows them at 20 queries each. Their 12.05 and 11.95
  per 100 units are measured on that small, well-aimed slice and are **not**
  evidence they would pay across all 236 courses. Reading them as untapped
  general phrasings is a 47 200-unit mistake waiting to be made.
- The shortlist for a new **en** qualifier, counted off the catalogue's own
  14 812 confirmed titles: `principles` **187** is the only candidate in the
  range of a phrasing that already pays (`full course` 209 → 7.54). Rejected on
  the same count: `tutorial` 76, `complete course` 75, `module` 36,
  `fundamentals` 28, `unit` 27, `seminar` 4, `workshop` 0. And rejected despite
  a *high* count — `theory` 754, `series` 210 — because both are subject words
  ("Number Theory", "Fourier series") rather than qualifiers, so they buy topic
  bins and duplicate course names. So: rehearse `principles`, and nothing else,
  the next time the pool needs reopening.

**Rehearse before handing it a day.** A phrasing is 47 200 units and the report
only prints at the end, so buy 50 questions of it first — `--budget=5000` — and
read the survivor and collection rates. The `searches` table makes the rehearsal
free of waste: the second run asks only what the first did not. A 3100-unit
rehearsal is what would have caught the 70 000-unit channel hunt that came back
unranked.

**And read the rehearsal against its own slice, not against the last run.** The
brief is sorted thinnest-course-first, so the first fifty questions of a *new*
phrasing go to `poetics`, `ethnomusicology`, `field-archaeology`, `typology` —
the courses that are thin because the material does not exist, and the hardest
fifty there are. On 2026-08-27 that read as 0.84 playlists queued per question
against the previous round's 4.12, and almost all of the gap was the slice: the
previous round's questions had been left over from a run that had already
covered the thin end. Compare like with like, or take the honest reading, which
is that a rehearsal on the thin end measures the *courses* and not the phrasing.
`_yield.ts` answers it properly the next day, out of the saved bodies, for
nothing.

## 4 · Confirm — nothing publishes on the rules' word alone

**The rule the user set (2026-09-28): every binding reaches the site through a
reader who saw its title, its numbers and its lecture titles — no acceptance
and no course assignment by criteria alone.** Rules only choose what a reader
is asked; a person's `overrides.yaml` is the one other door. So the export
sends no row without lectures (it waits for its walk — `_day.ts` counts them),
a verdict records how many lectures it saw (`verdicts.lectures`), and one given
on none publishes nothing and is asked again. The lectures come from
`playlist_videos` — each playlist's own list — never from `videos`, which a
shared lecture leaves for whichever playlist was walked last.

`08-build.ts` publishes a binding only when `verdicts` says `ok`, and **an
absent verdict counts as not confirmed.** A day that bound anything new ends
here or the day is invisible.

**Resolve the metadata before exporting.** A search-seam binding is exportable
long before `playlists.list` has said how many videos it holds, and the brief
leans on that count for three of its refusals. `export` now skips rows without
one, so skipping this step does not corrupt a round any more — it silently
shrinks it, and on a search-seam day it shrinks it to **nothing**: the gate is
`video_count > 0`, a search-seam row carries `video_count = 0` (not `NULL`, so
`IS NOT NULL` is the wrong check), and 2026-09-02 exported **0 of 1796** until
the pass had run. `_day.ts` will still promise you the batches; believe the
export. The pass is 50 playlists to the unit:

```bash
pnpm data:refresh --metadata    # 2989 rows cost 63 units on 08-30
pnpm tsx scripts/_review.ts export "$S/review" --size=150
```

One batch per 150 unconfirmed bindings, plus `courses.txt`. Read them with the
brief [references/review-brief.md](references/review-brief.md), four calls at a
time, inside the budget:

```bash
pnpm tsx scripts/_read.ts "$S/review" 2>&1 | tail -n 5     # ≈37 K tokens a batch
pnpm tsx scripts/_review.ts import "$S/review" && make dispose data
```

**The export is the whole queue, and the old verdicts ride at its end.** New
bindings come first; after them every verdict given under a reader older than
`READER_VERSION` ([lib/review.ts](../../../scripts/lib/review.ts)) — published
ones first, the top of each course before its tail. Those stay in force until
re-read, so there is nothing to finish: `_read.ts` reads until the budget
stops it, `import` stamps what it read with the current version, and tomorrow's
export starts after it. On 2026-09-23 that tail was ~40 000 rows (v1, title
only), about three weeks of the reading budget. **When a change to the brief
changes what a verdict means, bump `READER_VERSION`** — never re-read by hand,
and never past the budget. `make dispose` after the import is what turns a
fresh `not-a-course` into a purged row and an `ok` + `exam`/`collection` into a
hidden type ([lib/disposition.ts](../../../scripts/lib/disposition.ts)).

The export carries each playlist's median lecture length and first six lecture
titles, and the reader judges on those before the title: a title is what the
rules already read. `_read.ts` numbers the rows, so a reader never copies an id
back, and writes
`verdicts-NNN.json` beside each batch only when every row is answered once with
a verdict the importer takes; a batch that fails twice stays unread and is
named. A batch it stopped before for the budget is tomorrow's first read.

`import` validates count, ids and duplicates against the batch and turns an
invented course id into a refusal rather than a dangling reference. Both guards
have fired on real runs.

**What the numbers should look like.** Roughly a quarter is refused, and the
rate tracks the *seam* rather than the rules: a faculty channel comes back at
15%, a wide search or a mined day at 30–46%. So

- a batch that returns **100% `ok` is a reason to re-read it**, not a good day;
- a mined day is about **twice** the reading per published binding — budget it.

`export` also re-asks bindings whose *course* moved since they were judged: a
verdict answers a pairing and stops applying when the pairing changes. A keyword
change therefore drags a short review round behind it, and that round is part of
the change rather than optional.

## 5 · Verify, publish, and leave the night a queue

```bash
pnpm tsx scripts/_probe.ts        # what the day's rule changes did overall
pnpm stats && open .stats/dashboard.html
make check                        # typecheck, test, data:build, i18n, build
```

Commit an explicit list of files (the tree is shared), then — and this is the
step whose absence wasted the nights of 2026-08-25 and 08-26, which crawled
**five videos between them**:

```bash
make mine                         # free: turns today's crawl into tonight's queue
pnpm cache:publish                # ~4 min; or `make publish` to deploy the site too
```

**But do not hold anything back for it.** The runner's `YOUTUBE_API_KEY` is
the same Google Cloud project as the laptop's `YOUTUBE_API_KEY2` — measured on
2026-09-02 from the `quota` ledger's key fingerprints, and the reason 09-01's
night ended `потрачено 0` against a 5277-playlist queue. So the pool is 95 000 a
day shared, not 104 500, and a queue saved for the night is a queue nobody
walks. Crawl it locally; a `jobs` row waits for free, a key does not
([pitfalls.md](../../../docs/agents/pitfalls.md#a-delayed-github-cron-lands-in-the-middle-of-the-pacific-day-and-the-night-buys-nothing)).
The only change that adds units is an eleventh project's key as the runner's
secret, and that needs a human.

The nightly `refresh.yml` is *scheduled* for **08:30 UTC** — but GitHub has delayed
it by eleven and twelve hours (see
[pitfalls.md](../../../docs/agents/pitfalls.md#a-delayed-github-cron-lands-in-the-middle-of-the-pacific-day-and-the-night-buys-nothing)),
and a delayed run wakes inside the laptop’s own Pacific day with the key already
spent, ending `потрачено 0`. It restores the release and
crawls *that*. It has **one** key — 9500 units, about 3200 playlists — so aim
`make mine` at roughly that and treat the surplus as backlog. A day of local
crawling that was never published is invisible to it, and an empty queue makes
the night worth nothing at all.

**And it never mines** — `cache:restore → data:discover → data:refresh` is the
whole job, so the queue it walks is exactly the one you publish. Once the queue
is down to about 3200, **stop crawling**: local units buy questions and discovery,
the night's key buys nothing but a queue that already exists. Walking those
playlists yourself and refilling by mining does not work — mining halves every
round (2695 → 1326 → 685 → 343 on 2026-08-27), and that day handed the night
1000 units of work against a 9500-unit key
([pitfalls.md](../../../docs/agents/pitfalls.md#the-nights-key-was-left-with-nothing-to-spend-it-on)).

**Check the release once more, immediately before publishing.** The quota resets
at 07:00 UTC and the nightly runs at 08:30, so a run that starts at the reset and
takes three hours has the night landing *in the middle of it* — the union done in
phase 0 was of the night before last. `cache:publish` replaces the release
wholesale, so publishing over a night nobody merged is how it disappears. One
stamp and one dry-run table say whether it happened:

```bash
pnpm tsx scripts/_day.ts --release      # "this cache descends from it" or it does not
```

Then report: units spent of the budget, playlists and videos before/after,
bindings added and confirmed, refusal rate, what the rules learned, what is
left for tomorrow — and **what waits on the user, priced**: the commits
`origin/main` lacks and the providers the site therefore files under
`unknown`, the rows left in the 0.72 pen, the courses `_gaps.ts` names with the
playlists waiting for each. A day's summary that ends «waiting on the user»
without the cost of the wait is how 38 commits and 4 500 providers sat
unpushed for eighteen days while the nightly rebuilt the site from a
309-provider file.

### Adding a course — the routine may, by this test

`_gaps.ts` names subjects the catalogue lacks. The day adds one itself — no
user round-trip — when **all** hold, and files the refusal in the report when
not:

1. **waiting ≥ 20** alive 8+ playlists, most of them semester courses by their
   titles (`_gaps.ts <id>`): «Thermal Engineering-II», «Biophysics — Dr. …» —
   not an exam drill list, not a seminar or workshop series, not one channel;
2. **a discipline with a syllabus**, taught as its own university course — not
   a topic of a course we have (that is a keyword on it), not a research area;
3. **`_probe.ts` after the edit**: `lost` ≤ 10 and every lost row a title that
   honestly names two subjects; `changed` only the moves intended.

Then `pnpm course:new <id> --domain=… --stage=… --deps=…`, the ru/en title and
description, keywords with no duplicate across courses (`pnpm check:i18n`
names one), `make match FORCE=1`, and the review round. The course stays
hidden until a reader's `ok` gives it material. Commit the four data files
with the day.

Measured 2026-09-28: added `thermal-engineering` (44), `public-health` (33),
`biophysics` (22); `_probe` +67 / −7 / ~6. **Refused:** `art-theory` — its 34
are film and fashion «aesthetics», noise; `homological-algebra` exists and
`cohomology` is already its keyword — what waits is research seminars.
Moving a neighbour's keyword costs its real courses: «community medicine»
under `public-health` took three epidemiology courses (a department name),
and «applied thermodynamics» is as often plain engineering thermodynamics —
both left where they were.

## The stop condition

The day is done when the token budget says so (`_day.ts`: *close the day now*),
**or** the ledger is empty, **or** all three of these hold: the video queue is empty, `make mine` returns little, and the question
pool is empty with no phrasing worth its 47 200 units. Anything else is quota
left to expire.

**But a unit is not a unit, and the order of spending is the whole game.**
Units expire, so spending them all is right; spending the *first* 50 000 on
the seam that pays least is not, because the scarce things are now the
session's hours and the readers, not the ledger — the English seams have been
at or near their floor since 09-14. So, every day, in this order:

1. the free seams first — the review round, the refusal buckets, and the 0.72
   pen (opened 2026-09-28: `_review.ts export` cuts it after the new bindings,
   Latin titles first, and an `ok` publishes it — 62% `ok`, ≈480 tokens a
   confirmed binding on its first 900 rows). Of the reading, the review round
   and the pen go before any channel batch: ≈250–480 tokens a confirmed
   binding against ≈3 000 through a channel;
2. then the seam with the lowest *measured* units per confirmed binding —
   the channel tiers at 17–48, English search on a fresh phrasing at ~29 —
   in the foreground; the English *channel* questions read through
   `_searched.ts` → `_vet.ts` → readers sit at ≈106 (09-17) and are the
   first surplus seam when the tiers and the phrasings are spent;
3. a seam measured above ~100 units a confirmed binding (the spent alias
   axis at 245, `videos` at ~400, the Russian pool at 175 a *queued*
   playlist) takes the surplus, in the background, and never the session's
   attention; it is not rehearsed further while a cheaper seam is unread.

The measurement is in the report's ledger rows and in `_yield.ts`, and a seam
without one is measured on its first 5 000 units before it is handed a day.

## Running under a loop

The skill is idempotent by design; a wake-up decides between three states.

1. **Something of mine is still running** — a crawl, a hunt, an import:
   ```bash
   ps -eo pid,command | grep -E "tsx scripts/|make pipeline" | grep -v grep | grep -v "zsh -c"
   ```
   If anything answers, **do nothing at all**: a second writer kills the first.
   Report progress and go back to sleep.

   `pgrep -f` alone is not enough here and has answered wrongly in both
   directions: it matches the whole command line, so a *waiting shell* whose
   own arguments carry the pattern counts as a hit — four `until ! pgrep -f
   "scripts/_hunt.ts"` waiters kept each other alive for twenty minutes on
   2026-09-16 after the hunt had exited
   ([pitfalls.md](../../../docs/agents/pitfalls.md#an-until-pgrep-waiter-matched-its-own-command-line-and-four-of-them-kept-each-other-alive)).
   Read `command`, not just the pid, before believing a match — and never
   start a second waiter on the same process; check its output instead.
2. **The Pacific day has not changed and today's report exists**
   (`.stats/harvest/<pacific-day>.md`) and the ledger is near empty — no-op.
3. **The Pacific day has turned, or units remain** — run from phase 0.

Write the day's report to `.stats/harvest/<pacific-day>.md` when the day ends
(`.stats/` is gitignored). It is the marker *and* the handover: what was spent,
what was learned, what the next day should start with — the template and the
reason for each row are in [references/day-report.md](references/day-report.md).

Two things a loop must never do on its own: **publish the site**
(`make publish` deploys — `pnpm cache:publish` is the cache alone and is safe),
and **push commits**. Both wait for the user to say so.

## The end-of-iteration ritual

Whatever cost effort to learn gets written down before the day is called done —
a trap into [docs/agents/data-traps.md](../../../docs/agents/data-traps.md), a
mistake into [pitfalls.md](../../../docs/agents/pitfalls.md), an adopted
approach into [practices.md](../../../docs/agents/practices.md), a refused
channel into [docs/channel-hunt.md](../../../docs/channel-hunt.md). **Record the
refusals, not only the wins:** a rejected option with its reason is worth more
than an accepted one, because it stops the next day spending itself on the same
question.

**And keep it short.** An entry is at most ten lines, appended with a heredoc
under the page's last heading — the page is not read to find its place, and a
day's findings are not rewritten into three pages. The runs of 09-12 to 09-18
spent more of their session on narrative than on any one seam.
