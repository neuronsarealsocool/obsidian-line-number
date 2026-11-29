import {EditorState} from '@codemirror/state';
import {EditorView, lineNumbers} from '@codemirror/view';
import {history, undo, redo} from '@codemirror/commands';
import {lineNumberExtension, moveSelection} from '../src/gutter';
Object.assign(window, {EditorState, EditorView, undo, redo, moveSelection,
  createEditor(text: string, readOnly = false) {
    (window as any).view?.destroy();
    const view = new EditorView({parent: document.getElementById('editor')!,
      state: EditorState.create({doc: text, extensions: [history(), lineNumbers(), lineNumberExtension(),
        EditorView.lineWrapping, EditorState.readOnly.of(readOnly),
        EditorView.theme({'.cm-scroller': {height: '280px', overflow: 'auto'}, '.cm-content': {padding: '8px 0'},
          '&': {fontSize: '16px', lineHeight: '24px', position: 'relative'}})]})});
    (window as any).view = view;
  }});
