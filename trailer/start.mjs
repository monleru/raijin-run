// Starts server.mjs on its own, so that it keeps filming after this terminal is closed, and waits until the game is loaded.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), out = path.join(dir, 'server.out'), ready = path.join(dir, 'ready'); fs.rmSync(ready, { force: true }); fs.rmSync(path.join(dir, 'log.txt'), { force: true });
const f = fs.openSync(out, 'w'), mac = process.platform === 'darwin', p = spawn(mac ? '/usr/bin/caffeinate' : process.execPath, mac ? ['-i', process.execPath, 'server.mjs'] : ['server.mjs'], { cwd: dir, detached: true, stdio: ['ignore', f, f] }); p.unref(); let gone = false; p.on('exit', () => { gone = true; });
for (let i = 0; i < 600 && !gone && !fs.existsSync(ready); i++) await new Promise(r => setTimeout(r, 500));
await new Promise(r => setTimeout(r, 500)); console.log('node', process.version, '| process', p.pid, '|', fs.existsSync(ready) ? 'READY' : gone ? 'ENDED' : 'NOT READY'); console.log(fs.readFileSync(out, 'utf8').slice(-3000)); process.exit(0);
