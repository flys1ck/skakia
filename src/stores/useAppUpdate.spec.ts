import type { DownloadEvent } from "@tauri-apps/plugin-updater";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "vue-sonner";
import { useAppUpdate } from "./useAppUpdate";

type Download = (onEvent: (event: DownloadEvent) => void) => Promise<void>;
const { check, download, install, relaunch } = vi.hoisted(() => ({
  check: vi.fn<() => Promise<unknown>>(),
  download: vi.fn<Download>(),
  install: vi.fn<() => Promise<void>>(),
  relaunch: vi.fn<() => Promise<void>>(),
}));

vi.mock("@tauri-apps/plugin-updater", () => ({ check }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch }));
vi.mock("vue-sonner", () => ({ toast: { error: vi.fn<() => void>() } }));

describe("useAppUpdate", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    check.mockResolvedValue({ version: "0.3.0", download, install });
  });

  it("downloads an update without installing it", async () => {
    const appUpdate = useAppUpdate();

    await appUpdate.check();

    expect(appUpdate.state).toEqual({ status: "ready", version: "0.3.0" });
    expect(install).not.toHaveBeenCalled();
    expect(relaunch).not.toHaveBeenCalled();
  });

  it("reports the download progress", async () => {
    const appUpdate = useAppUpdate();
    const states: unknown[] = [];
    download.mockImplementation(async (onEvent) => {
      states.push(appUpdate.state);
      onEvent({ event: "Started", data: { contentLength: 200 } });
      onEvent({ event: "Progress", data: { chunkLength: 50 } });
      states.push(appUpdate.state);
      onEvent({ event: "Progress", data: { chunkLength: 150 } });
      states.push(appUpdate.state);
    });

    await appUpdate.check();

    expect(states).toEqual([
      { status: "downloading", version: "0.3.0" },
      { status: "downloading", version: "0.3.0", percentage: 25 },
      { status: "downloading", version: "0.3.0", percentage: 100 },
    ]);
  });

  it("is up to date when there is no update", async () => {
    check.mockResolvedValue(null);
    const appUpdate = useAppUpdate();

    await appUpdate.check();

    expect(appUpdate.state).toEqual({ status: "upToDate" });
  });

  it("can check again after a failed download, without a toast", async () => {
    download.mockRejectedValueOnce("offline");
    const appUpdate = useAppUpdate();

    await appUpdate.check();
    expect(appUpdate.state).toEqual({ status: "failed" });
    expect(toast.error).not.toHaveBeenCalled();

    await appUpdate.check();
    expect(appUpdate.state).toEqual({ status: "ready", version: "0.3.0" });
  });

  it("does not check again while checking or once an update is ready", async () => {
    const appUpdate = useAppUpdate();

    await Promise.all([appUpdate.check(), appUpdate.check()]);
    await appUpdate.check();

    expect(check).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledTimes(1);
  });

  it("restarts only after the update is installed", async () => {
    const appUpdate = useAppUpdate();
    await appUpdate.check();

    await appUpdate.installAndRestart();

    expect(install.mock.invocationCallOrder[0]).toBeLessThan(relaunch.mock.invocationCallOrder[0]);
    expect(appUpdate.state).toEqual({ status: "installing", version: "0.3.0" });
  });

  it("shows why an install failed and offers it again", async () => {
    install.mockRejectedValue("Access is denied");
    const appUpdate = useAppUpdate();
    await appUpdate.check();

    await appUpdate.installAndRestart();

    expect(toast.error).toHaveBeenCalledWith("Couldn't update to 0.3.0", { description: "Access is denied" });
    expect(relaunch).not.toHaveBeenCalled();
    expect(appUpdate.state).toEqual({ status: "ready", version: "0.3.0" });
  });
});
