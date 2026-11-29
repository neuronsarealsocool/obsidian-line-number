/* Line Number v1.0.0 | MIT License */
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => LineNumberPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/gutter.ts
var import_state2 = require("@codemirror/state");
var import_view = require("@codemirror/view");
var import_commands = require("@codemirror/commands");

// src/lines.ts
var import_state = require("@codemirror/state");
function selectedLines(doc, selection) {
  return {
    first: doc.lineAt(selection.from).number,
    last: doc.lineAt(selection.empty ? selection.to : Math.max(selection.from, selection.to - 1)).number
  };
}
function wholeLines(doc, { first, last }) {
  return import_state.EditorSelection.range(
    doc.line(first).from,
    last < doc.lines ? doc.line(last + 1).from : doc.length
  );
}
function isWholeLines(doc, selection) {
  const full = wholeLines(doc, selectedLines(doc, selection));
  return !selection.empty && selection.from === full.from && selection.to === full.to;
}
function moveLines(doc, block, boundary) {
  const { first, last } = block;
  if (!Number.isInteger(boundary) || boundary < 1 || boundary > doc.lines + 1 || first < 1 || last < first || last > doc.lines) return null;
  if (boundary >= first && boundary <= last + 1) return null;
  const start = Math.min(first, boundary);
  const end = Math.max(last, boundary - 1);
  const affected = [];
  for (let i = start; i <= end; i++) affected.push(doc.line(i).text);
  const count = last - first + 1;
  const moved = affected.splice(first - start, count);
  const newFirst = boundary < first ? boundary : boundary - count;
  affected.splice(newFirst - start, 0, ...moved);
  const changes = { from: doc.line(start).from, to: doc.line(end).to, insert: affected.join("\n") };
  const next = doc.replace(changes.from, changes.to, import_state.Text.of(affected));
  const lines = { first: newFirst, last: newFirst + count - 1 };
  return { changes, selection: wholeLines(next, lines), lines };
}

