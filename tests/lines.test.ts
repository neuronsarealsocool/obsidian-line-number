import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EditorSelection, Text} from '@codemirror/state';
import {moveLines, selectedLines, wholeLines} from '../src/lines';

const doc = (value: string) => Text.of(value.split('\n'));
test('whole-line selection includes separator but never selects the following line', () => {
  const text = doc('alpha\nbeta\ngamma');
  const selection = wholeLines(text, {first: 1, last: 2});
  assert.equal(text.sliceString(selection.from, selection.to), 'alpha\nbeta\n');
  assert.deepEqual(selectedLines(text, selection), {first: 1, last: 2});
  assert.deepEqual(selectedLines(text, EditorSelection.range(0, 6)), {first: 1, last: 1});
  assert.deepEqual(selectedLines(text, EditorSelection.range(11, 0)), {first: 1, last: 2});
});
test('move final line upward, including its separator', () => {
  const text = doc('alpha\nbeta\ngamma');
  const plan = moveLines(text, {first: 3, last: 3}, 1)!;
  const result = text.replace(plan.changes.from, plan.changes.to, doc(plan.changes.insert));
  assert.equal(result.toString(), 'gamma\nalpha\nbeta');
  assert.equal(result.sliceString(plan.selection.from, plan.selection.to), 'gamma\n');
});
test('all boundary and block permutations preserve every logical line and select moved content', () => {
  for (const value of ['', 'one', 'a\nb', 'a\n\nb\n', '# Heading\n- task\n  child\n```\ncode\n```\nend']) {
    const text = doc(value), original = value.split('\n');
    for (let first = 1; first <= text.lines; first++) for (let last = first; last <= text.lines; last++) {
      for (let boundary = 1; boundary <= text.lines + 1; boundary++) {
        const plan = moveLines(text, {first, last}, boundary);
        if (boundary >= first && boundary <= last + 1) {assert.equal(plan, null); continue;}
        const expected = [...original], moved = expected.splice(first - 1, last - first + 1);
        const newIndex = boundary < first ? boundary - 1 : boundary - 1 - moved.length;
        expected.splice(newIndex, 0, ...moved);
        const result = text.replace(plan!.changes.from, plan!.changes.to, doc(plan!.changes.insert));
        assert.equal(result.toString(), expected.join('\n'));
        assert.equal(result.lines, text.lines);
        assert.equal(result.length, text.length);
        assert.equal(result.sliceString(plan!.selection.from, plan!.selection.to),
          moved.join('\n') + (plan!.lines.last < result.lines ? '\n' : ''));
      }
    }
  }
});
test('invalid drops are no-ops', () => {
  const text = doc('a\nb');
  for (const boundary of [-1, 0, 4, 1.5, NaN]) assert.equal(moveLines(text, {first: 1, last: 1}, boundary), null);
});
