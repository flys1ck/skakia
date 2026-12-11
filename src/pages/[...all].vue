<template>
  <Empty>
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <MapPinOff />
      </EmptyMedia>
      <EmptyTitle>Page not found</EmptyTitle>
      <EmptyDescription>
        There is nothing at
        <code class="bg-muted rounded px-1 py-0.5 font-mono text-xs break-all">{{ route.path }}</code
        >.
      </EmptyDescription>
    </EmptyHeader>
    <EmptyContent class="flex-row justify-center">
      <Button v-if="canGoBack" variant="outline" @click="router.back()">
        <ArrowLeft data-icon="inline-start" />Go back
      </Button>
      <Button as-child>
        <RouterLink :to="navigationItems.analysis.to">
          <component :is="navigationItems.analysis.icon" data-icon="inline-start" />Open analysis
        </RouterLink>
      </Button>
    </EmptyContent>
  </Empty>
</template>

<script setup lang="ts">
import { navigationItems } from "@data/navigationItems";
import { ArrowLeft, MapPinOff } from "@lucide/vue";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { useRoute, useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

const route = useRoute("/[...all]");
const router = useRouter();
const { setBreadcrumbs } = useBreadcrumbs();
setBreadcrumbs([{ name: "Page not found", to: route.path }]);

const canGoBack = window.history.state?.back != null;
</script>
