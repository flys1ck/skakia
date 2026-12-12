<template>
  <SettingsGroup heading="Artwork">
    <template #description>Made by others and used in Skakia.</template>
    <SettingsRow v-for="set in PIECE_SETS" :key="set.value" :label="`${set.label} pieces`">
      <template #description>
        By {{ set.author }}, licensed under
        <Button
          variant="link"
          class="text-muted-foreground hover:text-foreground h-auto p-0 font-normal underline"
          @click="openUrl(set.licenseUrl)"
        >
          {{ set.license }}
        </Button>
      </template>
      <Button variant="outline" @click="openUrl(set.source)">View<ExternalLink data-icon="inline-end" /></Button>
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import SettingsGroup from "@components/settings/SettingsGroup.vue";
import SettingsRow from "@components/settings/SettingsRow.vue";
import { PIECE_SETS } from "@data/boardAppearance";
import { ExternalLink } from "@lucide/vue";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui/button";
</script>
