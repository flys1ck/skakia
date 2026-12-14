<template>
  <BaseContainer>
    <form @submit.prevent="onSubmit">
      <FieldGroup>
        <StudyImportFields
          v-model:files="files"
          v-model:settings="settings"
          :headers="headers"
          :plan="plan"
          :existing-lines="existingLines"
        />
      </FieldGroup>
      <div class="mt-6 flex items-center justify-end gap-x-6">
        <Button variant="outline" as-child>
          <RouterLink :to="`/studies/${study.id}`">Cancel</RouterLink>
        </Button>
        <Button type="submit" :disabled="!lineCount || !!studyImport.job">Import</Button>
      </div>
    </form>
  </BaseContainer>
</template>

<script setup lang="ts">
import BaseContainer from "@components/base/BaseContainer.vue";
import StudyImportFields from "@components/studies/StudyImportFields.vue";
import { useStudyImportPlan } from "@composables/useStudyImportPlan";
import { navigationItems } from "@data/navigationItems";
import { loadLineNamesByChapter, loadStudy } from "@services/studies";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { useStudyImport } from "@stores/useStudyImport";
import { onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";

const route = useRoute("/studies/[studyId]/import");
const router = useRouter();
const studyImport = useStudyImport();
const { files, settings, headers, plan, lineCount } = useStudyImportPlan();

const studyId = Number(route.params.studyId);
const [study, existingLines] = await Promise.all([loadStudy(studyId), loadLineNamesByChapter(studyId)]);

async function onSubmit() {
  if (!plan.value) return;
  studyImport.start({ type: "existingStudy", id: study.id }, plan.value, study.name);
  await router.push(`/studies/${study.id}`);
}

const { setBreadcrumbs } = useBreadcrumbs();
// After the await above: onMounted skips this if the user navigated away while the study loaded.
onMounted(() => {
  setBreadcrumbs([
    navigationItems.studies,
    {
      name: study.name,
      to: `/studies/${study.id}`,
    },
    {
      name: "Import PGN",
      to: `/studies/${study.id}/import`,
    },
  ]);
});
</script>
