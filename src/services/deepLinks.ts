import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { parseAppDeepLink } from "@utilities/deepLinks";
import type { Router } from "vue-router";

export async function initDeepLinks(router: Router): Promise<void> {
  const navigate = async (urls: string[]) => {
    const path = parseAppDeepLink(urls[0]);
    if (!path) return;

    await router.push(path);
  };

  const urls = await getCurrent();
  if (urls?.length) await navigate(urls);

  await onOpenUrl(navigate);
}
