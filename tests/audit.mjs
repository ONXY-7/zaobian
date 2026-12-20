/** 响应式布局与空状态审计（可选开发工具）。需先运行本地服务与无头 Edge。 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CDP, getPageTarget, sleep } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.ZAOBJAN_URL || 'http://127.0.0.1:8787';
const PORT = Number(process.env.CDP_PORT || 9333);
const SHOTS = path.join(ROOT, 'screenshots');
let checks = 0;

function check(cond, msg) {
  if (!cond) throw new Error(`布局审计失败：${msg}`);
  checks += 1;
  console.log(`  ✓ ${msg}`);
}

const target = await getPageTarget(PORT, BASE);
const cdp = new CDP(target.webSocketDebuggerUrl);
await cdp.connect();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Log.enable');

const js = (expr) => cdp.evaluate(expr);
async function click(selector) {
  const ok = await js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到可点击元素：${selector}`);
  await sleep(220);
}
async function waitClosed() {
  await cdp.waitFor("document.querySelector('#overlay-root').className === 'overlay-root'", { timeout: 6000 });
  await sleep(150);
}
async function setPage(width, height, mobile = true) {
  await cdp.setViewport(width, height, { mobile });
  await sleep(280);
}
async function resetToOnboarding() {
  await cdp.setViewport(390, 844, { mobile: true });
  await cdp.navigate(`${BASE}/index.html`);
  await js("localStorage.removeItem('zaobian:data:v1'); location.hash = 'home'; location.reload();");
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.onboarding-panel')", { timeout: 10000 });
  await sleep(350);
}

try {
  console.log('【空白开始 + 空状态】');
  await resetToOnboarding();
  await click('[data-action="onboard-empty"]');
  await cdp.waitFor("!!document.querySelector('.hero-card--empty') && !!document.querySelector('.starter-card')");
  check((await js("JSON.parse(localStorage.getItem('zaobian:data:v1')).onboarded")) === true, '选择「从空白开始记录」后进入已引导的空厨房');
  check((await js("document.querySelectorAll('.stat-cell')[0].innerText")).includes('0'), '空厨房统计从 0 开始');
  await js("document.querySelector('#toast-root').innerHTML = ''");
  await cdp.screenshot(path.join(SHOTS, 'final-empty-home.png'));
  await cdp.reload();
  await cdp.waitFor("!!document.querySelector('.hero-card--empty')", { timeout: 8000 });
  check((await js("JSON.parse(localStorage.getItem('zaobian:data:v1')).pantry.length")) === 0, '空白选择刷新后保留，不会再次弹出欢迎页');

  console.log('【新用户示例 + 多宽度无横向溢出】');
  await resetToOnboarding();
  await click('[data-action="onboard-sample"]');
  await cdp.waitFor("!!document.querySelector('.hero-card:not(.hero-card--empty)')", { timeout: 8000 });
  await sleep(3300);

  const sizes = [[390, 844], [360, 800], [320, 700]];
  for (const [width, height] of sizes) {
    await setPage(width, height, true);
    for (const [tab, marker] of [['home', '.home-greeting'], ['pantry', '.pantry-chips'], ['recipes', '.recipe-filters'], ['ledger', '.ledger-filters']]) {
      await click(`[data-action="switch-tab"][data-tab="${tab}"]`);
      await cdp.waitFor(`!!document.querySelector('${marker}')`, { timeout: 4000 });
      const metrics = JSON.parse(await js("JSON.stringify({sw:document.documentElement.scrollWidth, iw:innerWidth, view:document.querySelector('.page').scrollWidth, viewClient:document.querySelector('.page').clientWidth})"));
      check(metrics.sw <= width + 1, `${width}px · ${tab} 页面无横向滚动（scrollWidth=${metrics.sw}）`);
    }

    // 食材表单
    await click('[data-action="switch-tab"][data-tab="pantry"]');
    await click('.page-head [data-action="open-pantry-form"]');
    await cdp.waitFor("!!document.querySelector('form[data-form=\"pantry\"]')");
    let sheet = JSON.parse(await js("(() => { const b=document.querySelector('.sheet-body'); return JSON.stringify({sw:b.scrollWidth,cw:b.clientWidth}); })()"));
    check(sheet.sw <= sheet.cw + 1, `${width}px · 食材表单无横向溢出`);
    if (width === 320) await cdp.screenshot(path.join(SHOTS, 'audit-320-pantry-form.png'));
    await click('[data-action="close-overlay"]');
    await waitClosed();

    // 菜谱表单
    await click('[data-action="switch-tab"][data-tab="recipes"]');
    await click('.page-head [data-action="open-recipe-form"]');
    await cdp.waitFor("!!document.querySelector('form[data-form=\"recipe\"]')");
    sheet = JSON.parse(await js("(() => { const b=document.querySelector('.sheet-body'); const f=document.querySelector('.form-block'); const rows=[...document.querySelectorAll('.ing-row')]; return JSON.stringify({sw:b.scrollWidth,cw:b.clientWidth,blockFits:rows.every(r=>r.getBoundingClientRect().right <= f.getBoundingClientRect().right + 1)}); })()"));
    check(sheet.sw <= sheet.cw + 1 && sheet.blockFits, `${width}px · 菜谱表单与食材行无横向溢出`);
    if (width === 320) await cdp.screenshot(path.join(SHOTS, 'audit-320-recipe-form.png'));
    await click('[data-action="close-overlay"]');
    await waitClosed();

    // 记账表单
    await click('[data-action="switch-tab"][data-tab="ledger"]');
    await click('.page-head [data-action="open-expense-form"]');
    await cdp.waitFor("!!document.querySelector('form[data-form=\"expense\"]')");
    await click('#expense-add-stock');
    sheet = JSON.parse(await js("(() => { const b=document.querySelector('.sheet-body'); return JSON.stringify({sw:b.scrollWidth,cw:b.clientWidth}); })()"));
    check(sheet.sw <= sheet.cw + 1, `${width}px · 记账表单（展开库存）无横向溢出`);
    if (width === 320) await cdp.screenshot(path.join(SHOTS, 'audit-320-expense-form.png'));
    await click('[data-action="close-overlay"]');
    await waitClosed();

    // 菜谱详情
    await click('[data-action="switch-tab"][data-tab="recipes"]');
    await click('.recipe-card');
    await cdp.waitFor("!!document.querySelector('.detail-panel')");
    const detail = JSON.parse(await js("(() => { const s=document.querySelector('.detail-scroll'); return JSON.stringify({sw:s.scrollWidth,cw:s.clientWidth}); })()"));
    check(detail.sw <= detail.cw + 1, `${width}px · 菜谱详情可滚动区域无横向溢出`);
    await click('#overlay-root [data-action="close-overlay"]');
    await waitClosed();

    // 导入页
    await click('.page-head [data-action="open-import"]');
    await cdp.waitFor("!!document.querySelector('.import-panel')");
    const imp = JSON.parse(await js("(() => { const s=document.querySelector('.full-scroll'); return JSON.stringify({sw:s.scrollWidth,cw:s.clientWidth}); })()"));
    check(imp.sw <= imp.cw + 1, `${width}px · AI 导入页无横向溢出`);
    if (width === 320) await cdp.screenshot(path.join(SHOTS, 'audit-320-import.png'));
    await click('#overlay-root [data-action="close-overlay"]');
    await waitClosed();

    // 设置面板
    await click('[data-action="switch-tab"][data-tab="home"]');
    await click('[data-action="open-settings"]');
    await cdp.waitFor("!!document.querySelector('.settings-panel')");
    const settings = JSON.parse(await js("(() => { const b=document.querySelector('.settings-panel .sheet-body'); return JSON.stringify({sw:b.scrollWidth,cw:b.clientWidth}); })()"));
    check(settings.sw <= settings.cw + 1, `${width}px · 设置面板无横向溢出`);
    await click('#overlay-root [data-action="close-overlay"]');
    await waitClosed();
  }

  console.log('【320px 欢迎页】');
  await cdp.setViewport(320, 700, { mobile: true });
  await js("localStorage.removeItem('zaobian:data:v1'); location.hash='home'; location.reload();");
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.onboarding-panel')", { timeout: 10000 });
  await sleep(300);
  const onboard = JSON.parse(await js("(() => { const p=document.querySelector('.onboarding-panel'); const inner=document.querySelector('.onboarding-inner'); return JSON.stringify({sw:p.scrollWidth,cw:p.clientWidth,sh:p.scrollHeight,ch:p.clientHeight,iw:inner.getBoundingClientRect().width}); })()"));
  check(onboard.sw <= onboard.cw + 1, '320px · 欢迎页无横向溢出，内容可纵向滚动');
  await cdp.screenshot(path.join(SHOTS, 'audit-320-onboarding.png'));

  console.log('【PC 宽屏品牌侧栏与浮层对齐】');
  await cdp.setViewport(1440, 960, { mobile: false });
  await js("localStorage.removeItem('zaobian:data:v1'); location.hash='home'; location.reload();");
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.onboarding-panel')", { timeout: 10000 });
  await click('[data-action="onboard-sample"]');
  await cdp.waitFor("!!document.querySelector('.hero-card:not(.hero-card--empty)')", { timeout: 7000 });
  await click('[data-action="open-import"]'); // 复用首页快捷入口
  await cdp.waitFor("!!document.querySelector('.import-panel')");
  const desktop = JSON.parse(await js(`(() => {
    const aside=document.querySelector('#desktop-aside'); const app=document.querySelector('#app'); const nav=document.querySelector('.bottom-nav'); const ov=document.querySelector('#overlay-root');
    const ar=aside.getBoundingClientRect(), pr=app.getBoundingClientRect(), nr=nav.getBoundingClientRect(), or=ov.getBoundingClientRect();
    return JSON.stringify({display:getComputedStyle(aside).display, asideRight:ar.right, appLeft:pr.left, appRight:pr.right, appHeight:pr.height, navLeft:nr.left, navRight:nr.right, overlayLeft:or.left, overlayRight:or.right, asideWidth:ar.width});
  })()`));
  check(desktop.display === 'block' && desktop.asideWidth > 350 && desktop.asideRight < desktop.appLeft - 30, '1440px · 显示左侧品牌介绍，且不与手机应用列重叠');
  check(Math.abs(desktop.navLeft - desktop.appLeft) <= 2 && Math.abs(desktop.navRight - desktop.appRight) <= 2, '1440px · 底部导航与应用列左/右对齐');
  check(Math.abs(desktop.overlayLeft - desktop.appLeft) <= 2 && Math.abs(desktop.overlayRight - desktop.appRight) <= 2, '1440px · 导入浮层与应用列对齐');
  await cdp.screenshot(path.join(SHOTS, 'final-desktop-import.png'));
  await click('#overlay-root [data-action="close-overlay"]');
  await waitClosed();
  await js("document.querySelector('#toast-root').innerHTML = ''");
  await cdp.screenshot(path.join(SHOTS, 'final-desktop-home.png'));

  check(cdp.exceptions.length === 0 && cdp.consoleErrors.length === 0, '布局审计全程无脚本异常或控制台错误');
  console.log(`\n布局审计通过：${checks} 项检查。`);
} catch (error) {
  console.error('\n布局审计失败：', error?.stack || error);
  console.error('exceptions', JSON.stringify(cdp.exceptions));
  console.error('consoleErrors', JSON.stringify(cdp.consoleErrors));
  process.exitCode = 1;
} finally {
  cdp.close();
}
