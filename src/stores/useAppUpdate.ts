import { type AppUpdate, findUpdate } from "@services/updater";
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { toast } from "vue-sonner";

type AppUpdateState =
  | { status: "idle" | "checking" | "upToDate" | "failed" }
  | { status: "downloading"; version: string; percentage?: number }
  | { status: "ready" | "installing"; version: string };

/**
 * Downloads updates in the background. Installing one restarts the app, so that waits for the user.
 */
export const useAppUpdate = defineStore("appUpdate", () => {
  const state = ref<AppUpdateState>({ status: "idle" });
  const isReady = computed(() => state.value.status === "ready" || state.value.status === "installing");
  let update: AppUpdate | undefined;

  async function check() {
    // A downloaded update stays the one on offer. If a newer one is out by then, the restarted app finds it.
    if (!["idle", "upToDate", "failed"].includes(state.value.status)) return;

    state.value = { status: "checking" };
    try {
      update = await findUpdate();
      if (!update) {
        state.value = { status: "upToDate" };
        return;
      }

      const { version } = update;
      state.value = { status: "downloading", version };
      await update.download((percentage) => (state.value = { status: "downloading", version, percentage }));
      state.value = { status: "ready", version };
    } catch (error) {
      // No toast: this also runs unasked, and being offline is not worth interrupting anyone.
      console.error("Could not get the update", error);
      state.value = { status: "failed" };
    }
  }

  async function installAndRestart() {
    if (state.value.status !== "ready" || !update) return;

    const { version } = update;
    state.value = { status: "installing", version };
    try {
      await update.installAndRestart();
    } catch (error) {
      state.value = { status: "ready", version };
      toast.error(`Couldn't update to ${version}`, { description: String(error) });
    }
  }

  return { state, isReady, check, installAndRestart };
});
