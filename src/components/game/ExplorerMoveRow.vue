<template>
  <!-- TODO: shapes are not refreshing when there is no pointer movement -->
  <button
    class="hover:bg-muted flex w-full items-center gap-3 px-4 py-1 text-left text-sm"
    @click="play"
    @pointermove="() => game.setAutoShapes([{ brush: 'paleTeal', orig, dest }], 'temporary')"
    @pointerleave="() => game.setAutoShapes([], 'temporary')"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
import { useGame } from "@composables/useGame";
import { Key } from "@lichess-org/chessground/types";
import { getLineMoves } from "@utilities/moves";
import type { UciMove } from "uci-parser-ts";

const props = defineProps<{
  game: ReturnType<typeof useGame>;
  orig: Key;
  dest: Key;
  /**
   * Plays exactly this move, so a promotion doesn't ask for the piece.
   */
  uci?: UciMove;
}>();

function play() {
  const isPromotion = props.uci?.length === 5;
  if (props.uci && isPromotion) props.game.playLine(getLineMoves([props.uci], props.game.fen.value));
  else props.game.playMove(props.orig, props.dest);
  props.game.setAutoShapes([], "temporary");
}
</script>
