# opencode-tab-prefixes

An [OpenCode](https://opencode.ai) TUI plugin that marks the active session tab with an icon so it stands out.

With most themes, the only sign of the selected tab is slightly brighter title text. This plugin puts an "active" glyph in front of the selected tab's title and an "inactive" glyph in front of every other open tab. When you switch tabs, the glyphs follow.

- Every open tab gets a prefix: the active glyph on the selected tab, the inactive glyph on the rest.
- Switching tabs strips the old prefix and applies the new one.
- New sessions get a prefix as soon as OpenCode generates their title. Until then they keep the bare placeholder, so title generation still works.
- Works with both `horizontal` and `vertical` tab layouts.

## How it works

OpenCode tabs show the session title and have no separate label. The plugin renames the sessions themselves, the same way the built-in `/rename` command does. That has side effects, covered under [Caveats](#caveats).

## Install

Clone into OpenCode's global plugin directory. OpenCode discovers it automatically.

```sh
git clone https://github.com/kabeero/opencode-tab-prefixes ~/.config/opencode/plugins/tab-prefixes
```

If you set `$XDG_CONFIG_HOME`, use `$XDG_CONFIG_HOME/opencode/plugins/tab-prefixes` instead.

Then run `/reload` in OpenCode, or restart it. Confirm it loaded with `opencode plugin list`.

To update, `git pull` inside that folder and `/reload`.

## Usage

There is nothing to trigger. Once loaded, the plugin prefixes your open tabs and keeps them in sync as you switch.

| Trigger | Action |
| --- | --- |
| `Ctrl+P`, then "Remove tab prefixes" | Strip the prefix from every open tab and pause the plugin until the next reload |

## Configure

The default glyphs are [Nerd Font](https://www.nerdfonts.com) icons, each followed by a space:

| Constant | Default | Used for |
| --- | --- | --- |
| `TAB_PREFIX_ACTIVE` | `" "` | The selected tab |
| `TAB_PREFIX_INACTIVE` | `" "` | Every other open tab |

To change them, edit the constants at the top of `tui.ts`. Any string works, including plain text like `"▶ "` if your terminal font has no Nerd Font icons. An empty string means "no prefix" for that state.

## Uninstall

The prefixes are part of your session titles, so deleting the folder alone leaves them behind.

1. Run "Remove tab prefixes" from the command palette.
2. Delete the plugin folder and `/reload`.

Sessions whose tabs were already closed keep their last prefix. Remove it with `/rename`, or reopen the tab before step 1.

If you change a glyph, the plugin can no longer recognize the old one. Run "Remove tab prefixes" before editing the constants, then `/reload`.

## Caveats

- **Titles change everywhere.** The prefix shows wherever the session title does, including the session list, exports and shared sessions.
- **Multiple TUIs share one set of prefixes.** Titles are stored on the server, so two OpenCode windows with the same sessions open can't each show their own active tab. The window where you last switched tabs sets the prefixes, and the others leave them alone until you switch tabs there.
- **New sessions stay unprefixed until they get a real title.** OpenCode only generates a summary title while a session is untitled (the tab shows `New session`) or still has its placeholder title (`New session - <timestamp>`). Any rename, including a prefix, stops that, so the plugin leaves these sessions alone and adds the prefix once the generated title arrives. Both patterns are copied from OpenCode v2.2.7; if a later version changes them, new sessions may stop getting generated titles.
- **Sessions already stuck at `<glyph> New session`** (from an older version of this plugin) won't get a generated title. Rename them with `/rename`.

## Requirements

- OpenCode V2 (TUI plugin API, `@opencode/plugin/tui`). Developed and tested on macOS with OpenCode v2.2.7.
- Session tabs enabled (`tabs.mode` is `auto` or `on` in `cli.json`).
- A [Nerd Font](https://www.nerdfonts.com) in your terminal for the default glyphs.

## License

[MIT](LICENSE)
