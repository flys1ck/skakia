import type { PositionNode } from "@utilities/gameTree";
import { getLineMoves, lineMoveToChessMove } from "@utilities/moves";
import { describe, expect, it } from "vitest";
import { toRaw } from "vue";
import { useGameTree } from "./useGameTree";

describe("useGameTree", () => {
  it("numbers moves from the FEN of a custom starting position", () => {
    const tree = useGameTree();
    tree.fromPgn(
      '[SetUp "1"]\n[FEN "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2"]\n\n2... Nc6 3. Bb5 *'
    );

    const root = tree.root.value!;
    const first = root.nextPosition!;
    const second = first.nextPosition!;
    expect(root.ply).toBe(3);
    expect([first.ply, first.move?.piece.color]).toEqual([4, "black"]);
    expect([second.ply, second.move?.piece.color]).toEqual([5, "white"]);
  });

  it("attaches an alternative first move to the starting position", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 (1. d4 d5 2. c4) e5 2. Nf3 *");

    const root = tree.root.value!;
    expect(mainline(root)).toEqual(["e4", "e5", "Nf3"]);
    expect(root.variations.map(mainline)).toEqual([["d4", "d5", "c4"]]);
    expect(root.variations[0].ply).toBe(1);
  });

  it("keeps the moves that follow a null move", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 2. Nf3 (2. -- Nc6 3. d4) Nc6 *");

    const branch = tree.root.value!.nextPosition!.nextPosition!;
    expect(branch.variations.map(mainline)).toEqual([["--", "Nc6", "d4"]]);
    expect(branch.variations[0].nextPosition!.move?.piece.color).toBe("black");
  });

  it("merges variations that start with the same move", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 (1... c5 2. Nf3) (1... c5 2. c3) 2. Nf3 *");

    const e4 = tree.root.value!.nextPosition!;
    expect(e4.variations).toHaveLength(1);
    const c5 = e4.variations[0];
    expect(mainline(c5)).toEqual(["c5", "Nf3"]);
    expect(c5.variations.map(mainline)).toEqual([["c3"]]);
  });

  it("keeps a variation that repeats a move to comment on it", () => {
    const tree = useGameTree();
    tree.fromPgn("1. d4 d5 2. Nf3 ( { They usually start with } 2. Nf3 { but it doesn't matter } ) 2... Nf6 *");

    const d5 = tree.root.value!.nextPosition!.nextPosition!;
    expect(mainline(d5)).toEqual(["d5", "Nf3", "Nf6"]);
    const [repeated] = d5.variations;
    expect(repeated.move?.san).toBe("Nf3");
    expect(repeated.startingComment).toEqual([{ type: "text", text: "They usually start with" }]);
    expect(repeated.comment).toEqual([{ type: "text", text: "but it doesn't matter" }]);
  });

  it("writes moves in standard notation", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 2. Ngf3 Nc6 *");

    expect(tree.mainline.value.map((node) => node.move?.san)).toEqual([undefined, "e4", "e5", "Nf3", "Nc6"]);
  });

  it("marks a check that the PGN does not mark", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7 *");

    expect(tree.mainline.value.at(-1)!.move).toMatchObject({ san: "Qxf7#", isCheck: true });
  });

  it("starts a game with a null move", () => {
    const tree = useGameTree();
    tree.fromPgn("1. -- e5 2. Nf3 *");

    expect(mainline(tree.root.value!.nextPosition!)).toEqual(["--", "e5", "Nf3"]);
    const pass = tree.root.value!.nextPosition!.move!;
    expect([pass.source, pass.destination, pass.piece.role]).toEqual(["e1", "e1", "king"]);
  });

  it("leaves out a null move that is the whole game", () => {
    const tree = useGameTree();
    tree.fromPgn("{ Welcome to the course } 1. -- *");

    expect(tree.root.value!.nextPosition).toBeUndefined();
  });

  it("forgets the clicked mention of a move once another position is selected", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 { Now 1...e5 } e5 *");
    const e4 = tree.root.value!.nextPosition!;
    const [mention] = e4.comment!.filter((segment) => segment.type === "move");

    tree.setActiveNode(e4.nextPosition!, mention);
    expect(tree.activeMention.value).toBe(toRaw(mention));
    tree.setActiveNode(e4.nextPosition!);
    expect(tree.activeMention.value).toBeUndefined();
  });

  it("selects an existing move instead of adding it again", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 *");
    const e4 = tree.root.value!.nextPosition!;

    const added = tree.addNode(e4.fen, { move: e4.move });

    expect(added.id).toBe(e4.id);
    expect(tree.activeNode.value?.id).toBe(e4.id);
    expect(tree.root.value!.variations).toHaveLength(0);
  });

  it("lists the main line from the starting position, without variations", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 (1... c5 2. Nf3) 2. Nf3 *");

    expect(tree.mainline.value.map((node) => node.move?.san)).toEqual([undefined, "e4", "e5", "Nf3"]);

    tree.setActiveNode(tree.mainline.value[3]);
    tree.addNode(tree.mainline.value[3].fen, { move: { ...tree.mainline.value[2].move!, san: "Nc6" } });
    expect(tree.mainline.value.map((node) => node.move?.san)).toEqual([undefined, "e4", "e5", "Nf3", "Nc6"]);
  });

  it("keeps the annotations of each position", () => {
    const tree = useGameTree();
    tree.fromPgn("{ [%csl Ge4] } 1. e4 $1 { [%cal Rd7d5] Best } ({ [%cal Gd2d4] Or } 1. d4) 1... e5 *");

    const root = tree.root.value!;
    const e4 = root.nextPosition!;
    expect(root.shapes).toMatchObject([
      { orig: "e4", brush: "green" },
      { orig: "d2", dest: "d4", brush: "green" },
    ]);
    expect(e4.comment).toEqual([{ type: "text", text: "Best" }]);
    expect(e4.shapes).toMatchObject([{ orig: "d7", dest: "d5", brush: "red" }]);
    expect(e4.move?.annotations).toEqual([1]);
    expect(root.variations[0].startingComment).toEqual([{ type: "text", text: "Or" }]);
    expect(e4.nextPosition!.shapes).toBeUndefined();
  });

  it("adds a sideline from a comment to the tree once a move is played after it", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 { Or 1...c5 2.Nf3 d6 } e5 *");
    const e4 = tree.root.value!.nextPosition!;
    const nf3 = e4.comment!.flatMap((segment) => (segment.type === "move" ? [segment.position!] : []))[1];
    expect(e4.variations).toHaveLength(0);

    tree.setActiveNode(nf3);
    const d6 = tree.addNode(nf3.nextPosition!.fen, { move: nf3.nextPosition!.move });
    expect(d6.id).toBe(nf3.nextPosition!.id);
    expect(e4.variations).toHaveLength(0);

    tree.setActiveNode(nf3);
    const nc6 = tree.addNode(nf3.fen, { move: { ...nf3.nextPosition!.move!, san: "Nc6" } });
    expect(e4.variations.map(mainline)).toEqual([["c5", "Nf3", "Nc6"]]);
    expect(nc6.isInComment).toBeFalsy();
    expect(tree.activeNode.value?.id).toBe(nc6.id);
  });

  it("adds a variation once, without leaving the active position", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 2. Nf3 *");
    const e4 = tree.root.value!.nextPosition!;
    const line = getLineMoves(["c7c5", "g1f3"], e4.fen).map((move) => ({
      fen: move.fen,
      move: lineMoveToChessMove(move),
    }));

    tree.addVariation(e4, line, "Best: ");
    tree.addVariation(e4, line, "Best: ");
    expect(e4.variations.map(mainline)).toEqual([["c5", "Nf3"]]);
    expect(e4.variations[0].startingComment).toEqual([{ type: "text", text: "Best: " }]);
    expect(tree.activeNode.value?.id).toBe(tree.root.value!.id);
    expect(tree.mainline.value).toHaveLength(4);
  });

  it("records the moved piece and treats mate as check", () => {
    const tree = useGameTree();
    tree.fromPgn("1. f3 e5 2. g4 Qh4# *");

    const mate = tree.root.value!.nextPosition!.nextPosition!.nextPosition!.nextPosition!;
    expect(mate.move?.piece).toMatchObject({ role: "queen", color: "black" });
    expect(mate.move?.isCheck).toBe(true);
  });
});

function mainline(node: PositionNode | undefined): string[] {
  return node ? [...(node.move ? [node.move.san] : []), ...mainline(node.nextPosition)] : [];
}
