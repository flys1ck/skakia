<template>
  <aside class="flex flex-col overflow-hidden text-sm" aria-label="Chapters and lines">
    <div v-if="isImporting" class="flex flex-col gap-2 border-b p-3">
      <p class="text-xs font-medium">Importing lines…</p>
      <StudyImportProgress />
    </div>
    <div class="grow overflow-y-auto p-1.5">
      <ul v-if="!chapters" class="flex flex-col gap-1">
        <li v-for="index in 8" :key="index" class="px-2 py-1.5"><Skeleton class="h-4 w-full" /></li>
      </ul>
      <p v-else-if="!chapters.length" class="text-muted-foreground p-2 text-xs italic">No chapters yet</p>
      <ul v-else :key="chapterListKey" role="tree">
        <StudyChapterItem
          v-for="chapter in chapters"
          :key="chapter.id"
          :study-id="studyId"
          :chapter="chapter"
          :active-line-id="lineId"
          :open="openChapterIds.has(chapter.id)"
          @update:open="(open) => toggleChapter(chapter.id, open)"
        />
      </ul>
    </div>
  </aside>
</template>

<script setup lang="ts">
import StudyChapterItem from "@components/studies/StudyChapterItem.vue";
import StudyImportProgress from "@components/studies/StudyImportProgress.vue";
import { db, select } from "@services/database";
import { useStudyImport } from "@stores/useStudyImport";
import { computed, ref, shallowRef, watch } from "vue";
import { Skeleton } from "@/components/ui/skeleton";

const props = defineProps<{
  studyId: number;
  chapterId?: number;
  lineId?: number;
}>();

const chapters = shallowRef<{ id: number; name: string; line_count: number }[]>();
const openChapterIds = ref(new Set<number>());
const chapterListKey = ref(0);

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

function toggleChapter(chapterId: number, open: boolean) {
  if (open) openChapterIds.value.add(chapterId);
  else openChapterIds.value.delete(chapterId);
}

watch(() => props.studyId, loadChapters, { immediate: true });

watch(
  () => props.chapterId,
  (chapterId) => {
    if (chapterId) openChapterIds.value.add(chapterId);
  },
  { immediate: true }
);

// Remounting the chapter items makes the open ones fetch their lines again
watch(isImporting, async (importing) => {
  if (importing) return;
  await loadChapters();
  chapterListKey.value++;
});
</script>
