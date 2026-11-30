import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createRoot, createSignal } from "solid-js";

// Nerd Font glyphs, escaped so the source reads correctly in any font.
const TAB_PREFIX_ACTIVE = " ";
const TAB_PREFIX_INACTIVE = " ";

export default Plugin.define({
  id: "local.tab-prefixes",
  setup(context) {
    const active = typeof context.options.active === "string" ? context.options.active : TAB_PREFIX_ACTIVE;
    const inactive = typeof context.options.inactive === "string" ? context.options.inactive : TAB_PREFIX_INACTIVE;
    // Longest first so a prefix that starts with the other one is stripped whole.
    const prefixes = [active, inactive].filter((prefix) => prefix.length > 0).sort((a, b) => b.length - a.length);

    const strip = (title: string) => {
      const prefix = prefixes.find((candidate) => title.startsWith(candidate));
      return prefix ? title.slice(prefix.length) : title;
    };

    // The effect re-runs on every title change, including our own renames; this stops duplicate requests.
    const pending = new Map<string, string>();

    const rename = (sessionID: string, current: string, desired: string) => {
      if (desired === current || pending.get(sessionID) === desired) return;
      pending.set(sessionID, desired);
      context.client.session
        .update({ sessionID, title: desired })
        .catch((error: unknown) =>
          context.ui.toast.show({
            title: "Tab prefixes",
            message: error instanceof Error ? error.message : String(error),
            variant: "error",
          }),
        )
        .finally(() => {
          if (pending.get(sessionID) === desired) pending.delete(sessionID);
        });
    };

    const titleOf = (tab: { sessionID: string; title?: string }) =>
      context.data.session.get(tab.sessionID)?.title ?? tab.title;

    const [enabled, setEnabled] = createSignal(true);

    // Stripping needs the configured prefixes, so this has to run before the plugin is removed.
    const clear = () => {
      setEnabled(false);
      if (!context.ui.tabs.enabled()) return;
      for (const tab of context.ui.tabs.list()) {
        const title = titleOf(tab);
        if (title && strip(title)) rename(tab.sessionID, title, strip(title));
      }
      context.ui.toast.show({
        message: "Tab prefixes removed until the next reload",
        variant: "success",
        duration: 2500,
      });
    };

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "local.tabs.prefixes.clear",
          title: "Remove tab prefixes",
          group: "Tabs",
          palette: true,
          run: clear,
        },
      ],
    }));

    // Tab state and session titles are reactive, so this also catches the server's auto-generated
    // titles that replace a new session's title after its first message.
    return createRoot((dispose) => {
      createEffect(() => {
        if (!enabled() || !context.ui.tabs.enabled()) return;
        for (const tab of context.ui.tabs.list()) {
          const title = titleOf(tab);
          // An empty title asks the server to generate one, so leave untitled sessions alone.
          if (!title || !strip(title)) continue;
          rename(tab.sessionID, title, (tab.active ? active : inactive) + strip(title));
        }
      });
      return dispose;
    });
  },
});
