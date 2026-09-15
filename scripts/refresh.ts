import { parseLimit } from './lib/config.js';
import { openDb } from './lib/db.js';
import { loadSources } from './lib/sources.js';
import { reportRunError } from './lib/exit.js';
import { createClient } from './lib/youtube.js';
import { pendingCount, rankTargets, runWorker } from './lib/queue.js';
import {
  checkLiveness,
  fetchPlaylistVideos,
  parkVideoJobs,
  refreshPlaylistMetadata,
  reviveParkedJobs,
  seedManualMatches,
  videoQueueTiers,
} from './lib/tasks.js';

/**
 * The nightly job: metadata → videos → liveness, in that order, until the queue
 * drains or the quota does. Running out of quota is a normal end of the working
 * day, not a failure, so this exits 0 either way and CI stays green.
 *
 * `pnpm data:refresh 10` caps each of the three stages at ten items — a way to
 * see what a crawl does to the quota before letting it run to the ceiling.
 */
async function main(): Promise<void> {
  const limit = parseLimit();
  // `--metadata` stops after the first stage. The reading brief judges a
  // binding on its video count as well as its title, and a row the search seam
  // queued has neither until this stage runs — so a day that hunts after the
  // pipeline has to top the metadata up before `_review.ts export`, and has no
  // reason to pay 2.3 units a playlist for the video walk to do it.
  // `parseLimit` skips anything beginning with `-`, so this composes with a
  // limit: `pnpm data:refresh 500 --metadata`.
  const metadataOnly = process.argv.slice(2).includes('--metadata');
  const db = openDb();
  const api = createClient(db);
  const started = api.spent();
  const sources = loadSources();

  // Hand-written bindings come first: `overrides.yaml` is committed and the
  // cache is not, so a playlist accepted from an issue on somebody's laptop is
  // known to this run only through that file.
  const seeded = seedManualMatches(db, sources.overrides.matches);
  if (seeded) console.log(`· ${seeded} hand-bound playlists the crawl had not seen`);

  const metadata = await refreshPlaylistMetadata(db, api, limit);
  console.log(`· metadata: ${metadata.refreshed} refreshed, ${metadata.remaining} left`);

  let exhausted = metadata.quotaExhausted;

  if (!exhausted && !metadataOnly) {
    // A parked playlist a course has since claimed is owed its walk again.
    const revived = reviveParkedJobs(db, sources.overrides.matches);
    if (revived) console.log(`· ${revived} parked playlists a course now claims, back in the queue`);
    const tiers = videoQueueTiers(db, sources.overrides.matches);
    // And the ones nothing will ever show leave the queue instead of ending it:
    // walked last, they were still walked, and on a day whose queue was the tail
    // of yesterday's they were 79% of the walks and 95% of the videos.
    const parked = parkVideoJobs(db, tiers.park);
    if (parked) console.log(`· ${parked} playlists parked — refused, or huge and unclaimed; never shown, so never walked`);
    console.log(`· videos: ${pendingCount(db, ['videos'])} queued`);
    rankTargets(db, tiers);
    const videos = await runWorker(
      db,
      ['videos'],
      async (job) => {
        await fetchPlaylistVideos(db, api, job.target);
      },
      limit,
      'matched-first'
    );
    console.log(
      `· videos: ${videos.done} done, ${videos.failed} failed, ` +
        `${pendingCount(db, ['videos'])} left`
    );
    exhausted = videos.quotaExhausted;
  }

  if (!exhausted && !metadataOnly) {
    const liveness = await checkLiveness(db, api, limit);
    console.log(
      `· liveness: ${liveness.checked} checked, ${liveness.dead} gone, ${liveness.remaining} left`
    );
    exhausted = liveness.quotaExhausted;
  }

  console.log(
    exhausted
      ? `data:refresh: квота исчерпана, продолжу завтра (потрачено ${api.spent() - started} units)`
      : `✓ data:refresh: done, spent ${api.spent() - started} units`
  );
  db.close();
}

main().catch(reportRunError);
