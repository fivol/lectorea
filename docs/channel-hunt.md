# Where the channels came from

[← docs](README.md) · [pipeline.md](pipeline.md) for what the crawl does with
them, [agents/iteration.md](agents/iteration.md) for how to run a hunt and
[agents/data-traps.md](agents/data-traps.md) for what has already gone wrong in
one

`data/channels.yaml` is the crawl's whole input. This is the record of how the
list was filled and, just as usefully, what was looked at and refused, so the
same ground is not covered twice.

**The refusals here are prose; the machine-readable half is
[`data/channels-refused.yaml`](../data/channels-refused.yaml).** Until
2026-09-10 they existed only as the paragraphs below, so `_holes.ts` re-proposed
every one of them each hunt — 15 of that day's 300 top-ranked candidates were
channels named on this page, and they cost 142 units to re-read because the
ranking puts the widest shelves first. Add a channel to that file whenever you
refuse one here.

The bar a candidate has to clear — *a structured course on a subject the
catalogue has*, which is not the same as a university lecture course — and the
other seams playlists can be dug out of are in [harvest.md](harvest.md).

## The method

Three steps, cheapest first. The whole pass cost 1361 units of a 10 000-unit
day, of which discovery was 226.

**1. Mine the lists.** Forty-odd awesome-lists, wikis and magazine round-ups
were fetched and every YouTube link pulled out of them — `@handle`,
`/channel/UC…`, `/c/…`, `/user/…` and `?list=…`. 2067 channel references and
1717 playlist references.

**2. Turn playlists into channels.** The useful discovery was that the
*academic* lists do not link channels at all — they link one playlist per
course. `playlists.list` resolves 50 ids per unit, so 1717 links cost 35 units
and named the 867 channels behind them, ranked by how many curated courses each
one owns. That ranking is the candidate list; popularity in a "best YouTube
channels" listicle is not.

**3. Ask the API.** Each candidate was resolved and its playlists listed —
1 unit plus 1 per 50 — and judged on the numbers the bar actually states: how
many playlists have ten or more videos, and whether their titles name subjects
rather than years, series or the channel itself. `scripts/_vet.ts` prints
exactly that.

Russian channels needed a different route: the awesome-lists have none, and the
Russian round-ups (AdMe, 3DNews, vc.ru) list popular-science channels almost
exclusively. Those candidates were assembled by hand from university and
lecturer names and put through the same check — a wrong guess at a handle costs
one unit, so guessing broadly was cheaper than researching each one.

## Lists mined

Yield is what each one contributed *before* deduplication.

