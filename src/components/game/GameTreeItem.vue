<template>
  <template v-if="studyExit">
    <span v-if="isBlackMove && !followsBreak" class="text-muted-foreground col-span-7 pl-4">...</span>
    <StudyExitRow :exit="studyExit" @open="$emit('studyexitopen', studyExit)" />
  </template>
  <template v-if="node.move">
    <!-- white's move -->
    <template v-if="node.ply % 2 === 1">
      <span class="col-span-2 flex items-center justify-end border-r py-0.5 pr-2 text-sm font-thin">
        {{ moveNumber }}
      </span>
      <button
        :data-node-id="node.id"
        class="col-span-7 py-0.5 pl-4 text-left font-light"
        :class="moveClass"
        @click="$emit('nodeselect', node)"
      >
        {{ node.move.san }}{{ formatAnnotations(node.move.annotations) }}
      </button>
    </template>
    <!-- black's move that starts a row: first move of the game, or after a comment, variation or study exit -->
    <template v-else-if="followsBreak || studyExit">
      <span class="col-span-2 flex items-center justify-end border-r py-0.5 pr-2 text-sm font-thin">
        {{ moveNumber }}
      </span>
      <span class="text-muted-foreground col-span-7 pl-4">...</span>
      <button
        :data-node-id="node.id"
        class="col-span-7 py-0.5 pl-4 text-left font-light"
        :class="moveClass"
        @click="$emit('nodeselect', node)"
      >
        {{ node.move.san }}{{ formatAnnotations(node.move.annotations) }}
      </button>
    </template>
    <!-- black's move -->
    <template v-else>
      <button
        :data-node-id="node.id"
        class="col-span-7 py-0.5 pl-4 text-left font-light"
        :class="moveClass"
        @click="$emit('nodeselect', node)"
      >
        {{ node.move.san }}{{ formatAnnotations(node.move.annotations) }}
      </button>
    </template>
  </template>
  <template v-if="node.comment || node.previousPosition?.variations.length">
    <span v-if="node.move && node.ply % 2 === 1" class="text-muted-foreground col-span-7 pl-4">{{
      node.nextPosition && "..."
    }}</span>
    <div
      class="bg-muted/50 text-muted-foreground relative col-span-full border-y px-2 py-1.5 text-xs/[18px] wrap-break-word [&_b]:font-medium"
    >
      <span
        class="absolute inset-y-0"
        :class="[
          {
            'left-0 border-l-4': node.move?.piece.color === 'white',
            'right-0 border-r-4': node.move?.piece.color === 'black',
          },
          node.id === activeNodeId ? 'border-foreground/40' : 'border-muted-foreground/20',
        ]"
        aria-hidden
      />
      <GameTreeComment
        v-if="node.comment"
        :comment="node.comment"
        :active-node-id="activeNodeId"
        @nodeselect="(node, mention) => $emit('nodeselect', node, mention)"
      />
      <!-- variations -->
      <div v-for="variation in node.previousPosition?.variations" :key="variation.id" class="space-x-0.5">
        <GameTreeVariationItem
          v-if="variation"
          :node="variation"
          :active-node-id="activeNodeId"
          @nodeselect="(node, mention) => $emit('nodeselect', node, mention)"
        />
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import GameTreeComment from "@components/game/GameTreeComment.vue";
import GameTreeVariationItem from "@components/game/GameTreeVariationItem.vue";
import StudyExitRow from "@components/game/StudyExitRow.vue";
import { ACTIVE_MENTION } from "@composables/useGameTree";
import type { CommentMove, PositionNode } from "@utilities/gameTree";
import { formatAnnotations, getMoveQuality } from "@utilities/move";
import type { StudyExit } from "@utilities/studiedMoves";
import { computed, inject, shallowRef } from "vue";

const props = defineProps<{
  node: PositionNode;
  activeNodeId?: string;
  isStudied?: boolean;
  // set when this move leaves the studies
  studyExit?: StudyExit;
}>();

defineEmits<{
  nodeselect: [node: PositionNode, mention?: CommentMove];
  studyexitopen: [exit: StudyExit];
}>();

const moveNumber = computed(() => {
  return Math.ceil(props.node.ply / 2);
});

const isBlackMove = computed(() => props.node.ply % 2 === 0);
const followsBreak = computed(() => {
  const previous = props.node.previousPosition;
  return !previous?.move || !!previous.previousPosition?.variations.length || !!previous.comment;
});

const activeMention = inject(ACTIVE_MENTION, shallowRef());

// The highlight is a background image, so it layers over the studied color instead of replacing it
const moveClass = computed(() => {
  // a mention of this move in a comment was selected, which shows the highlight there
  const isActive = props.node.id === props.activeNodeId && !activeMention.value;
  return [
    getMoveQuality(props.node.move?.annotations)?.textClass,
    props.isStudied && "bg-studied/12",
    isActive && "from-foreground/10 to-foreground/10 bg-linear-to-r",
    !isActive &&
      (props.isStudied ? "hover:from-foreground/5 hover:to-foreground/5 hover:bg-linear-to-r" : "hover:bg-muted"),
  ];
});
</script>
