<template>
  <span
    class="ring-foreground/10 shrink-0 rounded-sm px-1.5 py-px text-center text-xs font-semibold tabular-nums ring-1"
    :class="SCORE_COLORS[score.favoredColor ?? 'even']"
  >
    {{ score.text }}
  </span>
</template>

<script setup lang="ts">
import type { FormattedScore } from "@utilities/score";

const SCORE_COLORS = {
  white: "bg-white text-neutral-900",
  black: "bg-neutral-900 text-white",
  even: "bg-muted text-foreground",
};

defineProps<{
  score: FormattedScore;
}>();
</script>
