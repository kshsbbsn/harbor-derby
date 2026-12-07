// Take Harbor Derby's screenshots with headless Chrome, per shots.json.
// Usage: node take-shots.mjs [port]
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
const port = process.argv[2] ?? '8123';
const chrome = process.env.CHROME ?? '/home/hatch/workspace/tools/google-chrome/opt/google/chrome/google-chrome';

for (const shot of shots) {
  const url = `http://localhost:${port}/index.html${shot.query}`;
  const out = `screenshots/${shot.name}`;
  console.log(`shot ${shot.name} <- ${url}`);
  execFileSync(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1280,720',
    '--virtual-time-budget=15000', `--screenshot=${out}`, url,
  ], { stdio: 'inherit', timeout: 180000 });
  const size = statSync(out).size;
  console.log(`  ${out}: ${size} bytes`);
}
console.log('done');
