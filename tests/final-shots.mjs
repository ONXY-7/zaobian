/** 生成 README / 展示用干净截图（390×844，无 toast 干扰）。 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CDP, getPageTarget, sleep } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.ZAOBJAN_URL || 'http://127.0.0.1:8787';
const PORT = Number(process.env.CDP_PORT || 9333);
const SHOTS = path.join(ROOT, 'screenshots');

const target = await getPageTarget(PORT, BASE);
const cdp = new CDP(target.webSocketDebuggerUrl);
await cdp.connect();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Log.enable');
await cdp.setViewport(390, 844, { mobile: true });

const js = (expr) => cdp.evaluate(expr);
async function click(selector) {
  const ok = await js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到可点击元素：${selector}`);
  await sleep(280);
}
async function clickText(selector, text) {
  const ok = await js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((node) => node.innerText.includes(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到包含「${text}」的节点：${selector}`);
  await sleep(300);
}
async function shot(name) {
  await js("document.querySelector('#toast-root').innerHTML = ''");
  await cdp.screenshot(path.join(SHOTS, name));
  console.log('captured', name);
}
async function waitClosed() {
  await cdp.waitFor("document.querySelector('#overlay-root').className === 'overlay-root'", { timeout: 6000 });
  await sleep(180);
}

try {
  await cdp.navigate(`${BASE}/index.html`);
  await js("localStorage.removeItem('zaobian:data:v1'); location.hash = 'home'; location.reload();");
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.onboarding-panel')", { timeout: 10000 });
  await sleep(500);
  await shot('final-welcome.png');

  await click('[data-action="onboard-sample"]');
  await cdp.waitFor("!!document.querySelector('.hero-card:not(.hero-card--empty)')", { timeout: 8000 });
  await sleep(3300);
  await shot('final-home.png');

  await click('[data-action="switch-tab"][data-tab="pantry"]');
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 13");
  await shot('final-pantry.png');

  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 9");
  await shot('final-recipes.png');

  await clickText('.recipe-card', '青椒肉丝');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  await shot('final-detail-missing.png');
  await js("document.querySelector('.detail-scroll').scrollTop = 430");
  await sleep(250);
  await shot('final-detail-missing-ingredients.png');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitClosed();

  await clickText('.recipe-card', '番茄炒蛋');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  await js("document.querySelector('.detail-scroll').scrollTop = 720");
  await sleep(250);
  await shot('final-detail-steps.png');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitClosed();

  await click('[data-action="switch-tab"][data-tab="ledger"]');
  await cdp.waitFor("!!document.querySelector('.page-ledger')");
  await shot('final-ledger.png');

  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await click('.page-head [data-action="open-import"]');
  await cdp.waitFor("!!document.querySelector('.import-panel')");
  await click('[data-action="fill-import-example"]');
  await cdp.waitFor("document.querySelector('#import-text').value.includes('香菇滑鸡')");
  await click('[data-action="parse-import"]');
  await cdp.waitFor("!!document.querySelector('#import-feedback .import-preview')");
  await sleep(3300);
  await js("document.querySelector('.full-scroll').scrollTop = 500");
  await sleep(250);
  await shot('final-ai-import-preview.png');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitClosed();

  await click('[data-action="switch-tab"][data-tab="home"]');
  await click('[data-action="open-settings"]');
  await cdp.waitFor("!!document.querySelector('.settings-panel')");
  await shot('final-settings.png');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitClosed();

  if (cdp.exceptions.length || cdp.consoleErrors.length) {
    throw new Error(`页面有报错：${JSON.stringify({ exceptions: cdp.exceptions, console: cdp.consoleErrors })}`);
  }
  console.log('final screenshots done');
} catch (error) {
  console.error(error?.stack || error);
  console.error(JSON.stringify({ exceptions: cdp.exceptions, console: cdp.consoleErrors }));
  process.exitCode = 1;
} finally {
  cdp.close();
}
