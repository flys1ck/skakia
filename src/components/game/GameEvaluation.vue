<template>
  <Popover>
    <!-- Anchored to the panel so the lines stay visible while adjusting them. Without a custom anchor, PopoverTrigger inside Tooltip would anchor the tooltip -->
    <PopoverAnchor class="flex flex-col border-b">
      <div class="flex items-center gap-3 p-2">
        <span
          class="w-14 shrink-0 text-center text-base font-semibold tabular-nums"
          :class="{ 'text-muted-foreground': !isRunning && !savedEvaluation }"
        >
          {{ bestLine?.evaluatedScore ?? (isEvaluating ? "…" : (savedEvaluation?.score ?? "–")) }}
        </span>
        <div class="flex min-w-0 grow flex-col">
          <span class="text-muted-foreground truncate text-xs font-medium">{{
            isRunning ? engineName : (savedEvaluation?.engine ?? engineName)
          }}</span>
          <span v-if="isRunning" class="flex gap-3 text-xs tabular-nums">
            <span><span class="text-muted-foreground">Depth</span> {{ depth }}</span>
            <span>{{ NODES_FORMAT.format(nodesPerSecond) }} <span class="text-muted-foreground">n/s</span></span>
          </span>
          <span v-else-if="savedEvaluation && !isPaused" class="flex gap-3 text-xs tabular-nums">
            <span v-if="savedEvaluation.depth">
              <span class="text-muted-foreground">Depth</span> {{ savedEvaluation.depth }}
            </span>
            <span class="text-muted-foreground truncate">Saved analysis</span>
          </span>
          <span v-else class="text-muted-foreground truncate text-xs">
            {{ isPaused ? "Paused while a game is analyzed" : "Turn on to analyze this position" }}
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger as-child>
            <PopoverTrigger as-child>
              <Button variant="ghost" size="icon-sm" aria-label="Engine settings"><Settings2 /></Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Engine settings</TooltipContent>
        </Tooltip>
        <Switch
          :model-value="isRunning"
          :disabled="isPaused"
          aria-label="Toggle engine evaluation"
          @update:model-value="isEvaluationEnabled = $event"
        />
      </div>
      <div class="flex h-1 flex-col" :class="isRunning ? 'bg-primary/15' : 'bg-transparent'">
        <span
          v-if="isEvaluating || lines.length"
          :key="searchId"
          class="bg-primary/60 h-full origin-left"
          :class="{ 'search-progress': isEvaluating }"
          :style="{ animationDuration: `${SEARCH_TIME_MS}ms` }"
        ></span>
      </div>
      <!-- One tooltip for all moves, anchored to the hovered line so it never covers the other lines -->
      <Tooltip v-if="isRunning && lines.length" :open="!!previewedMove">
        <TooltipTrigger as-child :reference="hoveredMove?.row">
          <ol class="divide-y border-t" @pointerleave="hoveredMove = undefined">
            <li v-for="line in lines" :key="line.id" class="flex items-center gap-3 px-2 py-1 text-sm">
              <EvaluationScore
                class="w-14 px-0"
                :score="{ text: line.evaluatedScore, favoredColor: line.favoredColor }"
              />
              <BaseOverflowFade class="-ml-0.5 min-w-0">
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
                  <span v-if="move.moveNumber" class="mr-0.5 opacity-70">{{ move.moveNumber }}</span>{{ move.san }}
                </button>
              </BaseOverflowFade>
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
        <BaseSliderField label="Multiple lines" :min="1" :max="5" v-model="engineLines" />
      </FieldGroup>
    </PopoverContent>
  </Popover>
</template>

<script setup lang="ts">
import BaseOverflowFade from "@components/base/BaseOverflowFade.vue";
import BaseSliderField from "@components/base/BaseSliderField.vue";
import EvaluationScore from "@components/game/EvaluationScore.vue";
import GameBoardThumbnail from "@components/games/GameBoardThumbnail.vue";
import { SEARCH_TIME_MS, useEvaluation } from "@composables/useEvaluation";
import { Key } from "@lichess-org/chessground/types";
import { Settings2 } from "@lucide/vue";
import { useGameAnalysisJob } from "@stores/useGameAnalysisJob";
import { useSettings } from "@stores/useSettings";
import { type LineMove, getLineMoves } from "@utilities/moves";
import { storeToRefs } from "pinia";
import { computed, ref, toRef, watch } from "vue";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const NODES_FORMAT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
// Slightly more than fit in the panel at its widest. Further moves would be invisible buttons that still take keyboard focus.
const MAX_LINE_MOVES = 16;

const props = defineProps<{
  fen: string;
  /**
   * Argument of the UCI `position` command that leads to `fen`
   */
  enginePosition: string;
  orientation: "white" | "black";
  /**
   * Shown while the engine is off.
   */
  savedEvaluation?: { score: string; engine: string; depth?: number };
}>();
const emit = defineEmits<{
  "update:bestmoves": [moves: { score: string; from: Key; to: Key }[]];
  playLine: [moves: LineMove[]];
}>();

const { engineLines } = storeToRefs(useSettings());
const { job } = storeToRefs(useGameAnalysisJob());
const isPaused = computed(() => job.value !== undefined);

const {
  engineName,
  isEvaluationEnabled,
  isRunning,
  isEvaluating,
  searchId,
  currentDepth: depth,
  multiPvInfo,
  nodesPerSecond,
} = useEvaluation({
  fen: toRef(() => props.fen),
  position: toRef(() => props.enginePosition),
  lines: computed(() => engineLines.value[0]),
  isPaused,
});

const lines = computed(() =>
  multiPvInfo.value.map((info) => ({
    ...info,
    moves: getLineMoves(info.principleVariation.slice(0, MAX_LINE_MOVES), props.fen),
  }))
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
  if (!isRunning.value || !hovered) return undefined;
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
</script>

<style scoped>
.search-progress {
  animation: search-progress linear;
}

@keyframes search-progress {
  from {
    transform: scaleX(0);
  }
}
</style>
