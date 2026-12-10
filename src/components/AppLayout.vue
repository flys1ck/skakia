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
            data-tauri-drag-region
            class="bg-card flex h-12 shrink-0 items-center gap-3 rounded-t-[3px] border-b pr-3 pl-4"
          >
            <template v-if="studyOrigin.returnLink">
              <Button variant="outline" size="sm" class="shrink-0" as-child>
                <RouterLink :to="studyOrigin.returnLink.to">
                  <ArrowLeft data-icon="inline-start" />
                  {{ studyOrigin.returnLink.label }}
                </RouterLink>
              </Button>
              <Separator orientation="vertical" class="mx-2" />
            </template>
            <Breadcrumb>
              <BreadcrumbList>
                <template v-for="(breadcrumb, i) in breadcrumbsStore.breadcrumbs" :key="breadcrumb.name">
                  <BreadcrumbSeparator v-if="i !== 0" />
                  <BreadcrumbItem>
                    <BreadcrumbPage
                      v-if="i === breadcrumbsStore.breadcrumbs.length - 1"
                      class="flex items-center gap-2"
                    >
                      <Component v-if="breadcrumb.icon" :is="breadcrumb.icon" class="size-5 shrink-0" />
                      {{ breadcrumb.name }}
                    </BreadcrumbPage>
                    <BreadcrumbLink v-else as-child>
                      <RouterLink :to="breadcrumb.to" class="flex items-center gap-2">
                        <Component v-if="breadcrumb.icon" :is="breadcrumb.icon" class="size-5 shrink-0" />
                        {{ breadcrumb.name }}
                      </RouterLink>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                </template>
              </BreadcrumbList>
            </Breadcrumb>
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
import { ArrowLeft } from "@lucide/vue";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { useStudyOrigin } from "@stores/useStudyOrigin";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const breadcrumbsStore = useBreadcrumbs();
const studyOrigin = useStudyOrigin();
</script>
