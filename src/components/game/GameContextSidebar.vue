<template>
  <Tabs
    v-model="selectedTab"
    as="aside"
    activation-mode="manual"
    :unmount-on-hide="false"
    class="bg-card flex w-96 shrink-0 flex-col gap-0 border-l 2xl:w-120"
  >
    <TabsList class="mx-1 my-1 w-auto">
      <TabsTrigger v-for="tab in TABS" :key="tab" :value="tab">{{ tab }}</TabsTrigger>
    </TabsList>
    <!-- Game Tab -->
    <TabsContent value="Game" class="flex grow flex-col justify-between overflow-hidden text-base" :tabindex="-1">
      <!-- Engine evaluation -->
      <GameEvaluation
        :fen="game.fen.value"
        :engine-position="enginePosition"
        :orientation="game.orientation.value"
        :saved-evaluation="analysis.savedEvaluation.value"
        @update:bestmoves="setBestMoveArrows"
        @play-line="game.playLine"
      />
      <GameAnalysis v-if="playedGame" :analysis="analysis" :played-game="playedGame" />
      <!-- Move history -->
      <template v-if="game.tree.root.value">
        <div ref="moveListRef" class="grow overflow-y-auto scroll-smooth">
          <p
            v-if="studiedMoves.hasNoMatch"
            class="bg-muted/50 text-muted-foreground flex items-center gap-2 border-b px-3 py-1.5 text-xs/5"
          >
            <BookOpen class="size-3.5 shrink-0" />
            No moves from this game are in your studies.
          </p>
          <div class="grid grid-cols-16 items-stretch">
            <GameTreeItem
              v-for="node in game.tree.mainline.value"
              :key="node.id"
              :node="node"
              :active-node-id="game.tree.activeNode.value?.id"
              :is-studied="studiedMoves.studiedNodeIds.has(node.id)"
              :study-exit="studiedMoves.exits.get(node.id)"
              @nodeselect="game.setActivePosition"
              @studyexitopen="openStudyExit"
            />
          </div>
        </div>
        <div class="grid grid-cols-[1fr_auto_1fr] items-center border-t p-4">
          <div>
            <Tooltip v-if="showResetBoard">
              <TooltipTrigger as-child>
                <Button variant="ghost" size="icon-sm" aria-label="Reset board" @click="game.resetBoard">
                  <RotateCcw />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Reset board</TooltipContent>
            </Tooltip>
          </div>
          <div class="flex items-center justify-center gap-4">
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  variant="outline"
                  size="icon-sm"
                  :disabled="game.tree.root.value?.id === game.tree.activeNode.value?.id"
                  aria-label="Skip to initial position"
                  @click="game.toFirstMove()"
                >
                  <ChevronsLeft />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Skip to initial position
                <Kbd><ArrowUp /></Kbd>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  variant="outline"
                  size="icon-sm"
                  :disabled="!game.tree.activeNode.value || !game.tree.activeNode.value.previousPosition"
                  aria-label="Previous move"
                  @click="game.toPreviousMove()"
                >
                  <ChevronLeft />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Previous move
                <Kbd><ArrowLeft /></Kbd>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  variant="outline"
                  size="icon-sm"
                  :disabled="!game.tree.activeNode.value || !game.tree.activeNode.value.nextPosition"
                  aria-label="Next move"
                  @click="game.toNextMove()"
                >
                  <ChevronRight />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Next move
                <Kbd><ArrowRight /></Kbd>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  variant="outline"
                  size="icon-sm"
                  :disabled="!game.tree.activeNode.value || !game.tree.activeNode.value.nextPosition"
                  aria-label="Skip to last move"
                  @click="game.toLastMove()"
                >
                  <ChevronsRight />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Skip to last move
                <Kbd><ArrowDown /></Kbd>
              </TooltipContent>
            </Tooltip>
          </div>
          <div class="flex justify-end">
            <Tooltip>
              <TooltipTrigger as-child>
                <Button variant="ghost" size="icon-sm" aria-label="Flip board" @click="game.toggleOrientation">
                  <ArrowUpDown />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Flip board
                <Kbd>f</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </template>
    </TabsContent>
    <!-- Explorer Tab -->
    <TabsContent value="Explorer" class="flex grow flex-col overflow-hidden text-base">
      <GameExplorer :game="game" @line-click="selectedTab = 'Game'" />
    </TabsContent>
  </Tabs>
</template>

<script setup lang="ts">
import GameAnalysis from "@components/game/GameAnalysis.vue";
import GameEvaluation from "@components/game/GameEvaluation.vue";
import GameExplorer from "@components/game/GameExplorer.vue";
import GameTreeItem from "@components/game/GameTreeItem.vue";
import { useGame } from "@composables/useGame";
import { useGameAnalysis } from "@composables/useGameAnalysis";
import { ACTIVE_MENTION } from "@composables/useGameTree";
import { useStudiedMoves } from "@composables/useStudiedMoves";
import { DrawShape } from "@lichess-org/chessground/draw";
import { Key } from "@lichess-org/chessground/types";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
} from "@lucide/vue";
import { getEnginePosition } from "@utilities/engine";
import type { PlayedGame, StudyExit } from "@utilities/studiedMoves";
import { computed, onMounted, provide, ref, watch } from "vue";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const props = defineProps<{
  game: ReturnType<typeof useGame>;
  playedGame?: PlayedGame;
  showResetBoard?: boolean;
}>();

const TABS = ["Game", "Explorer"];
const selectedTab = ref("Game");
const moveListRef = ref<HTMLElement>();
const studiedMoves = useStudiedMoves(props.game.tree, () => props.playedGame);
const analysis = useGameAnalysis(props.game, () => props.playedGame);

function openStudyExit(exit: StudyExit) {
  props.game.setActivePosition(exit.position);
  selectedTab.value = "Explorer";
}

const enginePosition = computed(() => {
  const { activeNode } = props.game.tree;
  return activeNode.value ? getEnginePosition(activeNode.value) : `fen ${props.game.fen.value}`;
});

function scrollToActiveMove() {
  const activeNodeId = props.game.tree.activeNode.value?.id;
  const activeMove =
    moveListRef.value?.querySelector("[data-active-mention]") ??
    moveListRef.value?.querySelector(`[data-node-id="${activeNodeId}"]`);
  // the starting position has no entry in the list
  if (activeMove) activeMove.scrollIntoView({ block: "center" });
  else moveListRef.value?.scrollTo({ top: 0 });
}

watch([() => props.game.tree.activeNode.value?.id, props.game.tree.activeMention, selectedTab], scrollToActiveMove, {
  flush: "post",
});
provide(ACTIVE_MENTION, props.game.tree.activeMention);
onMounted(scrollToActiveMove);

function setBestMoveArrows(bestMoves: { score: string; from: Key; to: Key }[]) {
  const shapes: DrawShape[] = bestMoves.map((bestMove, i) => ({
    orig: bestMove.from,
    dest: bestMove.to,
    brush: i === 0 ? "paleTeal" : "paleGrey",
    label: {
      text: bestMove.score,
    },
  }));
  props.game.setAutoShapes(shapes);
}
</script>
