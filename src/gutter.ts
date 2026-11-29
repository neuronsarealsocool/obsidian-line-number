import {EditorSelection, Extension, RangeSet, Text, Transaction} from '@codemirror/state';
import {EditorView, GutterMarker, gutterLineClass, lineNumbers, ViewPlugin, ViewUpdate} from '@codemirror/view';
import {isolateHistory} from '@codemirror/commands';
import {isWholeLines, Lines, moveLines, selectedLines, wholeLines} from './lines';

class SelectedMarker extends GutterMarker {elementClass = 'lnr-selected';}
const selectedMarker = new SelectedMarker();
type Gesture = {
  pointer: number; x: number; y: number; mode: 'select' | 'move';
  block: Lines; doc: Text; dragging: boolean; boundary: number | null;
  clientX: number; clientY: number;
};

class GutterController {
  private anchor: number | null = null;
  private chosen: {lines: Lines; selection: EditorSelection; doc: Text} | null = null;
  private gesture: Gesture | null = null;
  private indicator: HTMLDivElement | null = null;
  private frame: number | null = null;
  private win: Window;
  constructor(readonly view: EditorView) {this.win = view.dom.ownerDocument.defaultView!;}

  update(update: ViewUpdate) {
    if (update.docChanged) {this.cancel(); this.chosen = null; this.anchor = null;}
    else if (update.selectionSet && this.chosen && !update.state.selection.eq(this.chosen.selection)) {
      this.chosen = null; this.anchor = null;
    }
  }

  start(line: number, event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return false;
    this.cancel();
    const view = this.view, doc = view.state.doc, selection = view.state.selection.main;
    const previous = this.chosen?.doc === doc ? this.chosen.lines :
      isWholeLines(doc, selection) ? selectedLines(doc, selection) : null;
    const inside = previous && line >= previous.first && line <= previous.last;
    const movable = !view.state.readOnly && view.state.facet(EditorView.editable);
    const mode = !event.shiftKey && movable && (inside || event.altKey) ? 'move' : 'select';
    const anchor = event.shiftKey ? this.anchor ?? doc.lineAt(selection.anchor).number : line;
    const block = mode === 'move' && inside ? previous! :
      {first: Math.min(anchor, line), last: Math.max(anchor, line)};
    this.anchor = anchor;
    this.select(block);
    this.gesture = {pointer: event.pointerId, x: event.clientX, y: event.clientY,
      clientX: event.clientX, clientY: event.clientY, mode, block, doc,
      dragging: false, boundary: null};
    this.win.addEventListener('pointermove', this.pointerMove, true);
    this.win.addEventListener('pointerup', this.pointerUp, true);
    this.win.addEventListener('pointercancel', this.pointerCancel, true);
    this.win.addEventListener('keydown', this.keyDown, true);
    this.win.addEventListener('blur', this.blur);
    event.preventDefault();
    return true;
  }

  private select(lines: Lines) {
    const selection = EditorSelection.create([wholeLines(this.view.state.doc, lines)]);
    this.chosen = {lines, selection, doc: this.view.state.doc};
    this.view.dispatch({selection, userEvent: 'select.pointer'});
    this.view.focus();
  }

  private lineAtY(y: number) {
    const view = this.view;
    // Block geometry respects wrapped lines, folded ranges, and Live Preview widgets.
    const block = view.lineBlockAtHeight(y - view.documentTop);
    return {number: view.state.doc.lineAt(block.from).number, block};
  }

  private pointerMove = (event: PointerEvent) => {
    const g = this.gesture;
    if (!g || event.pointerId !== g.pointer) return;
    if (!(event.buttons & 1)) {this.cancel(); return;}
    g.clientX = event.clientX; g.clientY = event.clientY;
    if (!g.dragging && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 5) return;
    g.dragging = true;
    this.view.dom.classList.add(g.mode === 'move' ? 'lnr-moving' : 'lnr-selecting');
    this.track();
    if (this.frame === null) this.frame = this.win.requestAnimationFrame(this.autoScroll);
    event.preventDefault();
    event.stopPropagation();
  };

