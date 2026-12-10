<template>
  <div
    class="linux:from-rose-300 linux:via-fuchsia-300 linux:to-violet-300 macos:rounded-[10px] macos:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18),inset_0_0_0_2px_rgb(255_255_255/0.3)] flex h-screen overflow-hidden bg-linear-to-b/srgb from-rose-300/92 via-fuchsia-300/72 via-50% to-violet-300/55"
  >
    <NavigationSidebar />
    <main data-tauri-drag-region class="flex min-w-0 grow flex-col overflow-y-auto pt-1.5 pr-1.5 pb-1.5">
      <h1 class="sr-only" aria-live="polite">{{ breadcrumbsStore.breadcrumbs.at(-1)?.name }}</h1>
      <!--
        The top shadow is a sibling overlay so white page surfaces (sidebars) don't cover it.
        Keep the scroll container itself rounded: a rounded overflow-hidden wrapper around it makes WebKit draw a 1px seam across the board.
      -->
      <div
        class="relative flex min-h-0 grow flex-col after:pointer-events-none after:absolute after:inset-x-px after:top-px after:z-20 after:h-3 after:rounded-t-[3px] after:inset-shadow-sm after:inset-shadow-mauve-950/10"
      >
        <!-- 4px corners stay concentric with the 10px macOS window corner across the 6px frame. -->
        <div class="bg-background flex min-h-0 grow flex-col rounded-sm border border-white/60">
          <header
            ref="header"
            data-tauri-drag-region
            class="bg-card flex h-12 shrink-0 items-center gap-3 rounded-t-[3px] border-b px-3"
          >
            <div id="topbar-start" class="contents" />
            <template v-if="studyOrigin.returnLink">
              <Button variant="outline" size="sm" class="shrink-0" as-child>
                <RouterLink :to="studyOrigin.returnLink.to">
                  <ArrowLeft data-icon="inline-start" />
                  {{ studyOrigin.returnLink.label }}
                </RouterLink>
              </Button>
              <Separator
                orientation="vertical"
                class="data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
              />
            </template>
            <div ref="breadcrumbSlot" data-tauri-drag-region class="relative min-w-0 grow basis-0">
              <TopbarBreadcrumbs :breadcrumbs="breadcrumbsStore.breadcrumbs" :collapsed="areBreadcrumbsCollapsed" />
              <!-- Measures the uncollapsed breadcrumbs, so they expand again once there is room. -->
              <div aria-hidden="true" class="pointer-events-none invisible absolute size-0 overflow-hidden">
                <TopbarBreadcrumbs ref="breadcrumbMeasure" class="w-max" :breadcrumbs="breadcrumbsStore.breadcrumbs" />
              </div>
            </div>
            <div id="topbar-end" class="flex shrink-0 items-center gap-2" />
          </header>
          <!--
            Suspense must stay inside RouterView: around it, Vue holds back RouterView updates while an async page is pending, and a page that fails to load blocks navigation.
            timeout="0" unmounts the previous page right away: kept alive, its route param watchers would fire with the next route's params.
          -->
          <div class="flex min-h-0 grow flex-col overflow-y-auto rounded-b-[3px]">
            <RouterView v-slot="{ Component: page }">
              <Suspense v-if="page" :timeout="0">
                <Component :is="page" />
              </Suspense>
            </RouterView>
          </div>
        </div>
      </div>
    </main>
    <SettingsDialog />
  </div>
</template>

<script setup lang="ts">
import NavigationSidebar from "@components/NavigationSidebar.vue";
import SettingsDialog from "@components/settings/SettingsDialog.vue";
import TopbarBreadcrumbs from "@components/topbar/TopbarBreadcrumbs.vue";
import { topbarCompactKey } from "@components/topbar/topbarCompact";
import { ArrowLeft } from "@lucide/vue";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { useStudyOrigin } from "@stores/useStudyOrigin";
import { useElementSize } from "@vueuse/core";
import { computed, provide, useTemplateRef } from "vue";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const breadcrumbsStore = useBreadcrumbs();
const studyOrigin = useStudyOrigin();

const { width: headerWidth } = useElementSize(useTemplateRef("header"));
const { width: breadcrumbSlotWidth } = useElementSize(useTemplateRef("breadcrumbSlot"));
const { width: breadcrumbFullWidth } = useElementSize(useTemplateRef("breadcrumbMeasure"));
const areBreadcrumbsCollapsed = computed(() => breadcrumbFullWidth.value > breadcrumbSlotWidth.value);
provide(
  topbarCompactKey,
  computed(() => headerWidth.value > 0 && headerWidth.value < 640)
);
</script>
