<template>
  <aside class="flex flex-col overflow-hidden text-sm" aria-label="Chapters and lines">
    <div v-if="isImporting" class="flex flex-col gap-1.5 border-b p-2">
      <p class="text-muted-foreground text-xs font-medium">Importing lines…</p>
      <StudyImportProgress />
    </div>
    <Field class="border-b p-2">
      <FieldLabel :id="chapterLabelId" :for="chapterTriggerId" class="text-muted-foreground text-xs"
        >Chapter</FieldLabel
      >
      <Skeleton v-if="!chapters" class="h-8 rounded-lg" />
      <p v-else-if="!chapters.length" class="text-muted-foreground text-xs italic">No chapters yet</p>
      <Combobox
        v-else
        v-model:open="isChapterListOpen"
        :model-value="chapterId"
        @update:model-value="selectChapter(Number($event))"
      >
        <!-- The edit link sits inside the anchor so the chapter list opens as wide as the whole row -->
        <ComboboxAnchor class="flex items-center gap-1">
          <ComboboxTrigger as-child>
            <!-- Reka names the trigger "Show popup", which would win over the field label -->
            <Button
              :id="chapterTriggerId"
              :aria-labelledby="`${chapterLabelId} ${chapterValueId}`"
              variant="outline"
              class="min-w-0 shrink grow justify-between px-2.5 font-normal"
            >
              <span :id="chapterValueId" class="truncate" :class="{ 'text-muted-foreground': !selectedChapter }">
                {{ selectedChapter?.name ?? "Select a chapter" }}
              </span>
              <ChevronsUpDown class="opacity-50" />
            </Button>
          </ComboboxTrigger>
          <Tooltip v-if="chapterId">
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon" class="text-muted-foreground shrink-0" as-child>
                <RouterLink :to="`/studies/${studyId}/chapters/${chapterId}/edit`" aria-label="Edit chapter">
                  <Pencil />
                </RouterLink>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Edit chapter</TooltipContent>
          </Tooltip>
        </ComboboxAnchor>
        <ComboboxList align="start" class="ring-foreground/20 shadow-xl">
          <ComboboxInput :display-value="() => ''" placeholder="Search chapters" aria-label="Search chapters" />
          <ComboboxEmpty>No chapters found</ComboboxEmpty>
          <ComboboxViewport>
            <ComboboxItem v-for="chapter in chapters" :key="chapter.id" :value="chapter.id" class="pr-1.5">
              {{ chapter.name }}
            </ComboboxItem>
          </ComboboxViewport>
        </ComboboxList>
      </Combobox>
    </Field>
    <ul
      v-if="chapterId"
      ref="lineList"
      class="flex grow flex-col overflow-y-auto p-2 transition-opacity duration-150"
      :class="{ 'opacity-30': isChapterListOpen }"
      aria-label="Lines"
    >
      <template v-if="lines">
        <li v-for="line in lines" :key="line.id">
          <RouterLink
            :to="`/studies/${studyId}/chapters/${chapterId}/lines/${line.id}`"
            class="focus-visible:ring-ring/50 block rounded-md px-2.5 py-1 outline-none focus-visible:ring-3"
            :class="
              line.id === lineId
                ? 'bg-foreground/7 text-foreground font-medium'
                : 'text-foreground/80 hover:bg-muted hover:text-foreground'
            "
            :data-active="line.id === lineId || undefined"
          >
            <BaseTruncationTooltip :text="line.name">
              <span class="block truncate">{{ line.name }}</span>
            </BaseTruncationTooltip>
          </RouterLink>
        </li>
        <li v-if="!lines.length" class="text-muted-foreground px-2.5 py-1 text-xs italic">No lines</li>
      </template>
      <template v-else>
        <li v-for="index in Math.min(selectedChapter?.line_count ?? 5, 5)" :key="index" class="px-2.5 py-1.5">
          <Skeleton class="h-4 w-3/4" />
        </li>
      </template>
    </ul>
    <div v-if="lines" class="flex gap-2 border-t p-2">
      <Button
        variant="outline"
        size="sm"
        class="flex-1"
        :disabled="!previousLine && !previousChapter"
        @click="openPreviousLine"
      >
        <ChevronLeft data-icon="inline-start" />Previous line
      </Button>
      <Button variant="outline" size="sm" class="flex-1" :disabled="!nextLine && !nextChapter" @click="openNextLine">
        Next line<ChevronRight data-icon="inline-end" />
      </Button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import BaseTruncationTooltip from "@components/base/BaseTruncationTooltip.vue";
