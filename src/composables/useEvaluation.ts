import { type Stockfish, startStockfish } from "@services/stockfish";
import { type FormattedScore, formatScore, toWhitesView } from "@utilities/score";
import { parseFen } from "chessops/fen";
import {
  BestMoveCommand,
  DepthInfoAttr,
  InfoCommand,
  MultiPrincipalVariationInfoAttr,
  NpsInfoAttr,
  PrincipalVariationInfoAttr,
  ScoreInfoAttr,
  SelectiveDepthInfoAttr,
  type UciMove,
  type tryParseOne,
} from "uci-parser-ts";
import { type Ref, computed, onScopeDispose, ref, watch } from "vue";

// The time limit ends most searches, because the same depth takes a fraction of a second in an endgame and minutes in a sharp middlegame.
export const SEARCH_TIME_MS = 10_000;
// Only simple endgames get this deep in time. Searching on rarely changes their score but keeps the processor busy.
const MAX_DEPTH = 60;

// In simple endgames the engine reports hundreds of depths within milliseconds, and drawing each one freezes the app
const UPDATE_INTERVAL_MS = 125;
// Long enough for all lines of the first depth to arrive, so they appear together
const FIRST_UPDATE_DELAY_MS = 20;

interface UseEvaluationOptions {
  fen: Readonly<Ref<string>>;
  /**
   * Argument of the UCI `position` command that leads to `fen`
   */
  position: Readonly<Ref<string>>;
  lines: Readonly<Ref<number>>;
  /**
   * Stops the engine without turning the evaluation off, so it continues afterwards.
   */
  isPaused: Readonly<Ref<boolean>>;
}

interface MultiPvInfo {
  id: number;
  principleVariation: UciMove[];
  evaluatedScore: string;
  favoredColor?: FormattedScore["favoredColor"];
}

interface SearchResults {
  depth: number;
  nodesPerSecond: number;
  lines: MultiPvInfo[];
}

export function useEvaluation({ fen, position, lines, isPaused }: UseEvaluationOptions) {
  const engineName = ref("Stockfish");
  const isEvaluationEnabled = ref(false);
  const isRunning = computed(() => isEvaluationEnabled.value && !isPaused.value);
  const isEvaluating = ref(false);
  const searchId = ref(0);
  const currentDepth = ref(0);
  const nodesPerSecond = ref(0);
  const multiPvInfo = ref<MultiPvInfo[]>([]);

  // Only runs while the evaluation is on, since it holds several hundred megabytes even when idle
  let engine: Promise<Stockfish> | undefined;
  // Stopping a search makes the engine report it one last time, which must not count for the next position
  let isListening = false;
  let latestResults: SearchResults = { depth: 0, nodesPerSecond: 0, lines: [] };
  let hasShownResults = false;
  let updateTimer: ReturnType<typeof setTimeout> | undefined;

  watch([position, isRunning, lines], async (_new, _old, onCleanup) => {
    if (!isRunning.value) {
      resetResults();
      await stopEngine();
      return;
    }

    let cancelled = false;
    onCleanup(() => {
      cancelled = true;
      isListening = false;
      cancelUpdate();
    });

    try {
      engine ??= startStockfish(onEngineCommand);
      const { name, prepareSearch, search } = await engine;
      if (cancelled) return;
      engineName.value = name;

      await prepareSearch(position.value, lines.value);
      if (cancelled) return;

      latestResults = { depth: 0, nodesPerSecond: 0, lines: [] };
      hasShownResults = false;
      isListening = true;
      isEvaluating.value = true;
      searchId.value += 1;
      await search({ timeMs: SEARCH_TIME_MS, depth: MAX_DEPTH });
    } catch (error) {
      if (cancelled) return;
      console.error("Could not run the engine", error);
      isEvaluationEnabled.value = false;
    }
  });

  async function stopEngine() {
    const startedEngine = engine;
    engine = undefined;
    // A failed start is already reported by the search that needed it
    const runningEngine = await startedEngine?.catch(() => undefined);
    try {
      await runningEngine?.kill();
    } catch (error) {
      console.error("Could not stop the engine", error);
    }
  }

  function scheduleUpdate() {
    updateTimer ??= setTimeout(showLatestResults, hasShownResults ? UPDATE_INTERVAL_MS : FIRST_UPDATE_DELAY_MS);
  }

  function cancelUpdate() {
    clearTimeout(updateTimer);
    updateTimer = undefined;
  }

  function showLatestResults() {
    cancelUpdate();
    hasShownResults = true;
    currentDepth.value = latestResults.depth;
    nodesPerSecond.value = latestResults.nodesPerSecond;
    multiPvInfo.value = latestResults.lines;
  }

  function resetResults() {
    cancelUpdate();
    isEvaluating.value = false;
    currentDepth.value = 0;
    nodesPerSecond.value = 0;
    multiPvInfo.value = [];
  }

  function getEvaluatedScore(
    attribute: ScoreInfoAttr | undefined
  ): Pick<MultiPvInfo, "evaluatedScore" | "favoredColor"> {
    const score = attribute && toWhitesView(attribute, parseFen(fen.value).unwrap().turn);
    if (!score) return { evaluatedScore: "-" };
    const { text, favoredColor } = formatScore(score);
    return { evaluatedScore: text, favoredColor };
  }

  function onEngineCommand(command: NonNullable<ReturnType<typeof tryParseOne>>) {
    if (!isListening) return;

    if (command instanceof BestMoveCommand) {
      // Nothing is waiting if the last results are already on screen
      if (updateTimer !== undefined) showLatestResults();
      isEvaluating.value = false;
      return;
    }
    if (!(command instanceof InfoCommand)) return;

    let _depth: number | undefined;
    let _selectiveDepth = 0;
    let _multipv: number | undefined;
    let _score: ScoreInfoAttr | undefined;
    let _nodesPerSecond = 0;
    let _principleVariation: UciMove[] = [];

    for (const attribute of command.attributes) {
      if (attribute instanceof DepthInfoAttr) _depth = attribute.depth;
      else if (attribute instanceof SelectiveDepthInfoAttr) _selectiveDepth = attribute.depth;
      else if (attribute instanceof MultiPrincipalVariationInfoAttr) _multipv = attribute.multiPv;
      else if (attribute instanceof ScoreInfoAttr) _score = attribute;
      else if (attribute instanceof NpsInfoAttr) _nodesPerSecond = attribute.nps;
      else if (attribute instanceof PrincipalVariationInfoAttr) _principleVariation = attribute.moves;
    }

    // Stockfish answers a finished game with depth 0 and "bestmove (none)", which uci-parser-ts cannot parse
    if (_depth === 0) {
      resetResults();
      return;
    }
    // Other info lines only report progress, such as the move being searched
    if (!_depth || !_selectiveDepth || !_multipv) return;

    const id = _multipv - 1;
    const otherLines = latestResults.lines.filter((info) => info.id !== id);
    const line = { id, principleVariation: _principleVariation, ...getEvaluatedScore(_score) };
    latestResults = {
      depth: _depth,
      nodesPerSecond: _nodesPerSecond,
      lines: [...otherLines, line].sort((a, b) => a.id - b.id),
    };
    scheduleUpdate();
  }

  onScopeDispose(() => {
    isListening = false;
    cancelUpdate();
    void stopEngine();
  });

  return {
    engineName,
    isEvaluationEnabled,
    isRunning,
    isEvaluating,
    searchId,
    currentDepth,
    nodesPerSecond,
    multiPvInfo,
  };
}
