<template>
  <Field>
    <div class="flex items-center justify-between">
      <FieldLabel>{{ label }}</FieldLabel>
      <span class="text-muted-foreground text-sm tabular-nums">{{ model[0] }}{{ unit }}</span>
    </div>
    <!-- As tall as the thumb, which otherwise overflows the track and eats into the gap below the label -->
    <Slider
      class="h-3"
      :thumb-label="label"
      :min="min"
      :max="max"
      :step="step"
      v-model="model"
      @value-commit="emit('valueCommit')"
    />
  </Field>
</template>

<script setup lang="ts">
import { Field, FieldLabel } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";

defineProps<{
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}>();

const emit = defineEmits<{
  valueCommit: [];
}>();

const model = defineModel<[number]>({ required: true });
</script>
