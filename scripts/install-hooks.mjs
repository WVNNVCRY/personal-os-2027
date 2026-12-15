import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// No global Git configuration. Source ZIPs and CI do not need local hooks.
if (!process.env.CI && existsSync('.git')) {
  execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks']);
}
