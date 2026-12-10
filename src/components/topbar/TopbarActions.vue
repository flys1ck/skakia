<template>
  <Teleport defer :to="side === 'start' ? '#topbar-start' : '#topbar-end'">
    <slot />
  </Teleport>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ side?: "start" | "end" }>(), { side: "end" });
</script>
