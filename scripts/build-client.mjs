import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  throw new Error('Run this build with npm run build.');
}

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const clientDir = path.join(projectDir, 'client');
const { npm_config_allow_scripts: _allowScripts, npm_config_prefix: _prefix, ...cleanEnv } = process.env;

for (const [cwd, args] of [
  [projectDir, ['ci']],
  [clientDir, ['ci', '--include=dev']],
  [clientDir, ['run', 'build']],
]) {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd,
    env: cleanEnv,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
