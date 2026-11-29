import {Editor, Plugin, PluginSettingTab, Setting} from 'obsidian';
import {Extension} from '@codemirror/state';
import {EditorView} from '@codemirror/view';
import {lineNumberExtension, moveSelection} from './gutter';

export default class LineNumberPlugin extends Plugin {
  settings = {enabled: true};
  private extensions: Extension[] = [];
  async onload() {
    this.settings = Object.assign(this.settings, await this.loadData());
    if (this.settings.enabled) this.extensions.push(lineNumberExtension());
    this.registerEditorExtension(this.extensions);
    this.addSettingTab(new LineNumberSettings(this));
    this.addCommand({id: 'toggle', name: 'Toggle line number gutter', callback: () => this.setEnabled(!this.settings.enabled)});
    for (const direction of [-1, 1] as const) {
      this.addCommand({id: direction < 0 ? 'move-up' : 'move-down', name: `Move selected lines ${direction < 0 ? 'up' : 'down'}`,
        editorCallback: editor => {
          const view = (editor as Editor & {cm?: EditorView}).cm;
          if (view) moveSelection(view, direction);
        }});
    }
  }
  async setEnabled(enabled: boolean) {
    this.settings.enabled = enabled;
    this.extensions.splice(0, this.extensions.length, ...(enabled ? [lineNumberExtension()] : []));
    this.app.workspace.updateOptions();
    await this.saveData(this.settings);
  }
}

class LineNumberSettings extends PluginSettingTab {
  constructor(private plugin: LineNumberPlugin) {super(plugin.app, plugin);}
  display() {
    this.containerEl.empty();
    new Setting(this.containerEl).setName('Show interactive line numbers')
      .setDesc('Click to select a line. Shift-click or drag to select several. Drag selected numbers to reorder. Alt-drag moves a line immediately.')
      .addToggle(toggle => toggle.setValue(this.plugin.settings.enabled).onChange(value => this.plugin.setEnabled(value)));
  }
}
