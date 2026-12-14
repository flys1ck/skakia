<template>
  <GameMain v-if="initialOrientation" class="min-w-0" :game="game" :orientation="initialOrientation" />
</template>

<script setup lang="ts">
import GameMain from "@components/game/GameMain.vue";
import { useGame } from "@composables/useGame";
import { navigationItems } from "@data/navigationItems";
import { loadLine } from "@services/studies";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

const { setBreadcrumbs } = useBreadcrumbs();

const route = useRoute("/studies/[studyId]/(workspace)/chapters/[chapterId]/lines/[lineId]");
const router = useRouter();
const game = useGame();
// The board mounts once the line is loaded, so it never shows the start position or the wrong side first.
const initialOrientation = shallowRef<"white" | "black">();

watch(
  () => [route.params.lineId, route.hash],
  async (_, __, onCleanup) => {
    let isStale = false;
    onCleanup(() => (isStale = true));
    const line = await loadLine(Number(route.params.lineId));
    if (isStale) return;
    if (!line) {
      router.replace(`/studies/${route.params.studyId}`);
      return;
    }

    game.setOrientation(line.orientation as "white" | "black");
    game.loadPgn(line.pgn);
    initialOrientation.value ??= line.orientation as "white" | "black";
    if (!game.tree.root.value) return;

    if (route.hash) game.setActivePositionByKey(decodeURIComponent(route.hash.slice(1)));

    setBreadcrumbs([
      navigationItems.studies,
      {
        name: line.study_name,
        to: `/studies/${line.study_id}`,
      },
      {
        name: line.chapter_name,
        to: `/studies/${line.study_id}/chapters/${line.chapter_id}`,
      },
      {
        name: line.name,
        to: `/studies/${line.study_id}/chapters/${line.chapter_id}/lines/${line.id}`,
      },
    ]);
  },
  { immediate: true }
);
</script>
