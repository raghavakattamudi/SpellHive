// Runs every browser test. Needs Playwright: npm install --no-save playwright && npx playwright install chromium
// Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
import * as h from './harness.mjs';

const suites = ['training', 'meanings', 'games'];
await h.start();
let failed = false;
for(const name of suites){
  const before = h.count();
  try{
    const mod = await import(`./${name}.test.mjs`);
    await mod.run(h);
    console.log(`✓ ${name}: ${h.count() - before} checks passed`);
  }catch(e){
    failed = true;
    console.error(`✗ ${name}: failed after ${h.count() - before} checks\n  ${e.message}`);
  }
}
await h.stop();
console.log(failed ? 'Some tests failed.' : `All ${h.count()} checks passed.`);
process.exit(failed ? 1 : 0);
