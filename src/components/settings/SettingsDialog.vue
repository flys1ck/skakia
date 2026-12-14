<template>
  <Dialog v-model:open="settingsDialog.isOpen">
    <!--
      Fixed height: the storage overview loads after opening, and a centered dialog would grow and jump.
      Reka would focus the active section, and WebKit draws its focus ring even when the dialog was opened by mouse.
    -->
    <DialogContent
      class="flex h-[min(calc(100vh-4rem),52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
      @open-auto-focus="
        (event: Event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }
      "
    >
      <DialogHeader class="border-b px-6 py-4">
        <DialogTitle>Settings</DialogTitle>
        <DialogDescription class="sr-only">Integrations, board, sound, storage, updates and credits.</DialogDescription>
      </DialogHeader>
      <TabsRoot v-model="settingsDialog.section" orientation="vertical" class="flex min-h-0 flex-1">
        <TabsList aria-label="Settings sections" class="flex w-56 shrink-0 flex-col overflow-y-auto border-r py-4">
          <TabsTrigger
            v-for="section in SECTIONS"
            :key="section.value"
            :value="section.value"
            :class="{ 'mt-auto': section.value === 'about' }"
            class="text-foreground/80 hover:bg-muted hover:text-foreground focus-visible:ring-ring/50 data-[state=active]:bg-foreground/10 data-[state=active]:text-foreground flex w-full items-center gap-2.5 px-5 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset [&_svg]:size-4 [&_svg]:shrink-0"
          >
            <Component :is="section.icon" />
            {{ section.label }}
            <template v-if="section.value === 'about' && appUpdate.isReady">
              <span class="bg-primary ml-auto size-2 rounded-full" />
              <span class="sr-only">(update available)</span>
            </template>
          </TabsTrigger>
        </TabsList>
        <TabsContent
          v-for="section in SECTIONS"
          :key="section.value"
          :value="section.value"
          class="min-w-0 flex-1 outline-none"
        >
          <!-- Overlay scrollbar: a regular one takes width from the panel, which cuts the section dividers short. -->
          <ScrollArea type="auto" class="h-full">
            <Component :is="section.component" />
          </ScrollArea>
        </TabsContent>
      </TabsRoot>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import SettingsAbout from "@components/settings/SettingsAbout.vue";
import SettingsBoard from "@components/settings/SettingsBoard.vue";
import SettingsIntegrations from "@components/settings/SettingsIntegrations.vue";
import SettingsSound from "@components/settings/SettingsSound.vue";
import SettingsStorage from "@components/settings/SettingsStorage.vue";
import { Blocks, Grid2x2, HardDrive, Info, Volume2 } from "@lucide/vue";
import { useAppUpdate } from "@stores/useAppUpdate";
import { type SettingsSection, useSettingsDialog } from "@stores/useSettingsDialog";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "reka-ui";
import type { Component } from "vue";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SectionDefinition {
  value: SettingsSection;
  label: string;
  icon: Component;
  component: Component;
}

const SECTIONS: SectionDefinition[] = [
  {
    value: "integrations",
    label: "Integrations",
    icon: Blocks,
    component: SettingsIntegrations,
  },
  {
    value: "board",
    label: "Board",
    icon: Grid2x2,
    component: SettingsBoard,
  },
  {
    value: "sound",
    label: "Sound",
    icon: Volume2,
    component: SettingsSound,
  },
  {
    value: "storage",
    label: "Storage",
    icon: HardDrive,
    component: SettingsStorage,
  },
  {
    value: "about",
    label: "About",
    icon: Info,
    component: SettingsAbout,
  },
];

const appUpdate = useAppUpdate();
const settingsDialog = useSettingsDialog();
</script>
