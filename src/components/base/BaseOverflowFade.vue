<template>
  <div
    ref="container"
    class="overflow-hidden whitespace-nowrap"
    :class="{ 'mask-[linear-gradient(to_right,black_85%,transparent)]': isXOverflowed }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { useElementOverflow } from "@vueuse/core";
import { useTemplateRef } from "vue";

const { isXOverflowed } = useElementOverflow(useTemplateRef("container"));
</script>
