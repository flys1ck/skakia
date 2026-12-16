import { useGameTree } from "@composables/useGameTree";
import { parsePgn } from "chessops/pgn";
import { describe, expect, it } from "vitest";
import { getPositionKey } from "./move";
import { type StudiedMove, compareWithStudies, describePlayedGame } from "./studiedMoves";

const ITALIAN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O";

function readMainline(pgn: string) {
  const tree = useGameTree();
  tree.fromPgn(pgn);
  return tree.mainline.value;
}

function study(...lines: string[]): StudiedMove[] {
  return lines.flatMap((line) =>
    readMainline(line)
      .slice(1)
      .map((node) => ({ position_key: getPositionKey(node.previousPosition!.fen), san: node.move!.san }))
  );
}

function compare(pgn: string, studiedMoves: StudiedMove[], playerColor?: "white" | "black") {
  const nodes = readMainline(pgn);
  const { studiedNodeIds, exits } = compareWithStudies(nodes, studiedMoves, playerColor);
  return {
    studied: nodes.filter((node) => studiedNodeIds.has(node.id)).map((node) => node.move!.san),
    exits: nodes.flatMap((node) => {
      const exit = exits.get(node.id);
      return exit ? [{ before: node.move!.san, ...exit, position: exit.position.ply }] : [];
    }),
  };
}

describe("compareWithStudies", () => {
  it("names the player who left and the moves studied instead", () => {
    const studiedMoves = study(`${ITALIAN} 7. Re1`, "1. e4 c5 2. Nf3 d6");

    expect(compare("1. e4 e5 2. Nc3 Nf6", studiedMoves, "white").exits).toEqual([
      { before: "Nc3", title: "You left your studies", studiedMoves: ["2.Nf3"], position: 2 },
    ]);
    expect(compare("1. e4 e6 2. d4", studiedMoves, "white").exits).toEqual([
      { before: "e6", title: "Opponent left your studies", studiedMoves: ["1...e5", "1...c5"], position: 1 },
    ]);
    expect(compare("1. e4 e6 2. d4", studiedMoves).exits[0].title).toBe("Black left your studies");
  });

  it("points to the last studied move when the studies run out", () => {
    const { studied, exits } = compare("1. e4 c6 2. d4 d5 3. e5", study("1. e4 c6 2. d4 d5"), "black");

    expect(studied).toEqual(["e4", "c6", "d4", "d5"]);
    expect(exits).toEqual([{ before: "e5", title: "Your studies end here", studiedMoves: [], position: 3 }]);
  });

  it("marks every exit when the game transposes back", () => {
    const { studied, exits } = compare(
      `${ITALIAN} 7. h3 a6 8. a4 Ba7 9. Re1 h6 10. Nbd2 Re8 11. b4`,
      study(`${ITALIAN} 7. Re1 a6 8. a4 Ba7 9. h3 h6 10. Nbd2 Re8 11. Nf1`),
      "white"
    );

    expect(studied.slice(12)).toEqual(["Re1", "h6", "Nbd2", "Re8"]);
    expect(exits.map(({ before, studiedMoves }) => [before, studiedMoves])).toEqual([
      ["h3", ["7.Re1"]],
      ["b4", ["11.Nf1"]],
    ]);
  });

  it("marks a move that transposes into a studied position", () => {
    const { studied, exits } = compare(
      "1. e4 c6 2. Nf3 d5 3. exd5 cxd5 4. d4 Nc6",
      study("1. e4 c6 2. Nf3 d5 3. exd5 cxd5 4. Ne5", "1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Nf3 Nc6"),
      "black"
    );

    expect(studied).toEqual(["e4", "c6", "Nf3", "d5", "exd5", "cxd5", "d4", "Nc6"]);
    expect(exits).toEqual([]);
  });

  it("marks no exit before the game has reached a study", () => {
    const studiedMoves = study("1. d4 d5 2. c4 e6 3. Nc3");

    expect(compare("1. c4 e6 2. d4 d5 3. Nc3", studiedMoves, "black")).toEqual({ studied: ["d5", "Nc3"], exits: [] });
    expect(compare("1. e4 e5", studiedMoves, "black")).toEqual({ studied: [], exits: [] });
  });

  it("ignores check marks and annotations in the notation", () => {
    const studiedMoves = study("1. e4 e5 2. Qh5 Nc6 3. Qxf7+").map((move) => ({
      ...move,
      san: move.san.replace("+", "!?"),
    }));

    expect(compare("1. e4 e5 2. Qh5 Nc6 3. Qxf7+", studiedMoves).studied).toContain("Qxf7+");
  });
});

describe("describePlayedGame", () => {
  const [game] = parsePgn('[White "Alice"]\n[Black "Bob"]\n\n1. e4 e5 (1... c5 2. Nf3) 2. Nc3 *');

  const reference = { source: "lichess", gameId: "abcd1234" } as const;

  it("reads the user's color and the length of the mainline", () => {
    expect(describePlayedGame(game, "bob", reference)).toEqual({
      ...reference,
      playerColor: "black",
      playerNames: { white: "Alice", black: "Bob" },
      plyCount: 3,
      isStandardChess: true,
    });
    expect(describePlayedGame(game, "carol", reference).playerColor).toBeUndefined();
  });

  it.each([
    ["Standard", true],
    ["From Position", true],
    ["Chess960", false],
    ["Crazyhouse", false],
  ])("tells whether the variant %s is standard chess", (variant, isStandardChess) => {
    const [variantGame] = parsePgn(`[Variant "${variant}"]\n\n1. e4 *`);
    expect(describePlayedGame(variantGame, "bob", reference).isStandardChess).toBe(isStandardChess);
  });
});
