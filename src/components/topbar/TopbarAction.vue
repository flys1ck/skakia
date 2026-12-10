<template>
  <Tooltip :disabled="!isIconOnly">
    <TooltipTrigger as-child>
      <Button
        v-bind="$attrs"
        :variant="variant"
        :size="isIconOnly ? 'icon-sm' : 'sm'"
        :as="isLink ? RouterLink : 'button'"
        :to="isLink ? to : undefined"
        :disabled="disabled"
        :aria-label="isIconOnly ? label : undefined"
      >
        <Component :is="icon" :data-icon="isIconOnly ? undefined : 'inline-start'" />
        <template v-if="!isIconOnly">{{ label }}</template>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ label }}</TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { topbarCompactKey } from "@components/topbar/topbarCompact";
import { computed, inject, ref, type Component } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { Button, type ButtonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  icon: Component;
  label: string;
  variant?: ButtonVariants["variant"];
  to?: RouteLocationRaw;
  disabled?: boolean;
  iconOnly?: boolean;
}>();

const isCompact = inject(topbarCompactKey, ref(false));
const isIconOnly = computed(() => props.iconOnly || isCompact.value);
const isLink = computed(() => !!props.to && !props.disabled);
</script>
