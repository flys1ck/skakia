<template>
  <Collapsible v-model:open="open" as="li" role="treeitem" :aria-expanded="open">
    <div class="group/chapter hover:bg-muted relative flex items-center rounded-md">
      <CollapsibleTrigger
        class="focus-visible:ring-ring/50 flex min-w-0 grow items-center gap-1.5 rounded-md px-2 py-1.5 text-left outline-none group-hover/chapter:pr-8 group-has-[a:focus-visible]/chapter:pr-8 focus-visible:ring-3"
      >
        <ChevronRight
          class="text-muted-foreground size-4 shrink-0 transition-transform"
          :class="{ 'rotate-90': open }"
        />
        <BaseTruncationTooltip :text="chapter.name">
          <span class="truncate font-medium">{{ chapter.name }}</span>
        </BaseTruncationTooltip>
      </CollapsibleTrigger>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-xs"
            class="absolute right-1 opacity-0 group-hover/chapter:opacity-100 focus-visible:opacity-100"
            as-child
          >
            <RouterLink :to="`/studies/${studyId}/chapters/${chapter.id}/edit`" aria-label="Edit chapter">
              <Pencil />
            </RouterLink>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Edit chapter</TooltipContent>
      </Tooltip>
    </div>
    <CollapsibleContent>
      <ul ref="lineList" role="group" class="ml-4 border-l pl-2">
        <template v-if="lines">
          <li v-for="line in lines" :key="line.id" role="treeitem">
            <RouterLink
              :to="`/studies/${studyId}/chapters/${chapter.id}/lines/${line.id}`"
              class="focus-visible:ring-ring/50 flex flex-col rounded-md px-2 py-1 outline-none focus-visible:ring-3"
              :class="line.id === activeLineId ? 'bg-foreground/10 text-foreground' : 'hover:bg-muted'"
              :data-active="line.id === activeLineId || undefined"
            >
              <BaseTruncationTooltip :text="line.name">
                <span class="truncate" :class="{ 'font-medium': line.id === activeLineId }">{{ line.name }}</span>
              </BaseTruncationTooltip>
              <span v-if="line.preview" class="text-muted-foreground truncate text-xs">{{ line.preview }}</span>
            </RouterLink>
          </li>
          <li v-if="!lines.length" class="text-muted-foreground px-2 py-1 text-xs italic">No lines</li>
        </template>
        <template v-else>
          <li v-for="index in Math.min(chapter.line_count, 5)" :key="index" class="flex flex-col gap-1 px-2 py-1.5">
            <Skeleton class="h-4 w-3/4" />
            <Skeleton class="h-3 w-1/2" />
          </li>
        </template>
      </ul>
    </CollapsibleContent>
  </Collapsible>
</template>

<script setup lang="ts">
import BaseTruncationTooltip from "@components/base/BaseTruncationTooltip.vue";
import { ChevronRight, Pencil } from "@lucide/vue";
import { db, select } from "@services/database";
import { getLinePreviews } from "@utilities/linePreview";
import { sql } from "kysely";
import { shallowRef, useTemplateRef, watch } from "vue";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface LineRow {
  id: number;
  name: string;
  preview: string;
}

const props = defineProps<{
  studyId: number;
  chapter: { id: number; name: string; line_count: number };
  activeLineId?: number;
}>();
const open = defineModel<boolean>("open", { default: false });

const lines = shallowRef<LineRow[]>();
const lineList = useTemplateRef("lineList");

async function loadLines() {
  const query = db
    .selectFrom("lines")
    .select([
      "id",
      "name",
      "moves",
      // Only the FEN tag, so the tree never loads whole PGNs
      sql<string | null>`case when instr(pgn, '[FEN "') > 0 then substr(pgn, instr(pgn, '[FEN "') + 6, 100) end`.as(
        "fen_tag"
      ),
    ])
    .where("chapter", "=", props.chapter.id)
    .orderBy("id")
    .compile();
  const rows = await select(query);
  const previews = getLinePreviews(
    rows.map((row) => ({
      moves: row.moves,
      startFen: row.fen_tag?.slice(0, row.fen_tag.indexOf('"')),
      name: row.name,
    }))
  );
  lines.value = rows.map((row, i) => ({ id: row.id, name: row.name, preview: previews[i] }));
}

watch(
  open,
  (isOpen) => {
    if (isOpen && !lines.value) loadLines();
  },
  { immediate: true }
);

watch(
  [lines, () => props.activeLineId],
  () => lineList.value?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" }),
  { flush: "post" }
);
</script>
