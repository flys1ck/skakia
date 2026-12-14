<template>
  <SettingsGroup heading="Storage">
    <template #description>What Skakia keeps on this computer. Sizes are approximate.</template>
    <Suspense>
      <StorageOverview />
      <template #fallback>
        <div class="space-y-6" aria-label="Loading storage">
          <div class="space-y-2">
            <Skeleton class="h-5 w-1/2" />
            <Skeleton class="h-2 rounded-full" />
          </div>
          <div v-for="index in 3" :key="index" class="space-y-2">
            <Skeleton class="h-5" />
            <Skeleton class="h-4 w-1/3" />
          </div>
        </div>
      </template>
    </Suspense>
  </SettingsGroup>
</template>

<script setup lang="ts">
import SettingsGroup from "@components/settings/SettingsGroup.vue";
import StorageOverview from "@components/settings/StorageOverview.vue";
import { Skeleton } from "@/components/ui/skeleton";
</script>
