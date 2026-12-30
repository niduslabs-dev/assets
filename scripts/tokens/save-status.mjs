/**
 * Runs `scripts run tokens -- status`, which saves how every app stands for the Tokens page
 * (`studio/design/tokens/status.json` in the workspace repo). The build calls it, since every
 * token change is built. It never fails a build: it says what to run by hand instead.
 */
import { spawnSync } from 'node:child_process';

const COMMAND = 'scripts run tokens -- status';
const TIMEOUT_MS = 60_000;
/** `status` ran: every app is current, one is behind, or one needs a person. It says itself what it saved. */
const ANSWERED = [0, 1, 3];
const WORKTREE = /\/\.claude\/worktrees\/([^/]+)\/?$/;

/** The arguments that point `status` at the worktrees named like this checkout's. */
export function statusArguments(root) {
  const worktree = root.match(WORKTREE)?.[1];
  return ['run', 'tokens', '--', 'status', ...(worktree ? ['--worktree', worktree] : [])];
}

export function saveStatus(root) {
  const { status, error } = spawnSync('scripts', statusArguments(root), { stdio: 'inherit', timeout: TIMEOUT_MS });
  if (error || !ANSWERED.includes(status)) console.error(`The Tokens page's status wasn't saved. Run \`${COMMAND}\`.`);
}
