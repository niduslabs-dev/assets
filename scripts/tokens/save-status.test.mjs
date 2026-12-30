import assert from 'node:assert/strict';
import { test } from 'node:test';

import { statusArguments } from './save-status.mjs';

test('a build in a worktree reads and saves in the worktrees of that name', () => {
  assert.deepEqual(statusArguments('/w/assets'), ['run', 'tokens', '--', 'status']);
  assert.deepEqual(statusArguments('/w/assets/.claude/worktrees/warmer'), [
    'run', 'tokens', '--', 'status', '--worktree', 'warmer',
  ]);
});
