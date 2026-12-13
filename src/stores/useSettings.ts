import type { BoardColor, PieceSet } from "@data/boardAppearance";
import { useLocalStorage } from "@vueuse/core";
import { defineStore } from "pinia";

export const useSettings = defineStore("settings", () => {
  const engineLines = useLocalStorage<[number]>("engineLines", [1]);
  const soundVolume = useLocalStorage<[number]>("soundVolume", [50]);
  // Unsaved defaults, so a later change of default reaches everyone who never picked an option.
  const boardColor = useLocalStorage<BoardColor>("boardColor", "walnut", { writeDefaults: false });
  const pieceSet = useLocalStorage<PieceSet>("pieceSet", "maestro", { writeDefaults: false });

  return { engineLines, soundVolume, boardColor, pieceSet };
});
