<template>
  <div class="divide-y">
    <SettingsGroup heading="Skakia">
      <SettingsRow :label="`Version ${currentVersion}`">
        <template #description>
          <span role="status">{{ statusText }}</span>
          <!-- Outside the status, or screen readers would announce every percent. -->
          <span v-if="percentage !== undefined" class="tabular-nums">{{ percentage }}%</span>
        </template>
        <Button
          v-if="appUpdate.isReady"
          :disabled="appUpdate.state.status === 'installing'"
          @click="appUpdate.installAndRestart"
        >
          Restart to update
        </Button>
        <Button v-else variant="outline" :disabled="isBusy" @click="appUpdate.check">Check for updates</Button>
      </SettingsRow>
      <SettingsRow label="Release Notes">
        <template #description>What changed in version {{ releaseNotesVersion }}.</template>
        <Button variant="outline" @click="openUrl(`${RELEASES_URL}/tag/v${releaseNotesVersion}`)">
          View<ExternalLink data-icon="inline-end" />
        </Button>
      </SettingsRow>
    </SettingsGroup>
    <SettingsCredits />
  </div>
</template>

<script setup lang="ts">
import SettingsCredits from "@components/settings/SettingsCredits.vue";
import SettingsGroup from "@components/settings/SettingsGroup.vue";
import SettingsRow from "@components/settings/SettingsRow.vue";
import { ExternalLink } from "@lucide/vue";
import { useAppUpdate } from "@stores/useAppUpdate";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { computedAsync } from "@vueuse/core";
import { computed } from "vue";
import { Button } from "@/components/ui/button";

const RELEASES_URL = "https://github.com/flys1ck/skakia/releases";

const appUpdate = useAppUpdate();
const currentVersion = computedAsync(() => getVersion(), "");

const isBusy = computed(() => ["checking", "downloading"].includes(appUpdate.state.status));
const releaseNotesVersion = computed(() =>
  "version" in appUpdate.state ? appUpdate.state.version : currentVersion.value
);

const percentage = computed(() => ("percentage" in appUpdate.state ? appUpdate.state.percentage : undefined));
const statusText = computed(() => {
  const { state } = appUpdate;
  switch (state.status) {
    case "idle":
      return "Updates download in the background.";
    case "checking":
      return "Checking for updates…";
    case "upToDate":
      return "Skakia is up to date.";
    case "downloading":
      return `Downloading ${state.version}…`;
    case "ready":
      return `Version ${state.version} is ready to install.`;
    case "installing":
      return `Installing ${state.version}…`;
    default:
      return "Couldn’t get the latest version. Check your connection and try again.";
  }
});
</script>
