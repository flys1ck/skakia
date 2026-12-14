import type { useGame } from "@composables/useGame";
import { getPossibleMoves } from "@utilities/move";
import { type MaybeComputedElementRef, unrefElement, useEventListener, useMutationObserver } from "@vueuse/core";
import type { SquareName } from "chessops/types";
import { computed, watch } from "vue";

/**
 * Shows the move under the pointer as an arrow on the board. Elements inside `container` name their move in
 * `data-preview-move`, e.g. "e2e4".
 *
 * The list changes and scrolls under a resting pointer, which fires no pointer events on the new rows. So the row is
 * looked up at the pointer's last position instead.
 */
export function useMovePreview(container: MaybeComputedElementRef, game: ReturnType<typeof useGame>) {
  const element = computed(() => unrefElement(container) as HTMLElement | undefined);
  let pointer: { x: number; y: number } | undefined;

  function getMoveUnderPointer() {
    if (!pointer) return undefined;
    const row = document.elementFromPoint(pointer.x, pointer.y)?.closest<HTMLElement>("[data-preview-move]");
    const move = row?.dataset.previewMove;
    if (!move) return undefined;

    const orig = move.slice(0, 2) as SquareName;
    const dest = move.slice(2, 4) as SquareName;
    // Rows of the previous position stay visible until the new ones are loaded
    return getPossibleMoves(game.fen.value).get(orig)?.includes(dest) ? { orig, dest } : undefined;
  }

  function updatePreview() {
    const move = getMoveUnderPointer();
    game.setAutoShapes(move ? [{ brush: "paleTeal", ...move }] : [], "temporary");
  }

  useEventListener(element, "pointermove", (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    updatePreview();
  });
  useEventListener(element, "pointerleave", () => {
    pointer = undefined;
    updatePreview();
  });
  useEventListener(element, "scroll", updatePreview, { passive: true });
  useMutationObserver(element, updatePreview, {
    childList: true,
    subtree: true,
    attributeFilter: ["data-preview-move"],
  });
  watch(game.fen, updatePreview);
}
