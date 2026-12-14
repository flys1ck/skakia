<template>
  <div class="relative">
    <div ref="chessboardRef" class="board-card aspect-square"></div>
    <!-- promotion overlay -->
    <div
      v-if="game.isPromoting.value"
      class="absolute top-0 left-0 z-10 rounded-(--board-radius) bg-black/70"
      :style="overlayStyle"
      @click="game.cancelPromotion"
    >
      <div class="absolute top-0 left-0" :style="promotionBoardStyle">
        <div class="absolute flex h-1/2 w-1/8 items-center justify-center" :style="game.promotionStyles.value">
          <button
            v-for="piece in ['queen', 'rook', 'bishop', 'knight']"
            :key="piece"
            class="bg-muted hover:bg-card aspect-square w-full scale-90 rounded-sm"
            @click.stop="game.promote(piece as PromotionPiece)"
          >
            <div :class="`${game.promotionColor.value} ${piece} h-full w-full bg-cover`" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useGame } from "@composables/useGame";
import type { PromotionPiece } from "@composables/usePromotion";
import { onKeyStroke, useElementBounding, useEventListener } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";

const props = withDefaults(
  defineProps<{
    game: ReturnType<typeof useGame>;
    orientation?: "white" | "black";
  }>(),
  {
    orientation: "white",
  }
);

const chessboardRef = ref<HTMLDivElement>();
const boardContainerRef = ref<HTMLElement | null>(null);
const wrapBounds = useElementBounding(chessboardRef);
const boardBounds = useElementBounding(boardContainerRef);
const overlayStyle = computed(() => {
  if (!wrapBounds.width.value || !wrapBounds.height.value) {
    return undefined;
  }
  return {
    width: `${wrapBounds.width.value}px`,
    height: `${wrapBounds.height.value}px`,
  };
});
const promotionBoardStyle = computed(() => {
  if (!boardBounds.width.value || !boardBounds.height.value) {
    return { width: "100%", height: "100%" };
  }
  return {
    width: `${boardBounds.width.value}px`,
    height: `${boardBounds.height.value}px`,
  };
});

const shortcuts: Record<string, (e: KeyboardEvent) => void> = {
  ArrowLeft: () => props.game.toPreviousMove(),
  ArrowRight: () => props.game.toNextMove(),
  ArrowUp: (e) => {
    e.preventDefault();
    props.game.toFirstMove();
  },
  ArrowDown: (e) => {
    e.preventDefault();
    props.game.toLastMove();
  },
  f: props.game.toggleOrientation,
};
// The board stays mounted under dialogs and popovers, whose fields and sliders need these keys
const KEY_CAPTURING_ELEMENTS = "input, textarea, select, [contenteditable], [role='dialog']";
onKeyStroke(Object.keys(shortcuts), (e) => {
  if (e.target instanceof Element && e.target.closest(KEY_CAPTURING_ELEMENTS)) return;
  shortcuts[e.key]?.(e);
});
useEventListener(chessboardRef, "wheel", (e: WheelEvent) => {
  const { deltaY } = e;
  if (deltaY < 0) props.game.toPreviousMove();
  else props.game.toNextMove();
});

onMounted(async () => {
  if (!chessboardRef.value) return;
  props.game.initializeBoard(chessboardRef.value, {
    orientation: props.orientation,
  });
  boardContainerRef.value = chessboardRef.value.querySelector("cg-container");
});

watch(
  () => props.orientation,
  (orientation) => {
    props.game.setOrientation(orientation);
  }
);
</script>

<style>
@import "../../assets/css/chessground.css";

/* Chessground rounds the board down to whole-pixel squares, so it can end a few pixels short of the wrapper. */
.board-card cg-container {
  border-radius: var(--board-radius);
  /* The hairline keeps the board's edge visible where light squares meet the near-identical page background. */
  box-shadow:
    0 0 0 1px oklch(0.4 0.08 15 / 10%),
    0 2px 4px oklch(0.4 0.08 15 / 8%),
    0 12px 32px oklch(0.4 0.08 15 / 16%);
}

[data-theme="dark"] .board-card cg-container {
  box-shadow: 0 10px 30px oklch(0 0 0 / 45%);
}
</style>
