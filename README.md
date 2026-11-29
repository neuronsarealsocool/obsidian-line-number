# Line Number for Obsidian

A Notepad++ style gutter for selecting and rearranging whole Markdown lines in Source mode and Live Preview.

## Use

| Gesture | Action |
| --- | --- |
| Click a number | Select that whole logical line, including its line break |
| Shift-click another number | Extend the selection from the anchor line |
| Drag down/up from an unselected number | Select a range of whole lines |
| Drag a selected number | Move the selected line or block to the insertion marker |
| Alt-drag a number | Immediately move that line without a separate selection click |
| Escape during a drag | Cancel the drag |
| Undo / redo | Revert / restore the complete move in one step |

When selecting multiple lines, release the mouse, then grab one of the highlighted numbers to move the block. Drag near the top or bottom to scroll. Dropping outside the editor or inside the selected block leaves the document unchanged. Typing or another plugin changing the document cancels a pending drag.

Numbers count logical Markdown source lines; a wrapped line has one number. Moving lines moves their raw text, including indentation. Select all the lines of a list item, code fence, table or other Markdown structure that you want to move together. Reading view does not have an editable gutter. Read-only editors allow selection but cannot reorder text.

The plugin supplies line numbers automatically. Obsidian's native line-number setting can stay off; if enabled, its gutter is shared rather than duplicated. This plugin does not change that native setting. Folding controls remain separate.

There are also command-palette actions to toggle the gutter and move selected lines up/down. Assign your preferred shortcuts in Obsidian's Hotkeys settings. The plugin settings contain an enable switch.

## Install with BRAT

1. Install and enable **BRAT** in Obsidian.
2. Run **BRAT: Add a beta plugin for testing**.
3. Enter `neuronsarealsocool/obsidian-line-number`.
4. Enable **Line Number** under Community plugins.

For manual installation, download `main.js`, `manifest.json` and `styles.css` from the latest GitHub release into `<vault>/.obsidian/plugins/line-number/`, then enable the plugin. Releases also include an AI-ready full source folder zip containing the compiled plugin, source, tests and build configuration.

## Development

Requires Node.js 20 or newer.

```sh
npm ci
npm test
npm run build
npm run test:browser
```

Browser checks use Microsoft Edge by default; set up that browser before running them. The production build keeps Obsidian and CodeMirror external so the plugin uses the editor modules shipped with Obsidian.

For an optional live runtime smoke test, install and enable a development build, open a Markdown editor, and run `node tests/obsidian-live.mjs` with `OBSIDIAN_CLI` set to the absolute path to `Obsidian.com` and `OBSIDIAN_VAULT` set to the vault name. This test creates a temporary in-memory editor and restores focus; it does not edit note contents. It briefly toggles the plugin gutter off and on.

No network requests, telemetry, note scanning or background note writes. Document edits are ordinary CodeMirror transactions and participate in Obsidian's undo history.

## License

MIT.
