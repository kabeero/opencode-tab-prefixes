import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createRoot, createSignal } from "solid-js";

// Nerd Font glyphs, escaped so the source reads correctly in any font.
const TAB_PREFIX_ACTIVE = " ";
const TAB_PREFIX_INACTIVE = " ";

// Mirrors OpenCode's placeholder title for new sessions (checked against v2.2.7). The server only
// auto-generates a title while the session still has exactly this placeholder.
const PLACEHOLDER_TITLE = /^(New session|Child session) - \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// What the TUI shows on a tab whose session is still untitled (also v2.2.7).
const TAB_FALLBACK_LABEL = "New session";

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

    // A new session has no title until the server generates one, and the tab shows the TUI's
    // "New session" label meanwhile. Writing that label back as a title stops generation, so a
    // loaded session's own title wins even when it is undefined.
    const titleOf = (tab: { sessionID: string; title?: string }) => {
      const session = context.data.session.get(tab.sessionID);
      const title = session ? session.title : tab.title;
      return title === TAB_FALLBACK_LABEL ? undefined : title;
    };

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

    // Another TUI on the same sessions has its own active tab and would rename them back and forth
    // with this one. So only act on local changes (a tab switch, a newly opened tab, a new base
    // title) and leave prefix-only changes made elsewhere alone: the last TUI to switch tabs wins.
    let lastActiveID: string | undefined;
    const appliedBase = new Map<string, string>();

    // Tab state and session titles are reactive, so this also catches the server's auto-generated
    // titles that replace a new session's title after its first message.
    return createRoot((dispose) => {
      createEffect(() => {
        if (!enabled() || !context.ui.tabs.enabled()) {
          // Re-assert everything if the plugin or tabs come back.
          lastActiveID = undefined;
          appliedBase.clear();
          return;
        }
        const tabs = context.ui.tabs.list();
        const activeID = tabs.find((tab) => tab.active)?.sessionID;
        // Rewrite every tab on a switch, not just the two that changed, so prefixes left by another
        // TUI don't leave two tabs marked active.
        const switched = activeID !== lastActiveID;
        lastActiveID = activeID;
        for (const tab of tabs) {
          const title = titleOf(tab);
          const base = title ? strip(title) : "";
          if (!title || !base) continue;
          if (!switched && appliedBase.get(tab.sessionID) === base) continue;
          appliedBase.set(tab.sessionID, base);
          // The server only generates a title while the placeholder is untouched, so keep it bare.
          if (PLACEHOLDER_TITLE.test(base)) {
            if (base !== title) rename(tab.sessionID, title, base);
            continue;
          }
          rename(tab.sessionID, title, (tab.active ? active : inactive) + base);
        }
      });
      return dispose;
    });
  },
});