// src/gutter.ts
var SelectedMarker = class extends import_view.GutterMarker {
  constructor() {
    super(...arguments);
    this.elementClass = "lnr-selected";
  }
};
var selectedMarker = new SelectedMarker();
var GutterController = class {
  constructor(view) {
    this.view = view;
    this.anchor = null;
    this.chosen = null;
    this.gesture = null;
    this.indicator = null;
    this.frame = null;
    this.pointerMove = (event) => {
      const g = this.gesture;
      if (!g || event.pointerId !== g.pointer) return;
      if (!(event.buttons & 1)) {
        this.cancel();
        return;
      }
      g.clientX = event.clientX;
      g.clientY = event.clientY;
      if (!g.dragging && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 5) return;
      g.dragging = true;
      this.view.dom.classList.add(g.mode === "move" ? "lnr-moving" : "lnr-selecting");
      this.track();
      if (this.frame === null) this.frame = this.win.requestAnimationFrame(this.autoScroll);
      event.preventDefault();
      event.stopPropagation();
    };
    this.autoScroll = () => {
      this.frame = null;
      const g = this.gesture;
      if (!g?.dragging) return;
      const bounds = this.view.scrollDOM.getBoundingClientRect();
      const delta = g.clientY < bounds.top + 36 ? -Math.min(20, (bounds.top + 36 - g.clientY) / 3) : g.clientY > bounds.bottom - 36 ? Math.min(20, (g.clientY - bounds.bottom + 36) / 3) : 0;
      if (delta) {
        this.view.scrollDOM.scrollTop += delta;
        this.track();
      }
      this.frame = this.win.requestAnimationFrame(this.autoScroll);
    };
    this.pointerUp = (event) => {
      const g = this.gesture;
      if (!g || event.pointerId !== g.pointer) return;
      g.clientX = event.clientX;
      g.clientY = event.clientY;
      if (g.dragging) this.track();
      const plan = g.mode === "move" && g.dragging && g.boundary !== null && this.view.state.doc === g.doc && !this.view.state.readOnly && this.view.state.facet(import_view.EditorView.editable) ? moveLines(g.doc, g.block, g.boundary) : null;
      this.cancel();
      if (plan) {
        this.view.dispatch({
          changes: plan.changes,
          selection: plan.selection,
          scrollIntoView: true,
          annotations: [import_state2.Transaction.userEvent.of("move.line"), import_commands.isolateHistory.of("full")]
        });
        this.anchor = plan.lines.first;
        this.chosen = { lines: plan.lines, doc: this.view.state.doc, selection: this.view.state.selection };
      }
      event.preventDefault();
      event.stopPropagation();
    };
    this.pointerCancel = (event) => {
      if (event.pointerId === this.gesture?.pointer) this.cancel();
    };
    this.keyDown = (event) => {
      if (event.key === "Escape") {
        this.cancel();
        event.preventDefault();
        event.stopPropagation();
      }
    };
    this.blur = () => this.cancel();
    this.win = view.dom.ownerDocument.defaultView;
  }
  update(update) {
    if (update.docChanged) {
      this.cancel();
      this.chosen = null;
      this.anchor = null;
    } else if (update.selectionSet && this.chosen && !update.state.selection.eq(this.chosen.selection)) {
      this.chosen = null;
      this.anchor = null;
    }
  }
  start(line, event) {
    if (event.button !== 0 || !event.isPrimary) return false;
    this.cancel();
    const view = this.view, doc = view.state.doc, selection = view.state.selection.main;
    const previous = this.chosen?.doc === doc ? this.chosen.lines : isWholeLines(doc, selection) ? selectedLines(doc, selection) : null;
    const inside = previous && line >= previous.first && line <= previous.last;
    const movable = !view.state.readOnly && view.state.facet(import_view.EditorView.editable);
    const mode = !event.shiftKey && movable && (inside || event.altKey) ? "move" : "select";
    const anchor = event.shiftKey ? this.anchor ?? doc.lineAt(selection.anchor).number : line;
    const block = mode === "move" && inside ? previous : { first: Math.min(anchor, line), last: Math.max(anchor, line) };
    this.anchor = anchor;
    this.select(block);
    this.gesture = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      clientX: event.clientX,
      clientY: event.clientY,
      mode,
      block,
      doc,
      dragging: false,
      boundary: null
    };
    this.win.addEventListener("pointermove", this.pointerMove, true);
    this.win.addEventListener("pointerup", this.pointerUp, true);
    this.win.addEventListener("pointercancel", this.pointerCancel, true);
    this.win.addEventListener("keydown", this.keyDown, true);
    this.win.addEventListener("blur", this.blur);
    event.preventDefault();
    return true;
  }
  select(lines) {
    const selection = import_state2.EditorSelection.create([wholeLines(this.view.state.doc, lines)]);
    this.chosen = { lines, selection, doc: this.view.state.doc };
    this.view.dispatch({ selection, userEvent: "select.pointer" });
    this.view.focus();
  }
  lineAtY(y) {
    const view = this.view;
    const block = view.lineBlockAtHeight(y - view.documentTop);
    return { number: view.state.doc.lineAt(block.from).number, block };
  }
  track() {
    const g = this.gesture;
    if (!g || !g.dragging) return;
    const { number, block } = this.lineAtY(g.clientY);
    if (g.mode === "select") {
      this.select({ first: Math.min(this.anchor, number), last: Math.max(this.anchor, number) });
      return;
    }
    const doc = this.view.state.doc;
    const after = g.clientY > this.view.documentTop + block.top + block.height / 2;
    const last = doc.lineAt(block.to).number;
    const boundary = after ? last + 1 : number;
    const bounds = this.view.scrollDOM.getBoundingClientRect();
    const inside = g.clientX >= bounds.left && g.clientX <= bounds.right && g.clientY >= bounds.top - 32 && g.clientY <= bounds.bottom + 32;
    g.boundary = inside && (boundary < g.block.first || boundary > g.block.last + 1) ? boundary : null;
    if (g.boundary === null) {
      this.indicator?.remove();
      this.indicator = null;
      return;
    }
    if (!this.indicator) {
      this.indicator = this.view.dom.ownerDocument.createElement("div");
      this.indicator.className = "lnr-drop-indicator";
      this.indicator.setAttribute("aria-hidden", "true");
      this.view.dom.appendChild(this.indicator);
    }
    const editorRect = this.view.dom.getBoundingClientRect();
    const contentRect = this.view.contentDOM.getBoundingClientRect();
    const top = this.view.documentTop + (after ? block.bottom : block.top) - editorRect.top;
    this.indicator.style.top = `${top}px`;
    this.indicator.style.left = `${Math.max(0, contentRect.left - editorRect.left)}px`;
    this.indicator.style.width = `${Math.max(0, bounds.right - Math.max(bounds.left, contentRect.left) - 8)}px`;
  }
  cancel() {
    this.gesture = null;
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.indicator?.remove();
    this.indicator = null;
    this.view.dom.classList.remove("lnr-moving", "lnr-selecting");
    this.win.removeEventListener("pointermove", this.pointerMove, true);
    this.win.removeEventListener("pointerup", this.pointerUp, true);
    this.win.removeEventListener("pointercancel", this.pointerCancel, true);
    this.win.removeEventListener("keydown", this.keyDown, true);
    this.win.removeEventListener("blur", this.blur);
  }
  destroy() {
    this.cancel();
  }
};
var controller = import_view.ViewPlugin.fromClass(GutterController);
function lineNumberExtension() {
  return [
    controller,
    import_view.EditorView.editorAttributes.of({ class: "lnr-enabled" }),
    (0, import_view.lineNumbers)({ domEventHandlers: {
      pointerdown(view, block, event) {
        return view.plugin(controller)?.start(view.state.doc.lineAt(block.from).number, event) ?? false;
      },
      // Prevent native text dragging or double-click word selection from taking over.
      mousedown: () => true,
      dblclick: () => true,
      dragstart: (_view, _block, event) => {
        event.preventDefault();
        return true;
      }
    } }),
    import_view.gutterLineClass.compute(["selection", "doc"], (state) => {
      const ranges = /* @__PURE__ */ new Map();
      for (const selection of state.selection.ranges) {
        if (selection.empty) continue;
        const { first, last } = selectedLines(state.doc, selection);
        for (let i = first; i <= last; i++) {
          const from = state.doc.line(i).from;
          ranges.set(from, selectedMarker.range(from));
        }
      }
      return import_state2.RangeSet.of([...ranges.values()], true);
    })
  ];
}
function moveSelection(view, direction) {
  if (view.state.readOnly || !view.state.facet(import_view.EditorView.editable)) return false;
  const lines = selectedLines(view.state.doc, view.state.selection.main);
  const boundary = direction < 0 ? lines.first - 1 : lines.last + 2;
  const plan = moveLines(view.state.doc, lines, boundary);
  if (!plan) return false;
  view.dispatch({
    changes: plan.changes,
    selection: plan.selection,
    scrollIntoView: true,
    annotations: [import_state2.Transaction.userEvent.of("move.line"), import_commands.isolateHistory.of("full")]
  });
  return true;
}

