import {build} from 'esbuild';
await build({entryPoints: ['src/main.ts'], outfile: 'main.js', bundle: true,
  format: 'cjs', platform: 'browser', target: 'es2020', sourcemap: false,
  external: ['obsidian', '@codemirror/state', '@codemirror/view', '@codemirror/commands'],
  banner: {js: '/* Line Number v1.0.0 | MIT License */'}});
