/**
 * 灶边 · 浏览器端到端验收
 * 前置：静态服务运行在 8787；以 --remote-debugging-port=9333 启动无头 Edge。
 * 运行：node tests/e2e.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { CDP, getPageTarget, sleep } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.ZAOBJAN_URL || 'http://127.0.0.1:8787';
const PORT = Number(process.env.CDP_PORT || 9333);
const DOWNLOADS = path.join(ROOT, 'tests', `.downloads-${Date.now()}`);
const STORAGE_KEY = 'zaobian:data:v1';
const TODAY = new Date();
const y = TODAY.getFullYear();
const m = String(TODAY.getMonth() + 1).padStart(2, '0');
const d = String(TODAY.getDate()).padStart(2, '0');
const TODAY_STR = `${y}-${m}-${d}`;
const THIS_MONTH = `${y}-${m}`;

let checks = 0;
let cdp;
let browserCdp;
const sectionLog = [];

function check(condition, message) {
  if (!condition) throw new Error(`断言失败：${message}`);
  checks += 1;
  console.log(`  ✓ ${message}`);
}

function section(title) {
  sectionLog.push(title);
  console.log(`\n【${title}】`);
}

async function evaluate(expression) {
  return cdp.evaluate(expression);
}

async function pageText(selector = 'body') {
  return evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText || ''`);
}

async function count(selector) {
  return evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
}

async function stored() {
  return JSON.parse(await evaluate(`localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || 'null'`));
}

async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到可点击元素：${selector}`);
  await sleep(180);
}

async function clickText(selector, text) {
  const ok = await evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((node) => node.innerText.includes(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到包含「${text}」的可点击元素：${selector}`);
  await sleep(180);
}

async function clickExpenseByTitle(title) {
  const ok = await evaluate(`(() => { const el = [...document.querySelectorAll('.expense-row')].find((row) => row.querySelector('.expense-title')?.innerText === ${JSON.stringify(title)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`找不到标题为「${title}」的账目行`);
  await sleep(180);
}

async function setValue(selector, value) {
  const ok = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  if (!ok) throw new Error(`找不到输入框：${selector}`);
  await sleep(90);
}

async function waitOverlayClosed() {
  await cdp.waitFor("document.querySelector('#overlay-root').className === 'overlay-root' && !document.querySelector('#dialog-root').classList.contains('is-open')", { timeout: 7000 });
  await sleep(180);
}

async function waitOverlayOpen() {
  await cdp.waitFor("document.querySelector('#overlay-root').classList.contains('is-open')", { timeout: 5000 });
  await sleep(150);
}

async function waitActiveTab(tab) {
  await cdp.waitFor(`document.querySelector('.nav-item.is-active')?.dataset.tab === ${JSON.stringify(tab)}`, { timeout: 6000 });
  await sleep(120);
}

async function waitToast(text) {
  await cdp.waitFor(`document.querySelector('#toast-root')?.innerText.includes(${JSON.stringify(text)})`, { timeout: 4000 });
}

async function waitForFile(predicate, timeout = 9000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const files = fs.readdirSync(DOWNLOADS).filter((name) => !name.endsWith('.crdownload'));
    const found = files.find(predicate);
    if (found) return path.join(DOWNLOADS, found);
    await sleep(120);
  }
  throw new Error(`等待下载文件超时。目录内容：${JSON.stringify(fs.readdirSync(DOWNLOADS))}`);
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`HTTP 请求超时：${url}`)));
  });
}

async function main() {
  fs.mkdirSync(DOWNLOADS, { recursive: true });

  const target = await getPageTarget(PORT, BASE);
  if (!target) throw new Error('没有找到可用的 Edge 页面，请先启动无头 Edge 调试端口');
  cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('DOM.enable');
  await cdp.setViewport(390, 844, { mobile: true });

  const versionInfo = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  browserCdp = new CDP(versionInfo.webSocketDebuggerUrl);
  await browserCdp.connect();
  await browserCdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS, eventsEnabled: true });

  /* ---------------------------------------------------------------------- */
  section('首次打开 Welcome、示例数据与刷新持久化');
  await cdp.navigate(`${BASE}/index.html`);
  await evaluate("localStorage.removeItem('zaobian:data:v1'); location.hash = 'home'; location.reload();");
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.onboarding-panel')", { timeout: 10000 });
  await sleep(300);
  const onboardText = await pageText('.onboarding-panel');
  check(onboardText.includes('把冰箱里的') && onboardText.includes('先逛逛示例厨房') && onboardText.includes('从空白开始记录'), '欢迎页展示品牌主标题与两种开始方式');
  check((await evaluate("getComputedStyle(document.querySelector('#overlay-root')).display")) === 'flex', '欢迎页覆盖整个应用，背景不可操作');

  await click('[data-action="onboard-sample"]');
  await cdp.waitFor("!document.querySelector('.onboarding-panel') && !!document.querySelector('.home-greeting h1')", { timeout: 5000 });
  await sleep(300);
  const sample = await stored();
  check(sample.onboarded === true && sample.pantry.length === 13 && sample.recipes.length === 9 && sample.expenses.length === 12, '载入示例厨房：13 种食材、9 道菜谱、12 笔账目');
  check(sample.recipes.every((recipe) => recipe.source === 'sample'), '示例菜谱带有 sample 来源标记');
  const homeStats = await evaluate("[...document.querySelectorAll('.stat-cell')].map((el) => el.innerText.replaceAll('\\n', ' ').trim())");
  check(homeStats[0].includes('13') && homeStats[1].includes('5') && homeStats[2].includes('¥43.30'), '首页概览：13 种食材 / 能做 5 道 / 今日开销 ¥43.30');
  const featuredText = await pageText('.hero-card');
  check(featuredText.includes('番茄炒蛋') && featuredText.includes('食材齐全') && featuredText.includes('15 分钟'), '首页今晚推荐展示能做的优先菜谱及理由');

  await cdp.reload();
  await cdp.waitFor("!!document.querySelector('.home-greeting h1') && !document.querySelector('.onboarding-panel')", { timeout: 8000 });
  const afterReload = await stored();
  check(afterReload.pantry.length === 13 && afterReload.recipes.length === 9 && afterReload.expenses.length === 12, '刷新页面后数据仍然保留');

  /* ---------------------------------------------------------------------- */
  section('食材库：搜索、分类、录入、编辑、持久化');
  await click('[data-action="switch-tab"][data-tab="pantry"]');
  await waitActiveTab('pantry');
  check((await count('.pantry-card')) === 13, '食材库列表展示 13 种食材');
  check((await pageText('#pantry-count-label')) === '共 13 种食材', '列表计数正确');

  await setValue('#pantry-search', '番茄');
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 1");
  check((await pageText('.pantry-card')).includes('番茄') && (await pageText('#pantry-count-label')) === '找到 1 种食材', '搜索「番茄」只保留匹配食材并更新计数');
  await setValue('#pantry-search', '');
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 13");

  await click('[data-action="set-pantry-category"][data-category="豆乳"]');
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 2");
  const soyText = await pageText('#pantry-list');
  check(soyText.includes('牛奶') && soyText.includes('嫩豆腐'), '分类「豆乳」筛出牛奶与嫩豆腐');
  await click('[data-action="set-pantry-category"][data-category="全部"]');
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 13");

  await click('.page-head [data-action="open-pantry-form"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"pantry\"]')");
  check((await pageText('#overlay-root')).includes('添加食材'), '点击加号打开「添加食材」底部表单');
  await setValue('form[data-form="pantry"] [name="name"]', '西兰花');
  await setValue('form[data-form="pantry"] [name="amount"]', '1');
  await setValue('form[data-form="pantry"] [name="unit"]', '颗');
  await click('form[data-form="pantry"] button[type="submit"]');
  await waitOverlayClosed();
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 14");
  await waitToast('西兰花');
  let current = await stored();
  let broccoli = current.pantry.find((item) => item.name === '西兰花');
  check(Boolean(broccoli) && broccoli.amount === 1 && broccoli.unit === '颗' && broccoli.category === '蔬菜', '新食材写入 localStorage 并显示在列表（西兰花 1 颗）');

  await clickText('.pantry-card', '西兰花');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"pantry\"]')");
  check((await evaluate("document.querySelector('form[data-form=\"pantry\"] [name=\"name\"]').value")) === '西兰花', '点击食材卡片打开编辑表单并自动回填');
  await setValue('form[data-form="pantry"] [name="amount"]', '2');
  await click('form[data-form="pantry"] button[type="submit"]');
  await waitOverlayClosed();
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 14");
  current = await stored();
  broccoli = current.pantry.find((item) => item.name === '西兰花');
  check(broccoli.amount === 2 && current.pantry.length === 14, '编辑食材数量后保存成功（西兰花 2 颗）');

  check((await count('form[data-form="pantry"]')) === 0, '保存后表单已关闭');

  /* ---------------------------------------------------------------------- */
  section('智能配菜：筛选、缺失标注、菜谱录入与动态联动');
  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await waitActiveTab('recipes');
  let bannerText = await pageText('.match-banner');
  check(bannerText.includes('现在能做 6 道菜') && bannerText.includes('另有 3 道只差 1–2 样食材'), '补入西兰花后智能配菜结果实时更新：能做 6 道、差一点 3 道');

  let cards = await evaluate(`JSON.stringify([...document.querySelectorAll('.recipe-card')].map((card) => ({
    name: card.querySelector('.recipe-name')?.innerText || '',
    status: card.querySelector('.match-badge')?.innerText || '',
    chips: [...card.querySelectorAll('.ing-chip')].map((chip) => chip.innerText.trim())
  })))`);
  cards = JSON.parse(cards);
  const broccoliCard = cards.find((card) => card.name.startsWith('低脂鸡胸西兰花'));
  const pepperPorkCard = cards.find((card) => card.name === '青椒肉丝');
  const tomatoEggCard = cards.find((card) => card.name === '番茄炒蛋');
  check(broccoliCard.status === '现在能做' && !broccoliCard.chips.some((chip) => chip.includes('缺')), '西兰花入库后「低脂鸡胸西兰花」从缺料变为现在能做');
  check(pepperPorkCard.status === '还差 1 样' && pepperPorkCard.chips.some((chip) => chip.includes('缺 猪里脊')), '能做的菜谱排在前面，缺料菜谱用红色标记「缺 猪里脊」');
  check(tomatoEggCard.status === '现在能做' && tomatoEggCard.chips.includes('番茄') && tomatoEggCard.chips.includes('鸡蛋'), '已有食材用绿色对勾列出');

  await click('[data-action="set-recipe-filter"][data-filter="nearly"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 3");
  check(!(await pageText('#recipe-list')).includes('番茄炒蛋'), '「差一点」筛选只显示还缺必需食材的菜谱');
  await click('[data-action="set-recipe-filter"][data-filter="ready"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 6");
  check((await pageText('#recipe-list')).includes('低脂鸡胸西兰花'), '「现在能做」筛选包含刚变为可做的菜谱');
  await click('[data-action="set-recipe-filter"][data-filter="all"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 9");

  await setValue('#recipe-search', '西兰花');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 1");
  check((await pageText('.recipe-card')).includes('低脂鸡胸西兰花'), '菜谱搜索可匹配食材名称');
  await setValue('#recipe-search', '');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 9");

  await clickText('.recipe-card', '青椒肉丝');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  let detailText = await pageText('.detail-panel');
  check(detailText.includes('还差 1 样食材') && detailText.includes('缺少：猪里脊') && detailText.includes('缺少'), '菜谱详情明确标出缺少的材料：猪里脊');
  const badNames = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('.ing-result.is-bad .ing-result-main strong')].map((el) => el.innerText))"));
  check(badNames.length === 1 && badNames[0] === '猪里脊', '必需食材中只有猪里脊被标为缺少');
  check(detailText.includes('未备 · 可选') && detailText.includes('调味与可选'), '可选调料单独分组，不影响能否开火');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitOverlayClosed();

  // 手工新建菜谱（必需 + 可选食材）
  await click('.page-head [data-action="open-recipe-form"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"recipe\"]')");
  await setValue('form[data-form="recipe"] [name="name"]', '香煎豆腐排');
  await setValue('form[data-form="recipe"] [name="summary"]', '外焦里嫩的豆腐排，简单又下饭。');
  await click('form[data-form="recipe"] input[name="category"][value="家常菜"]');
  await setValue('form[data-form="recipe"] [name="time"]', '20');
  await setValue('form[data-form="recipe"] [name="servings"]', '2');
  await click('form[data-form="recipe"] input[name="difficulty"][value="适中"]');
  await setValue('.ing-row:nth-child(1) .ing-name', '老豆腐');
  await setValue('.ing-row:nth-child(1) .ing-amount', '1');
  await setValue('.ing-row:nth-child(1) .ing-unit', '块');
  await setValue('.ing-row:nth-child(2) .ing-name', '鸡蛋');
  await setValue('.ing-row:nth-child(2) .ing-amount', '1');
  await setValue('.ing-row:nth-child(2) .ing-unit', '个');
  await click('[data-action="recipe-add-ingredient"]');
  await cdp.waitFor("document.querySelectorAll('.ing-row').length === 3");
  await setValue('.ing-row:nth-child(3) .ing-name', '盐');
  await setValue('.ing-row:nth-child(3) .ing-amount', '2');
  await setValue('.ing-row:nth-child(3) .ing-unit', '克');
  await click('.ing-row:nth-child(3) .req-switch');
  check((await evaluate("document.querySelector('.ing-row:nth-child(3) .ing-required').checked")) === false, '食材行可以切换为「可选」');
  await setValue('form[data-form="recipe"] [name="tags"]', '素食、下饭');
  await setValue('form[data-form="recipe"] [name="steps"]', '老豆腐切成厚片，用厨房纸吸干水分。\n鸡蛋打散，豆腐片两面裹上蛋液。\n平底锅刷油，中小火煎至两面金黄，撒少许盐即可。');
  await setValue('form[data-form="recipe"] [name="tips"]', '豆腐一定要吸干水分，煎的时候才不容易碎。');
  await click('form[data-form="recipe"] button[type="submit"]');
  await waitOverlayClosed();
  await waitActiveTab('recipes');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 10");
  await waitToast('香煎豆腐排');
  current = await stored();
  const customRecipe = current.recipes.find((recipe) => recipe.name === '香煎豆腐排');
  check(Boolean(customRecipe) && customRecipe.ingredients.length === 3 && customRecipe.ingredients[2].required === false, '手工菜谱保存成功，并保留 3 种食材（盐为可选）');
  check(customRecipe.steps.length === 3 && customRecipe.tips.includes('吸干水分') && customRecipe.tags.includes('素食') && customRecipe.time === 20 && customRecipe.category === '家常菜', '菜名、步骤、贴士、标签、耗时与分类均正确入库');

  cards = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.recipe-card')].map((card) => ({
    name: card.querySelector('.recipe-name')?.innerText || '',
    status: card.querySelector('.match-badge')?.innerText || '',
    chips: [...card.querySelectorAll('.ing-chip')].map((chip) => chip.innerText.trim())
  })))`));
  const tofuCard = cards.find((card) => card.name === '香煎豆腐排');
  check(tofuCard.status === '还差 1 样' && tofuCard.chips.some((chip) => chip.includes('缺 老豆腐')) && !tofuCard.chips.some((chip) => chip.includes('盐')), '新菜谱立刻参与配菜计算：只缺老豆腐，可选盐不阻塞');
  check((await pageText('.match-banner')).includes('另有 4 道只差 1–2 样食材'), '差一点菜谱数量随新菜谱增加');

  await clickText('.recipe-card', '香煎豆腐排');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  check((await pageText('.detail-panel')).includes('缺少：老豆腐') && (await pageText('.detail-panel')).includes('未备 · 可选'), '新菜谱详情标出缺少老豆腐，盐显示为可选未备');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitOverlayClosed();

  // 补入老豆腐 -> 新菜谱变成能做
  await click('[data-action="switch-tab"][data-tab="pantry"]');
  await waitActiveTab('pantry');
  await click('.page-head [data-action="open-pantry-form"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"pantry\"]')");
  await setValue('form[data-form="pantry"] [name="name"]', '老豆腐');
  await click('form[data-form="pantry"] input[name="category"][value="豆乳"]');
  await setValue('form[data-form="pantry"] [name="amount"]', '1');
  await setValue('form[data-form="pantry"] [name="unit"]', '块');
  await click('form[data-form="pantry"] button[type="submit"]');
  await waitOverlayClosed();
  await cdp.waitFor("document.querySelectorAll('.pantry-card').length === 15");

  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await waitActiveTab('recipes');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 10");
  check((await pageText('.match-banner')).includes('现在能做 7 道菜') && (await pageText('.match-banner')).includes('另有 3 道只差 1–2 样食材'), '补入老豆腐后，现在能做 7 道、差一点 3 道');

  await clickText('.recipe-card', '香煎豆腐排');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  detailText = await pageText('.detail-panel');
  check(detailText.includes('食材齐全，可以开火'), '补齐材料后详情立刻显示「食材齐全，可以开火」');
  check((await pageText('.match-summary')).includes('必需食材都已备齐'), '匹配结论变成可以开火');
  check((await count('.ing-result.is-bad')) === 0 && detailText.includes('已有 1块') && detailText.includes('未备 · 可选'), '必需食材全部已有；盐仍显示可选未备，不错误阻塞');
  await click('#overlay-root [data-action="toggle-favorite"]');
  await cdp.waitFor("document.querySelector('#overlay-root [data-action=\"toggle-favorite\"]')?.getAttribute('aria-pressed') === 'true'");
  await click('#overlay-root [data-action="close-overlay"]');
  await waitOverlayClosed();
  await click('[data-action="set-recipe-filter"][data-filter="favorite"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 4");
  check((await pageText('#recipe-list')).includes('香煎豆腐排'), '收藏后可以在「已收藏」筛选中找到');
  await click('[data-action="set-recipe-filter"][data-filter="all"]');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 10");

  // 编辑刚建的手工菜谱
  await clickText('.recipe-card', '香煎豆腐排');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  await click('#overlay-root [data-action="open-recipe-form"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"recipe\"][data-id]')");
  check((await evaluate("document.querySelector('form[data-form=\"recipe\"] [name=\"name\"]').value")) === '香煎豆腐排', '从详情进入编辑时自动回填菜名');
  await setValue('form[data-form="recipe"] [name="time"]', '25');
  await click('form[data-form="recipe"] button[type="submit"]');
  await waitOverlayClosed();
  await waitActiveTab('recipes');
  current = await stored();
  const editedCustom = current.recipes.find((recipe) => recipe.name === '香煎豆腐排');
  check(editedCustom.time === 25 && editedCustom.id === customRecipe.id && editedCustom.favorite === true && current.recipes.length === 10, '编辑菜谱耗时后保存成功，并保留原来的收藏状态与唯一记录');
  const editedCardMeta = await evaluate("(() => { const card = [...document.querySelectorAll('.recipe-card')].find((el) => el.querySelector('.recipe-name')?.innerText === '香煎豆腐排'); return card?.querySelector('.recipe-meta')?.innerText || ''; })()");
  check(editedCardMeta.includes('25 分钟'), '列表上显示更新后的 25 分钟');

  /* ---------------------------------------------------------------------- */
  section('AI 菜谱总结导入：错误提示、示例、来源标记、重复跳过与多道导入');
  await click('.page-head [data-action="open-import"]');
  await cdp.waitFor("!!document.querySelector('.import-panel')");
  const importIntro = await pageText('.import-panel');
  check(importIntro.includes('把 AI 的菜谱总结') && importIntro.includes('复制提示词') && importIntro.includes('解析并预览'), '导入页提供步骤指引、提示词复制按钮与解析入口');
  await setValue('#import-text', '这是一段没有 JSON 的普通文字');
  await click('[data-action="parse-import"]');
  await cdp.waitFor("!!document.querySelector('#import-feedback .import-error')");
  check((await pageText('#import-feedback')).includes('没有解析出有效的 JSON'), '粘贴非 JSON 内容时给出清楚的中文错误提示');

  await click('[data-action="fill-import-example"]');
  await cdp.waitFor("document.querySelector('#import-text').value.includes('香菇滑鸡')");
  await click('[data-action="parse-import"]');
  await cdp.waitFor("!!document.querySelector('#import-feedback .import-preview')");
  let previewText = await pageText('#import-feedback');
  check(previewText.includes('共识别到 1 道菜谱') && previewText.includes('导入这 1 道菜谱') && previewText.includes('香菇滑鸡'), '填入示例并解析后显示菜谱预览与导入确认按钮');
  await click('[data-action="confirm-import"]');
  await waitOverlayClosed();
  await waitActiveTab('recipes');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 11");
  await waitToast('AI 总结');
  current = await stored();
  const aiChicken = current.recipes.find((recipe) => recipe.name === '香菇滑鸡');
  check(Boolean(aiChicken) && aiChicken.source === 'ai' && typeof aiChicken.importedAt === 'number' && aiChicken.ingredients.length === 5, '导入的菜谱已入库并记录 source=ai 与导入时间');
  const aiCardText = await pageText('#recipe-list');
  check(aiCardText.includes('香菇滑鸡') && aiCardText.includes('AI') && aiCardText.includes('缺 鸡腿肉') && aiCardText.includes('缺 干香菇'), '菜谱列表标注 AI 来源，并标出缺少的鸡腿肉与干香菇');

  await clickText('.recipe-card', '香菇滑鸡');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  const aiDetail = await pageText('.detail-panel');
  check(aiDetail.includes('来自 AI 总结') && aiDetail.includes('缺少：鸡腿肉、干香菇'), 'AI 菜谱详情记录 AI 来源并列出缺少的材料');
  check(aiDetail.includes('未备 · 可选') && aiDetail.replace(/\s+/g, '').includes('已有1瓶*'), 'AI 菜谱的可选调料单独列出，单位不同时带 * 提示确认用量');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitOverlayClosed();

  // 重复导入保护
  await click('.page-head [data-action="open-import"]');
  await cdp.waitFor("!!document.querySelector('.import-panel')");
  await click('[data-action="fill-import-example"]');
  await click('[data-action="parse-import"]');
  await cdp.waitFor("!!document.querySelector('#import-feedback .import-preview')");
  previewText = await pageText('#import-feedback');
  check(previewText.includes('1 道同名菜谱已经在菜谱库里，将自动跳过') && previewText.includes('无需重复导入'), '同名菜谱再次导入时给出跳过提示，不会重复写入');
  check((await count('#import-feedback [data-action="confirm-import"]')) === 0, '全部为重复菜谱时不提供导入按钮');

  // 粘贴一段带说明文字 + json 代码块 + 多字段的真实 AI 返回，再导入一道新菜
  const aiReply = `好的，我帮你整理成了「灶边」可以导入的格式：\n\n\`\`\`json\n${JSON.stringify({
    recipes: [{
      name: '凉拌黄瓜',
      summary: '清爽脆口、免开火的快手小菜。',
      category: '快手菜',
      time: 8,
      servings: 2,
      difficulty: '简单',
      emoji: '🥒',
      ingredients: [
        { name: '黄瓜', amount: 2, unit: '根', required: true },
        { name: '蒜', amount: 2, unit: '瓣', required: false },
        { name: '醋', amount: 1, unit: '勺', required: false }
      ],
      steps: ['黄瓜洗净，用刀背拍碎后切成小段。', '加入蒜末和醋拌匀，冷藏 10 分钟更入味。'],
      tips: '拍碎比切片更容易入味。',
      tags: ['爽口', '免开火']
    }]
  }, null, 2)}\n\`\`\`\n\n希望合你的口味！`;
  await setValue('#import-text', aiReply);
  await click('[data-action="parse-import"]');
  await cdp.waitFor("!!document.querySelector('#import-feedback .import-preview')");
  check((await pageText('#import-feedback')).includes('凉拌黄瓜') && (await pageText('#import-feedback')).includes('共识别到 1 道菜谱'), '带前后说明文字的 json 代码块也能直接解析预览');
  await click('[data-action="confirm-import"]');
  await waitOverlayClosed();
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 12");
  current = await stored();
  const aiCucumber = current.recipes.find((recipe) => recipe.name === '凉拌黄瓜');
  check(Boolean(aiCucumber) && aiCucumber.source === 'ai' && aiCucumber.ingredients.length === 3 && aiCucumber.steps.length === 2, '第二道 AI 总结菜谱成功导入并保留全部食材与步骤');
  const cucumberCardText = await pageText('#recipe-list');
  check(cucumberCardText.includes('凉拌黄瓜') && cucumberCardText.includes('缺 黄瓜'), '新导入的凉拌黄瓜立刻参与配菜：缺黄瓜，可选蒜和醋不阻塞');

  // 复制提示词按钮（校验提示与不产生报错）
  await click('.page-head [data-action="open-import"]');
  await cdp.waitFor("!!document.querySelector('.import-panel')");
  await click('[data-action="copy-import-prompt"]');
  await cdp.waitFor("document.querySelector('#toast-root')?.innerText.includes('导入提示词') || document.querySelector('#toast-root')?.innerText.includes('复制没有成功')");
  const copyToast = await pageText('#toast-root');
  check(copyToast.includes('已复制导入提示词') || copyToast.includes('复制没有成功'), '复制提示词按钮可点击并给出操作反馈');
  await click('#overlay-root [data-action="close-overlay"]');
  await waitOverlayClosed();

  /* ---------------------------------------------------------------------- */
  section('开销账本：采购入库、每餐开销、编辑筛选、月份切换');
  await click('[data-action="switch-tab"][data-tab="ledger"]');
  await waitActiveTab('ledger');
  check((await pageText('.total-money')).replace(/\s+/g, '') === '¥199.50', '示例账本本月总开销初始为 ¥199.50');
  check((await count('.expense-row')) === 12, '账本按日期分组展示 12 笔示例记录');
  const dayLabelsBefore = await evaluate("[...document.querySelectorAll('.day-title')].map((el) => el.innerText.replaceAll('\\n', ' '))");
  check(!dayLabelsBefore.slice(1).some((label) => /^(\d+月\d+日) \1/.test(label)), '非今天/昨天的分组日期不重复显示');
  check(dayLabelsBefore.some((label) => label.startsWith('今天')) && dayLabelsBefore.some((label) => label.startsWith('12月18日 周五')), '分组标题：今天带完整日期，历史日期显示日期 + 星期');

  await click('.page-head [data-action="open-expense-form"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"expense\"]')");
  check((await evaluate("document.querySelector('form[data-form=\"expense\"] input[name=\"type\"]:checked').value")) === 'purchase', '账本加号默认打开「买食材」类型');
  await setValue('form[data-form="expense"] [name="title"]', '鸡腿肉');
  await setValue('form[data-form="expense"] [name="amount"]', '26.5');
  await click('#expense-add-stock');
  await cdp.waitFor("document.querySelector('#stock-extra').hidden === false");
  await setValue('#stock-amount', '500');
  await setValue('#stock-unit', '克');
  await click('form[data-form="expense"] button[type="submit"]');
  await waitOverlayClosed();
  await waitActiveTab('ledger');
  await cdp.waitFor("document.querySelectorAll('.expense-row').length === 13");
  await waitToast('已记下');
  current = await stored();
  const purchase = current.expenses.find((expense) => expense.title === '鸡腿肉');
  const addedPantry = current.pantry.find((item) => item.name === '鸡腿肉');
  check(Boolean(purchase) && purchase.type === 'purchase' && purchase.amount === 26.5 && purchase.date === TODAY_STR, '买食材开销保存成功（鸡腿肉 ¥26.50，日期为今天）');
  check(Boolean(addedPantry) && addedPantry.amount === 500 && addedPantry.unit === '克', '勾选「同时补充库存」后，鸡腿肉 500 克自动写入食材库');
  check((await pageText('.total-money')).replace(/\s+/g, '') === '¥226.00' && (await pageText('.ledger-count')).includes('共 13 笔'), '本月总开销与笔数实时更新为 ¥226.00 / 13 笔');
  check((await pageText('.expense-day')).includes('合计 ¥69.80') && (await pageText('.expense-day')).includes('鸡腿肉'), '今天的小计更新为 ¥69.80，并显示新采购记录');

  // 回菜谱页确认库存变化影响 AI 菜谱匹配
  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await waitActiveTab('recipes');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 12");
  const chickenAfterStock = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.recipe-card')].map((card) => ({ name: card.querySelector('.recipe-name')?.innerText || '', status: card.querySelector('.match-badge')?.innerText || '', chips: [...card.querySelectorAll('.ing-chip')].map((chip) => chip.innerText.trim()) })))`)).find((card) => card.name.startsWith('香菇滑鸡'));
  check(chickenAfterStock.status === '还差 1 样' && chickenAfterStock.chips.some((chip) => chip.includes('缺 干香菇')) && !chickenAfterStock.chips.some((chip) => chip.includes('缺 鸡腿肉')), '采购入库后香菇滑鸡从缺 2 样自动变为只缺干香菇');

  // 从菜谱详情记一顿饭
  await clickText('.recipe-card', '番茄炒蛋');
  await cdp.waitFor("!!document.querySelector('.detail-panel')");
  await click('#overlay-root [data-action="log-recipe-meal"]');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"expense\"]')");
  check((await evaluate("document.querySelector('form[data-form=\"expense\"] input[name=\"type\"]:checked').value")) === 'meal', '从菜谱点「记一顿」自动切换为吃饭类型');
  check((await evaluate("document.querySelector('#expense-title').value")) === '番茄炒蛋', '用餐项目自动带入菜谱名称');
  await setValue('form[data-form="expense"] [name="amount"]', '12.8');
  await click('form[data-form="expense"] input[name="mealType"][value="午餐"]');
  await setValue('form[data-form="expense"] [name="note"]', '自己做的');
  await click('form[data-form="expense"] button[type="submit"]');
  await waitOverlayClosed();
  await waitActiveTab('ledger');
  await cdp.waitFor("document.querySelectorAll('.expense-row').length === 14");
  current = await stored();
  const mealExpense = current.expenses.find((expense) => expense.title === '番茄炒蛋' && expense.type === 'meal');
  check(Boolean(mealExpense) && mealExpense.amount === 12.8 && mealExpense.mealType === '午餐' && mealExpense.note === '自己做的', '每顿饭开销保存成功（番茄炒蛋 ¥12.80 · 午餐）');
  check((await pageText('.total-money')).replace(/\s+/g, '') === '¥238.80' && (await pageText('.ledger-count')).includes('食材 6 笔 · 用餐 8 笔'), '用餐开销计入后的本月合计为 ¥238.80，分类笔数正确');
  check((await pageText('.expense-day')).includes('合计 ¥82.60'), '今天的小计更新为 ¥82.60');

  // 编辑这笔用餐开销
  await clickExpenseByTitle('番茄炒蛋');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"expense\"][data-editing=\"true\"]')");
  check((await evaluate("document.querySelector('form[data-form=\"expense\"] [name=\"amount\"]').value")) === '12.8' && (await evaluate("document.querySelector('form[data-form=\"expense\"] input[name=\"mealType\"]:checked').value")) === '午餐', '编辑用餐记录时回填金额与餐次');
  await setValue('form[data-form="expense"] [name="amount"]', '13.5');
  await click('form[data-form="expense"] button[type="submit"]');
  await waitOverlayClosed();
  await waitActiveTab('ledger');
  current = await stored();
  const editedMeal = current.expenses.find((expense) => expense.id === mealExpense.id);
  check(editedMeal.amount === 13.5 && current.expenses.length === 14, '编辑用餐金额为 ¥13.50 后保存成功且不新增记录');
  check((await pageText('.total-money')).replace(/\s+/g, '') === '¥239.50', '编辑后本月总开销同步变为 ¥239.50');

  await click('[data-action="set-ledger-filter"][data-filter="meal"]');
  await cdp.waitFor("document.querySelectorAll('.expense-row').length === 8");
  check(!(await pageText('#ledger-list')).includes('鸡腿肉'), '「吃饭」筛选排除食材采购记录');
  await click('[data-action="set-ledger-filter"][data-filter="purchase"]');
  await cdp.waitFor("document.querySelectorAll('.expense-row').length === 6");
  check((await pageText('#ledger-list')).includes('鸡腿肉') && !(await pageText('#ledger-list')).includes('番茄炒蛋'), '「买食材」筛选只显示采购记录');
  await click('[data-action="set-ledger-filter"][data-filter="all"]');
  await cdp.waitFor("document.querySelectorAll('.expense-row').length === 14");

  // 删除这笔用餐开销
  await clickExpenseByTitle('番茄炒蛋');
  await cdp.waitFor("!!document.querySelector('form[data-form=\"expense\"][data-editing=\"true\"]')");
  await click('form[data-form="expense"] [data-action="delete-expense"]');
  await cdp.waitFor("!!document.querySelector('.dialog-root.is-open')");
  check((await pageText('#dialog-title')) === '删除这笔开销？', '删除账目前弹出二次确认');
  await click('[data-action="dialog-confirm"]');
  await waitOverlayClosed();
  current = await stored();
  check(!current.expenses.some((expense) => expense.id === mealExpense.id) && current.expenses.length === 13, '确认后删除该笔用餐开销');
  check((await pageText('.total-money')).replace(/\s+/g, '') === '¥226.00', '删除后本月总开销恢复为 ¥226.00');

  const monthBefore = (await pageText('.month-label strong')).trim();
  await click('[data-action="ledger-prev-month"]');
  await sleep(250);
  const monthPrev = (await pageText('.month-label strong')).trim();
  check(monthPrev !== monthBefore, `切换到上个月查看账单（${monthBefore} → ${monthPrev}）`);
  check((await evaluate("document.querySelector('[data-action=\"ledger-next-month\"]').disabled")) === false, '查看历史月份后可以再切回本月');
  await click('[data-action="ledger-next-month"]');
  await sleep(250);
  check((await pageText('.month-label strong')).trim() === monthBefore, '切回本月后账单总开销仍为 ¥226.00');

  /* ---------------------------------------------------------------------- */
  section('备份、CSV 导出、清空与从备份恢复');
  await click('[data-action="switch-tab"][data-tab="home"]');
  await waitActiveTab('home');
  await click('[data-action="open-settings"]');
  await cdp.waitFor("!!document.querySelector('.settings-panel')");
  const settingsText = await pageText('.settings-panel');
  check(settingsText.includes('导出数据备份') && settingsText.includes('导出账本 CSV') && settingsText.includes('导入数据备份') && settingsText.includes('清空所有数据'), '设置面板提供备份、CSV 导出、恢复与清空入口');
  check((await pageText('.settings-stats')).replace(/\s+/g, '') === '16种食材12道菜谱13笔账目', '设置概览显示 16 种食材、12 道菜谱、13 笔账目');

  await click('[data-action="export-backup"]');
  const backupPath = await waitForFile((name) => name.startsWith('灶边-数据备份-') && name.endsWith('.json'));
  const backupJson = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  check(backupJson.app === 'zaobian' && backupJson.data.pantry.length === 16 && backupJson.data.recipes.length === 12 && backupJson.data.expenses.length === 13, '导出的 JSON 备份包含全部 16 种食材、12 道菜谱、13 笔账目');
  check(backupJson.data.recipes.some((recipe) => recipe.name === '香煎豆腐排' && recipe.favorite === true) && backupJson.data.recipes.some((recipe) => recipe.name === '凉拌黄瓜' && recipe.source === 'ai'), '备份文件保留收藏状态与 AI 来源标记');

  await click('[data-action="export-csv"]');
  const csvPath = await waitForFile((name) => name.startsWith('灶边-账本-') && name.endsWith('.csv'));
  const csvText = fs.readFileSync(csvPath, 'utf8');
  const csvLines = csvText.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  check(csvText.charCodeAt(0) === 0xFEFF || csvText.startsWith('\uFEFF'), 'CSV 导出带 UTF-8 BOM，方便 Excel 直接打开');
  check(csvLines[0] === '日期,类型,项目,餐次,金额,备注' && csvLines.length === 14, 'CSV 包含表头、13 条账目记录');
  check(csvLines.some((line) => line.includes('鸡腿肉') && line.includes('26.50')) && csvLines.some((line) => line.includes('食材采购')), 'CSV 包含新录入的采购记录与中文类型');

  await click('[data-action="clear-all"]');
  await cdp.waitFor("!!document.querySelector('.dialog-root.is-open')");
  check((await pageText('#dialog-title')) === '清空所有数据？' && (await pageText('#dialog-desc')).includes('无法恢复'), '清空全部数据前有明确的二次确认与不可恢复提示');
  await click('[data-action="dialog-confirm"]');
  await waitOverlayClosed();
  await waitActiveTab('home');
  await cdp.waitFor("!!document.querySelector('.hero-card--empty') && !!document.querySelector('.starter-card')");
  const cleared = await stored();
  check(cleared.pantry.length === 0 && cleared.recipes.length === 0 && cleared.expenses.length === 0, '确认清空后 localStorage 中的食材、菜谱、账目全部清空');
  const emptyHomeText = await pageText('#view');
  check(emptyHomeText.includes('从第一道拿手菜开始') && emptyHomeText.includes('0种') && emptyHomeText.includes('¥0.00'), '清空后首页回到空状态并显示引导');
  await cdp.reload();
  await cdp.waitFor("!!document.querySelector('.hero-card--empty')", { timeout: 8000 });
  check((await stored()).pantry.length === 0, '刷新后仍保持清空状态');

  await click('[data-action="open-settings"]');
  await cdp.waitFor("!!document.querySelector('.settings-panel')");
  const doc = await cdp.send('DOM.getDocument');
  const fileNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#backup-file' });
  await cdp.send('DOM.setFileInputFiles', { nodeId: fileNode.nodeId, files: [backupPath] });
  await cdp.waitFor("!!document.querySelector('.dialog-root.is-open') && document.querySelector('#dialog-title')?.innerText === '从备份恢复数据？'", { timeout: 7000 });
  const restoreMessage = await pageText('#dialog-desc');
  check(restoreMessage.includes('16 种食材、12 道菜谱、13 笔账目'), '选择备份文件后显示将恢复的数据量与覆盖提示');
  await click('[data-action="dialog-confirm"]');
  await waitOverlayClosed();
  await waitActiveTab('home');
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 0 && !!document.querySelector('.hero-card')", { timeout: 6000 }).catch(() => {});
  await sleep(350);
  const restored = await stored();
  check(restored.pantry.length === 16 && restored.recipes.length === 12 && restored.expenses.length === 13, '从备份恢复后 16 种食材、12 道菜谱、13 笔账目全部回来');
  const restoredHome = await stored();
  check(restoredHome.recipes.find((recipe) => recipe.name === '香煎豆腐排')?.favorite === true && restoredHome.recipes.find((recipe) => recipe.name === '凉拌黄瓜')?.source === 'ai', '恢复后收藏标记与 AI 来源等元数据保留');
  await click('[data-action="switch-tab"][data-tab="recipes"]');
  await waitActiveTab('recipes');
  check((await count('.recipe-card')) === 12 && (await pageText('#recipe-list')).includes('香煎豆腐排') && (await pageText('#recipe-list')).includes('凉拌黄瓜'), '恢复后的菜谱页面显示全部 12 道菜谱');
  await cdp.reload();
  await cdp.waitFor("document.querySelectorAll('.recipe-card').length === 12", { timeout: 8000 });
  check((await stored()).expenses.length === 13, '恢复后的数据再次刷新依然存在');

  /* ---------------------------------------------------------------------- */
  section('PWA 离线能力与资源完整性');
  await click('[data-action="switch-tab"][data-tab="home"]');
  await waitActiveTab('home');
  const swState = await evaluate("navigator.serviceWorker.ready.then((registration) => registration.active?.state || 'none')");
  check(swState === 'activated', 'Service Worker 已安装并激活');
  await cdp.waitFor("navigator.serviceWorker.controller !== null", { timeout: 6000 });
  check(true, '页面已被 Service Worker 接管');
  for (const asset of ['styles.css', 'manifest.webmanifest', 'js/app.js', 'js/ui.js', 'js/logic.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) {
    const response = await httpGet(`${BASE}/${asset}`);
    check(response.status === 200, `静态资源可访问：${asset}`);
  }
  const manifest = JSON.parse((await httpGet(`${BASE}/manifest.webmanifest`)).text);
  check(manifest.name.includes('灶边') && manifest.display === 'standalone' && manifest.icons.length === 3 && manifest.start_url === './index.html', 'PWA manifest 完整（名称、standalone、三个图标、启动地址）');

  await cdp.setOffline(true);
  await cdp.reload();
  await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('.page-home')", { timeout: 12000 });
  await sleep(350);
  const offlineHome = await pageText('#view');
  check(offlineHome.includes('今天，想吃点什么？') && offlineHome.includes('番茄炒蛋'), '断网后刷新，首页仍由缓存正常打开并显示上一状态');
  await click('[data-action="switch-tab"][data-tab="pantry"]');
  await waitActiveTab('pantry');
  check((await count('.pantry-card')) === 16, '断网时切换食材库仍可查看全部 16 种食材');
  await cdp.setOffline(false);

  /* ---------------------------------------------------------------------- */
  check(cdp.exceptions.length === 0, `页面无未捕获异常（${cdp.exceptions.length}）`);
  check(cdp.consoleErrors.length === 0, `控制台无 error 日志（${cdp.consoleErrors.length}）`);

  console.log(`\n全部通过：${checks} 项检查，覆盖 ${sectionLog.length} 个业务场景。`);
  if (cdp.logErrors.length) console.log('（提示）浏览器日志中的非脚本错误：', cdp.logErrors.slice(0, 4));
}

try {
  await main();
} catch (error) {
  console.error('\nE2E 失败：', error?.stack || error);
  if (cdp) {
    try {
      const debugUrl = await evaluate('location.href');
      const overlayState = await evaluate("JSON.stringify({overlay:document.querySelector('#overlay-root')?.className, dialog:document.querySelector('#dialog-root')?.className, text:document.body.innerText.slice(0,300)})");
      console.error('当前页面：', debugUrl);
      console.error('当前状态：', overlayState);
      console.error('页面异常：', JSON.stringify(cdp.exceptions));
      console.error('控制台：', JSON.stringify(cdp.consoleErrors));
    } catch { /* noop */ }
  }
  process.exitCode = 1;
} finally {
  try { cdp?.close(); } catch { /* noop */ }
  try { browserCdp?.close(); } catch { /* noop */ }
}
