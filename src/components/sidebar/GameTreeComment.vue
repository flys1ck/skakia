<template>
  <p>
    <template v-for="(segment, index) in comment" :key="index">
      <template v-if="segment.type === 'text'">{{ segment.text }}</template>
      <button
        v-else-if="segment.type === 'move' && segment.position"
        :data-node-id="segment.position.isInComment ? segment.position.id : undefined"
        class="cursor-pointer rounded-sm font-medium"
        :class="[
          getMoveQuality(segment.annotations)?.textClass ?? 'text-foreground',
          segment.position.id === activeNodeId ? 'bg-foreground/10 ring-foreground/25 ring-1' : 'hover:bg-muted',
        ]"
        @click="$emit('nodeselect', segment.position)"
      >
        {{ segment.text }}{{ formatAnnotations(segment.annotations) }}
      </button>
      <b v-else-if="segment.type === 'move'">{{ segment.text }}{{ formatAnnotations(segment.annotations) }}</b>
    </template>
  </p>
</template>

<script setup lang="ts">
import type { PositionNode } from "@composables/useGameTree";
import type { CommentSegment } from "@utilities/comment";
import { formatAnnotations, getMoveQuality } from "@utilities/move";

defineProps<{
  comment: CommentSegment[];
  activeNodeId?: string;
}>();

defineEmits<{
  nodeselect: [node: PositionNode];
}>();
</script>
