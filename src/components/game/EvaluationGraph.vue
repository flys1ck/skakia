<template>
  <div
    role="slider"
    tabindex="0"
    aria-label="Evaluation graph"
    aria-valuemin="0"
    :aria-valuemax="lastIndex"
    :aria-valuenow="activeIndex ?? 0"
    :aria-valuetext="labels[activeIndex ?? 0]?.text"
    class="focus-visible:ring-ring/50 relative h-20 cursor-pointer touch-none rounded-lg outline-none select-none focus-visible:ring-3"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerleave="hoveredIndex = undefined"
  >
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      class="block size-full rounded-lg bg-(--evaluation-ground)"
      aria-hidden="true"
    >
      <path :d="graph.whiteArea" class="fill-(--evaluation-white)" />
      <path :d="graph.blackArea" class="fill-(--evaluation-black)" />
      <g fill="none">
        <path
          :d="`M${frontier},50L100,50`"
          class="stroke-(--evaluation-line)/22"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />
        <path
          :d="graph.line"
          class="stroke-(--evaluation-line)"
          stroke-width="1.5"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        />
      </g>
    </svg>
    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
      <div
        v-if="frontier > 0"
        class="border-primary absolute inset-y-0 left-0 rounded-l-lg border-r bg-[repeating-linear-gradient(135deg,transparent_0_5px,var(--muted)_5px_10px)]"
        :class="{ 'rounded-r-lg border-r-0': frontier === 100 }"
        :style="{ width: `${frontier}%` }"
      />
      <div v-if="activeIndex !== undefined" class="cursor-line opacity-55" :style="{ '--x': toX(activeIndex) }" />
      <div v-if="hoveredIndex !== undefined" class="cursor-line opacity-25" :style="{ '--x': toX(hoveredIndex) }" />
      <template v-for="mark in marks" :key="mark.index">
        <span
          v-if="mark.index !== activeIndex"
          class="ring-card absolute size-1.25 -translate-1/2 rounded-full ring-1"
          :style="{ ...toPosition(mark.index), backgroundColor: mark.quality.badgeColor }"
        />
      </template>
      <span
        v-if="activeIndex !== undefined && graph.heights[activeIndex] !== undefined"
        class="bg-foreground absolute size-2 -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--card),0_1px_3px_rgb(0_0_0/0.35)]"
        :style="{ ...toPosition(activeIndex), backgroundColor: activeMark?.quality.badgeColor }"
      />
      <div
        v-if="hoveredIndex !== undefined && labels[hoveredIndex]"
        class="bg-foreground text-background absolute bottom-full z-10 mb-1.5 flex items-center gap-1.5 rounded-md p-1 pr-2 text-xs whitespace-nowrap"
        :class="{ 'pl-2': !labels[hoveredIndex].score }"
        :style="{ left: toX(hoveredIndex), transform: `translateX(-${toX(hoveredIndex)})` }"
      >
        <!-- The tooltip has inverted colors, so the outline takes the page color to set off the pill that matches the tooltip -->
        <EvaluationScore
          v-if="labels[hoveredIndex].score"
          class="ring-background/40"
          :score="labels[hoveredIndex].score!"
        />
        {{ labels[hoveredIndex].text }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import EvaluationScore from "@components/game/EvaluationScore.vue";
import { drawEvaluationGraph } from "@utilities/evaluationGraph";
import type { MoveQuality } from "@utilities/move";
import type { FormattedScore } from "@utilities/score";
import { computed, ref } from "vue";

// Every array has one entry per position, starting before the first move
const props = defineProps<{
  // undefined where the analysis has not arrived yet
  winPercents: (number | undefined)[];
  labels: { text: string; score?: FormattedScore }[];
  marks: { index: number; quality: MoveQuality }[];
  activeIndex?: number;
}>();

const emit = defineEmits<{
  select: [index: number];
}>();

const hoveredIndex = ref<number>();

const lastIndex = computed(() => props.winPercents.length - 1);
const graph = computed(() =>
  drawEvaluationGraph(
    props.winPercents,
    props.marks.map(({ index }) => index)
  )
);
// How much of the width, from the left, is still to be analyzed
const frontier = computed(() => {
  const firstKnown = props.winPercents.findIndex((winPercent) => winPercent !== undefined);
  return firstKnown === -1 ? 100 : (firstKnown / lastIndex.value) * 100;
});
const activeMark = computed(() => props.marks.find(({ index }) => index === props.activeIndex));

const toX = (index: number) => `${(index / lastIndex.value) * 100}%`;
const toPosition = (index: number) => ({ left: toX(index), top: `${graph.value.heights[index]}%` });

function getIndex(event: PointerEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const progress = Math.min(Math.max((event.clientX - left) / width, 0), 1);
  return Math.round(progress * lastIndex.value);
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  emit("select", getIndex(event));
}

function onPointerMove(event: PointerEvent) {
  const index = getIndex(event);
  const isDragging = (event.buttons & 1) === 1;
  if (isDragging && index !== props.activeIndex) emit("select", index);
  hoveredIndex.value = index;
}
</script>

<style scoped>
.cursor-line {
  position: absolute;
  inset-block: 0;
  left: min(var(--x), calc(100% - 1px));
  width: 1px;
  background: var(--foreground);
}
</style>
