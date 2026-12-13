import type { useGameTree } from "@composables/useGameTree";
import { db, select, selectFirst } from "@services/database";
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
    queryKey: ["studies", "played-game", positionKeys],
    queryFn: async () => {
      const movesQuery = db
        .selectFrom("positions")
        .innerJoin("chess_positions", "chess_positions.id", "positions.chess_position")
        .where("chess_positions.position_key", "in", positionKeys.value)
        .select(({ fn }) => ["position_key", "san", fn.count<number>("line").distinct().as("line_count")])
        .groupBy(["position_key", "san"])
        .orderBy("line_count", "desc")
        .compile();
      const anyLineQuery = db.selectFrom("lines").select("id").limit(1).compile();

      const [moves, anyLine] = await Promise.all([select(movesQuery), selectFirst(anyLineQuery)]);
      return { moves, hasStudies: anyLine !== undefined };
    },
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
