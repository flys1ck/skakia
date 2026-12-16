<template>
  <span
    :class="
      cn(
        'ring-foreground/10 shrink-0 rounded-sm px-1.5 py-px text-center text-xs font-semibold tabular-nums ring-1',
        SCORE_COLORS[score.favoredColor ?? 'even'],
        props.class
      )
    "
  >
    {{ score.text }}
  </span>
</template>

<script setup lang="ts">
import type { FormattedScore } from "@utilities/score";
import { cn } from "cn";
import type { HTMLAttributes } from "vue";

const SCORE_COLORS = {
  white: "bg-white text-neutral-900",
  black: "bg-neutral-900 text-white",
  even: "bg-muted text-foreground",
};

const props = defineProps<{
  score: FormattedScore;
  class?: HTMLAttributes["class"];
}>();
</script>
