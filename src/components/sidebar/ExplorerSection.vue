<template>
  <!-- No open animation: the hidden tab panel uses display: none, and showing it again replays the animation -->
  <!-- Each header draws both its edges, so it overlaps the line above instead of doubling it -->
  <!-- The accordion keeps disabled items open, so a disabled section gets a value that is never open. The real one stays
       in the accordion's state and reopens the section once it is enabled again. -->
  <AccordionItem
    :value="disabled ? `${value}-disabled` : value"
    :disabled="disabled"
    class="not-first:-mt-px not-last:border-b-0 [&_[data-slot=accordion-content]]:animate-none!"
  >
    <Popover>
      <PopoverAnchor
        class="bg-muted relative flex items-center border-y text-xs"
        :class="disabled ? 'opacity-50' : 'hover:bg-foreground/7'"
      >
        <!-- A button can't be nested in the accordion's own, so the trigger only holds the label and stretches its click area over the header -->
        <AccordionTrigger
          class="focus-visible:after:ring-ring/50 static items-center gap-1.5 rounded-none border-0 py-2 pr-1 pl-3 text-xs transition-none after:absolute after:inset-0 hover:no-underline focus-visible:ring-0 focus-visible:after:ring-3 focus-visible:after:ring-inset disabled:opacity-100"
        >
          {{ heading }}
          <template #icon>
            <ChevronRight
              class="text-muted-foreground order-first size-3.5 shrink-0 group-aria-expanded/accordion-trigger:rotate-90"
            />
          </template>
        </AccordionTrigger>
        <PopoverTrigger v-if="$slots.help" as-child>
          <Button
            variant="ghost"
            size="icon-xs"
            class="text-muted-foreground hover:bg-foreground/15 aria-expanded:bg-foreground/15 dark:hover:bg-foreground/15 hover:text-foreground aria-expanded:text-foreground relative"
            :aria-label="`About ${heading}`"
          >
            <CircleQuestionMark />
          </Button>
        </PopoverTrigger>
        <span v-if="count" class="text-muted-foreground ml-auto pr-3 tabular-nums">{{ count }}</span>
      </PopoverAnchor>
      <PopoverContent v-if="$slots.help" side="left" align="start" class="w-80 p-4">
        <slot name="help" />
      </PopoverContent>
    </Popover>
    <AccordionContent class="py-0 [&_a]:no-underline">
      <slot />
    </AccordionContent>
  </AccordionItem>
</template>

<script setup lang="ts">
import { ChevronRight, CircleQuestionMark } from "@lucide/vue";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

defineProps<{
  value: string;
  heading: string;
  count?: string;
  disabled?: boolean;
}>();
</script>
