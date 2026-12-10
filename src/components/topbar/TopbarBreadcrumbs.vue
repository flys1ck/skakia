<template>
  <Breadcrumb>
    <BreadcrumbList class="flex-nowrap">
      <template v-for="(entry, i) in entries" :key="entry.key">
        <BreadcrumbSeparator v-if="i !== 0" />
        <BreadcrumbItem v-if="entry.hidden">
          <Popover>
            <PopoverTrigger as-child>
              <Button variant="ghost" size="icon-xs" aria-label="Show full path"><Ellipsis /></Button>
            </PopoverTrigger>
            <PopoverContent align="start" class="w-auto max-w-80 gap-0 p-1">
              <RouterLink
                v-for="crumb in entry.hidden"
                :key="crumb.name"
                :to="crumb.to"
                class="hover:bg-accent focus-visible:bg-accent truncate rounded-md px-2 py-1.5 outline-none"
              >
                {{ crumb.name }}
              </RouterLink>
            </PopoverContent>
          </Popover>
        </BreadcrumbItem>
        <BreadcrumbItem v-else-if="entry.isCurrent" class="min-w-0">
          <BreadcrumbPage class="truncate font-medium">{{ entry.crumb.name }}</BreadcrumbPage>
        </BreadcrumbItem>
        <BreadcrumbItem v-else class="shrink-0">
          <BreadcrumbLink as-child>
            <RouterLink :to="entry.crumb.to" class="whitespace-nowrap">{{ entry.crumb.name }}</RouterLink>
          </BreadcrumbLink>
        </BreadcrumbItem>
      </template>
    </BreadcrumbList>
  </Breadcrumb>
</template>

<script setup lang="ts">
import { Ellipsis } from "@lucide/vue";
import type { Breadcrumb as BreadcrumbData } from "@stores/useBreadcrumbs";
import { computed } from "vue";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const props = defineProps<{
  breadcrumbs: BreadcrumbData[];
  collapsed?: boolean;
}>();

type Entry =
  | { key: string; crumb: BreadcrumbData; isCurrent: boolean; hidden?: undefined }
  | { key: string; hidden: BreadcrumbData[] };

const entries = computed<Entry[]>(() => {
  const crumbs = props.breadcrumbs;
  const toEntry = (crumb: BreadcrumbData, i: number): Entry => ({
    key: `${i}-${crumb.name}`,
    crumb,
    isCurrent: i === crumbs.length - 1,
  });
  if (!props.collapsed || crumbs.length < 3) return crumbs.map(toEntry);
  return [
    toEntry(crumbs[0], 0),
    { key: "hidden", hidden: crumbs.slice(1, -1) },
    toEntry(crumbs[crumbs.length - 1], crumbs.length - 1),
  ];
});
</script>
