import {EditorSelection, SelectionRange, Text} from '@codemirror/state';

export type Lines = {first: number; last: number};

/** Selection endpoints at the next line's start belong to the preceding line. */
export function selectedLines(doc: Text, selection: SelectionRange): Lines {
  return {first: doc.lineAt(selection.from).number,
    last: doc.lineAt(selection.empty ? selection.to : Math.max(selection.from, selection.to - 1)).number};
}

export function wholeLines(doc: Text, {first, last}: Lines) {
  return EditorSelection.range(doc.line(first).from,
    last < doc.lines ? doc.line(last + 1).from : doc.length);
}

export function isWholeLines(doc: Text, selection: SelectionRange) {
  const full = wholeLines(doc, selectedLines(doc, selection));
  return !selection.empty && selection.from === full.from && selection.to === full.to;
}

/** Boundary is the one-based line to insert before; lines+1 means document end. */
export function moveLines(doc: Text, block: Lines, boundary: number) {
  const {first, last} = block;
  if (!Number.isInteger(boundary) || boundary < 1 || boundary > doc.lines + 1 ||
      first < 1 || last < first || last > doc.lines) return null;
  if (boundary >= first && boundary <= last + 1) return null;
  const start = Math.min(first, boundary);
  const end = Math.max(last, boundary - 1);
  const affected = [];
  for (let i = start; i <= end; i++) affected.push(doc.line(i).text);
  const count = last - first + 1;
  const moved = affected.splice(first - start, count);
  const newFirst = boundary < first ? boundary : boundary - count;
  affected.splice(newFirst - start, 0, ...moved);
  const changes = {from: doc.line(start).from, to: doc.line(end).to, insert: affected.join('\n')};
  const next = doc.replace(changes.from, changes.to, Text.of(affected));
  const lines = {first: newFirst, last: newFirst + count - 1};
  return {changes, selection: wholeLines(next, lines), lines};
}
