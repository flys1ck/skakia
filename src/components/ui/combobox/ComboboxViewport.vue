<script setup lang="ts">
import { reactiveOmit } from "@vueuse/core";
import { cn } from "cn";
import type { ComboboxViewportProps } from "reka-ui";
import { ComboboxViewport, useForwardProps } from "reka-ui";
import type { HTMLAttributes } from "vue";

const props = defineProps<ComboboxViewportProps & { class?: HTMLAttributes["class"] }>();

const delegatedProps = reactiveOmit(props, "class");

const forwarded = useForwardProps(delegatedProps);
</script>

<template>
  <!-- Reka hides viewport scrollbars with an unlayered style tag, which only an inline style outranks -->
  <ComboboxViewport
    data-slot="combobox-viewport"
    v-bind="forwarded"
    style="scrollbar-width: thin"
    :class="
      cn(
        'max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto p-1 data-empty:p-0',
        props.class
      )
    "
  >
    <slot />
  </ComboboxViewport>
</template>
