import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const cli = process.env.OBSIDIAN_CLI;
if (!cli) throw new Error('Set OBSIDIAN_CLI to Obsidian.com and OBSIDIAN_VAULT to your test vault name.');
const output = execFileSync(cli, [`vault=${process.env.OBSIDIAN_VAULT ?? '(Notion (1)'}`, 'eval',
  `code=${await readFile(new URL('./obsidian-eval.js', import.meta.url), 'utf8')}`], {encoding:'utf8'});
if (!output.includes('"passed"') || output.includes('Error:')) throw new Error(output);
console.log(output);
