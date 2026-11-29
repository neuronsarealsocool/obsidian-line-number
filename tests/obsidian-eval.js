// Executed by Obsidian's developer CLI. Uses an isolated, in-memory document.
const plugin = app.plugins.plugins['line-number'];
const actual = app.workspace.getLeavesOfType('markdown').find(l => l.view.editor?.cm)?.view.editor.cm;
if (!plugin || !actual) throw Error('Enable Line Number and open a Markdown editor before testing.');
const originalFocus = document.activeElement;
const host = document.createElement('div');
host.style.cssText = 'position:fixed;left:100px;top:100px;width:600px;height:300px;z-index:99999;background:var(--background-primary)';
document.body.appendChild(host);
let view;
const results = [];
try {
  view = new actual.constructor({parent:host, state:actual.state.constructor.create({doc:'alpha\nbeta\ngamma\ndelta', extensions:plugin.extensions})});
  await new Promise(resolve => setTimeout(resolve, 100));
  const cell = n => [...host.querySelectorAll('.cm-lineNumbers .cm-gutterElement')].find(el => el.textContent === String(n) && el.getBoundingClientRect().height > 0);
  const point = (n, after = false) => {const r = cell(n).getBoundingClientRect(); return {clientX:r.left+r.width/2,clientY:after?r.bottom-2:r.top+r.height/2};};
  const pointer = (target, type, p, extra={}) => target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,isPrimary:true,pointerId:1,pointerType:'mouse',button:0,buttons:type==='pointerup'?0:1,...p,...extra}));
  const click = (n, shiftKey=false) => {const p=point(n);pointer(cell(n),'pointerdown',p,{shiftKey});pointer(window,'pointerup',p);};
  const check = (name, ok) => {if (!ok) throw Error(name); results.push(name);};
  check('extension attached to existing vault editors', actual.dom.classList.contains('lnr-enabled'));
  check('single native gutter', host.querySelectorAll('.cm-lineNumbers').length===1);
  click(2); check('single line selection', view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to)==='beta\n');
  click(3,true); check('Shift-click block selection', view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to)==='beta\ngamma\n');
  let p=point(2); pointer(cell(2),'pointerdown',p); p=point(4,true);pointer(window,'pointermove',p);
  check('drop indicator', !!host.querySelector('.lnr-drop-indicator'));
  pointer(window,'pointerup',p);check('block reordered',view.state.doc.toString()==='alpha\ndelta\nbeta\ngamma');
  await new Promise(resolve=>setTimeout(resolve,60));
  check('gutter renumbered', !!cell(4));
  app.commands.commands['line-number:move-up'].editorCallback({cm:view}, null);
  check('move-up command',view.state.doc.toString()==='alpha\nbeta\ngamma\ndelta');
  app.commands.commands['line-number:move-down'].editorCallback({cm:view}, null);
  check('move-down command',view.state.doc.toString()==='alpha\ndelta\nbeta\ngamma');
  await plugin.setEnabled(false);
  check('toggle removes extension from actual editors',!actual.dom.classList.contains('lnr-enabled'));
  await plugin.setEnabled(true);
  check('toggle restores extension to actual editors',actual.dom.classList.contains('lnr-enabled'));
  return JSON.stringify({passed:results,realEditorMode:app.workspace.getLeavesOfType('markdown')[0].view.getState(),notesChanged:false});
} finally {
  view?.destroy();host.remove();
  if (!plugin.settings.enabled) await plugin.setEnabled(true);
  if (originalFocus instanceof HTMLElement && originalFocus.isConnected) originalFocus.focus();
}
