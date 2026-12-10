<template>
  <div class="flex flex-col border-b" aria-label="Loading engine" aria-busy="true">
    <div class="flex items-center gap-3 p-2">
      <span class="flex w-14 shrink-0 justify-center"><Skeleton class="h-5 w-12" /></span>
      <div class="flex grow flex-col">
        <span class="flex h-4 items-center"><Skeleton class="h-3 w-20" /></span>
        <span class="flex h-4 items-center"><Skeleton class="h-3 w-28" /></span>
      </div>
      <Skeleton class="size-7" />
      <Skeleton class="h-[18.4px] w-8 rounded-full" />
    </div>
    <div class="h-1"></div>
  </div>
</template>

<script setup lang="ts">
import { Skeleton } from "@/components/ui/skeleton";
</script>
