<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <button
        class="bg-muted/50 hover:bg-muted col-span-full flex items-center gap-2 border-y px-3 py-1.5 text-left text-xs/5 whitespace-nowrap"
        @click="$emit('open')"
      >
        <BookOpen class="text-studied-foreground size-3.5 shrink-0" />
        <span class="min-w-0 grow truncate font-semibold">{{ exit.title }}</span>
        <span v-if="exit.studiedMoves.length" class="flex shrink-0 gap-1 font-medium">
          <span v-for="move in visibleMoves" :key="move" class="bg-studied/28 rounded-sm px-1.5">{{ move }}</span>
          <span v-if="hiddenMoves.length" class="bg-muted text-muted-foreground rounded-sm px-1.5">
            +{{ hiddenMoves.length }}
          </span>
        </span>
        <ChevronRight class="text-muted-foreground size-3.5 shrink-0" />
      </button>
    </TooltipTrigger>
    <TooltipContent class="flex-col gap-0.5">
      <span>Show in Explorer</span>
      <span v-if="hiddenMoves.length">Also studied: {{ hiddenMoves.join(", ") }}</span>
    </TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { BookOpen, ChevronRight } from "@lucide/vue";
import type { StudyExit } from "@utilities/studiedMoves";
import { computed } from "vue";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// What fits on one line at the sidebar's narrow width
const MAX_CHARACTERS = 42;

const props = defineProps<{
  exit: StudyExit;
}>();

defineEmits<{
  open: [];
}>();

const visibleMoves = computed(() => {
  const moves = props.exit.studiedMoves.slice(0, 2);
  return props.exit.title.length + moves.join("").length > MAX_CHARACTERS ? moves.slice(0, 1) : moves;
});
const hiddenMoves = computed(() => props.exit.studiedMoves.slice(visibleMoves.value.length));
</script>
