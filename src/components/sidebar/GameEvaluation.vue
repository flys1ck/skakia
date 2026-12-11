<template>
  <Popover>
    <!-- Anchored to the panel so the lines stay visible while adjusting them. Without a custom anchor, PopoverTrigger inside Tooltip would anchor the tooltip -->
    <PopoverAnchor class="flex flex-col border-b">
      <div class="flex items-center gap-3 p-2">
        <span
          class="w-14 shrink-0 text-center text-base font-semibold tabular-nums"
          :class="{ 'text-muted-foreground': !isEvaluationEnabled }"
        >
          {{ isEvaluationEnabled ? (bestLine?.evaluatedScore ?? "…") : "–" }}
        </span>
        <div class="flex min-w-0 grow flex-col">
          <span class="text-muted-foreground truncate text-xs font-medium">{{ engineName }}</span>
          <span v-if="isEvaluationEnabled" class="flex gap-3 text-xs tabular-nums">
            <span>
              <span class="text-muted-foreground">Depth</span> {{ depth
              }}<span class="text-muted-foreground">/{{ computedDepth }}</span>
            </span>
            <span>{{ NODES_FORMAT.format(nodesPerSecond) }} <span class="text-muted-foreground">n/s</span></span>
          </span>
          <span v-else class="text-muted-foreground text-xs">Turn on to analyze this position</span>
        </div>
        <Tooltip>
          <TooltipTrigger as-child>
            <PopoverTrigger as-child>
              <Button variant="ghost" size="icon-sm" aria-label="Engine settings"><Settings2 /></Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Engine settings</TooltipContent>
        </Tooltip>
        <Switch v-model="isEvaluationEnabled" aria-label="Toggle engine evaluation" />
      </div>
      <div class="flex h-1 flex-col" :class="isEvaluationEnabled ? 'bg-primary/15' : 'bg-transparent'">
        <span
          v-show="isEvaluationEnabled"
          class="bg-primary/60 h-full origin-left transition-transform duration-500 ease-out"
          :class="{ 'animate-pulse': isEvaluating }"
          :style="`transform: scaleX(${depth / computedDepth})`"
        ></span>
      </div>
      <!-- One tooltip for all moves, anchored to the hovered line so it never covers the other lines -->
      <Tooltip v-if="isEvaluationEnabled && lines.length" :open="!!previewedMove">
        <TooltipTrigger as-child :reference="hoveredMove?.row">
          <ol class="divide-y border-t" @pointerleave="hoveredMove = undefined">
            <li v-for="line in lines" :key="line.id" class="flex items-center gap-3 px-2 py-1 text-sm">
              <span
                class="ring-foreground/10 w-14 shrink-0 rounded-sm py-px text-center text-xs font-semibold tabular-nums ring-1"
                :class="SCORE_COLORS[line.favoredColor ?? 'even']"
              >
                {{ line.evaluatedScore }}
              </span>
              <span
                class="-ml-0.5 min-w-0 overflow-hidden mask-[linear-gradient(to_right,black_85%,transparent)] whitespace-nowrap"
              >
                <button
                  v-for="(move, index) in line.moves"
                  :key="index"
                  type="button"
                  class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground rounded-sm px-0.5 outline-none"
                  @pointerenter="hoverMove($event, line.id, index)"
                  @focus="hoverMove($event, line.id, index)"
                  @blur="hoveredMove = undefined"
                  @click="playLine(line.moves.slice(0, index + 1))"
                >
                  <span v-if="move.moveNumber" class="mr-0.5 opacity-70">{{ move.moveNumber }}</span
                  >{{ move.san }}
                </button>
              </span>
            </li>
          </ol>
        </TooltipTrigger>
        <!-- Reka's hover delay flips the already open tooltip to delayed-open, which would replay the fade-in from transparent and show the main board through the preview -->
        <TooltipContent
          side="left"
          :side-offset="8"
          class="bg-card rounded-lg border p-1.5 shadow-xl [--tw-exit-scale:1]! data-[state=delayed-open]:animate-none! [&>span:has(>svg)]:hidden"
        >
          <GameBoardThumbnail v-if="shownMove" class="w-48" :position="shownMove" :orientation="orientation" />
        </TooltipContent>
      </Tooltip>
    </PopoverAnchor>
    <!-- The board's move shortcuts listen on window, so slider arrow keys would also change the move -->
    <PopoverContent side="left" align="start" class="w-64 p-4" @keydown.left.right.up.down.stop>
      <FieldGroup class="gap-4">
        <BaseSliderField label="Multiple Lines" :min="1" :max="5" v-model="engineLines" />
        <BaseSliderField label="Depth" :min="1" :max="100" v-model="engineDepth" />
      </FieldGroup>
    </PopoverContent>
  </Popover>
</template>

<script setup lang="ts">
import BaseSliderField from "@components/base/BaseSliderField.vue";
import GameBoardThumbnail from "@components/games/GameBoardThumbnail.vue";
import { useEvaluation } from "@composables/useEvaluation";
import { Key } from "@lichess-org/chessground/types";
import { Settings2 } from "@lucide/vue";
import { useSettings } from "@stores/useSettings";
import { type LineMove, getLineMoves } from "@utilities/moves";
import { storeToRefs } from "pinia";
import { Ref, computed, onUnmounted, ref, watch } from "vue";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SCORE_COLORS = {
  white: "bg-white text-neutral-900",
  black: "bg-neutral-900 text-white",
  even: "bg-muted text-foreground",
};
const NODES_FORMAT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const props = defineProps<{
  fen: Ref<string>;
  orientation: "white" | "black";
}>();
const emit = defineEmits<{
  "update:bestmoves": [moves: { score: string; from: Key; to: Key }[]];
  playLine: [moves: LineMove[]];
}>();

const { engineDepth, engineLines } = storeToRefs(useSettings());
const computedDepth = computed(() => engineDepth.value[0]);

const {
  engineName,
  isEvaluationEnabled,
  isEvaluating,
  currentDepth: depth,
  multiPvInfo,
  nodesPerSecond,
  killProcess,
} = await useEvaluation(props.fen, { depth: engineDepth, multipv: engineLines });

const lines = computed(() =>
  multiPvInfo.value.map((info) => ({ ...info, moves: getLineMoves(info.principleVariation, props.fen.value) }))
);
const bestLine = computed(() => lines.value[0]);

watch(multiPvInfo, () => {
  const bestMoves = multiPvInfo.value.map((info) => ({
    score: info.evaluatedScore,
    from: info.principleVariation[0].slice(0, 2) as Key,
    to: info.principleVariation[0].slice(2, 4) as Key,
  }));

  emit("update:bestmoves", bestMoves);
});

const hoveredMove = ref<{ lineId: number; index: number; row?: HTMLElement }>();
const previewedMove = computed(() => {
  const hovered = hoveredMove.value;
  if (!isEvaluationEnabled.value || !hovered) return undefined;
  return lines.value.find(({ id }) => id === hovered.lineId)?.moves[hovered.index];
});
// Keeps the board in the tooltip while it fades out
const shownMove = ref<LineMove>();
watch(previewedMove, (move) => {
  if (move) shownMove.value = move;
});

function hoverMove(event: Event, lineId: number, index: number) {
  const row = (event.currentTarget as HTMLElement).closest("li") ?? undefined;
  hoveredMove.value = { lineId, index, row };
}

function playLine(moves: LineMove[]) {
  hoveredMove.value = undefined;
  emit("playLine", moves);
}

onUnmounted(async () => await killProcess());
</script>
