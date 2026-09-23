# The channel-reading brief — one batch, one reader

You are deciding which YouTube channels earn a line in a catalogue's crawl list.
Each candidate was already resolved through the API. The message is the batch:
one numbered channel per entry — its title, how many playlists it owns, how
many of them hold 10+ videos, the median playlist length — and under it its
twelve largest playlists as `count  title`. Judge from the batch alone. The
list of every course of the catalogue (`id<TAB>names`) closes this brief.

## The unit the catalogue stores

**One semester of one subject, taught in order.** A channel earns its line by
owning *several playlists that are each the whole of a course* — a university's
"Calculus I - MATH 101", a teacher's 25-part music-theory course, a screencast
series that builds one skill in order, a course read to a Bangladeshi university
in Bengali. Polish does not matter; the shape does. The subject must be one the
catalogue has — the list at the end of this brief.

## The one test the numbers cannot do — read the titles, not the 10+ count

On 2026-09-10, 259 channels were accepted on the 10+ count alone and 54% of what they
bought was refused by readers. Nearly all of it was **one shape**: a *unit* of a
course published as its own playlist. A unit clears "ten or more videos", names a
subject, and leaves the median looking healthy — it fails only because it is not
the *whole* of anything.

The tell is in the titles: **a broader subject in brackets or after a pipe,
beside a narrower head.** The playlist names a topic and then names the course
it is a topic of:

- «WKB APPROXIMATION ( QUANTUM MECHANICS )», «DECODER ( DIGITAL ELECTRONICS )»
- «Anatomy | The Skeletal System», «Physical Chemistry | Second Law of Thermodynamics»
- «Residue Theorem (Complex Variables)», «CPU Scheduling | Chapter 5 | Operating System»
- «States of matter | Chemistry», «Trigonometry 3 — PRECALCULUS 8»
- «Chapter 7», «Unit 3», «Module 2 — Numerical Methods 1», «Lecture 12»

If most of `top` files per unit like this, **refuse the channel however good
its numbers are.** A numbered module is the hard case: «Module 2 — Vector
Calculus» is a course when the module's name is a whole subject; «Numerical
Methods 1» is not, being explicitly numbered as half of one. Judge the channel by
its *habit*: a channel whose twelve largest playlists are all chapters files per
chapter.

## Also refused

- **Topic bins and labels** — «Physics», «Popular videos», «Uploads», «Live
  streams», «Shorts», a year («Lectures 2019»), a lecturer's whole back catalogue.
- **Conference, seminar and event archives** — different speakers, different days.
- **Exam coaching and homework help** — PYQ, GATE, JEE, NEET, UPSC, CSIR NET,
  SSC, TRB, «previous year questions», MCQ drills, ЕГЭ/ОГЭ, board «Class 10».
  A channel that is *mostly* this is refused even if two playlists are real.
- **Vendors, mirror hubs, re-upload collections** — a channel that assembles
  other people's lectures, or sells a catalogue («… | Full Course | Simplilearn»).
- **Subjects the catalogue does not have** — cooking, fitness, personal finance,
  Bible study, crafts, device repair, a single programming framework tutorial
  channel with no course-shaped subject in the course list.
- **Standalone-video channels** whose playlists are afterthoughts.
- **Single-video or 2–5 video fragments** dominating `top`.

## Not disqualifying

A single teacher. A school-level course. A language other than English or
Russian (Tamil, Bengali, Hindi, Amharic, Arabic, Turkish — all fine if the
playlists are whole courses). Low production values. A course split into
«Part 1 / Part 2» (each part is a course here). NPTEL/IIT-style course codes.
Russian «Лекции по курсу …». Semester-coded titles like «Calculus I: Spring 2024».
A channel mixing a few chapter playlists into a majority of whole courses.

## Judgement

About half of a list like this should be refused. **A batch that comes back with
almost everything accepted is a reason to re-read it, not a good batch.** A
wrong acceptance costs a day of crawl quota and a reader round to undo; a wrong
refusal costs nothing now and can be reversed. **Refuse when torn.**

## Output

Answer every numbered channel exactly once, by its number:

```json
{"verdicts": [
  {"n": 1, "v": "accept", "lang": "en", "reason": "whole semester courses: Calculus I, Linear Algebra, Real Analysis"},
  {"n": 2, "v": "refuse", "lang": "en", "reason": "per-unit: «Residue Theorem (Complex Variables)»"},
  {"n": 3, "v": "refuse", "lang": "other", "reason": "exam: GATE, PYQ"}
]}
```

`lang` is the language the channel teaches in as far as the titles show: `en`,
`ru`, or `other`. `reason` is one short line, and for a refusal it names the
shape (per-unit, bin, exam, vendor, off-catalogue, fragments) with an example
title. The answer is checked row by row, and a batch with a channel missing or
doubled is asked again.