// src/main.ts
var LineNumberPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { enabled: true };
    this.extensions = [];
  }
  async onload() {
    this.settings = Object.assign(this.settings, await this.loadData());
    if (this.settings.enabled) this.extensions.push(lineNumberExtension());
    this.registerEditorExtension(this.extensions);
    this.addSettingTab(new LineNumberSettings(this));
    this.addCommand({ id: "toggle", name: "Toggle line number gutter", callback: () => this.setEnabled(!this.settings.enabled) });
    for (const direction of [-1, 1]) {
      this.addCommand({
        id: direction < 0 ? "move-up" : "move-down",
        name: `Move selected lines ${direction < 0 ? "up" : "down"}`,
        editorCallback: (editor) => {
          const view = editor.cm;
          if (view) moveSelection(view, direction);
        }
      });
    }
  }
  async setEnabled(enabled) {
    this.settings.enabled = enabled;
    this.extensions.splice(0, this.extensions.length, ...enabled ? [lineNumberExtension()] : []);
    this.app.workspace.updateOptions();
    await this.saveData(this.settings);
  }
};
var LineNumberSettings = class extends import_obsidian.PluginSettingTab {
  constructor(plugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }
  display() {
    this.containerEl.empty();
    new import_obsidian.Setting(this.containerEl).setName("Show interactive line numbers").setDesc("Click to select a line. Shift-click or drag to select several. Drag selected numbers to reorder. Alt-drag moves a line immediately.").addToggle((toggle) => toggle.setValue(this.plugin.settings.enabled).onChange((value) => this.plugin.setEnabled(value)));
  }
};
