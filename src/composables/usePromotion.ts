import type { Color, Key } from "@lichess-org/chessground/types";
import { key2pos } from "@lichess-org/chessground/util";
import { type CSSProperties, ref, shallowRef } from "vue";

export type PromotionPiece = "queen" | "rook" | "bishop" | "knight";

/**
 * Where and for whom the board asks which piece a pawn turns into.
 */
export function usePromotion(getOrientation: () => Color) {
  const isPromoting = ref(false);
  const promotionColor = shallowRef<Color>("white");
  const promotionSquare = shallowRef<Key>("a8");
  const promotionStyles = shallowRef<Pick<CSSProperties, "left" | "top" | "flexDirection">>({
    left: "0",
    top: "0",
    flexDirection: "column",
  });

  function startPromotion(square: Key, color: Color) {
    isPromoting.value = true;
    promotionColor.value = color;
    promotionSquare.value = square;
    placePromotion();
  }

  function placePromotion() {
    const orientation = getOrientation();
    const file = key2pos(promotionSquare.value)[0];
    const isAtTop = promotionColor.value === orientation;
    promotionStyles.value = {
      left: ((orientation === "white" ? file : 7 - file) * 100) / 8 + "%",
      top: isAtTop ? "0" : "50%",
      flexDirection: isAtTop ? "column" : "column-reverse",
    };
  }

  return { isPromoting, promotionColor, promotionSquare, promotionStyles, startPromotion, placePromotion };
}
