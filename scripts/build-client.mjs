import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  throw new Error('Run this build with npm run build.');
}

const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'client');
const { npm_config_allow_scripts: _allowScripts, npm_config_prefix: _prefix, ...cleanEnv } = process.env;

for (const args of [['ci'], ['run', 'build']]) {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd: clientDir,
    env: cleanEnv,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
