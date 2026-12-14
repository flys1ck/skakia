import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Router } from "vue-router";
import { initDeepLinks } from "./deepLinks";

type UrlHandler = (urls: string[]) => Promise<void>;

const deepLink = vi.hoisted(() => ({
  launchUrls: null as string[] | null,
  handler: undefined as UrlHandler | undefined,
}));

vi.mock("@tauri-apps/plugin-deep-link", () => ({
  getCurrent: vi.fn<() => Promise<string[] | null>>(async () => deepLink.launchUrls),
  onOpenUrl: vi.fn<(handler: UrlHandler) => Promise<() => void>>(async (handler) => {
    deepLink.handler = handler;
    return () => (deepLink.handler = undefined);
  }),
}));

const GAME_LINK = "com.skakia.app://games/lichess?id=9SZSSje9";
const OAUTH_LINK = "com.skakia.app://oauth/callback?code=abc&state=xyz";

describe("initDeepLinks", () => {
  const push = vi.fn<(path: string) => Promise<void>>(async () => {});
  const router = { push } as unknown as Router;

  beforeEach(() => {
    push.mockClear();
    deepLink.launchUrls = null;
    deepLink.handler = undefined;
  });

  it("opens the game the app was launched with", async () => {
    deepLink.launchUrls = [GAME_LINK];

    await initDeepLinks(router);

    expect(push).toHaveBeenCalledWith("/games/lichess/9SZSSje9");
  });

  it("opens a game link that arrives while the app is running", async () => {
    await initDeepLinks(router);

    await deepLink.handler?.([GAME_LINK]);

    expect(push).toHaveBeenCalledWith("/games/lichess/9SZSSje9");
  });

  it("ignores an OAuth callback", async () => {
    await initDeepLinks(router);

    await deepLink.handler?.([OAUTH_LINK]);

    expect(push).not.toHaveBeenCalled();
  });
});
