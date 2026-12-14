import type { useGame } from "@composables/useGame";
import type { PositionNode } from "@composables/useGameTree";
import { loadGameAnalysis } from "@services/gameAnalysis";
import { GAME_ANALYSIS_QUERY_KEY, getGameAnalysisQueryKey, useGameAnalysisJob } from "@stores/useGameAnalysisJob";
import { useQuery } from "@tanstack/vue-query";
import { getEnginePosition } from "@utilities/engine";
import { JUDGMENTS, getAccuracies, reviewMoves } from "@utilities/gameAnalysis";
import { lineMoveToChessMove } from "@utilities/moves";
import { formatScore } from "@utilities/score";
import type { GameReference, PlayedGame } from "@utilities/studiedMoves";
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";

const JUDGMENT_NAGS = Object.values(JUDGMENTS).map(({ nag }) => nag);

export function useGameAnalysis(game: ReturnType<typeof useGame>, playedGame: () => PlayedGame | undefined) {
  const store = useGameAnalysisJob();
  const { job, failure } = storeToRefs(store);

  // Moves the user adds after the end of the game extend the mainline, but they weren't played
  const nodes = computed(() => {
    const played = playedGame();
    if (!played?.isStandardChess || !played.plyCount) return [];
    const mainline = game.tree.mainline.value.slice(0, played.plyCount + 1);
    const isComplete = mainline.length === played.plyCount + 1 && mainline.every(({ move }) => move?.san !== "--");
    return isComplete ? mainline : [];
  });
  const isSupported = computed(() => nodes.value.length > 0);

  const { data: savedAnalysis, isPending } = useQuery({
    queryKey: computed(() => {
      const played = playedGame();
      return played ? getGameAnalysisQueryKey(played) : [GAME_ANALYSIS_QUERY_KEY];
    }),
    queryFn: () => loadGameAnalysis(playedGame()!),
    enabled: isSupported,
    staleTime: Infinity,
    // The database is local, so this also works offline
    networkMode: "always",
  });

  const isThisGame = (reference: GameReference | undefined) => {
    const played = playedGame();
    return !!played && reference?.source === played.source && reference.gameId === played.gameId;
  };
  const isRunning = computed(() => isThisGame(job.value));
  const isOtherGameRunning = computed(() => !!job.value && !isRunning.value);
  const failureMessage = computed(() => (isThisGame(failure.value) ? failure.value?.message : undefined));

  const analysis = computed(() => {
    const saved = savedAnalysis.value;
    // An analysis of a game that was still going on misses the moves played since
    return saved?.positions.length === nodes.value.length ? saved : undefined;
  });
  const positions = computed(() => (isRunning.value ? job.value?.positions : analysis.value?.positions) ?? []);
  const moves = computed(() => reviewMoves(nodes.value, positions.value));
  const accuracies = computed(() => (analysis.value ? getAccuracies(nodes.value, analysis.value.positions) : {}));

  const indexByNodeId = computed(() => new Map(nodes.value.map((node, index) => [node.id, index])));
  const activeIndex = computed(() => indexByNodeId.value.get(game.tree.activeNode.value?.id ?? ""));

  const savedEvaluation = computed(() => {
    const position = activeIndex.value === undefined ? undefined : analysis.value?.positions[activeIndex.value];
    return (
      position && {
        engine: analysis.value!.engine,
        score: formatScore(position.score).text,
        depth: position.depth,
      }
    );
  });

  function annotateGame() {
    if (!analysis.value) return;
    for (const { index, judgment, betterLine } of moves.value) {
      const node = nodes.value[index];
      if (!node.move || !node.previousPosition) continue;

      // Lichess exports its own judgments, which would contradict the counts
      const annotations = (node.move.annotations ?? []).filter((nag) => !JUDGMENT_NAGS.includes(nag));
      if (judgment) annotations.push(JUDGMENTS[judgment].nag);
      node.move.annotations = annotations.length ? annotations : undefined;

      const line = betterLine.map((move) => ({ fen: move.fen, move: lineMoveToChessMove(move) }));
      game.tree.addVariation(node.previousPosition, line, "Best: ");
    }
    game.drawShapes();
  }

  watch([analysis, () => game.tree.root.value?.id], annotateGame, { immediate: true });

  function start() {
    const played = playedGame();
    if (!played || !isSupported.value) return;
    const enginePositions = nodes.value.map((node) => ({
      fen: node.fen,
      ply: node.ply,
      move: node.move && { san: node.move.san },
      enginePosition: getEnginePosition(node),
    }));
    void store.start(played, enginePositions);
  }

  // The last position of the game before the active one leaves it
  function getLastPlayedIndex() {
    let node: PositionNode | undefined = game.tree.activeNode.value;
    while (node && !indexByNodeId.value.has(node.id)) node = node.previousPosition;
    return node ? indexByNodeId.value.get(node.id)! : 0;
  }

  function showPosition(index: number) {
    if (nodes.value[index]) game.setActivePosition(nodes.value[index]);
  }

  return {
    isVisible: computed(() => isSupported.value && (isRunning.value || !isPending.value)),
    isRunning,
    isOtherGameRunning,
    isAnalyzed: computed(() => analysis.value !== undefined),
    failureMessage,
    nodes,
    positions,
    moves,
    accuracies,
    activeIndex,
    savedEvaluation,
    start,
    cancel: store.cancel,
    getLastPlayedIndex,
    showPosition,
  };
}
