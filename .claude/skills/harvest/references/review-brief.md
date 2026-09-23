# The reading brief — one batch, one reader

You are confirming bindings a rule pass made from a **title alone**. Your job is
the half a title cannot settle, and nothing publishes without your verdict: an
absent verdict counts as "not confirmed", never as "fine". Read every row; do
not skim.

## Input

The message is the batch: one numbered entry per binding,
`N. <title> | <videos> videos, median <m> min | channel: <channel> | rules say: <course id>`,
and under it the first six lecture titles in playlist order (or `(lectures
not walked yet)` when the crawl has not reached it). The rules' guess is the
course id at the end of the first line. The list of every course of the
catalogue (`id<TAB>names`) closes this brief — **a `wrong-course` verdict is
only valid against an id in that list.**

## The unit

The catalogue stores **one semester of one subject, taught in order**. That is
the whole test, and it is both narrower and wider than "a university course": a
25-part music-theory series by a musician, a language course by a teacher, a
filmed workshop, a screencast series all qualify if they teach in order. A
course read to a Bangladeshi university in Bengali is as much a course as MIT's
— the bar is the shape, not the polish.

## The four verdicts

| verdict | when |
|---|---|
| `ok` | it is a course, and `course` is the right one |
| `wrong-course` | it is a course, but of a *different* id in the course list — name it in `course` |
| `not-a-course` | it is not one semester of one subject |
| `unsure` | the title and channel genuinely do not say; use sparingly |

Prefer `wrong-course` over `not-a-course` when the material is real and merely
filed wrong — that republishes it instead of throwing it away.

## And one `kind` on every row but `unsure`

The verdict says whether it belongs to the course; `kind` says what it *is*,
and decides where it goes. Read it off the lectures.

| verdict | kind | what it is | what happens |
|---|---|---|---|
| `ok` / `wrong-course` | `course` | one semester, one subject, in order | shown |
| `ok` / `wrong-course` | `collection` | the right subject, but not one course: other people's videos gathered, talks by different speakers, pop-science explainers, a podcast on the subject | kept, hidden until asked for |
| `ok` / `wrong-course` | `exam` | the right subject, drilled for an exam: PYQ, MCQ, past papers, «important questions», GATE/NET/ЕГЭ coaching | kept, hidden until asked for |
| `not-a-course` | `chapter` | one unit of a course: only NMR, only CPU scheduling | dropped |
| `not-a-course` | `fragment` | too few or too scattered to learn from | dropped |
| `not-a-course` | `offtopic` | teaching, but a subject this catalogue has no course for, or a mix of unrelated subjects | dropped |
| `not-a-course` | `junk` | not teaching at all: music, promos, product clips, shorts, games, sermons, vlogs, motivation, machine-made filler | dropped |

`collection` and `exam` need the subject to be the bound course's (or, with
`wrong-course`, the one you name) — a compilation about something else is
`offtopic`.

## The three shapes `not-a-course` exists to catch

1. **A unit of a course published as a playlist.** «States of matter |
   Chemistry», «CPU Scheduling | Chapter 5 | Operating System», «Trigonometry 3
   — PRECALCULUS 8», «Circulatory system diseases | Khan Academy». The tell is a
   topic narrower than any course would be, often with a channel's section name
   after a pipe. A numbered module is the hard case: «Module 2 — Vector
   Calculus» *is* a course when the module's name is the bound course's whole
   subject; «Numerical Methods 1» is not, because it is explicitly numbered as a
   half of one.
2. **A homonym.** «Genesis» → genetics, «The Greeks» on an art-history channel →
   the Greek *language*, «Ring» → abstract algebra, «Cello» → cell biology,
   «Feedback — Full Stack Mentorship» → control theory, «Ремонт АКПП …
   Гидравлика» → fluid mechanics, «Самолет из бумаги. Сложность: Лёгкая» →
   algorithms. The word is in the title and the subject is not in the playlist.
3. **A bin, a dump or an archive** of *many subjects*: «Popular videos»,
   «Прямые трансляции», year series («Lectures 2019»), a lecturer's complete
   back catalogue, a conference archive («SciPy 2016»), a vendor's whole
   tutorial catalogue, talks *about* teaching — `offtopic`. The same shape
   kept to the bound subject («Stanford Seminars» under a subject, a series of
   cosmology talks under cosmology) is `ok` + `collection`.

Also `not-a-course`: single videos, 2–5 video fragments (`fragment`), empty
playlists, channel trailers, admissions or consultation sessions, music
(`junk`).

## What is *not* disqualifying

A tutorial series by one person. A bootcamp playlist that builds one skill in
order. A school-level course. A language other than Russian or English. A low
video count — 8 is the floor, the export applies it before a row reaches you,
so 8–12 videos is a short course and not a fragment. A course taught to one
university's stream. A course split into «Часть 1 / Часть 2» — each part is a
course here. NPTEL/IIT course codes and Russian «Лекции по курсу …».

## Read the lectures, not the title

The title is what the rules already read; the lectures are the half they could
not. On 2026-09-23 an audit that showed readers the lectures refused **24%** of
a random sample of bindings earlier readers had passed on the title alone, and
46% of each course's top two. What the lectures give away:

- **Not one course**: talks by different speakers, a podcast, interviews,
  «Lecture by Prof. X at Y» with a different X every line — `collection` when
  on the subject, `offtopic` when not (36% of the audit's refusals).
- **Exam drill**: problem walkthroughs, «PYQ», «MCQ», «GATE 2019 Q14», answer
  keys, «important questions» — `exam` (20%).
- **Not lectures at all**: shorts, trailers, promos, a median of a few minutes
  with titles that are hooks rather than topics, machine-made narration —
  `junk` (21%).
- **A word that matched**: the lectures are about something else — yarn under
  materials science, a video game under strategic planning — `junk`, or
  `offtopic` when it still teaches something.

A course's lectures follow one subject in order: numbered, or topics that
build on each other. When they are a course of a *different* subject, it is
`wrong-course`. A median under four minutes is a strong sign of fragments or
shorts, not proof — a language course can be short lectures. With no lectures
shown, judge on the title as before and prefer `unsure` over a guess.

## Judgement notes

- Judge on the lectures first, then the title, the count and the channel.
  `unsure` is the honest answer when they say too little — do not go and look
  anything up.
- About a quarter of every previous round has been refused, and the rate tracks
  the seam: a university faculty channel comes back near 15%, a channel a
  reader accepted on its titles at 12–21% (nine rounds over 2026-09-12/13,
  16% overall), a wide search or a mined day at 30–46%. **A batch that comes
  back 100% `ok` is a reason to re-read it, not a good day.**
- A wrong binding sits in the catalogue and misleads a reader; a refusal costs
  one person one minute. Refuse when torn.

## Output

Answer every numbered line exactly once, by its number:

```json
{"verdicts": [
  {"n": 1, "v": "ok", "kind": "course"},
  {"n": 2, "v": "wrong-course", "kind": "course", "course": "linear-algebra"},
  {"n": 3, "v": "ok", "kind": "exam", "note": "PYQ walkthroughs"},
  {"n": 4, "v": "not-a-course", "kind": "chapter", "note": "NMR only"},
  {"n": 5, "v": "unsure"}
]}
```

`note` is a few words and only where it helps the next reader; `course` only
with `wrong-course`, and only an id from the list. The answer is checked row by
row, and a batch with a row missing, doubled or naming a course the list lacks
is asked again.
