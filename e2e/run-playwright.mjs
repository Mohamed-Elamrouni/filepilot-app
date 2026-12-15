import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const viteServer = await createServer({
  configFile: path.join(projectRoot, 'vite.config.ts'),
  root: projectRoot,
  server: { host: '127.0.0.1', port: 4173, strictPort: true },
});

let exitCode = 1;
try {
  await viteServer.listen();
  const playwrightCli = path.join(projectRoot, 'node_modules', 'playwright', 'cli.js');
  const playwright = spawn(process.execPath, [playwrightCli, 'test', ...process.argv.slice(2)], {
    cwd: projectRoot,
    env: { ...process.env, FILEPILOT_E2E_SERVER: '1' },
    stdio: 'inherit',
  });
  exitCode = await new Promise((resolve, reject) => {
    playwright.once('error', reject);
    playwright.once('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
} finally {
  await viteServer.close();
}

process.exitCode = exitCode;
