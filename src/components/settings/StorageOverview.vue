<template>
  <div class="space-y-6">
    <div class="space-y-3">
      <dl class="flex items-baseline justify-between gap-4 text-sm font-medium">
        <dt>Total database size</dt>
        <dd>{{ formatApproximateFileSize(storage.size) }}</dd>
      </dl>
      <div class="-my-1.5 flex gap-0.5" aria-hidden="true">
        <Tooltip v-for="segment in segments" :key="segment.key">
          <TooltipTrigger as-child>
            <!-- The padding makes the thin bar easier to hover. -->
            <div class="group min-w-0.5 py-1.5" :style="{ flexGrow: segment.size, flexBasis: 0 }">
              <div
                class="h-2 group-first:rounded-l-full group-last:rounded-r-full"
                :style="{ backgroundColor: segment.color }"
              />
            </div>
          </TooltipTrigger>
          <TooltipContent>{{ segment.name }}</TooltipContent>
        </Tooltip>
      </div>
    </div>
    <section v-for="category in categories" :key="category.name" :aria-label="category.name">
      <div class="relative flex items-center justify-between gap-4 pl-4 text-sm">
        <span
          v-if="category.color"
          class="absolute left-0 size-2 rounded-full"
          :style="{ backgroundColor: category.color }"
          aria-hidden="true"
        />
        <h4>{{ category.name }}</h4>
        <span class="shrink-0">{{ category.isEmpty ? "None" : formatApproximateFileSize(category.size) }}</span>
      </div>
      <div v-if="category.description" class="mt-1 flex items-center justify-between gap-4 pl-4">
        <p class="text-muted-foreground text-sm">{{ category.description }}</p>
        <Button
          v-if="category.name === 'Game analyses' && !category.isEmpty"
          variant="destructive"
          size="sm"
          @click="isConfirmingDelete = true"
        >
          Delete analyses…
        </Button>
      </div>
      <ul v-if="category.name === 'Studies' && storage.studies.items.length" role="list" class="mt-3 space-y-2">
        <li
          v-for="study in storage.studies.items"
          :key="study.id"
          class="relative flex items-center justify-between gap-4 pl-4 text-sm"
        >
          <span
            class="absolute left-0 size-2 rounded-full"
            :style="{ backgroundColor: studyColors.get(study.id) }"
            aria-hidden="true"
          />
          <BaseTruncationTooltip :text="study.name">
            <RouterLink
              :to="`/studies/${study.id}`"
              class="truncate hover:underline"
              @click="settingsDialog.isOpen = false"
              >{{ study.name }}</RouterLink
            >
          </BaseTruncationTooltip>
          <span class="text-muted-foreground flex shrink-0 text-right tabular-nums">
            <span>{{ formatCount(study.lineCount, "line") }}</span>
            <span class="w-28">{{ formatApproximateFileSize(study.size) }}</span>
          </span>
        </li>
      </ul>
    </section>
    <Dialog v-model:open="isConfirmingDelete">
      <DialogContent :show-close-button="false">
        <DialogHeader>
          <DialogTitle>Delete all game analyses?</DialogTitle>
          <DialogDescription>
            Your games and studies stay. To see an analysis again, you have to run the engine on that game again.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose as-child>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" :disabled="isDeleting" @click="deleteAnalyses">Delete analyses</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import BaseTruncationTooltip from "@components/base/BaseTruncationTooltip.vue";
import queryClient from "@modules/queryClient";
import { loadDatabaseStorage } from "@services/databaseStorage";
import { deleteGameAnalyses } from "@services/gameAnalysis";
import { GAME_ANALYSIS_QUERY_KEY } from "@stores/useGameAnalysisJob";
import { useSettingsDialog } from "@stores/useSettingsDialog";
import { formatApproximateFileSize } from "@utilities/fileSize";
import { assignCoverStyles, coverColors } from "@utilities/studyCover";
import { computed, ref } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const settingsDialog = useSettingsDialog();
const storage = ref(await loadDatabaseStorage());

// The colors the studies have on their covers
const studyColors = computed(() => {
  const coverStyles = assignCoverStyles(storage.value.studies.items);
  return new Map([...coverStyles].map(([id, { hue }]) => [id, coverColors(hue).chart]));
});

const categories = computed(() => {
  const { studies, gameAnalyses, otherSize } = storage.value;
  return [
    {
      name: "Studies",
      size: studies.size,
      isEmpty: !studies.items.length,
    },
    {
      name: "Game analyses",
      description: gameAnalyses.count
        ? `Saved engine results for ${formatCount(gameAnalyses.count, "game")}`
        : "Engine results are saved here when you analyze a game.",
      size: gameAnalyses.size,
      isEmpty: !gameAnalyses.count,
      color: "var(--foreground)",
    },
    {
      name: "Other",
      description: "Settings and app data",
      size: otherSize,
      isEmpty: false,
      color: "color-mix(in oklab, var(--muted-foreground) 40%, transparent)",
    },
  ];
});

const segments = computed(() => [
  ...storage.value.studies.items
    .filter((study) => study.size > 0)
    .map((study) => ({ ...study, key: `study-${study.id}`, color: studyColors.value.get(study.id) })),
  ...categories.value
    .filter(({ color, isEmpty }) => color && !isEmpty)
    .map(({ name, size, color }) => ({ key: name, name, size, color })),
]);

function formatCount(count: number, noun: string) {
  return `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
}

const isConfirmingDelete = ref(false);
const isDeleting = ref(false);

async function deleteAnalyses() {
  isDeleting.value = true;
  try {
    await deleteGameAnalyses();
    queryClient.setQueriesData({ queryKey: [GAME_ANALYSIS_QUERY_KEY] }, null);
    toast.success("Game analyses deleted");
    storage.value = await loadDatabaseStorage();
  } catch {
    toast.error("Couldn't delete the game analyses", { description: "Please try again." });
  } finally {
    isDeleting.value = false;
    isConfirmingDelete.value = false;
  }
}
</script>
