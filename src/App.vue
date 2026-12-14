<template>
  <TooltipProvider :delay-duration="200">
    <AppLayout />
    <Toaster />
  </TooltipProvider>
</template>

<script setup lang="ts">
import AppLayout from "@components/AppLayout.vue";
import { useAppUpdate } from "@stores/useAppUpdate";
import { useSettings } from "@stores/useSettings";
import { useIntervalFn } from "@vueuse/core";
import { watchEffect } from "vue";
import "vue-sonner/style.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

const settings = useSettings();
// Set on the root element so boards in popovers and tooltips, which render outside the app element, get them too.
watchEffect(() => {
  document.documentElement.dataset.board = settings.boardColor;
  document.documentElement.dataset.pieces = settings.pieceSet;
});

// Dev builds would offer to replace themselves with the latest release.
if (!import.meta.env.DEV) useIntervalFn(useAppUpdate().check, UPDATE_CHECK_INTERVAL_MS, { immediateCallback: true });
</script>