import StudyImportProgress from "@components/studies/StudyImportProgress.vue";
import { ChevronLeft, ChevronRight, ChevronsUpDown, Pencil } from "@lucide/vue";
import { db, select, selectFirst } from "@services/database";
import { useStudyImport } from "@stores/useStudyImport";
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from "vue";
import { useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxViewport,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const props = defineProps<{
  studyId: number;
  chapterId?: number;
  lineId?: number;
}>();

const router = useRouter();
const chapterTriggerId = useId();
const chapterLabelId = useId();
const chapterValueId = useId();
const isChapterListOpen = ref(false);
const chapters = shallowRef<{ id: number; name: string; line_count: number }[]>();
const lines = shallowRef<{ id: number; name: string }[]>();
const lineList = useTemplateRef("lineList");
const selectedChapter = computed(() => chapters.value?.find((chapter) => chapter.id === props.chapterId));
const activeLineIndex = computed(() => lines.value?.findIndex((line) => line.id === props.lineId) ?? -1);
const previousLine = computed(() => (activeLineIndex.value > 0 ? lines.value?.[activeLineIndex.value - 1] : undefined));
const nextLine = computed(() => (activeLineIndex.value >= 0 ? lines.value?.[activeLineIndex.value + 1] : undefined));
const chapterIndex = computed(() => chapters.value?.findIndex((chapter) => chapter.id === props.chapterId) ?? -1);
const previousChapter = computed(() =>
  chapterIndex.value > 0
    ? chapters.value?.slice(0, chapterIndex.value).findLast((chapter) => chapter.line_count > 0)
    : undefined
);
const nextChapter = computed(() =>
  chapterIndex.value >= 0
    ? chapters.value?.slice(chapterIndex.value + 1).find((chapter) => chapter.line_count > 0)
    : undefined
);

const studyImport = useStudyImport();
const isImporting = computed(() => studyImport.job?.studyId === props.studyId);

async function loadChapters() {
  const chapterQuery = db
    .selectFrom("chapters")
    .leftJoin("lines", "lines.chapter", "chapters.id")
    .select(({ fn }) => ["chapters.id", "chapters.name", fn.count<number>("lines.id").as("line_count")])
    .where("chapters.study", "=", props.studyId)
    .groupBy("chapters.id")
    .orderBy("chapters.id")
    .compile();
  chapters.value = await select(chapterQuery);
}

async function loadLines() {
  const chapterId = props.chapterId;
  if (!chapterId) return;
  const lineQuery = db
    .selectFrom("lines")
    .select(["id", "name"])
    .where("chapter", "=", chapterId)
    .orderBy("id")
    .compile();
  const rows = await select(lineQuery);
  if (chapterId === props.chapterId) lines.value = rows;
}

function openLine(chapterId: number, lineId: number) {
  router.push(`/studies/${props.studyId}/chapters/${chapterId}/lines/${lineId}`);
}

async function openPreviousLine() {
  if (props.chapterId && previousLine.value) {
    openLine(props.chapterId, previousLine.value.id);
    return;
  }
  const chapter = previousChapter.value;
  if (!chapter) return;
  const lastLineQuery = db
    .selectFrom("lines")
    .select("id")
    .where("chapter", "=", chapter.id)
    .orderBy("id", "desc")
    .limit(1)
    .compile();
  const lastLine = await selectFirst(lastLineQuery);
  if (lastLine) openLine(chapter.id, lastLine.id);
}

function openNextLine() {
  if (props.chapterId && nextLine.value) openLine(props.chapterId, nextLine.value.id);
  // The chapter page forwards to its first line
  else if (nextChapter.value) router.push(`/studies/${props.studyId}/chapters/${nextChapter.value.id}`);
}

function selectChapter(chapterId: number) {
  if (chapterId !== props.chapterId) router.push(`/studies/${props.studyId}/chapters/${chapterId}`);
}

watch(() => props.studyId, loadChapters, { immediate: true });
watch(() => props.chapterId, loadLines, { immediate: true });

watch(isImporting, async (importing) => {
  if (importing) return;
  await Promise.all([loadChapters(), loadLines()]);
});

watch(
  [lines, () => props.lineId],
  () => lineList.value?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" }),
  { flush: "post" }
);
</script>
