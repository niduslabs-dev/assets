// npm run icons:make | icons:sync [app] | icons:check [app]
// make:  writes the outputs icons.consumers.json asks to be made (part of npm run build).
// sync:  copies every output to its destinations, then lists the repos with files to commit.
//        Never commits or pushes.
// check: exits 1 when a destination is stale or missing. A repo that isn't checked out is
//        skipped with a warning.

import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkConsumers, loadConsumers, makeOutputs, needsCommit, syncConsumers } from './consumers.mjs';

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [command, ...rest] = process.argv.slice(2);
const only = rest.find((arg) => !arg.startsWith('--'));
const config = loadConsumers(assetsDir);
const workspace = config.roots.workspace;
const show = (entry) => (entry.rootName === 'workspace' ? entry.rel : `${entry.rootName}:${entry.rel}`);

if (only && !config.entries.some((entry) => entry.app === only)) {
  console.error(`No app "${only}" in icons.consumers.json`);
  process.exit(2);
}

function warnSkipped(skipped) {
  const roots = [...new Set(skipped.map((entry) => `${entry.rootName}:${entry.rel.split('/')[0]}`))];
  if (roots.length) console.warn(`warning: not checked out, skipped: ${roots.join(', ')}`);
}

if (command === 'make') {
  makeOutputs(assetsDir, config);
} else if (command === 'sync') {
  const { copied, skipped } = syncConsumers(config, { only });
  warnSkipped(skipped);
  for (const entry of copied) console.log(`copied ${entry.output} -> ${show(entry)}`);
  if (!copied.length) console.log('Every destination already matches its build output.');
  const pending = needsCommit(config.entries.filter((entry) => !only || entry.app === only));
  if (pending.length) {
    console.log('\nNeeds commit:');
    console.log('| Repo | Files |\n| --- | --- |');
    for (const { repo, changed } of pending) {
      console.log(`| ${relative(workspace, repo) || 'workspace'} | ${changed.join(', ')} |`);
    }
  }
} else if (command === 'check') {
  const { ok, stale, missing, skipped } = checkConsumers(config, { only });
  warnSkipped(skipped);
  for (const entry of stale) console.error(`stale   ${show(entry)} (from ${entry.output})`);
  for (const entry of missing) console.error(`missing ${show(entry)} (from ${entry.output})`);
  if (stale.length || missing.length) {
    console.error(`${stale.length + missing.length} icon copies differ from the build. Run npm run icons:sync, then commit them in their repos.`);
    process.exit(1);
  }
  console.log(`Icon copies: ${ok.length} match their build outputs.`);
} else {
  console.error('Usage: node scripts/icons/cli.mjs make | sync [app] | check [app]');
  process.exit(2);
}
