<template>
  <Tooltip :open="open" @update:open="onOpenChange">
    <TooltipTrigger ref="trigger" as-child>
      <slot />
    </TooltipTrigger>
    <TooltipContent>{{ text }}</TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { unrefElement } from "@vueuse/core";
import { ref, useTemplateRef } from "vue";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

defineProps<{ text: string }>();

const open = ref(false);
const trigger = useTemplateRef("trigger");

// The trigger may hold several truncated parts (e.g. "study › chapter"), so any clipped descendant counts
function isTruncated() {
  const element = unrefElement(trigger);
  if (!(element instanceof HTMLElement)) return false;
  return [element, ...element.querySelectorAll<HTMLElement>("*")].some((node) => node.scrollWidth > node.clientWidth);
}

function onOpenChange(value: boolean) {
  open.value = value && isTruncated();
}
</script>
