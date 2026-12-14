<template>
  <span
    class="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] leading-none font-bold tracking-[-0.5px] text-white"
    :style="{ backgroundColor: quality.badgeColor }"
    aria-hidden="true"
  >
    {{ quality.symbol }}
  </span>
</template>

<script setup lang="ts">
import type { MoveQuality } from "@utilities/move";

defineProps<{
  quality: MoveQuality;
}>();
</script>
