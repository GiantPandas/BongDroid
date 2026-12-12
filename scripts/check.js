// Syntax-checks every JS file in the project with `node --check`.
// Run: npm run check

import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const dirs = ['js', 'server', 'scripts'];
let failures = 0;
let checked = 0;

for (const dir of dirs) {
  const abs = path.join(ROOT, dir);
  let entries;
  try {
    entries = await readdir(abs);
  } catch {
    continue;
  }
  for (const entry of entries) {
    if (!entry.endsWith('.js')) continue;
    const file = path.join(abs, entry);
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    checked++;
    if (result.status !== 0) {
      failures++;
      console.error(`FAIL ${path.relative(ROOT, file)}`);
      console.error(result.stderr);
    }
  }
}

console.log(failures === 0
  ? `check: all ${checked} files OK`
  : `check: ${failures} of ${checked} files FAILED`);
process.exit(failures === 0 ? 0 : 1);
