import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDatabase, getDatabase } from './database/index.js';
import {
  startMusicDirectoryWatcher,
  stopMusicDirectoryWatcher,
  syncLocalMusicDirectory,
} from './modules/music/music.service.js';

getDatabase();

const syncSummary = await syncLocalMusicDirectory();
console.log(
  `MANN Music ready: ${syncSummary.totalSongs} track(s) indexed` +
    (syncSummary.addedCount > 0 ? `, +${syncSummary.addedCount} added` : '') +
    (syncSummary.renamedCount > 0 ? `, ${syncSummary.renamedCount} relocated` : '') +
    (syncSummary.missingSongs > 0
      ? `, ${syncSummary.missingSongs} missing from disk`
      : '') +
    ` (primary folder: ${env.musicStorageDir})`,
);

startMusicDirectoryWatcher();

const app = createApp();

const server = app.listen(env.port, env.host, () => {
  console.log(
    `MANN backend v${env.appVersion} (${env.nodeEnv}) listening at http://${env.host}:${env.port}`,
  );
  console.log(`Health endpoint ready at http://${env.host}:${env.port}/api/health`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}. Closing MANN backend HTTP server...`);
  stopMusicDirectoryWatcher();
  server.close((err) => {
    closeDatabase();
    if (err) {
      console.error('Error while closing HTTP server:', err);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
