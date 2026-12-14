import type { Color } from "@lichess-org/chessground/types";
import { describe, expect, it } from "vitest";
import { usePromotion } from "./usePromotion";

describe("usePromotion", () => {
  it.each([
    { color: "white", square: "c8", orientation: "white", left: "25%", top: "0", flexDirection: "column" },
    { color: "white", square: "c8", orientation: "black", left: "62.5%", top: "50%", flexDirection: "column-reverse" },
    { color: "black", square: "h1", orientation: "white", left: "87.5%", top: "50%", flexDirection: "column-reverse" },
    { color: "black", square: "h1", orientation: "black", left: "0%", top: "0", flexDirection: "column" },
  ] as const)("opens on $square when $orientation is at the bottom", ({ color, square, orientation, ...styles }) => {
    const promotion = usePromotion(() => orientation);

    promotion.startPromotion(square, color);

    expect(promotion.isPromoting.value).toBe(true);
    expect(promotion.promotionStyles.value).toEqual(styles);
  });

  it("moves along when the board is flipped", () => {
    let orientation: Color = "white";
    const promotion = usePromotion(() => orientation);
    promotion.startPromotion("a8", "white");

    orientation = "black";
    promotion.placePromotion();

    expect(promotion.promotionStyles.value).toEqual({ left: "87.5%", top: "50%", flexDirection: "column-reverse" });
  });
});
