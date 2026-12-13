<template>
  <ExplorerSection v-if="isCovered" value="tablebase" heading="Tablebase" :count="tablebase?.verdict">
    <template #help><TablebaseExplainer /></template>
    <div v-if="isPending" class="flex flex-col gap-2 px-4 py-1">
      <Skeleton v-for="i in 3" :key="i" class="h-5" />
    </div>
    <div v-else-if="isError" class="flex items-center justify-between gap-2 px-4 py-1">
      <p class="text-muted-foreground text-sm">Couldn't load the tablebase.</p>
      <Button variant="outline" size="xs" @click="refetch()">Retry</Button>
    </div>
    <div v-else-if="tablebase?.groups.length">
      <div v-for="group in tablebase.groups" :key="group.heading" class="not-first:border-t">
        <h4 class="bg-muted/50 text-muted-foreground border-b px-4 py-1 text-xs">{{ group.heading }}</h4>
        <ul class="divide-y">
          <li v-for="move in group.moves" :key="move.uci">
            <ExplorerMoveRow
              :game="game"
              :orig="move.uci.substring(0, 2) as Key"
              :dest="move.uci.substring(2, 4) as Key"
              :uci="move.uci as UciMove"
            >
              <span class="font-medium">{{ move.san }}</span>
              <span class="text-muted-foreground ml-auto flex shrink-0 gap-3 text-xs tabular-nums">
                <span>{{ getProgressText(move) }}</span>
                <span class="min-w-18 text-right empty:hidden">{{ getMateText(move) }}</span>
              </span>
            </ExplorerMoveRow>
          </li>
        </ul>
      </div>
    </div>
    <p v-else class="text-muted-foreground px-4 py-1 text-sm">The game is over.</p>
  </ExplorerSection>
</template>

<script setup lang="ts">
import ExplorerMoveRow from "@components/sidebar/ExplorerMoveRow.vue";
import ExplorerSection from "@components/sidebar/ExplorerSection.vue";
import TablebaseExplainer from "@components/sidebar/TablebaseExplainer.vue";
import { useGame } from "@composables/useGame";
import { tablebaseClient, tablebaseLookup } from "@flys1ck/lichess-client";
import { Key } from "@lichess-org/chessground/types";
import { keepPreviousData, useQuery } from "@tanstack/vue-query";
import {
  TABLEBASE_PIECE_LIMIT,
  countPieces,
  getMateText,
  getProgressText,
  getTablebaseVerdict,
  groupTablebaseMoves,
} from "@utilities/tablebase";
import { parseFen } from "chessops/fen";
import type { UciMove } from "uci-parser-ts";
import { computed } from "vue";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const props = defineProps<{
  game: ReturnType<typeof useGame>;
}>();

const fen = computed(() => props.game.fen.value);

const { data, isPending, isError, refetch } = useQuery({
  queryKey: ["lichess", "tablebase", fen],
  queryFn: async ({ signal }) => {
    const requestedFen = fen.value;
    const { data, error } = await tablebaseLookup({
      client: tablebaseClient,
      query: { fen: requestedFen },
      signal,
    });
    if (error || !data) throw new Error("Failed to load tablebase");
    // The previous result stays visible while the next one loads, so it has to remember whose turn it describes
    return { ...data, turn: parseFen(requestedFen).unwrap().turn };
  },
  staleTime: Infinity,
  placeholderData: keepPreviousData,
});

// Positions with eight pieces are only partly covered
const isCovered = computed(() => {
  if (data.value) return data.value.category !== "unknown";
  return countPieces(fen.value) < TABLEBASE_PIECE_LIMIT;
});
const tablebase = computed(
  () =>
    data.value && {
      verdict: getTablebaseVerdict(data.value, data.value.turn),
      groups: groupTablebaseMoves(data.value.moves),
    }
);
</script>
