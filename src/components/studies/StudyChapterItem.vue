<template>
  <Collapsible v-model:open="open" as="li" role="treeitem" :aria-expanded="open">
    <div class="group/chapter relative flex items-center rounded-md" :class="active ? 'bg-muted' : 'hover:bg-muted/60'">
      <CollapsibleTrigger
        class="focus-visible:ring-ring/50 flex min-w-0 grow items-center gap-1.5 rounded-md px-2 py-1.5 text-left outline-none group-hover/chapter:pr-8 group-has-[a:focus-visible]/chapter:pr-8 focus-visible:ring-3"
      >
        <ChevronRight
          class="text-muted-foreground size-4 shrink-0 transition-transform"
          :class="{ 'rotate-90': open }"
        />
        <BaseTruncationTooltip :text="chapter.name">
          <span class="truncate">{{ chapter.name }}</span>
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
      <ul ref="lineList" role="group" class="py-1 pl-5.5">
        <template v-if="lines">
          <li v-for="line in lines" :key="line.id" role="treeitem">
            <RouterLink
              :to="`/studies/${studyId}/chapters/${chapter.id}/lines/${line.id}`"
              class="focus-visible:ring-ring/50 block rounded-md px-2 py-0.5 text-[0.8125rem] outline-none focus-visible:ring-3"
              :class="
                line.id === activeLineId
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
              "
              :data-active="line.id === activeLineId || undefined"
            >
              <BaseTruncationTooltip :text="line.name">
                <span class="block truncate">{{ line.name }}</span>
              </BaseTruncationTooltip>
            </RouterLink>
          </li>
          <li v-if="!lines.length" class="text-muted-foreground px-2 py-1 text-xs italic">No lines</li>
        </template>
        <template v-else>
          <li v-for="index in Math.min(chapter.line_count, 5)" :key="index" class="px-2 py-1">
            <Skeleton class="h-3.5 w-3/4" />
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
import { shallowRef, useTemplateRef, watch } from "vue";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface LineRow {
  id: number;
  name: string;
}

const props = defineProps<{
  studyId: number;
  chapter: { id: number; name: string; line_count: number };
  activeLineId?: number;
  active?: boolean;
}>();
const open = defineModel<boolean>("open", { default: false });

const lines = shallowRef<LineRow[]>();
const lineList = useTemplateRef("lineList");

async function loadLines() {
  const query = db
    .selectFrom("lines")
    .select(["id", "name"])
    .where("chapter", "=", props.chapter.id)
    .orderBy("id")
    .compile();
  lines.value = await select(query);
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