  private track() {
    const g = this.gesture;
    if (!g || !g.dragging) return;
    const {number, block} = this.lineAtY(g.clientY);
    if (g.mode === 'select') {
      this.select({first: Math.min(this.anchor!, number), last: Math.max(this.anchor!, number)});
      return;
    }
    const doc = this.view.state.doc;
    const after = g.clientY > this.view.documentTop + block.top + block.height / 2;
    // A folded block must be crossed as a whole, never insert into hidden content.
    const last = doc.lineAt(block.to).number;
    const boundary = after ? last + 1 : number;
    const bounds = this.view.scrollDOM.getBoundingClientRect();
    const inside = g.clientX >= bounds.left && g.clientX <= bounds.right &&
      g.clientY >= bounds.top - 32 && g.clientY <= bounds.bottom + 32;
    g.boundary = inside && (boundary < g.block.first || boundary > g.block.last + 1) ? boundary : null;
    if (g.boundary === null) {this.indicator?.remove(); this.indicator = null; return;}
    if (!this.indicator) {
      this.indicator = this.view.dom.ownerDocument.createElement('div');
      this.indicator.className = 'lnr-drop-indicator';
      this.indicator.setAttribute('aria-hidden', 'true');
      this.view.dom.appendChild(this.indicator);
    }
    const editorRect = this.view.dom.getBoundingClientRect();
    const contentRect = this.view.contentDOM.getBoundingClientRect();
    const top = this.view.documentTop + (after ? block.bottom : block.top) - editorRect.top;
    this.indicator.style.top = `${top}px`;
    this.indicator.style.left = `${Math.max(0, contentRect.left - editorRect.left)}px`;
    this.indicator.style.width = `${Math.max(0, bounds.right - Math.max(bounds.left, contentRect.left) - 8)}px`;
  }

  private autoScroll = () => {
    this.frame = null;
    const g = this.gesture;
    if (!g?.dragging) return;
    const bounds = this.view.scrollDOM.getBoundingClientRect();
    const delta = g.clientY < bounds.top + 36 ? -Math.min(20, (bounds.top + 36 - g.clientY) / 3) :
      g.clientY > bounds.bottom - 36 ? Math.min(20, (g.clientY - bounds.bottom + 36) / 3) : 0;
    if (delta) {this.view.scrollDOM.scrollTop += delta; this.track();}
    this.frame = this.win.requestAnimationFrame(this.autoScroll);
  };

  private pointerUp = (event: PointerEvent) => {
    const g = this.gesture;
    if (!g || event.pointerId !== g.pointer) return;
    g.clientX = event.clientX; g.clientY = event.clientY;
    if (g.dragging) this.track();
    const plan = g.mode === 'move' && g.dragging && g.boundary !== null &&
      this.view.state.doc === g.doc && !this.view.state.readOnly && this.view.state.facet(EditorView.editable) ?
      moveLines(g.doc, g.block, g.boundary) : null;
    this.cancel();
    if (plan) {
      this.view.dispatch({changes: plan.changes, selection: plan.selection, scrollIntoView: true,
        annotations: [Transaction.userEvent.of('move.line'), isolateHistory.of('full')]});
      this.anchor = plan.lines.first;
      this.chosen = {lines: plan.lines, doc: this.view.state.doc, selection: this.view.state.selection};
    }
    event.preventDefault();
    event.stopPropagation();
  };
  private pointerCancel = (event: PointerEvent) => {if (event.pointerId === this.gesture?.pointer) this.cancel();};
  private keyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {this.cancel(); event.preventDefault(); event.stopPropagation();}
  };
  private blur = () => this.cancel();
  cancel() {
    this.gesture = null;
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.indicator?.remove(); this.indicator = null;
    this.view.dom.classList.remove('lnr-moving', 'lnr-selecting');
    this.win.removeEventListener('pointermove', this.pointerMove, true);
    this.win.removeEventListener('pointerup', this.pointerUp, true);
    this.win.removeEventListener('pointercancel', this.pointerCancel, true);
    this.win.removeEventListener('keydown', this.keyDown, true);
    this.win.removeEventListener('blur', this.blur);
  }
  destroy() {this.cancel();}
}

const controller = ViewPlugin.fromClass(GutterController);

export function lineNumberExtension(): Extension {
  return [controller, EditorView.editorAttributes.of({class: 'lnr-enabled'}),
    lineNumbers({domEventHandlers: {
      pointerdown(view, block, event) {
        return view.plugin(controller)?.start(view.state.doc.lineAt(block.from).number, event as PointerEvent) ?? false;
      },
      // Prevent native text dragging or double-click word selection from taking over.
      mousedown: () => true,
      dblclick: () => true,
      dragstart: (_view, _block, event) => {event.preventDefault(); return true;}
    }}),
    gutterLineClass.compute(['selection', 'doc'], state => {
      const ranges = new Map<number, ReturnType<GutterMarker['range']>>();
      for (const selection of state.selection.ranges) {
        if (selection.empty) continue;
        const {first, last} = selectedLines(state.doc, selection);
        for (let i = first; i <= last; i++) {
          const from = state.doc.line(i).from;
          ranges.set(from, selectedMarker.range(from));
        }
      }
      return RangeSet.of([...ranges.values()], true);
    })];
}

export function moveSelection(view: EditorView, direction: -1 | 1) {
  if (view.state.readOnly || !view.state.facet(EditorView.editable)) return false;
  const lines = selectedLines(view.state.doc, view.state.selection.main);
  const boundary = direction < 0 ? lines.first - 1 : lines.last + 2;
  const plan = moveLines(view.state.doc, lines, boundary);
  if (!plan) return false;
  view.dispatch({changes: plan.changes, selection: plan.selection, scrollIntoView: true,
    annotations: [Transaction.userEvent.of('move.line'), isolateHistory.of('full')]});
  return true;
}
