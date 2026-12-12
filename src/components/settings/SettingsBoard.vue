<template>
  <div class="divide-y">
    <SettingsGroup heading="Board Color">
      <RadioGroupRoot v-model="settings.boardColor" aria-label="Board color" class="grid grid-cols-3 gap-3">
        <RadioGroupItem v-for="color in BOARD_COLORS" :key="color.value" :value="color.value" :class="OPTION_CLASSES">
          <span
            :data-board="color.value"
            class="board-squares block aspect-2/1 w-full rounded-sm [background-size:25%_50%]"
          />
          {{ color.label }}
        </RadioGroupItem>
      </RadioGroupRoot>
    </SettingsGroup>
    <SettingsGroup heading="Pieces">
      <RadioGroupRoot v-model="settings.pieceSet" aria-label="Pieces" class="grid grid-cols-3 gap-3">
        <RadioGroupItem v-for="set in PIECE_SETS" :key="set.value" :value="set.value" :class="OPTION_CLASSES">
          <span class="board-squares grid aspect-2/1 w-full grid-cols-4 rounded-sm [background-size:50%_100%]">
            <img
              v-for="piece in PREVIEW_PIECES"
              :key="piece"
              :src="PIECE_URLS[`/src/assets/pieces/${set.value}/${piece}.svg`]"
              alt=""
              class="aspect-square w-full"
            />
          </span>
          {{ set.label }}
        </RadioGroupItem>
      </RadioGroupRoot>
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
import SettingsGroup from "@components/settings/SettingsGroup.vue";
import { BOARD_COLORS, PIECE_SETS } from "@data/boardAppearance";
import { useSettings } from "@stores/useSettings";
import { RadioGroupItem, RadioGroupRoot } from "reka-ui";

// Arrow keys select the option they focus, so the selected style uses an inset ring to leave the outer one for focus.
const OPTION_CLASSES =
  "hover:bg-muted focus-visible:border-ring focus-visible:ring-ring/50 data-[state=checked]:border-primary data-[state=checked]:inset-ring-primary flex flex-col gap-1.5 rounded-lg border p-2 text-left text-sm font-medium transition-all outline-none focus-visible:ring-3 data-[state=checked]:inset-ring-1";
const PREVIEW_PIECES = ["kw", "qb", "nw", "pb", "rb", "bw", "pw", "nb"];
const PIECE_URLS = import.meta.glob<string>("/src/assets/pieces/*/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

const settings = useSettings();
</script>

<style scoped>
.board-squares {
  background-image: repeating-conic-gradient(var(--board-dark) 0 25%, var(--board-light) 0 50%);
}
</style>
