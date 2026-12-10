import { defineStore } from "pinia";
import { ref } from "vue";
import { RouteLocationRaw } from "vue-router";

export interface Breadcrumb {
  name: string;
  to: RouteLocationRaw;
}

export const useBreadcrumbs = defineStore("breadcrumbs", () => {
  const breadcrumbs = ref<Breadcrumb[]>([]);

  function setBreadcrumbs(crumbs: Breadcrumb[]) {
    breadcrumbs.value = crumbs;
  }

  return { breadcrumbs, setBreadcrumbs };
});