| List | Channels | Playlists |
|---|---:|---:|
| [Developer-Y/cs-video-courses](https://github.com/Developer-Y/cs-video-courses) | 35 | 921 |
| [EbookFoundation/free-programming-books](https://github.com/EbookFoundation/free-programming-books) (`courses/`, `casts/`) | 1 | 568 |
| [avinash201199/Awesome-YouTube-Playlists](https://github.com/avinash201199/Awesome-YouTube-Playlists) | — | 84 |
| [romulomourao/awesome-courses](https://github.com/romulomourao/awesome-courses) | 42 | 74 |
| [dair-ai/ML-YouTube-Courses](https://github.com/dair-ai/ML-YouTube-Courses) | — | 53 |
| [amirabbasasadi/mathematics-computerscience-courses](https://github.com/amirabbasasadi/mathematics-computerscience-courses) | 2 | 44 |
| [SayedNadim/Awesome-Physics-Learning](https://github.com/SayedNadim/Awesome-Physics-Learning) | 4 | 17 |
| [prakhar1989/awesome-courses](https://github.com/prakhar1989/awesome-courses) | 2 | 13 |
| [ChristosChristofidis/awesome-deep-learning](https://github.com/ChristosChristofidis/awesome-deep-learning) | 1 | 12 |
| [desireevl/awesome-quantum-computing](https://github.com/desireevl/awesome-quantum-computing) | 1 | 8 |
| [rossant/awesome-math](https://github.com/rossant/awesome-math) | 15 | 7 |
| [ossu/computer-science](https://github.com/ossu/computer-science), [ossu/math](https://github.com/ossu/math), [ossu/data-science](https://github.com/ossu/data-science), [ossu/bioinformatics](https://github.com/ossu/bioinformatics) | — | 10 |
| [josephmisiti/awesome-machine-learning](https://github.com/josephmisiti/awesome-machine-learning) (`courses.md`) | — | 5 |
| [aalhour/awesome-compilers](https://github.com/aalhour/awesome-compilers) | 2 | 4 |
| [topicplay/YouTubeList](https://github.com/topicplay/YouTubeList) | 765 | — |
| [PrejudiceNeutrino/YouTube_Channels](https://github.com/PrejudiceNeutrino/YouTube_Channels) | 548 | 6 |
| [JoseDeFreitas/awesome-youtubers](https://github.com/JoseDeFreitas/awesome-youtubers) | 249 | — |
| [wpacademy/educational-youtube-channels](https://github.com/wpacademy/educational-youtube-channels) | 187 | — |
| [kunalmanik/Awesome-Youtube-Channels](https://github.com/kunalmanik/Awesome-Youtube-Channels) | 109 | — |
| [epoyraz/Awesome-Youtube-Channels](https://github.com/epoyraz/Awesome-Youtube-Channels) | 107 | 4 |
| [learn-anything/youtube](https://github.com/learn-anything/youtube) | 78 | — |
| [Lazyt3ch/awesome-youtube](https://github.com/Lazyt3ch/awesome-youtube) | 53 | — |
| [bartolomej/awesome-cs-youtube](https://github.com/bartolomej/awesome-cs-youtube) | 20 | 2 |
| [mikeroyal/Physics-Guide](https://github.com/mikeroyal/Physics-Guide), [keon/awesome-nlp](https://github.com/keon/awesome-nlp), [raivivek/awesome-biology](https://github.com/raivivek/awesome-biology), [theimpossibleastronaut/awesome-linguistics](https://github.com/theimpossibleastronaut/awesome-linguistics), brandonhimpfen/awesome-{physics,mathematics,chemistry,economics} | 2 | 4 |
| [koljapluemer/awesome-lectures](https://github.com/koljapluemer/awesome-lectures) | — | 1 |
| AdMe «80 образовательных YouTube-каналов», 3DNews «20 каналов», vc.ru «50 каналов», Wikipedia *List of educational video websites* | 108 | — |

The shape of that table is the finding. **The lists that name channels are
lists of good videos; the lists that name playlists are lists of courses.** The
four largest channel lists between them contributed almost nothing this
catalogue can use — they are Vsauce, Numberphile, Fireship, The Net Ninja — while
`cs-video-courses`, which names no channels at all, is where a third of the new
university channels came from.

Every list that yielded playlists is now in `data/sources.yaml`, so
`pnpm data:import` keeps them current. The lists that yielded only channels are
not: they were read once, and re-reading them costs a request to learn nothing.

## What was added

85 channels, taking the file from 51 to 136. In rough order of what they bring:

| Channel | Courses | Why |
|---|---:|---|
| Дистанционные занятия МФТИ | 374 | the single largest find — a course per playlist, and the reason for this hunt |
| KhanAcademyRussian | 167 | the Russian Khan Academy, subject by subject |
| Neso Academy | 156 | signals, networks, digital electronics, compilers |
| IIT Madras — B.S. Degree Programme | 185 | the whole data-science degree |
| Udacity | 164 | the free back catalogue |
| Onur Mutlu Lectures | 71 | computer architecture, several years of it |
| CrashCourse | 66 | the exception to the standalone-video rule: each *Crash Course X* is a course in order |
| UofU Data Science, CMU Database Group, CMU Deep Learning | 128 | flagship courses published a term at a time |
| Павел ВИКТОР | 63 | school physics, years 7–11, filmed lesson by lesson |
| Professor Dave Explains, Dr Peyam, MathDoctorBob | 118 | full undergraduate sequences from individuals |
| Борис Трушин, Валерий Волков, Wild Mathing, Маткульт-привет! | 99 | the Russian mathematics teachers |
| Кафедра высшей математики МФТИ, Deep Learning School, Computer Science Club, Исторический факультет МГУ, НОЦ Математики ИТМО, Иннополис, Сириус | 90 | Russian faculty channels |
| Arzamas, Фоксфорд, Т-Образование | 77 | humanities and school, where the catalogue is thinnest |
| ~45 individual lecturers (Roughgarden, Skiena, Stachniss, Schuller, McElreath, Kellis, Solomon, Neubig, O'Donnell, Smola, Roth, Raschka, Canziani, Abbeel, …) | ~250 | one to fifteen courses each, and between them most of the graduate CS curriculum |

## What was refused, and why

Worth writing down: each of these looks like a hit in a ranked list, and
re-checking one costs a unit and a judgement call.

**Topic bins wearing a university's name.** Harvard University, Stanford (the
main channel), uwaterloo, UC Davis, Cambridge University, МГУ, СПбГУ, УрФУ,
МГИМО, Финуниверситет, Высшая школа экономики, Канал МПГУ. All have dozens of
playlists of ten or more videos and almost none of them is a course: *Harvard
Gazette*, *Commencement*, *Новостные сюжеты*, *Студенческая жизнь*. The courses
these universities do publish live on department channels, which is why
`@cs50`, `@oxfordmathematics` and `@spbumathcs` are in the file and the
universities above are not.

**Popular science.** Vsauce, Numberphile, Computerphile, Kurzgesagt,
minutephysics, ПостНаука, Лекторий Dостоевский, Российское общество Знание.
Excellent, and there is no course to point at.

**Exam-prep and marketing.** Умскул, СОТКА, Математик МГУ, Polytech Global —
`lib/rules.ts` refuses homework help and test review outright, so crawling them
buys refusals.

**Mirrors.** Several highly-ranked candidates — Pubvideos, Saul Leung, Haibo
Yan, Jayant, "S K", "cat blue", Quantum AI — turned out to be personal
re-uploads of Georgia Tech, MIT, Caltech and NPTEL courses. The playlists are
real courses, but the attribution would be wrong and the source is the one
likely to disappear.

**Conference and seminar archives.** International Centre for Theoretical
Sciences (304 long playlists, nearly all schools and workshops), Simons
Institute, Isaac Newton Institute, Google DeepMind. These are the expensive end:
a 300-video bin is six units to crawl and is never shown.

## The second hunt, 2026-08-13 — starting from the empty courses

The first hunt asked "which channels teach?". This one asked the question the
catalogue can answer for itself: **which courses have nothing, and who filmed
them?** Every course was counted, the list was cut at nought or one playlist,
and that list — not a ranked list of channels — was the brief.

Two sources, and the difference between them is the finding.

**Web search against the holes.** Five parallel searches, one per group of
fields, each told the bar and the courses it had to fill. 103 candidates, and
**all 103 resolved against the API** — no invented handles, which is what makes
this shape of search worth repeating. The best of them fill zeros nothing else
could: `@oer-vlc` (Handke's Marburg unit grid) covers morphology, historical
linguistics, typology and corpus linguistics on its own; Николай Поселягин
brings поэтика, Максим Жук античную литературу, Иван Соколов историю музыки,
`@ibivubioinformatics3199` publishes playlists literally named for the two empty
bioinformatics courses.

**The cache, asked who it already knows.** A channel whose playlists keep
binding to courses but which has never been crawled whole is a hole in
`channels.yaml`, and the `matches` table names them for nothing. 160 such
channels; **34 survived**. That ratio is the lesson — the cache is a good
detector and a bad judge, because a mirror binds exactly as well as a source.

129 channels added, taking the file from 136 to 265, and 3210 playlists for 321
units of quota.

### What this hunt refused

Beyond the categories above, which held:

**Aggregate playlists wearing a professor's name.** Gresham College — 381
playlists, 96 of them past ten videos, and the ten-plus ones are *everything
this professor ever gave*, across topics and years. A bin by lecturer is still a
bin. Same reasoning retired History of Philosophy Without Any Gaps: 505 episodes
in one playlist is a life's work, not a semester.

**One playlist per chapter.** Andrew Carnie's own companion videos to his syntax
textbook, 21 playlists, one per chapter. Every one would bind to `syntax`, and
the course would show twenty-one entries that are each a fortieth of a course.
The unit the catalogue publishes is the semester; a channel that is shaped
smaller than that cannot be taken whole.

**Tutorial farms.** TutorialsPoint, Simplilearn, CosmoLearning — hundreds of
course-shaped playlists, and the courses are either re-hosted or the channel is
a shop window. Refused for the mirror reason, at ten times the volume.

### Courses with nothing on YouTube at all

Reported so the next hunt does not spend a day rediscovering it: **bioethics**,
**field archaeology** and **ethnomusicology** have no channel that clears the
bar in either language — the courses exist, on university LMS pages and OCW text
sites, not as video. **Typology** rests entirely on one unit of `@oer-vlc`, and
**celestial mechanics** on one Лекториум course already crawled. Russian-language
quantum chemistry, ТОЭ and ТАУ have single recordings but no channel.

## The third hunt, 2026-08-14 — the thin courses, and the ones that were not thin at all

The second hunt closed the empty courses. This one asked the next question down:
which courses sit at **one or two playlists**, where one channel disappearing
takes the subject with it. Twenty courses fitted, and five parallel searches
took four each. 31 channels added, 265 → 296, and coverage went from 99.0% to
**99.5%** — 205 of 206 courses, with only `poetics` left.

What it bought, counted after the crawl — 13 of the 20 briefed courses moved:

| Course | Before | After | What did it |
|---|---:|---:|---|
| modern-art | 2 | 7 | `@arthistorywithtravisleecla6343`, `@GARAGEMCA`, `@EastTennesseeState` |
| demography | 1 | 6 | `@ErnestoFLAmaral` — five semesters of one course |
| celestial-mechanics | 2 | 5 | Ross, Rao, Peet, Carleton, `@fizmehmat` |
| archaeology-intro | 2 | 5 | `@dr.robs.archaeofilms`, Открытая археология |
| ancient-literature | 1 | 4 | `@alexandereliotschmid`, `@theliteraturechannel9755` |
| project-management | 2 | 4 | `@stanislavfurta7614` |
| historiography, economic-history, morphology, historical-linguistics, computability, enzymology | 1–2 | +1 each | |
| **field-archaeology** | **0** | **1** | `@SWAYAM-INI-BHU` — the course the last hunt said did not exist |

Seven did not move, and the reason divides them cleanly. `corpus-linguistics`,
`typology` and `time-series-econometrics` got their channel and the playlist
that should have bound was a clause short of the threshold — a matching problem,
fixed in the same session from `_refusals.ts` rather than by crawling anything.
`model-theory`, `ethnomusicology`, `ancient-art` and `poetics` got nothing
because there is nothing.

**Celestial mechanics is the finding.** It read as one of the barest courses in
the catalogue and was nothing of the kind — it was simply that nobody had looked
at aerospace engineers' own channels. Four of them hold six full courses between
them. A course can look empty because the material is absent, or because the
search has only ever been pointed at universities.

### Refused for size, and mined by hand instead

Three channels cleared the bar on quality and were refused on arithmetic. Each
owns material the catalogue wants, and taking the channel would have bought that
material at a thousand times its price:

| Channel | 10+ playlists | Why not |
|---|---:|---|
| Virtual University of Pakistan | 466 of 517 | Every "course" is a 300-clip topic dump titled `ENG509_Topic001…`; most of the channel is education and teacher training, which the catalogue has no courses for |
| Vidya-mitra (e-PG Pathshala) | 1072 of 1455 | Behind discipline bins of 3100 and 1934 videos. Its two linguistics modules are genuinely wanted; the other thousand are not |
| МЦМУ МИАН | 236 of 296 | «Общеинститутский семинар» 228, «Прямая трансляция» 197, four летние школы — the conference-archive shape, at the expensive end |

The lesson is not "refuse big channels". It is that **the unit a channel
publishes in decides whether the channel is the right thing to buy.** When a
channel's unit is wrong but two of its playlists are right, `pnpm playlist:add`
costs one unit and the channel costs thousands.

### What this hunt refused, beyond the categories that held

**A personal channel with a course inside it.** `@johnpfrazier`'s top playlists
are *Alyssa's Rockin' 80's Remix* (157) and *Grand Circle Vacation 2013* (77);
the two real art-history surveys are outnumbered. `@solubleshark` and
`@JamesElkins` each own exactly one course — a 73-lecture modern art history and
a graduate seminar — on channels otherwise full of photographs and soundscapes.
Both courses are worth having; neither channel is worth crawling.

**Chapters again, in a new disguise.** `@AxiomTutor` publishes *Model Theory,
Ch. 1*, *Set Theory, Ch. 1* and *The Real Analysis Minute!* — the Carnie refusal
with better production. This hunt also taught `lib/rules.ts` the shape directly:
a clause that is a bare «Chapter N» is now support material, which retired 171
playlists that had each been binding to their own course as confidently as the
course itself.

**Conference archives wearing a course's name.** `@econrsa`'s «ERSA Course:»
playlists are real, and four fifths of the channel is webinars and workshops.

### Courses that are genuinely empty, re-confirmed

**poetics** is now the only course in the catalogue with nothing, and for a
recorded reason rather than for want of looking. Two channels were added
specifically for it and neither filled it: what they teach is *poetry* —
«Lectures on English Poetry», «A Survey of English Poetry» — and a poetry survey
is a literature course, not a course on verse theory. Binding them would have
filled the number and emptied the meaning, which is the trade `lib/rules.ts` is
written to refuse. They earn their line for world literature instead. The only
Russian стиховедение found, `@litweb1888`'s mini-courses, runs to seven and
eight videos.

**field-archaeology, by contrast, was wrong rather than empty** — see the
section above. The difference between the two is worth keeping in mind before
the next hunt writes a course off: nobody had searched for field archaeology in
Hindi-university courseware, and everybody had searched for poetics.

**ethnomusicology**
was searched again in both languages and holds: the discipline publishes field
recordings and interviews, not syllabi. **model-theory** and Russian
**enzymology**, **corpus-linguistics** and **demography** have no channel at all;
they will stay where they are until somebody films one.

## The fourth hunt, 2026-08-15 — asking YouTube, and reading who owns the videos

The first hunt that did not read a list. By this point the day's own pipeline
had drained the video queue, `data:mine` had stopped returning anything and
`discover` reported `0 of 299 due` — four keys untouched and some 38 000 units
that would expire at midnight regardless. That is the only situation in which
`search.list` at 100 units a query is the right call, and the reasoning is in
[harvest.md](harvest.md#seam-8--asking-youtube-itself).

106 queries, 10 600 units: the 23 courses under four playlists and the 30 under
seven, each asked for under its Russian and its English name. 4079 playlists
came back, 597 of which the crawl already had.

**The finding is the ownership test.** Of the 2058 that named a course of this
catalogue and were long enough to be one, **611 were somebody's bookmarks** —
«Linguistics» with fifty videos in it, collected from forty other channels, by a
channel called *A random human*. Nothing in `playlists.list` separates those
from a course; `playlistItems.list` does, for one unit, because it carries the
owner of each video. A further 282 were mirrors of a single outside channel.
That is 43% of everything that passed every free filter, and before this pass
all of it would have been crawled and most of it published.

### What was added

20 channels, taking the file from 299 to 319. Two thirds arrived as *mirrors* —
found because somebody else had collected their lectures, never because a search
returned them directly.

| Channel | Why | How found |
|---|---|---|
| Virtual University of Pakistan | 466 playlists carrying course codes — a distance university publishing whole courses | own |
| University of Scholars | semester courses with codes and terms, Bangladesh | own |
| Свободный юридический факультет | ТГП, гражданское, административное — law is the thinnest domain here | own |
| TVSEMINARY Distance-Education | coded theology courses, the same one in Russian, English and Turkish | own |
| Dr. Najeeb Lectures | neuroanatomy, pharmacology, physiology, in order and at length | own |
| Liberty Home Bible Institute | systematic theology, Old and New Testament surveys, 80 lectures each | own |
| Living Anthropologically | *Introduction to Anthropology* filmed again every year — the anthropology hole, closed by one channel | own |
| Victor Gijsbers | Kant's first Critique, a course in epistemology — Leiden | mirror |
| Milan Barac | Irwin Weil on Dostoevsky, Tolstoy and Pushkin | mirror |
| Elena Clark | Russian grammar in two ordered courses, a seminar in Russian literature | own |
| Алексей Гончаров и КУЛЬТ-УРАЛ | История России, Древнего мира, Средних веков, Нового времени | own |
| Language & Linguistics Online | syntax, stylistics, sociolinguistics | own |
| Патан амебного уровня | общая и частная патологическая анатомия | own |
| Дмитрий Смыслов | история психологии, психология личности | own |
| moscoweducation, Сетевой Лекторий, Колледж КПСУ | Russian college lecture courses, one subject per playlist | own |
| CD Duka Law, L.A.W (Law And Wisdom) | Philippine and Pakistani LL.B lecture series | own |
| не economist [Dmitro] | макро- и микроэкономика ВШЭ, теория игр — three playlists, three courses | own |

### What this hunt refused

44 candidates were vetted at a unit each and 24 refused. The refusals cluster
into four shapes, and every one of them looked like a hit in the ranked list:

**Topic bins wearing an institution's name**, again — the category that has
survived four hunts. *Образование для всех* (10 mirrors pointed at it) files a
decade of educational television under «Мировая история» and «Человек и
общество», 400–700 videos apiece. *ПостНаука* has «Лекции по химии» meaning
every chemistry video it has ever made. *Vidya-mitra*, 1455 playlists, tops out
at «Social Sciences: WOS» with 3100.

**Conference archives.** *TALE: The Archaeology Lecture E-library* is 438
playlists and, at 85 of them over ten videos, looked like the answer to the
archaeology hole. They are *CAAUK 2018 Edinburgh*, *TAG@25 2003*, *Scotland's
Community Heritage Conference* — different people, different days.

**Chapters published as playlists.** *Jacob Stewart* has 42 playlists of ten or
more and they are «General Chemistry 1 Chapter 7», «Chapter 8», «Chapter 9». The
unit here is the semester.

**Re-uploads and exam coaching.** *mehranshargh* is The Great Courses, lifted
whole. *The Law Academy* is SQE preparation, *PMC Lounge* is PMP certification,
*Last Minute Lecture* is textbook chapter summaries read aloud. And the shape
that had never been seen before this hunt because no vetted channel produces it:
the civil-service and accountancy coaching industry — «Anthropology for UPSC»,
«CA Inter Strategic Management», «Strategic Management - CS Professional». Those
were 49 of the 63 answers to one query, and `lib/rules.ts` now refuses them by
name, which cost the catalogue exactly two existing bindings, both correct.

## The fifth hunt, 2026-08-16 — the thin courses again, and reading the catalogue back

36 queries, 3600 units, aimed at the 18 courses under seven playlists. The
ownership pass is the number worth carrying forward: **316 probed, 17 own their
material, 68 mirrors, 231 collections.** Five per cent. The 2026-08-15 hunt put
the failure rate at 43%; asked of thinner courses, whose names are ordinary
words in a search box, it is nineteen in twenty.

**The thin courses stayed thin, and that is the finding.** Not one of `poetics`,
`field-archaeology`, `ancient-art` or `typology` gained anything. What the
search returned instead was material for courses that are already healthy —
Jim Hefferon and Gabriel Robins (UVA CS3102) on `theory-of-computation`, ВШЭ's
«Теория литературы» on `literary-theory`. A search for a course this catalogue
is empty in mostly proves the course is empty on YouTube too, which is what
[data-traps.md](agents/data-traps.md#and-a-course-can-be-genuinely-empty-and-must-be-left-that-way)
says to expect and to leave alone.

### What was added, and what was refused

Three channels, all found by `_holes.ts` — channels the catalogue keeps binding
playlists from and has never crawled — rather than by the search:

| Channel | Why |
|---|---|
| RAIL | Berkeley CS 285 Deep RL, filmed four years running, and CS 182 |
| Lantertronics | Georgia Tech ECE, one coded course per playlist |
| Lalit Vashishtha | formal languages and automata, compiler design, information theory |

Refused, each after reading the titles:

- **Stanford** `UC-EnprmCZ3OXyAoG7vjVNCA` — 235 playlists, and they are «Stanford
  News 2010», «Reunion Homecoming», «Commencement», conference archives. The
  institutional channel, not the teaching one; `stanfordonline` is already here.
  The topic-bin-wearing-an-institution's-name shape, for the fifth hunt running.
- **CosmoLearning** — 213 playlists, and it is an aggregator: «Ohio State: Jim
  Fowler's Calculus One Lectures», «The Joy of Painting», «Laura in the Kitchen».
  Somebody else's lectures, filed under the collector.
- **Coding Ninjas** — «Success Stories», «YouTube Live Webinars»: a bootcamp's
  marketing. **Google DeepMind** — «The Podcast», «Gemini», «Veo»: product
  launches.
- **Lindsey Kuper** — two real playlists (UCSC CSE138 Distributed Systems) and
  nothing else, so not a channel. Both turned out to be **already bound at
  0.95**, mined from a link: the check before adding is a query, not a memory.

### The same list, read again on 2026-08-19

`_holes.ts` still names eleven channels, and five units of `_vet.ts` closed the
five that had never been judged. **None was added**, and the two shapes are
worth the line:

- **Saul Leung** `UCbmZjgR_LiEIkTae9f6rvYg` — 45 playlists, 37 of ten or more,
  and every title carries somebody else's name: «CS6476 Introduction to Computer
  Vision — Part 2 | Georgia Tech», «Machine Learning | WQU», «Caltech —
  Principles of Economics with Calculus». A mirror, which is the one shape that
  passes every size test in [harvest.md](harvest.md#the-bar) and still fails it.
  **Amir H. Ashouri** `UCBCCxk-1JgAARTOaWIAWgnA` is the small version of the
  same: three playlists of ten or more, all of them U Toronto and York lectures.
- **Adaptive Agents Laboratory** `UCTp91O_mEZCZB6sTR5GSAVw` — two playlists,
  both real, both **already bound**, like Lindsey Kuper above. Two courses is a
  `playlist:add`, not a channel.

And one that is neither, and is a trap rather than a judgement: **UCI Open**
`UCngehmCV-65FikHYUV1_qXA` — ten playlists in the catalogue, seven bound, every
one of them a proper university course — answers `_vet.ts` with **zero
playlists**, because `playlists?channelId=` does not return them
([data-traps.md](agents/data-traps.md#a-channel-_holests-names-can-be-invisible-to-discover)).
A line in `channels.yaml` would have discovered nothing for ever.

## The sixth seam, 2026-08-17 — the catalogue naming its own candidates

Not a hunt: `data:authors --min=20` probed 1336 published bindings at a unit
each — **1253 own their material, 75 mirrors, 8 collections** — and the mirrors
are a channel list nobody had to search for. A mirror is a course this catalogue
already publishes, already judged worth publishing, with the name of whoever
actually filmed it attached. That is a stronger vetting than any ranked search
result, and it costs nothing extra: the unit was spent on the attribution.

The 75 mirrors have 58 distinct owners. 14 of them are channels this catalogue
already knows, and the build now files their 26 playlists under them — 23 of
which a reader also confirmed, so they carry the right name in the catalogue
today, with nothing written by hand. The other **44
owners, behind 49 playlists, are not here yet**, and they are the next hunt's
input rather than this iteration's work: adding one means crawling it, and a
crawl is a day of quota.

The largest, by videos already published under somebody else's name:

| Owner | What of ours it made |
|---|---|
| Brandon Foltz | «Statistics 101», 115 videos under `statistics` |
| DTUdk | DTU Introduction to Statistics, 111 |
| Brian Caffo | Statistical Inference (Coursera), 68 |
| Michel Bierlaire | Optimization: principles and algorithms, 65 (EPFL) |
| Sarada Herke | Graph Theory, 62 |
| Stanford Dbclass | Jennifer Widom's Introduction to Databases, 58 |
| William Hoff | Computer Vision Lectures, 57 (Mines) |
| JimKurose | Computer Networking: A Top-Down Approach, 54 |
| Jordan Boyd-Graber | NLP, CMSC 470 Maryland, 51 |
| Christof Paar | Introduction to Cryptography, 48 |
| Remzi Arpaci-Dusseau | CS-537 Operating Systems, 39 (Wisconsin) |
| Jeffrey A. Bilmes | EE514/515 Information Theory, 37 (UW) |

Most of them are **a lecturer's own channel**, which is the shape a search
ranks last and this seam ranks first. Note also that *Stanford*
`UC-EnprmCZ3OXyAoG7vjVNCA` turns up again, refused in the fifth hunt as the
institutional channel — a mirror pointing at a channel is evidence about *one
playlist*, not a recommendation of the whole channel, and the refusals above
still stand.

## The seventh hunt, 2026-08-18 — a whole day of keys, and the first wide brief

Eight untouched keys at four in the morning, two hours before the Pacific reset,
and an empty video queue: 76 000 units that would expire by breakfast. That is
the case seam 8 exists for, and this is the first time it was run at the size of
a whole day rather than a corner of one — **643 queries, 64 300 units, 8913
ownership probes**, in three runs of `_hunt.ts`.

The brief was the difference. Earlier hunts asked about the courses the
catalogue is *emptiest* in, under four playlists; this one asked about every
course under forty, which is four fifths of the catalogue. The yield changed
with it:

| Hunt | Brief | Probed | Own material | Mirrors | Collections |
|---|---|---|---|---|---|
| 2026-08-15 | thin courses | 1424 | 43% | | |
| 2026-08-16 | 18 courses under 7 | 316 | **5%** | 68 | 231 |
| 2026-08-18 | 184 courses under 40 | 8913 | **45%** | 1760 | 3168 |

**A search returns courses when courses exist to return.** The five per cent of
2026-08-16 was not search being bad at its job — it was four courses that YouTube
genuinely has nothing for, and a ranked list obliged with the nearest bookmarks
anybody had collected. Asked about thermodynamics, topology or organic
chemistry, the same call answers with real semester recordings 45% of the time.
The corollary is the one to carry forward: **the thin courses are the worst place
to spend search quota, and they are exactly where every previous hunt pointed
it.**

What the day bought: **4112 playlists queued**, of which the rule pass bound
**2078 confidently** the same hour — against 192 courses, and 2079 of the
accepted candidates bound to the very course whose name was searched. None of it
publishes until a reader confirms it
([practices.md](agents/practices.md#the-rules-are-the-sieve-a-reader-is-the-confirmation)),
so the next iteration's first job is a review round.

### The mechanism this hunt left behind

Every query is now written into the `searches` table and never asked twice
([pipeline.md](pipeline.md#a-question-is-bought-once-and-the-receipt-is-in-the-database)).
The second run of the day proved it in its own first line — *186 questions
skipped — already bought* — and that is what makes a wide brief affordable at
all: `--variant=all` walks «лекции», «курс» and «видеолекции» in order, and the
next hunt starts from whatever this one did not reach rather than from the top of
the same list.

The same day turned up the mirror image of that hole and closed it: the hunt's
ownership probes — 1 unit each, 8913 of them — were kept in the JSON report and
never written to the `ownership` table, so the nightly `data:authors` pass would
have re-bought every one of them the first night these playlists published.
`_hunt.ts` now writes the row `data:authors` writes, from the same call, and
today's answers were backfilled out of the reports. A unit buys a fact; the fact
belongs in the table the pipeline reads, not in a file on somebody's disk.

### The channels it turned up, and the refusals that held

One real find, from the run that asked in Russian:

| Channel | Why |
|---|---|
| Видеозаписи Независимого Московского Университета | 39 playlists of its own across 8 subjects — «Алгебра-1, А.И.Ильин, осень 2025» — one lecturer, one semester, one playlist |

The rest of the top of the list is the same five shapes refused in every hunt
since the second, and they are worth naming again because a ranked list makes
each of them look new:

- **The institutional channel.** *Stanford* `UC-EnprmCZ3OXyAoG7vjVNCA` for the
  sixth hunt running — this time as the owner of 38 mirrored playlists, which is
  evidence about the playlists and not about the channel.
- **The mirror hub.** *Образование для всех* (39 mirrors, 25 subjects) and
  *ПостНаука* (22, 13): everything they publish was filmed by somebody else, and
  the courses behind them are the candidates, not the hub.
- **Exam coaching.** *GATE Wallah* (two channels, 27 playlists), *Kreatryx*,
  *CSEET Unique Academy* — «GATE 2026 One Shot Series» is a syllabus sprint, not
  a semester, and `lib/rules.ts` already refuses the brands it knows.
- **The vendor.** *Ekeeda*, *Farhat Lectures*, *Simplilearn*, *edureka!*,
  *Grow with Google* — real teaching, sold by the course, and the unit is a
  product rather than a term.
- **The chapter series.** *Last Minute Lecture* — «Strickberger's Evolution |
  Complete Chapter Summaries», which is the unit failure the catalogue is
  strictest about.

*МЦМУ МИАН* appears again (13 own playlists), refused twice before for
publishing seminars and summer schools rather than courses — and again worth the
same answer: two of its playlists are real semesters, which is `pnpm playlist:add`
at one unit, not a channel at thousands.

## A channel that arrives with a link, 2026-08-19 — Dogtoris, refused

Not a hunt: somebody sent one playlist. The channel behind it is worth a line
here because it is the commonest shape a linked channel has, and the answer is
always the same.

*Dogtoris* (`UCnD_LfIR5G5tSaIGWQ7U6ag`, 4270 subscribers, 20 videos) — `_vet.ts`:

| playlists | of 10+ videos | median items |
|---:|---:|---:|
| 5 | 1 | 2 |

«Полный курс школьной химии» (13), then «Биология» (3), «Коррекция веса» (2),
«Биохимия. БХ.» (1), «Первая помощь» (1). **One course and four scraps** — the
bar in [harvest.md](harvest.md#the-bar) asks for *several* playlists that are
each a course, and a channels.yaml line would put the four others into the queue
for ever, plus a provider entry, for one playlist.

So the same answer МЦМУ МИАН and Vidya-mitra got: `pnpm playlist:add` at one
unit, and no line in `data/channels.yaml`. **A link to a good playlist is not a
case for adding its channel** — it is a case for adding the playlist and then
asking why the crawl had not reached it, which is
[the other half](agents/iteration.md#when-somebody-sends-a-link) and where the
day's real work turned out to be.

## The eighth hunt, 2026-08-19 — the whole question pool, and what stood behind it

The run that emptied the `playlist` side of the pool: 635 queries, 63 500 units,
every phrasing of every one of 228 courses in both languages
([harvest.md](harvest.md#the-pool-of-questions-is-finite-and-a-phrasing-is-what-reopens-it)).
It returned **12 821 playlists new to the cache** and 12 654 the crawl already
had, and the filters then took it down to **3582 queued**:

| dropped by | how many |
|---|---|
| named no course of this catalogue | 4332 |
| somebody's collection (ownership probe) | 1837 |
| a mirror of another channel (ownership probe) | 1157 |
| under 8 videos | 1192 |
| over 150 videos — a bin until a person says otherwise | 290 |
| refused by `NOT_A_COURSE` | 430 |

6576 ownership probes at a unit each said **3580 own their material, 1157
mirror, 1837 collect** — 46% of what survived every free filter was not a
course, and that is the number that justifies the unit.

**And the channels were again the better half.** 2989 channels stood behind the
candidates, and the five worth a line brought **824 playlists for 23 units** —
the cheapest yield of the whole day, against 63 500 for the search that named
them:

| Channel | Own | What it is |
|---|---|---|
| Видеозаписи Независимого Московского Университета | 42 | complex analysis under four lecturers, analysis read every year since 2013 |
| Лекторий ФОПФ | 38 | MIPT physics: analytical mechanics and mathematical physics, semester by semester |
| Ёжик в матане | 17 | students filming their own MSU faculty — the probe says they uploaded it, not mirrored it |
| ВМК МГУ | 13 | MSU computational mathematics, course and semester in every title |
| ФКН ВШЭ — дистанционные занятия | 10 | HSE computer science, whole terms the `@cs_hse` channel does not carry |

Refused, and each for a shape already in this file:

- **GATE Wallah CSE & DA** (13 own) — «GATE 2026 Crash Course» on every
  playlist. Exam prep, which `lib/rules.ts` refuses outright.
- **FEARLESS INNOCENT MATH** (11 own) — «MATHEMATICS-4 (UNIT-1) | BAS303»: the
  unit of a course, not the course, and an exam syllabus besides.
- **OTUS** (11 own) — real courses mixed with «Открытые уроки», which are one
  lesson each and are marketing for a paid one.
- **ИНФОУРОК**, **Онлайн-Школа с 1 по 11 класс** (12 and 10 own) — filmed school
  lessons, and genuinely courses, but most of them are «Математика 2 класс»:
  primary-school years this catalogue's `stage: school-8…11` has nowhere to put.
  Worth revisiting if the school end ever grows downwards.

## The ninth hunt, 2026-08-24 — the day the pool was empty, and four new words

The morning began with **ten untouched keys and nothing to ask**: 3084 of 3084
questions asked, 308 400 units spent over the previous fortnight, and a hunt that
would have reported nothing while spending nothing. What reopened it was not a
flag but four words — «семинары», «основы», `course`, `introduction` added to
`QUALIFIERS`, chosen by counting how the catalogue's own published playlists are
titled ([harvest.md](harvest.md#the-pool-of-questions-is-finite-and-a-phrasing-is-what-reopens-it)).
The playlist row went from 0 questions to 972, and 600 of them were affordable:

**60 000 units, 13 664 playlists new to the cache against 11 231 already held** —
a better ratio than the run that emptied the pool, because a phrasing nobody has
asked is a different question rather than the same one twice. The filters then
took it to **1452 queued**:

| dropped by | how many |
|---|---|
| named no course of this catalogue | 6789 |
| somebody's collection (ownership probe) | 2156 |
| a mirror of another channel (ownership probe) | 1123 |
| under 8 videos | 1273 |
| over 150 videos — a bin until a person says otherwise | 353 |
| refused by `NOT_A_COURSE` | 513 |

4731 ownership probes at a unit each, and again about half of what survived every
free filter was somebody else's material or somebody's bookmarks.

### The ranking was the change worth keeping

The 810 channel questions of 08-22 and 08-23 had already been asked and their
21 452 answers were still sitting unread in a report, ranked — as the script then
ranked them — by **how many courses returned each channel**. Read that way the
list is a chart of Russian YouTube: «ЛЕКЦИИ ДЛЯ СНА» (16 subjects, from
electrodynamics to finance), «ТОПЛЕС», «МИНАЕВ LIVE», Курпатов. A channel
everybody watches is returned by every subject.

Re-ranked by **how many of the asking courses share a field of knowledge**, the
same 22 017 candidates put Harvard's philosophy department, a Novosibirsk
logician, TLMaths and a Saarland database professor in the first thirty. Nothing
was filtered and nothing bought — `_hunt.ts` now sorts the channel side that way
([practices.md](agents/practices.md#what-ranks-a-candidate-is-concentration-not-count)).

342 of them were vetted at a unit each, after 22 were dropped by name alone for
shapes this file has refused since the second hunt. Seven earned a line:

| Channel | Course-like | What it is |
|---|---|---|
| Prof. Dr. Jens Dittrich, Big Data Analytics | 18 | Saarland databases, a term per playlist — «Database Systems 2024/25» |
| The Math Tutor | 23 | one lecturer's own classes: «My Calculus I Class» 87, Calculus II 92, ODE 102 |
| Cambridge Law Faculty | 28 | «Cambridge Undergraduate BA Tripos Law Degree», 70 lectures |
| Sir Win - Accounting Lectures | 29 | «Fundamentals of Accounting [Full Playlist]» 92, income taxation 83 |
| 32BIT Academy | 3 | C++ by the semester, with computer graphics and AI systems beside it |
| Александр Горовик | 2 | «Предмет Языки программирования» 38, «Программирование 1» 21 |
| Сергей Вячеславович Макрушин | 2 | two courses and nothing else, 36 lectures apiece, Python |

### What this hunt refused

**The vetted list is mostly one shape, and it is the exam.** Sorted by how many
course-like playlists a channel owns, the top of 342 is IFAS (CSIR-NET), Atif
Ahmad (11th/12th class physics), Canvas Classes (JEE/NEET crash courses),
Mathsmerizing («JEE Advanced Delight», 335 videos), Mehlmanmedical (USMLE),
Bharat Panchal, SBTechMath, RG LECTURES, UV Physics («Quantum Mechanics for
CSIR-NET / IIT-JAM / JEST»). All of them teach, none of them publishes a term.

- **TLMaths** — 291 playlists, 160 course-like, and the biggest are «TEACHING
  A-Level Maths» at 1138 videos and «TEACHING GCSE Maths» at 853. A curriculum
  bin rather than a course, and the expensive end of one.
- **Harvard Philosophy Department**, **Tech Lecture Series**, **Professor May**,
  **Sergey Sudoplatov** — the concentration ranking's own top, and the probe
  says **0 playlists** on each. A channel that publishes only loose videos has
  nothing a course can point at, however right the subject is.
- **Philosophy Lectures ON DEMAND** (one playlist, «Ethics», 10) and **Cascade
  Psychology** (one, «Psychology Lectures», 14) — the ordinary answer for a good
  playlist on a thin channel is `pnpm playlist:add`, at one unit.
- **Психолог Вероника Степанова**, **Савромат**, **StarTalk**, **Александр
  Панчин** — popular science and blogging, refused in every hunt since the first.
- **Mathematics** (11 playlists, «Lectures in Complex Analysis», «Lectures in
  Linear Algebra») — the material is right and the attribution is not: a provider
  called *Mathematics* tells a reader nothing, and the site shows the provider
  under every recording.

## The tenth hunt, 2026-09-10/11 — the holes, vetted on expiring units and read the morning after

`_holes.ts` ranks the channels the catalogue already binds from and never
crawls, by value per unit of looking, and on 2026-09-10 the day's last 1958
units — which would have expired — vetted **669** of them. The 300 vetted
earlier that day had been adopted on `courseLike` alone, and their bindings
came back **54% refused**, so the 669 were left unread overnight with one
instruction: read the `top` titles, refuse a channel that files per unit.

Fourteen readers did that the next morning, free. Of the 669, 44 were refused
before a reader saw them (half or more of `top` carrying an exam marker), and of
the 625 read, **342 were refused and 283 adopted** — 11 309 playlists between
them, 250 channels in English and 33 in Russian. Discovery cost 568 units and
queued 7745 playlists the cache had never walked.

### What was refused, by shape

- **Per-unit shelves**, the shape the day before had paid for: Btech Maths Hub,
  Ranjan Khatu, Lutfi Al-Sharif, Cory Sheeley, Thinkers Academy, FTCC Geology,
  Teach Astronomy, TLPhysics, KTC Medicos, Brandon Foltz's numbered `PL##`
  playlists, anatomy channels filed by body region, electronics channels filed
  by sub-block. Every one clears `courseLike`; every one names a topic and then
  the course it is a topic of.
- **Exam coaching** the regex did not catch — REET, SQE, LEET, JAMB, USMLE,
  WASSCE, CPET, BPSC, CUET PG, GPAT, PPSC, MAT/PAT/STEP, A-level and IB boards,
  judiciary and bar review. The brief's rule is that a channel *mostly* this is
  refused even when two playlists are real.
- **Mirror and vendor hubs** — QCE, CosmoLearning, Educator.com, Springer, «CH
  26/CH 31»-style NPTEL re-uploads, Super History Buff, a Russian philosophy
  aggregator, DrOfEng (refused as torn: a suspected SEO hub, reversible).
- **Event and institutional archives** — IMSc, IFT-UNESP, ИТПЭ, Serpentine,
  Biola, Princeton summer schools, political-party archives.
- **Off-catalogue** — nursing, Greek vocabulary, board-school channels whose
  subjects `courses.txt` does not carry.

### What was adopted

Mostly what the previous hunts adopted, with the unit test applied: single
lecturers with semester-coded shelves (Chris Staecker's «Math 3342 (Theory of
Computation) Spring 2021», Kai Sun's «ECE 421 Full Course», Joseph
Schuessler's BCIS codes, PCHEM 4448/4449, MAT 5610), department channels
(Comsats Virtual Campus's 32-lecture course codes, National University BD,
Anna University in Tamil, Delhi University political science, TIFR, VTU, MIPT,
SPbPU, kgeorgiy), whole-course teachers in Bangla, Hindi/Urdu, Nepali, Tamil
and Arabic, and a handful of Russian and Kazakh grade-by-grade school channels.

The refusal rate of the review round that follows is the measurement of
whether the reading worked; the day-before's 54% is the number to beat. The
method is `scripts/_adopt.ts` now — `export` a `_vet.ts` report into batches,
readers with the channel brief, `import --apply` — so the reading is a step
rather than a resolution.

## The eleventh hunt, 2026-09-11/12 — the rest of the holes, two thousand of them

The 09-11 session took `_holes.ts` further down the same list — 2001 more
candidates, vetted for about 4000 units that would otherwise have expired —
and was killed before it could read them. The reading happened the next
morning, from the previous session's scratchpad, and cost nothing: 118 were
refused mechanically on exam markers by `_adopt.ts export`, and **forty
readers read the other 1882 and refused 1177 — 62.5%; 705 were adopted**
(519 teaching in English, 94 in Russian, 92 in other languages), carrying
18 516 known playlists between them. With the 09-11 round that is 2626
candidates read in two mornings, 988 adopted.

The acceptance rate fell down the list exactly as `_holes.ts`'s ordering
predicts: the first ten batches accepted 20 of 48 on average, the last five
accepted 3–9. The tail of the value-per-unit ranking is where the ranking is
most right, and where a hunt should stop when a day's reading is short.

### What was refused, by the readers' own reasons

Counted off the `reason` field of the 1177 verdicts, by the shape each names:

| shape | refused |
|---|---|
| bins, archives, podcasts, shorts, event and news channels | 357 |
| exam coaching the regex did not catch — NET/JRF, UPSC, CUET, GATE, NEET, MDCAT, CSS/PMS, REET, judiciary MCQs, board classes | 345 |
| per-unit shelves — «DBMS Unit 4», anatomy by body region, physiology by system, KTU/GTU module files, «Learn ML \| topic» | 266 |
| fragments and thin channels — two to five videos dominating `top` | 66 |
| vendors, mirror hubs and re-upload collections — Stepik and Susskind re-uploaders, NPTEL hubs, Kenhub, Skillbox, Educator.com | 49 |
| off-catalogue — sermons, recipes, real estate, RC cars, jazz collections, line dancing, pronunciation, self-help | 48 |

The first two rows together are 60% of the refusals, and neither is the shape
the 09-10 lesson was about. A hole list built from the catalogue's own bindings
is full of *popular Indian channels one course happened to bind from* — a
coaching brand with one real playlist, a topic bin with one real course — and
the reading is what separates the one from the shelf.

### What was adopted

The same shape as the tenth hunt, deeper into the long tail: single lecturers
with course-coded semesters (BYU-Idaho, Bilkent, NYCU OCW, Janux, GVSU, Purdue,
SJSU EE, KFUPM EE, Anna University EEE, IIT Bombay, IIT Kanpur, LUMS, BRAC,
b-it, Columbia philosophy), whole-course teachers in Telugu, Bengali, Tamil,
Nepali, Somali, Amharic and Arabic, Russian student-recorded lecture courses
and school math/physics/chemistry, and a dozen US community-college biology
and anatomy channels whose playlists are semesters rather than systems.

### The same day, the single-binding tier — two more rounds

With every channel of two or more bindings read, `_holes.ts` had 9725 left
holding one, and a quarter of those held nothing but a reader's refusal (the
tool now subtracts them — see
[practices.md](agents/practices.md#a-candidate-list-ordered-by-revealed-preference-spends-its-dearest-units-first)).
The remaining 7305 were ordered two ways, because a single binding orders
nothing: first by how many semester-shaped playlists the channel already had
on disk, then — when that ran out after six hundred — by whether the bound
playlist was titled in Latin script and sized like a semester (`--lang=en`
now). Three rounds of 1200, vetted at 2 units each and read by 68 readers:

| round | vetted | refused mechanically | read | accepted | of which English |
|---|---|---|---|---|---|
| 2 — shelf evidence first | 1194 | 19 (exam markers) | 1174 | **443 (38%)** | 340 |
| 3 — Latin-script, semester-sized | 1200 | 169 (exam markers, or one course-like playlist at most) | 1030 | **323 (31%)** | 264 |
| 4 — `--lang=en`, on the day's last units | 1200 | 212 | 986 | **304 (31%)** | 256 |

Round four was vetted with the day's last 2750 units and discovered for 625
more; its 4356 playlists are the queue tomorrow's pipeline walks first.

The acceptance held up far better than the tail of the multi-binding list
had (26% on its last five batches), which says the ordering matters more than
the binding count once the count is one. The refusals in this tier are a
different mixture from the morning's: **personal collector channels** — a
«Favorites» or «Liked videos» bin beside the one saved course that bound —
and **single-course channels whose one playlist is already the binding**, a
shape every reader described in the same words and which is now refused
before a reader sees it (`courseLike ≤ 1`).

What the tier is worth per unit is in the review rounds: the 705 channels of
the morning bound 1793 playlists and the readers refused **21%**; the 443 of
round two bound 818 and the readers refused **15%** — against 54% on the
unread channels of 09-10 and 46% on the read ones of 09-11. Reading the
channel first is the whole difference.

## Doing it again

`scripts/_vet.ts` and `scripts/_owners.ts` are the two throwaway scripts this
used; they take a file of handles or ids and print the numbers above. Neither is
wired into `pnpm` — a channel hunt happens once or twice a year, and the useful
half of it is the judgement, not the script. `scripts/_hunt.ts` joined them on
2026-08-15 and is the one that produces the candidate list rather than checking
it; `--from` re-reads a finished report, so a rule written after the search still
reaches everything the search paid for.

A hunt now has a second half worth budgeting for. `scripts/_refusals.ts` sorts
the playlists the rules refused by *why*, and the 2026-08-14 hunt found that the
larger win was there rather than in the channels: adding a channel bought nine
playlists across five courses, while the keywords the refusals named bought
about two hundred. A course that looks thin is as likely to be a matching
problem as a coverage one — `Appreciating linguistics: A typological approach`,
66 lectures, had been sitting in the cache bound to `linguistics-intro` at 0.68
the whole time.

The method that worked twice now: **count the holes first, and let the empty
courses write the brief.** A ranked list of channels answers a question nobody
asked; a list of courses with nought playlists is a search anyone can run.

The seam still unspent is `data/overrides.yaml`: every playlist a human has
bound by hand names a channel, and a channel that keeps turning up in reviewed
decisions and is not in `channels.yaml` is a hole in it. The 2026-08-13 hunt
used the whole `matches` table rather than the reviewed rows alone, which is the
same trick with a worse signal-to-noise ratio — 34 of 160 — so the narrower
version is still worth running.
