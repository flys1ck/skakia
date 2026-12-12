<template>
  <TooltipProvider :delay-duration="200">
    <AppLayout />
    <Toaster />
  </TooltipProvider>
</template>

<script setup lang="ts">
import AppLayout from "@components/AppLayout.vue";
import { useSettings } from "@stores/useSettings";
import { checkForAppUpdate } from "@utilities/updater";
import { onMounted, watchEffect } from "vue";
import "vue-sonner/style.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const settings = useSettings();
// Set on the root element so boards in popovers and tooltips, which render outside the app element, get them too.
watchEffect(() => {
  document.documentElement.dataset.board = settings.boardColor;
  document.documentElement.dataset.pieces = settings.pieceSet;
});

onMounted(() => {
  checkForAppUpdate();
});
</script>
