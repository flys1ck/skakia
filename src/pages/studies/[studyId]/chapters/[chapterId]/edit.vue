<template>
  <BaseContainer>
    <BaseSettingsSection heading="Chapter information">
      <template #description>
        Update <span class="font-semibold">{{ chapterName }}</span> chapter information here.
      </template>
      <template #form>
        <form @submit.prevent="onSubmit">
          <FieldGroup>
            <Field :data-invalid="!!nameError">
              <FieldLabel for="chapter-name">Name</FieldLabel>
              <Input
                ref="nameInput"
                id="chapter-name"
                name="name"
                spellcheck="false"
                :aria-invalid="!!nameError"
                :aria-describedby="nameError ? 'chapter-name-error' : undefined"
                v-model="name"
              />
              <FieldError v-if="nameError" id="chapter-name-error">{{ nameError }}</FieldError>
            </Field>
            <div>
              <Button type="submit">Save</Button>
            </div>
          </FieldGroup>
        </form>
      </template>
    </BaseSettingsSection>
  </BaseContainer>
</template>

<script setup lang="ts">
import BaseContainer from "@components/base/BaseContainer.vue";
import BaseSettingsSection from "@components/base/BaseSettingsSection.vue";
import { useFieldError } from "@composables/useFieldError";
import { navigationItems } from "@data/navigationItems";
import { isChapterNameTaken, loadChapter, renameChapter } from "@services/studies";
import { useBreadcrumbs } from "@stores/useBreadcrumbs";
import { onMounted, ref, useTemplateRef } from "vue";
import { useRoute } from "vue-router";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const route = useRoute("/studies/[studyId]/chapters/[chapterId]/edit");
const chapterId = Number(route.params.chapterId);

const chapter = await loadChapter(chapterId);
const chapterName = ref(chapter.name);
const name = ref(chapter.name);
const { error: nameError, setError: setNameError } = useFieldError(name, useTemplateRef("nameInput"));

async function onSubmit() {
  const trimmedName = name.value.trim();
  setNameError(trimmedName ? undefined : "Name is required");
  if (nameError.value) return;

  try {
    const isNameTaken = await isChapterNameTaken(chapter.study_id, trimmedName, chapterId);
    setNameError(isNameTaken ? "A chapter with this name already exists in this study" : undefined);
    if (nameError.value) return;

    await renameChapter(chapterId, trimmedName);

    name.value = trimmedName;
    chapterName.value = trimmedName;
    updateBreadcrumbs();
    toast.success("Chapter updated");
  } catch {
    toast.error("Couldn't update chapter", {
      description: "Please try again.",
    });
  }
}

const { setBreadcrumbs } = useBreadcrumbs();
function updateBreadcrumbs() {
  setBreadcrumbs([
    navigationItems.studies,
    {
      name: chapter.study_name,
      to: `/studies/${chapter.study_id}`,
    },
    {
      name: chapterName.value,
      to: `/studies/${chapter.study_id}/chapters/${chapter.id}`,
    },
    {
      name: "Edit chapter",
      to: `/studies/${chapter.study_id}/chapters/${chapter.id}/edit`,
    },
  ]);
}
// After the await above: onMounted skips this if the user navigated away while the chapter loaded.
onMounted(updateBreadcrumbs);
</script>
