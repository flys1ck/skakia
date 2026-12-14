import { type PositionNode, useGameTree } from "@composables/useGameTree";
import { describe, expect, it } from "vitest";
import type { CommentMove, CommentSegment } from "./comment";

const CARO_KANN = "1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2";

// the comment stands after the last move of `game`
function commentAfter(game: string, comment: string) {
  const tree = useGameTree();
  tree.fromPgn(`${game} { ${comment} } *`);
  return { tree, comment: tree.mainline.value.at(-1)!.comment! };
}

function linkedMoves(comment: CommentSegment[]) {
  return comment.filter((segment): segment is CommentMove => segment.type === "move" && !!segment.position);
}

// every linked move together with the moves of the sideline that lead to it
function sidelines(comment: CommentSegment[]) {
  return linkedMoves(comment).map(({ position }) => {
    const sans: string[] = [];
    for (let node: PositionNode | undefined = position; node?.isInComment; node = node.previousPosition)
      if (node.move) sans.unshift(node.move.san);
    return sans.join(" ");
  });
}

describe("linkCommentMoves", () => {
  it("continues from the position the comment belongs to", () => {
    const { tree, comment } = commentAfter(CARO_KANN, "Now 5...c5 6.Be3 cxd4 is fine.");

    expect(sidelines(comment)).toEqual(["c5", "c5 Be3", "c5 Be3 cxd4"]);
    const c5 = linkedMoves(comment)[0].position!;
    expect(c5).toMatchObject({ ply: 10, move: { source: "c6", destination: "c5", piece: { color: "black" } } });
    expect(c5.previousPosition?.id).toBe(tree.mainline.value.at(-1)!.id);
  });

  it("keeps the annotations of a move", () => {
    const { comment } = commentAfter(CARO_KANN, "5...c5 ! 6.Be3 cxd4?? or 5...c5 6.O-O");
    expect(linkedMoves(comment).map(({ position }) => position!.move!.annotations)).toEqual([
      [1],
      undefined,
      [4],
      [1],
      undefined,
    ]);
  });

  it("starts an alternative to an earlier move from that move", () => {
    expect(sidelines(commentAfter(CARO_KANN, "Sharper is 4.Nc3 e6 5.g4 instead of 5.Be2.").comment)).toEqual([
      "Nc3",
      "Nc3 e6",
      "Nc3 e6 g4",
      "Nc3 e6 Be2",
    ]);
  });

  it("points to the tree for moves that are already in it", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 { Now 1...c5 2.Nf3 or 1...e5 2.f4 } e5 (1... c5 2. Nf3) 2. Nf3 *");

    const e4 = tree.root.value!.nextPosition!;
    const [c5, nf3, e5, f4] = linkedMoves(e4.comment!).map((move) => move.position!);
    expect([c5.id, nf3.id]).toEqual([e4.variations[0].id, e4.variations[0].nextPosition!.id]);
    expect(e5.id).toBe(e4.nextPosition!.id);
    expect(f4).toMatchObject({ isInComment: true, move: { san: "f4" } });
  });

  it("returns to the main sideline after a nested one", () => {
    const comment = "5...c5 6.Be3 cxd4   6...Qb6 7.Nc3 Nc6 is sharp.  7.Nxd4 Ne7";
    expect(sidelines(commentAfter(CARO_KANN, comment).comment).at(-1)).toBe("c5 Be3 cxd4 Nxd4 Ne7");
    expect(sidelines(commentAfter(CARO_KANN, "5...c5 6.Be3 (6.O-O Nc6) Qb6").comment).at(-1)).toBe("c5 O-O Nc6");
  });

  it("starts from a position given as FEN", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const endgame = "8/8/8/8/4k3/8/4P3/4K3 w - - 0 40";
    const { tree, comment } = commentAfter(
      CARO_KANN,
      `Via @@StartFEN@@${start}@@EndFEN@@ 1.d4 d5, unlike @@StartFEN@@${endgame}@@EndFEN@@ 40.Kd2 Kf4`
    );

    expect(sidelines(comment)).toEqual(["d4", "d4 d5", "Kd2", "Kd2 Kf4"]);
    const [d4, , kd2] = linkedMoves(comment).map((move) => move.position!);
    expect(d4.previousPosition?.id).toBe(tree.root.value!.id);
    expect(kd2.previousPosition!.fen).toBe(endgame);
    expect(kd2.previousPosition!.previousPosition).toBeUndefined();
  });

  it("leaves out mentions, illegal moves and unknown move numbers", () => {
    const { comment } = commentAfter(CARO_KANN, "Black plans c5 and Nc6. Not 5...Qxh2 or 12.h3, as 5...Ne7, then Nd7.");
    expect(linkedMoves(comment).map(({ text }) => text)).toEqual(["5...Ne7"]);
  });

  it("links a move after prose if the next numbered move follows it", () => {
    const { comment } = commentAfter(CARO_KANN, "5...c5 6.O-O for instance Nc6 7.c3 and Nbd2");
    expect(sidelines(comment)).toEqual(["c5", "c5 O-O", "c5 O-O Nc6", "c5 O-O Nc6 c3"]);
  });

  it("uses the position before the variation for a comment in front of it", () => {
    const tree = useGameTree();
    tree.fromPgn("1. e4 e5 ({ Or 1...c5 2.Nf3 first: } 1... c6) *");

    const { startingComment } = tree.root.value!.nextPosition!.variations[0];
    expect(sidelines(startingComment!)).toEqual(["c5", "c5 Nf3"]);
  });
});
