import { describe, expect, it } from "vitest";
import { parseComment } from "./comment";
import { formatAnnotations } from "./move";

// marks moves with <b>, as the move list does
function render(comment: string) {
  return parseComment(comment)
    .map((segment) => {
      if (segment.type === "move") return `<b>${segment.text}${formatAnnotations(segment.annotations)}</b>`;
      return segment.type === "text" ? segment.text : "";
    })
    .join("");
}

function moves(comment: string) {
  return parseComment(comment).flatMap((segment) => (segment.type === "move" ? [segment] : []));
}

describe("parseComment", () => {
  it("removes html including its content", () => {
    expect(parseComment("<b>test</b>")).toEqual([]);
    expect(parseComment("<script>alert('hello')</script>")).toEqual([]);
  });

  it("removes custom pgn comments", () => {
    expect(render("[test]")).toBe("");
    expect(render("[test] [test2]")).toBe("");
    expect(render("[test] test [test2]")).toBe("test");
  });

  it("unescapes chessable brackets", () => {
    expect(render("@@StartBracket@@test@@EndBracket@@")).toBe("(test)");
  });

  it("keeps chessable fen information out of the text", () => {
    expect(parseComment("@@StartFEN@@test@@EndFEN@@")).toEqual([]);
    expect(parseComment("See @@StartFEN@@8/8 w@@EndFEN@@")).toEqual([
      { type: "text", text: "See " },
      { type: "fen", fen: "8/8 w" },
    ]);
  });

  it("recognizes chess moves", () => {
    expect(render("c4")).toBe("<b>c4</b>");
    expect(render("1.c4")).toBe("<b>1.c4</b>");
    expect(render("1. c4 c5 2.Nf3")).toBe("<b>1. c4</b> <b>c5</b> <b>2.Nf3</b>");
    expect(render("plans ...Nf6 next")).toBe("plans <b>...Nf6</b> next");
    expect(render("0-0")).toBe("<b>0-0</b>");
    expect(render("O-O-O")).toBe("<b>O-O-O</b>");
    expect(render("(Nf3, e4!)")).toBe("(<b>Nf3</b>, <b>e4!</b>)");
    expect(render("Qd4+-")).toBe("<b>Qd4</b>+-");
  });

  it("does not recognize move-like text inside words", () => {
    expect(render("the alpha1 grade8 Catch22 plan")).toBe("the alpha1 grade8 Catch22 plan");
  });

  it("reads move numbers and castling with zeros", () => {
    expect(moves("6.Bg5 0-0 7...Qb6+")).toMatchObject([
      { san: "Bg5", plyBefore: 10 },
      { san: "O-O", plyBefore: undefined },
      { san: "Qb6+", plyBefore: 13 },
    ]);
  });

  it("does not treat a route as moves", () => {
    expect(render("b7-b5")).toBe("<b>b7</b>-<b>b5</b>");
    expect(moves("Bc8-f5").map(({ san }) => san)).toEqual([undefined, undefined]);
  });

  it("reads annotations after a move", () => {
    expect(moves("12.Nxg6! hxg6 ?! 13.Nxd5 $3 $14 exd5").map(({ annotations }) => annotations)).toEqual([
      [1],
      [6],
      [3, 14],
      undefined,
    ]);
    expect(moves("17.Kd1! $1")[0].annotations).toEqual([1]);
    expect(render("17.Kd1 $14 Intending")).toBe("<b>17.Kd1 ⩲</b> Intending");
    expect(render("17.Kd1 $14. Nf3 next")).toBe("<b>17.Kd1 ⩲</b>. <b>Nf3</b> next");
    expect(render("5.d6!6.Nc3")).toBe("<b>5.d6!</b><b>6.Nc3</b>");
    expect(render("17.Kd1!!! costs $14")).toBe("<b>17.Kd1</b>!!! costs $14");
  });
});
