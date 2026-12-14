import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";

const CHECK_TIMEOUT_MS = 30_000;

export interface AppUpdate {
  version: string;
  /**
   * Reports whole percentages, or nothing if the server doesn't send the download size.
   */
  download: (onProgress: (percentage: number) => void) => Promise<void>;
  installAndRestart: () => Promise<void>;
}

export async function findUpdate(): Promise<AppUpdate | undefined> {
  const update = await check({ timeout: CHECK_TIMEOUT_MS });
  if (!update) return;

  return {
    version: update.version,
    async download(onProgress) {
      let totalBytes: number | undefined;
      let downloadedBytes = 0;
      let percentage = 0;

      await update.download((event) => {
        if (event.event === "Started") totalBytes = event.data.contentLength;
        if (event.event !== "Progress" || !totalBytes) return;

        downloadedBytes += event.data.chunkLength;
        const newPercentage = Math.floor((downloadedBytes / totalBytes) * 100);
        // Chunks are a few kB, so most of them don't change the percentage.
        if (newPercentage === percentage) return;
        percentage = newPercentage;
        onProgress(percentage);
      });
    },
    async installAndRestart() {
      // On Windows the installer closes and restarts the app, so this never returns there.
      await update.install();
      await relaunch();
    },
  };
}
