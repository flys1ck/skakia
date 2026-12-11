<template>
  <div class="flex min-h-0 grow overflow-hidden">
    <TopbarActions side="start">
      <TopbarAction
        :icon="isPanelOpen ? PanelLeftClose : PanelLeftOpen"
        :label="isPanelOpen ? 'Hide chapters' : 'Show chapters'"
        icon-only
        variant="ghost"
        class="shrink-0"
        aria-controls="study-workspace-panel"
        :aria-expanded="isPanelOpen"
        @click="isPanelOpen = !isPanelOpen"
      />
      <Separator
        orientation="vertical"
        class="data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
      />
    </TopbarActions>
    <TopbarActions>
      <TopbarAction
        :icon="FileUp"
        label="Import PGN"
        variant="outline"
        :to="`/studies/${studyId}/import`"
        :disabled="!!studyImport.job"
      />
      <TopbarAction :icon="Pencil" label="Edit study" variant="outline" :to="`/studies/${studyId}/edit`" />
    </TopbarActions>
    <!-- v-show keeps expanded chapters and their loaded lines while the panel is hidden -->
    <StudyWorkspacePanel
      v-show="isPanelOpen"
      id="study-workspace-panel"
      class="bg-card m-2 max-h-[calc(100%-1rem)] w-60 shrink-0 self-start rounded-lg border shadow-sm xl:w-72"
      :study-id="studyId"
      :chapter-id="chapterId"
      :line-id="lineId"
    />
    <RouterView />
  </div>
</template>

<script setup lang="ts">
import StudyWorkspacePanel from "@components/studies/StudyWorkspacePanel.vue";
import TopbarAction from "@components/topbar/TopbarAction.vue";
import TopbarActions from "@components/topbar/TopbarActions.vue";
import { FileUp, PanelLeftClose, PanelLeftOpen, Pencil } from "@lucide/vue";
import { useStudyImport } from "@stores/useStudyImport";
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Separator } from "@/components/ui/separator";

const route = useRoute("/studies/[studyId]/(workspace)");
const studyId = computed(() => Number(route.params.studyId));
const chapterId = computed(() => ("chapterId" in route.params ? Number(route.params.chapterId) : undefined));
const lineId = computed(() => ("lineId" in route.params ? Number(route.params.lineId) : undefined));
const isPanelOpen = ref(true);
const studyImport = useStudyImport();
</script>
