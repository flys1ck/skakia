<template>
  <p>
    <template v-for="(segment, index) in comment" :key="index">
      <template v-if="segment.type === 'text'">{{ segment.text }}</template>
      <template v-else-if="segment.type === 'move' && segment.position">
        <button
          :data-node-id="segment.position.isInComment ? segment.position.id : undefined"
          :data-active-mention="isActiveMention(segment) || undefined"
          class="cursor-pointer rounded-sm font-medium"
          :class="[
            getMoveQuality(segment.annotations)?.textClass ?? 'text-foreground',
            isActive(segment) ? 'bg-foreground/10 ring-foreground/25 ring-1' : 'hover:bg-foreground/7',
          ]"
          @click="$emit('nodeselect', segment.position, segment.position.isInComment ? undefined : segment)"
        >
          {{ segment.text }}{{ formatAnnotations(segment.annotations) }}
        </button>
        <span v-for="played in playedAfter(segment.position)" :key="played.id" class="text-muted-foreground">
          (<GameTreeVariationItem
            :node="played"
            :active-node-id="activeNodeId"
            @nodeselect="(node, mention) => $emit('nodeselect', node, mention)"
          />)
        </span>
      </template>
      <b v-else-if="segment.type === 'move'">{{ segment.text }}{{ formatAnnotations(segment.annotations) }}</b>
    </template>
  </p>
</template>

<script setup lang="ts">
import GameTreeVariationItem from "@components/game/GameTreeVariationItem.vue";
import { ACTIVE_MENTION } from "@composables/useGameTree";
import type { CommentMove, CommentSegment, PositionNode } from "@utilities/gameTree";
import { formatAnnotations, getMoveQuality } from "@utilities/move";
import { computed, inject, shallowRef, toRaw } from "vue";

const props = defineProps<{
  comment: CommentSegment[];
  activeNodeId?: string;
}>();

defineEmits<{
  nodeselect: [node: PositionNode, mention?: CommentMove];
}>();

const activeMention = inject(ACTIVE_MENTION, shallowRef());

// A move of the tree is highlighted here only if it was selected here, else the move list shows it
function isActiveMention(segment: CommentMove) {
  return !!activeMention.value && activeMention.value === toRaw(segment);
}

function isActive(segment: CommentMove) {
  if (segment.position?.id !== props.activeNodeId) return false;
  return !!segment.position?.isInComment || isActiveMention(segment);
}

const linkedIds = computed(
  () => new Set(props.comment.flatMap((segment) => (segment.type === "move" && segment.position?.id) || []))
);

// Moves played on the board after a sideline that starts from a position of its own. The move list has no place for
// them, so they follow the move they were played after.
function playedAfter(position: PositionNode) {
  if (!position.isInComment) return [];
  return [position.nextPosition, ...position.variations].filter(
    (node): node is PositionNode => !!node && !linkedIds.value.has(node.id)
  );
}
</script>
