<template>
  <nav
    aria-label="Main"
    data-tauri-drag-region
    class="text-sidebar-foreground macos:pt-12 flex w-20 shrink-0 flex-col items-center gap-2 p-2"
  >
    <ul class="flex flex-col items-center gap-2">
      <li v-for="{ icon, name, to } in mainNavigationItems" :key="to">
        <RouterLink
          :to="to"
          :data-active="isItemActive(to) || undefined"
          :aria-current="isItemActive(to) ? 'page' : undefined"
          :class="itemClass"
        >
          <Component :is="icon" />
          {{ name }}
        </RouterLink>
      </li>
    </ul>
    <Tooltip>
      <TooltipTrigger as-child>
        <button
          type="button"
          class="mt-auto"
          :class="itemClass"
          :data-active="settingsDialog.isOpen || undefined"
          :aria-keyshortcuts="isMac ? 'Meta+,' : 'Control+,'"
          @click="openSettings"
        >
          <span class="relative">
            <Settings />
            <span
              v-if="appUpdate.isReady"
              class="bg-primary absolute -top-0.5 -right-1 size-2 rounded-full ring-2 ring-white/85"
            />
          </span>
          Settings
          <span v-if="appUpdate.isReady" class="sr-only">(update available)</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        Open settings
        <Kbd>{{ isMac ? "⌘" : "Ctrl" }} ,</Kbd>
      </TooltipContent>
    </Tooltip>
  </nav>
</template>

<script setup lang="ts">
import { type NavigationItem, navigationItems } from "@data/navigationItems";
import { Settings } from "@lucide/vue";
import { useAppUpdate } from "@stores/useAppUpdate";
import { useSettingsDialog } from "@stores/useSettingsDialog";
import { onKeyStroke } from "@vueuse/core";
import { useRoute } from "vue-router";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const itemClass =
  "flex w-16 flex-col items-center gap-1.5 rounded-lg py-2 text-xs font-medium outline-none transition-colors [&_svg]:size-5 hover:bg-white/45 active:bg-white/60 data-active:bg-white/70 data-active:shadow-xs data-active:ring-1 data-active:ring-mauve-950/5 focus-visible:ring-2 focus-visible:ring-sidebar-ring";

const mainNavigationItems = [navigationItems.analysis, navigationItems.studies, navigationItems.games];

const appUpdate = useAppUpdate();
const settingsDialog = useSettingsDialog();
function openSettings() {
  settingsDialog.open(appUpdate.isReady ? "about" : undefined);
}

const isMac = document.documentElement.dataset.platform === "macos";
onKeyStroke(",", (event) => {
  if (!(isMac ? event.metaKey : event.ctrlKey)) return;
  event.preventDefault();
  openSettings();
});

const route = useRoute();
// Analysis is aliased to "/", so the path alone does not identify it; the route name does.
function isItemActive(to: NavigationItem["to"]) {
  return route.name === to || route.path.startsWith(to);
}
</script>
