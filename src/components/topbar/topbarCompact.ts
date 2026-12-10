import type { InjectionKey, Ref } from "vue";

export const topbarCompactKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol("topbarCompact");
