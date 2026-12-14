<template>
  <PopoverHeader>
    <PopoverTitle>What is the tablebase?</PopoverTitle>
    <PopoverDescription class="text-xs/5">
      A database of solved endgames. With seven pieces or fewer on the board, kings and pawns included, it knows the
      result of every move if both sides play perfectly. Some positions with eight pieces are solved too.
    </PopoverDescription>
  </PopoverHeader>
  <dl class="flex flex-col gap-2 text-xs/5">
    <div v-for="{ term, description } in METRICS" :key="term">
      <dt class="font-medium">{{ term }}</dt>
      <dd class="text-muted-foreground">{{ description }}</dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { PopoverDescription, PopoverHeader, PopoverTitle } from "@/components/ui/popover";

const METRICS = [
  {
    term: "Mate in 9",
    description:
      "You checkmate in 9 moves, counting this one. “Mated in 9” means your opponent does. Known for up to six pieces.",
  },
  {
    term: "DTZ 12",
    description:
      "Distance to zeroing: after this move, the next capture or pawn move comes in 12 half-moves. A half-move is one move by one player.",
  },
  {
    term: "Capture, Pawn move",
    description: "This move is a capture or pawn move itself, so the 50-move count starts again.",
  },
  {
    term: "50-move rule",
    description:
      "A player can claim a draw after 50 moves each without a capture or pawn move. A win that needs a longer stretch than that counts as a draw.",
  },
];
</script>
