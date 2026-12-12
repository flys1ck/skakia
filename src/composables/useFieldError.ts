import { type ComponentPublicInstance, type ShallowRef, type WatchSource, ref, watch } from "vue";

export function useFieldError(value: WatchSource, input: Readonly<ShallowRef<ComponentPublicInstance | null>>) {
  const error = ref<string>();
  watch(value, () => (error.value = undefined));

  function setError(message: string | undefined) {
    error.value = message;
    if (message) input.value?.$el.focus();
  }

  return { error, setError };
}
