# The day's report — the template, and why each row is in it

Written to `.stats/harvest/<pacific-day>.md` when the day ends. `.stats/` is
gitignored, so this is working memory rather than documentation: the marker that
tells a loop today is finished, and the handover that tells tomorrow where to
start.

Every figure is **summed from rows, never inferred about the whole** — the count
of playlists is a fact about `playlists`, the refusal rate is a fact about the
verdicts imported today, and neither is extrapolated to what the catalogue "is
like". A number that is a guess goes in the last section, labelled as one.

```markdown
# <pacific-day>

## The ledger
| | |
|---|---|
| tokens | 612 K of 1 000 K — session 380 K · readers 232 K in 19 calls — the `_day.ts` `tokens:` line, copied |
| spent / budget | 90 431 of 95 000 |
| where it went | playlistItems 30 513 · videos 30 101 · playlists 14 576 · channels 13 441 · search 6 100 — the `_day.ts` line, copied |
| the walk | 12 682 playlists, 1 062 563 videos ≈ 59 454 units — bound 4% · pen 7% · refused 89% of the videos |
| per confirmed binding | crawl ≈ N · channel seam ≈ N · search ≈ N — units of the row above over the bindings a reader confirmed from that seam today |
| left to expire | 4 569 — and why: <reason, or "nothing left to buy"> |

## What moved
| | before | after |
|---|---|---|
| playlists | | |
| videos | | |
| channels | | |
| published bindings | | |
| questions asked | | |

## The reader
N bindings read in M batches — X ok, Y wrong-course, Z not-a-course, W unsure.
Refused R% — <which seam it came from, and whether that matches the band:
faculty channel ≈15%, wide search or mined ≈30–46%>.

## What the rules learned
One line per keyword, refusal word or course, each with its probe: `+N, −M`.
And the ones **rejected**, with the measurement that rejected them — that half
is what stops tomorrow re-deriving it.

## Left for tomorrow
- the queue published for the night: N playlists (one key walks ≈3200)
- unasked questions: N playlist, N channel
- unconfirmed bindings: N
- the thing this day ran out of time for, named exactly enough to start from

## Waiting on the user — priced
- N commits unpushed since <date>: the nightly builds the site from `origin/main`, which knows N providers of the N here
- the 0.72 pen: N rows (N Latin-script) left to read — read by the review round since 2026-09-28
- courses `_gaps.ts` names, each with the playlists waiting for it
- anything else only a person can do (a key for the runner, a taxonomy call)
```

Two rules about the ledger, learned on 2026-09-15 by reading the saved bodies:
the «where it went» and «the walk» rows are **copied from `_day.ts`**, never
assembled from logs — the hand-assembled version had `_vet.ts` at one unit a
channel for three weeks when it paid two, and «discovery ≈ 14 000 (by
difference)» was where the other half hid. And the crawl is priced **per
confirmed binding**, not per playlist: at 12 units a playlist the walk of
09-14 looked ordinary, and 89% of its videos were refused-tier bins that are
never shown.

Two rules about the last sections, both learned the expensive way:

- **Name where you looked, not what you concluded.** "No Western field-school
  channel publishes a method course" is a finding; "field archaeology does not
  exist on YouTube" was wrong, and cost a course being written off.
- **Write the refusals down.** A candidate channel, phrasing or course that was
  considered and rejected is worth more than one accepted: it is the only thing
  that stops the next day spending itself on the same question.
- **Price the wait.** «Waiting on the user: git push» was written on eight of
  twelve reports and nothing moved; «38 commits, and the site is built from a
  309-provider file against 4 875 here» is the same fact with its cost on it,
  and a cost is what gets a decision.
