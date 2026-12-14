<template>
  <section v-if="analysis.isVisible.value" aria-label="Game analysis" class="shrink-0 border-b">
    <div v-if="isRunning || isAnalyzed" class="flex flex-col gap-2 p-3">
      <EvaluationGraph
        :win-percents="winPercents"
        :labels="labels"
        :marks="marks"
        :active-index="activeIndex"
        @select="analysis.showPosition"
      />
      <div class="flex items-center gap-2">
        <div class="flex min-w-0 grow flex-col gap-0.5">
          <div v-for="player in players" :key="player.color" class="flex h-6 items-center gap-1">
            <span
              class="size-2.5 shrink-0 rounded-[3px] ring-1 ring-inset"
              :class="player.color === 'white' ? 'ring-muted-foreground bg-white' : 'bg-neutral-800 ring-neutral-500'"
              aria-hidden="true"
            />
            <BaseTruncationTooltip :text="player.name">
              <span class="min-w-0 grow truncate pl-1 text-[13px]" :class="{ 'font-semibold': player.isUser }">
                {{ player.name }}
              </span>
            </BaseTruncationTooltip>
            <template v-if="isAnalyzed">
              <Tooltip v-for="count in player.counts" :key="count.judgment">
                <TooltipTrigger as-child>
                  <button
                    type="button"
                    class="enabled:hover:bg-muted focus-visible:ring-ring/50 flex h-6 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium tabular-nums outline-none focus-visible:ring-3 disabled:opacity-40"
                    :class="{ 'bg-foreground/10 enabled:hover:bg-foreground/10': count.isActive }"
                    :disabled="!count.indexes.length"
                    :aria-label="`${count.indexes.length} ${count.plural} by ${player.name}, go to the next one`"
                    @click="showNext(count.indexes)"
                  >
                    <MoveQualityBadge :quality="count.quality" />
                    {{ count.indexes.length }}
                  </button>
                </TooltipTrigger>
                <TooltipContent class="first-letter:uppercase">{{ count.plural }}</TooltipContent>
              </Tooltip>
              <span class="text-muted-foreground w-23 shrink-0 text-right text-xs">
                <b class="text-foreground text-[13px] font-semibold tabular-nums">{{ player.accuracy }}</b> accuracy
              </span>
            </template>
          </div>
        </div>
        <Button v-if="isRunning" variant="outline" size="sm" @click="analysis.cancel">Cancel</Button>
      </div>
    </div>
    <div v-else-if="analysis.failureMessage.value" class="flex items-center gap-3 p-3" role="alert">
      <div class="min-w-0 grow">
        <p class="text-[13px]/[18px] font-medium">The analysis stopped</p>
        <p class="text-muted-foreground text-xs">{{ analysis.failureMessage.value }} Nothing was saved.</p>
      </div>
      <Button variant="outline" size="sm" :disabled="analysis.isOtherGameRunning.value" @click="analysis.start">
        Try again
      </Button>
    </div>
    <div v-else class="p-2">
      <Button variant="outline" class="w-full" :disabled="analysis.isOtherGameRunning.value" @click="analysis.start">
        {{ analysis.isOtherGameRunning.value ? "Another game is being analyzed" : "Analyze game" }}
      </Button>
    </div>
  </section>
</template>

<script setup lang="ts">
import BaseTruncationTooltip from "@components/base/BaseTruncationTooltip.vue";
import EvaluationGraph from "@components/sidebar/EvaluationGraph.vue";
import MoveQualityBadge from "@components/sidebar/MoveQualityBadge.vue";
import type { useGameAnalysis } from "@composables/useGameAnalysis";
import { JUDGMENTS, type MoveJudgment, getWinPercent } from "@utilities/gameAnalysis";
import { formatAnnotations, getMoveQuality } from "@utilities/move";
import { formatScore } from "@utilities/score";
import type { PlayedGame } from "@utilities/studiedMoves";
import { computed } from "vue";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const props = defineProps<{
  analysis: ReturnType<typeof useGameAnalysis>;
  playedGame: PlayedGame;
}>();

const isRunning = computed(() => props.analysis.isRunning.value);
const isAnalyzed = computed(() => props.analysis.isAnalyzed.value);
const activeIndex = computed(() => props.analysis.activeIndex.value);

const winPercents = computed(() =>
  props.analysis.positions.value.map((position) => position && getWinPercent(position.score))
);
const marks = computed(() =>
  props.analysis.moves.value.flatMap(({ index, judgment }) =>
    judgment ? [{ index, nag: JUDGMENTS[judgment].nag, quality: getMoveQuality([JUDGMENTS[judgment].nag])! }] : []
  )
);
const labels = computed(() => {
  const nagByIndex = new Map(marks.value.map(({ index, nag }) => [index, nag]));
  return props.analysis.nodes.value.map(({ ply, move }, index) => {
    const position = props.analysis.positions.value[index];
    const nag = nagByIndex.get(index);
    return {
      score: position && formatScore(position.score),
      text: move
        ? `${Math.ceil(ply / 2)}${ply % 2 === 1 ? "." : "..."} ${move.san}${formatAnnotations(nag ? [nag] : [])}`
        : "Starting position",
    };
  });
});

const players = computed(() => {
  const { playerColor, playerNames } = props.playedGame;
  const colors = playerColor === "black" ? (["black", "white"] as const) : (["white", "black"] as const);
  return colors.map((color) => {
    const accuracy = props.analysis.accuracies.value[color];
    return {
      color,
      name: playerNames[color],
      isUser: color === playerColor,
      accuracy: accuracy === undefined ? "–" : `${Math.round(accuracy)}%`,
      counts: (Object.keys(JUDGMENTS) as MoveJudgment[]).map((judgment) => {
        const indexes = props.analysis.moves.value
          .filter((move) => move.color === color && move.judgment === judgment)
          .map(({ index }) => index);
        return {
          judgment,
          indexes,
          plural: JUDGMENTS[judgment].plural,
          quality: getMoveQuality([JUDGMENTS[judgment].nag])!,
          isActive: activeIndex.value !== undefined && indexes.includes(activeIndex.value),
        };
      }),
    };
  });
});

function showNext(indexes: number[]) {
  const current = props.analysis.getLastPlayedIndex();
  props.analysis.showPosition(indexes.find((index) => index > current) ?? indexes[0]);
}
</script>
