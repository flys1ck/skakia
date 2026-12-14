import type { useGameTree } from "@composables/useGameTree";
import { STUDIES_QUERY_KEY } from "@modules/queryClient";
import { loadStudiedMoves } from "@services/studyPositions";
import { useQuery } from "@tanstack/vue-query";
import { getPositionKey } from "@utilities/move";
import { type PlayedGame, compareWithStudies } from "@utilities/studiedMoves";
import { computed } from "vue";

export function useStudiedMoves(tree: ReturnType<typeof useGameTree>, playedGame: () => PlayedGame | undefined) {
  // Moves the user adds after the end of the game extend the mainline, but they weren't played
  const nodes = computed(() => {
    const game = playedGame();
    return game ? tree.mainline.value.slice(0, game.plyCount + 1) : [];
  });
  const positionKeys = computed(() => nodes.value.map((node) => getPositionKey(node.fen)));

  const { data } = useQuery({
    queryKey: [STUDIES_QUERY_KEY, "played-game", positionKeys],
    queryFn: () => loadStudiedMoves(positionKeys.value),
    enabled: () => positionKeys.value.length > 0,
  });

  return computed(() => {
    const { studiedNodeIds, exits } = compareWithStudies(
      nodes.value,
      data.value?.moves ?? [],
      playedGame()?.playerColor
    );
    const hasNoMatch = data.value?.hasStudies === true && nodes.value.length > 1 && studiedNodeIds.size === 0;
    return { studiedNodeIds, exits, hasNoMatch };
  });
}
