/** 灶边 · 纯渲染层：接收 data + ui，返回 HTML 字符串，不读写 DOM。 */

import { icon, brandMark } from './icons.js';
import * as L from './logic.js';

const esc = L.escapeHTML;
const fmtMoney = L.formatMoney;
const fmtQty = L.formatQty;

const CATEGORY_META = {
  '蔬菜': { emoji: '🥬', tone: 'veg' },
  '肉蛋': { emoji: '🥚', tone: 'protein' },
  '水产': { emoji: '🐟', tone: 'seafood' },
  '豆乳': { emoji: '🥛', tone: 'dairy' },
  '主食': { emoji: '🍚', tone: 'grain' },
  '调味': { emoji: '🧂', tone: 'season' },
  '水果': { emoji: '🍎', tone: 'fruit' },
  '其他': { emoji: '🧺', tone: 'other' }
};

const RECIPE_THEME = {
  '家常菜': 'tomato',
  '快手菜': 'gold',
  '汤羹': 'sage',
  '主食': 'clay',
  '轻食': 'green',
  '甜品': 'berry',
  '其他': 'slate'
};

const EMOJI_CHOICES = ['🍅', '🥘', '🍲', '🥗', '🍜', '🍳', '🥟', '🍚', '🍛', '🍝', '🍞', '🍰', '🍗', '🥔', '🥩', '🥦'];

// 食材库里的食材尽量用具体表情，而不是只用分类图标
const FOOD_EMOJI = [
  [/番茄|西红柿/, '🍅'],
  [/鸡蛋|鸭蛋|鹌鹑蛋|蛋$/, '🥚'],
  [/洋葱/, '🧅'],
  [/小葱|香葱|大葱|葱花|葱$/, '🌿'],
  [/土豆|马铃薯/, '🥔'],
  [/鸡胸|鸡腿|鸡肉|鸡翅/, '🍗'],
  [/牛腩|牛肉|牛排|肥牛/, '🥩'],
  [/猪里脊|猪肉|五花|排骨|肉末|肉丝/, '🥩'],
  [/青椒|辣椒|彩椒|柿子椒/, '🫑'],
  [/大米|米饭|米$/, '🍚'],
  [/牛奶|酸奶|奶酪|芝士/, '🥛'],
  [/吐司|面包/, '🍞'],
  [/生抽|老抽|酱油/, '🍶'],
  [/食用油|橄榄油|香油|麻油|花生油/, '🫗'],
  [/香油|盐|白糖|红糖|冰糖|淀粉|胡椒|鸡精|味精|调味/, '🧂'],
  [/嫩豆腐|豆腐|豆干|豆皮/, '🍲'],
  [/西兰花|花菜|菜花/, '🥦'],
  [/胡萝卜/, '🥕'],
  [/黄瓜/, '🥒'],
  [/茄子/, '🍆'],
  [/香菇|蘑菇|口蘑/, '🍄'],
  [/面条|挂面|意面/, '🍜'],
  [/大蒜|蒜头|蒜$/, '🧄'],
  [/玉米/, '🌽'],
  [/包菜|卷心菜|白菜|青菜|生菜|菠菜|油菜|菜心/, '🥬'],
  [/苹果/, '🍎'],
  [/香蕉/, '🍌'],
  [/橙子|橘子|橙$/, '🍊'],
  [/柠檬/, '🍋'],
  [/虾仁|大虾|鲜虾|虾$/, '🍤'],
  [/鱼/, '🐟']
];

const FORMAT_SNIPPET = JSON.stringify({
  recipes: [{
    name: '菜名',
    summary: '一句话介绍',
    category: '家常菜',
    time: 20,
    servings: 2,
    difficulty: '简单',
    emoji: '🍅',
    ingredients: [
      { name: '番茄', amount: 2, unit: '个', required: true },
      { name: '盐', amount: 2, unit: '克', required: false }
    ],
    steps: ['第一步的完整做法', '第二步的完整做法'],
    tips: '一句小贴士，可以为空',
    tags: ['下饭', '新手友好']
  }]
}, null, 2);

function catMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META['其他'];
}

function themeOf(recipe) {
  return RECIPE_THEME[recipe?.category] || 'slate';
}

function ingredientEmoji(name, category) {
  const text = String(name ?? '').trim();
  for (const [pattern, emoji] of FOOD_EMOJI) {
    if (pattern.test(text)) return emoji;
  }
  return catMeta(category).emoji;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function todayStr() {
  return L.toDateStr();
}

function monthOfToday() {
  return L.monthOf(todayStr());
}

function unitsDatalist() {
  return `<datalist id="units-list">${L.DEFAULT_UNITS.map((u) => `<option value="${esc(u)}"></option>`).join('')}</datalist>`;
}

function emptyArt(emoji, tone = 'green') {
  return `<div class="empty-art empty-art--${tone}"><span>${emoji}</span></div>`;
}

/* -------------------------------------------------------------------------- */
/* 底部导航 / 桌面侧栏                                                         */
/* -------------------------------------------------------------------------- */

export function renderBottomNav(activeTab = 'home') {
  const tabs = [
    { id: 'home', label: '首页', icon: 'home' },
    { id: 'pantry', label: '食材', icon: 'pantry' },
    { id: 'recipes', label: '菜谱', icon: 'book' },
    { id: 'ledger', label: '账本', icon: 'receipt' }
  ];
  return tabs.map((tab) => {
    const active = tab.id === activeTab;
    return `<button type="button" class="nav-item ${active ? 'is-active' : ''}" data-action="switch-tab" data-tab="${tab.id}" ${active ? 'aria-current="page"' : ''}>
      <span class="nav-icon">${icon(tab.icon, 21)}</span>
      <span class="nav-label">${tab.label}</span>
    </button>`;
  }).join('');
}

export function renderDesktopAside() {
  const features = [
    ['pantry', '食材库存', '数量、单位、到期日，一目了然。'],
    ['utensils', '智能配菜', '按现有食材筛选，缺什么就标什么。'],
    ['receipt', '餐饮账本', '买菜和用餐分开记，每一顿心里有数。'],
    ['sparkles', 'AI 总结导入', '把对话里的菜谱总结，一键变成私房菜谱。']
  ];
  return `<div class="aside-inner">
    <div class="aside-brand">
      <span class="aside-mark">${brandMark(48)}</span>
      <div><strong>灶边</strong><small>ZAOBIAN · 家庭餐桌小管家</small></div>
    </div>
    <p class="aside-kicker">好好吃饭，从了解自己的厨房开始。</p>
    <h2>把冰箱里的，<br>变成<span>今晚的。</span></h2>
    <p class="aside-lead">记食材、找菜谱、算清每一餐，<br>还能把 AI 总结的菜谱一键带进来。</p>
    <ul class="aside-features">
      ${features.map(([ic, title, text]) => `<li><span class="aside-feature-icon">${icon(ic, 19)}</span><div><strong>${title}</strong><p>${text}</p></div></li>`).join('')}
    </ul>
    <p class="aside-foot">${icon('leaf', 15)} 数据只保存在你的设备 · 可离线使用</p>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 首页                                                                        */
/* -------------------------------------------------------------------------- */

function renderHero(featured, data) {
  if (!featured) {
    const empty = !data.recipes.length;
    return `<section class="hero-card hero-card--empty">
      <span class="hero-glow"></span>
      <span class="hero-copy">
        <span class="hero-kicker">${icon('sparkles', 14)} 今晚推荐</span>
        <span class="hero-title">${empty ? '从第一道拿手菜开始' : '今晚，等一道好菜'}</span>
        <span class="hero-desc">记录常做的菜谱，灶边会按你的食材告诉你今天能做什么。</span>
        <button type="button" class="hero-cta hero-cta--btn" data-action="${empty ? 'open-recipe-form' : 'open-import'}">${empty ? '新建第一道菜谱' : '导入 AI 菜谱'} ${icon('arrow-right', 15)}</button>
      </span>
      <span class="hero-plate hero-plate--ghost"><span class="hero-emoji">🍳</span><span class="hero-plate-leaf">${icon('leaf', 16)}</span></span>
    </section>`;
  }

  const { recipe, ...match } = featured;
  const can = match.canMake;
  let statusLine = '点击查看做法';
  if (can) statusLine = `食材齐全 · ${recipe.time} 分钟 · ${fmtQty(recipe.servings)} 人份`;
  else if (match.missingCount) {
    const names = match.missing.slice(0, 2).map((item) => item.name).join('、');
    statusLine = `只差 ${match.missingCount} 样：${names}${match.missingCount > 2 ? '…' : ''}`;
  }

  return `<button type="button" class="hero-card" data-action="open-recipe" data-id="${esc(recipe.id)}" aria-label="今晚推荐：${esc(recipe.name)}，${can ? '现在能做' : `还差 ${match.missingCount} 样食材`}">
    <span class="hero-glow"></span>
    <span class="hero-copy">
      <span class="hero-kicker">${icon('sparkles', 14)} 今晚推荐</span>
      <span class="hero-title">${esc(recipe.name)}</span>
      <span class="hero-desc">${esc(recipe.summary || '照着步骤做，今晚就吃它。')}</span>
      <span class="hero-status ${can ? 'is-ready' : 'is-almost'}"><i></i>${esc(statusLine)}</span>
      <span class="hero-cta">${can ? '查看做法' : '看看还差什么'} ${icon('arrow-right', 15)}</span>
    </span>
    <span class="hero-plate theme-${themeOf(recipe)}"><span class="hero-emoji">${recipe.emoji || '🍲'}</span><span class="hero-plate-leaf">${icon('leaf', 16)}</span></span>
  </button>`;
}

function renderStarterCard() {
  const steps = [
    ['01', '记下冰箱里的食材', '名称、数量、到期日，慢慢补全就好。'],
    ['02', '收好常做的菜谱', '自己写，或者让 AI 总结后一键导入。'],
    ['03', '开火前看一眼', '能做、还差什么、花了多少钱，都清清楚楚。']
  ];
  return `<section class="starter-card">
    <div class="starter-head"><span class="starter-kicker">第一顿饭，从这里开始</span><h2>三步，搭起你的小厨房</h2></div>
    <ol class="starter-list">
      ${steps.map(([n, title, text]) => `<li><span class="starter-num">${n}</span><div><strong>${title}</strong><p>${text}</p></div></li>`).join('')}
    </ol>
  </section>`;
}

function renderHome(data) {
  const today = todayStr();
  const evaluated = L.evaluateAll(data.recipes, data.pantry);
  const ready = evaluated.filter((entry) => entry.canMake);
  const almost = evaluated.filter((entry) => !entry.canMake && entry.missingCount <= 2);
  const featured = ready[0] || almost[0] || evaluated[0] || null;
  const todayTotal = L.roundQty(data.expenses.filter((expense) => expense.date === today).reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0));
  const isEmpty = data.pantry.length + data.recipes.length + data.expenses.length === 0;

  const quickActions = [
    { action: 'open-expense-form', attr: 'data-type="meal"', icon: 'wallet', label: '记一笔', tone: 'orange' },
    { action: 'open-pantry-form', attr: '', icon: 'pantry', label: '加食材', tone: 'green' },
    { action: 'open-recipe-form', attr: '', icon: 'book', label: '新建菜谱', tone: 'gold' },
    { action: 'open-import', attr: '', icon: 'sparkles', label: '导入总结', tone: 'plum' }
  ];

  const expiring = data.pantry
    .map((item) => ({ item, info: L.expiryInfo(item.expiresAt, today) }))
    .filter(({ info }) => info && info.days !== null && info.days <= 3)
    .sort((a, b) => a.info.days - b.info.days);

  const recent = L.sortExpensesDesc(data.expenses).slice(0, 3);

  return `<div class="page page-home">
    <header class="home-head">
      <div class="brand-row">
        <div class="brand-lockup">${brandMark(38)}<div class="brand-word"><strong>灶边</strong><span>ZAOBIAN</span></div></div>
        <button type="button" class="icon-btn icon-btn--surface" data-action="open-settings" aria-label="打开设置">${icon('settings', 21)}</button>
      </div>
      <div class="home-greeting">
        <p class="eyebrow">${L.formatDateCN(today, { weekday: true })} · ${greeting()}</p>
        <h1>今天，想吃点什么？</h1>
      </div>
    </header>

    ${renderHero(featured, data)}

    <section class="stat-strip" aria-label="今日概览">
      <button type="button" class="stat-cell" data-action="switch-tab" data-tab="pantry">
        <span class="stat-label">食材库存</span>
        <span class="stat-value">${data.pantry.length}<small>种</small></span>
      </button>
      <button type="button" class="stat-cell" data-action="go-recipes-ready">
        <span class="stat-label">现在能做</span>
        <span class="stat-value">${ready.length}<small>道</small></span>
      </button>
      <button type="button" class="stat-cell" data-action="switch-tab" data-tab="ledger">
        <span class="stat-label">今日开销</span>
        <span class="stat-value stat-value--money">¥${fmtMoney(todayTotal)}</span>
      </button>
    </section>

    <section class="quick-section" aria-label="快捷操作">
      <div class="quick-grid">
        ${quickActions.map((item) => `<button type="button" class="quick-item" data-action="${item.action}" ${item.attr}>
          <span class="quick-icon quick-icon--${item.tone}">${icon(item.icon, 21)}</span>
          <span class="quick-label">${item.label}</span>
        </button>`).join('')}
      </div>
    </section>

    ${isEmpty ? renderStarterCard() : ''}

    ${expiring.length ? `<section class="home-section expiry-section">
      <div class="section-head">
        <div class="section-title"><h2>该优先吃掉</h2><p>这些食材快到期了</p></div>
        <button type="button" class="text-link" data-action="switch-tab" data-tab="pantry">全部食材 ${icon('arrow-right', 14)}</button>
      </div>
      <div class="expiry-scroll">
        ${expiring.map(({ item, info }, index) => {
          const meta = catMeta(item.category);
          const foodEmoji = ingredientEmoji(item.name, item.category);
          return `<button type="button" class="expiry-card ${info.days < 0 ? 'is-expired' : ''}" data-action="open-pantry-form" data-id="${esc(item.id)}" style="--i:${index}">
            <span class="expiry-icon cat-${meta.tone}">${foodEmoji}</span>
            <span class="expiry-copy"><strong>${esc(item.name)}</strong><small>${esc(L.stockTextFromLot(item))}</small></span>
            <span class="expiry-tag expiry-tag--${info.status}">${esc(info.text)}</span>
          </button>`;
        }).join('')}
      </div>
    </section>` : ''}

    ${recent.length ? `<section class="home-section recent-section">
      <div class="section-head">
        <div class="section-title"><h2>最近开销</h2><p>每一笔，都心里有数</p></div>
        <button type="button" class="text-link" data-action="switch-tab" data-tab="ledger">全部账目 ${icon('arrow-right', 14)}</button>
      </div>
      <div class="recent-list">${recent.map((expense, index) => expenseRow(expense, { compact: true, index })).join('')}</div>
    </section>` : ''}

    <footer class="home-footer">${icon('leaf', 15)}<span>好好吃饭，认真生活。</span></footer>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 食材库                                                                      */
/* -------------------------------------------------------------------------- */

function pantryUrgencyBucket(info) {
  if (!info) return 4;
  if (info.days < 0) return 0;
  if (info.days <= 1) return 1;
  if (info.days <= 3) return 2;
  return 3;
}

function comparePantry(a, b) {
  const ia = L.expiryInfo(a.expiresAt);
  const ib = L.expiryInfo(b.expiresAt);
  const ba = pantryUrgencyBucket(ia);
  const bb = pantryUrgencyBucket(ib);
  if (ba !== bb) return ba - bb;
  if (ba === 3 && ia && ib && ia.days !== ib.days) return ia.days - ib.days;
  const ca = L.PANTRY_CATEGORIES.indexOf(a.category);
  const cb = L.PANTRY_CATEGORIES.indexOf(b.category);
  if (ca !== cb) return ca - cb;
  return a.name.localeCompare(b.name, 'zh-CN');
}

function pantryFiltered(data, ui) {
  const query = String(ui.pantryQuery || '').trim().toLowerCase();
  return data.pantry
    .filter((item) => ui.pantryCategory === '全部' || item.category === ui.pantryCategory)
    .filter((item) => !query || `${item.name} ${item.category} ${item.unit || ''}`.toLowerCase().includes(query))
    .sort(comparePantry);
}

export function pantryCountLabel(data, ui) {
  const count = pantryFiltered(data, ui).length;
  return count === data.pantry.length ? `共 ${data.pantry.length} 种食材` : `找到 ${count} 种食材`;
}

function renderPantryCard(item, index) {
  const meta = catMeta(item.category);
  const info = L.expiryInfo(item.expiresAt);
  const urgent = info && (info.status === 'expired' || info.status === 'urgent' || info.status === 'soon');
  const qty = item.amount === null || item.amount === undefined
    ? '<strong class="qty-unknown">有存货</strong>'
    : `<strong>${esc(fmtQty(item.amount))}</strong>${item.unit ? `<small>${esc(item.unit)}</small>` : ''}`;
  const expiryPart = info ? ` · <em class="expiry-text expiry-${info.status}">${esc(info.text)}</em>` : '';
  return `<button type="button" class="pantry-card ${urgent ? 'is-urgent' : ''} ${info?.status === 'expired' ? 'is-expired' : ''}" data-action="open-pantry-form" data-id="${esc(item.id)}" style="--i:${index}">
    <span class="pantry-icon cat-${meta.tone}">${ingredientEmoji(item.name, item.category)}</span>
    <span class="pantry-info">
      <strong class="pantry-name">${esc(item.name)}</strong>
      <span class="pantry-sub">${esc(item.category)}${expiryPart}</span>
    </span>
    <span class="pantry-qty">${qty}</span>
    <span class="pantry-edit">${icon('chevron-right', 16)}</span>
  </button>`;
}

export function renderPantryList(data, ui) {
  if (!data.pantry.length) {
    return `<div class="empty-state">
      ${emptyArt('🧺', 'green')}
      <h3>食材库还是空的</h3>
      <p>把冰箱和橱柜里现有的食材记下来，<br>灶边才能帮你算清楚今天能做什么。</p>
      <button type="button" class="btn btn-primary" data-action="open-pantry-form">${icon('plus', 17)} 添加第一样食材</button>
    </div>`;
  }
  const list = pantryFiltered(data, ui);
  if (!list.length) {
    return `<div class="empty-state empty-state--small">
      ${emptyArt('🔎', 'gold')}
      <h3>没找到相关食材</h3>
      <p>换个关键词，或者看看其它分类。</p>
      <button type="button" class="btn btn-ghost" data-action="clear-pantry-filter">清除筛选</button>
    </div>`;
  }
  return `<div class="pantry-list">${list.map(renderPantryCard).join('')}</div>`;
}

function renderPantryPage(data, ui) {
  const counts = {};
  for (const item of data.pantry) counts[item.category] = (counts[item.category] || 0) + 1;
  const categories = ['全部', ...L.PANTRY_CATEGORIES];
  return `<div class="page page-pantry">
    <header class="page-head">
      <div>
        <p class="eyebrow">我的冰箱</p>
        <h1>食材库</h1>
        <p class="page-sub">手边有什么，记得告诉灶边。</p>
      </div>
      <button type="button" class="round-add" data-action="open-pantry-form" aria-label="添加食材">${icon('plus', 24)}</button>
    </header>

    ${data.pantry.length ? `
    <div class="search-box">
      ${icon('search', 18)}
      <input id="pantry-search" type="search" value="${esc(ui.pantryQuery || '')}" placeholder="搜食材名称或分类" autocomplete="off" aria-label="搜索食材">
    </div>
    <div class="chip-scroll pantry-chips" role="group" aria-label="按分类筛选食材">
      ${categories.map((category) => {
        const active = ui.pantryCategory === category;
        const count = category === '全部' ? data.pantry.length : (counts[category] || 0);
        return `<button type="button" class="filter-chip ${active ? 'is-active' : ''}" data-action="set-pantry-category" data-category="${esc(category)}" aria-pressed="${active}">${esc(category)}<span>${count}</span></button>`;
      }).join('')}
    </div>
    <div class="list-meta"><span id="pantry-count-label">${esc(pantryCountLabel(data, ui))}</span><span>按到期时间排序</span></div>
    <div id="pantry-list">${renderPantryList(data, ui)}</div>` : renderPantryList(data, ui)}
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 菜谱库                                                                      */
/* -------------------------------------------------------------------------- */

function stockResultLabel(result) {
  if (result.status === 'enough') {
    const prefix = result.availableText === '有存货' ? '' : '已有 ';
    return `${prefix}${result.availableText}${result.verify ? '*' : ''}`;
  }
  return '';
}

function renderRecipeCard(entry, index) {
  const { recipe, ...match } = entry;
  const missingFirst = [...match.requiredResults].sort((a, b) => Number(a.status !== 'enough') - Number(b.status !== 'enough'));
  const shown = missingFirst.slice(0, 5);
  const chips = shown.map((result) => {
    if (result.status === 'enough') {
      return `<span class="ing-chip is-have">${icon('check', 11)}<span>${esc(result.name)}</span></span>`;
    }
    if (result.status === 'short') {
      return `<span class="ing-chip is-missing">${icon('alert', 11)}<span>${esc(result.name)} 差${esc(fmtQty(result.shortage))}${esc(result.unit)}</span></span>`;
    }
    return `<span class="ing-chip is-missing">${icon('x', 11)}<span>缺 ${esc(result.name)}</span></span>`;
  }).join('');
  const more = missingFirst.length > 5 ? `<span class="ing-chip ing-chip--more">+${missingFirst.length - 5}</span>` : '';
  const statusLabel = match.canMake ? '现在能做' : `还差 ${match.missingCount} 样`;

  return `<article class="recipe-card" role="button" tabindex="0" data-action="open-recipe" data-id="${esc(recipe.id)}" aria-label="${esc(recipe.name)}，${statusLabel}" style="--i:${index}">
    <div class="recipe-cover theme-${themeOf(recipe)}">
      <span class="cover-orb"></span>
      <span class="recipe-emoji">${recipe.emoji || '🍲'}</span>
      ${recipe.favorite ? `<span class="fav-mark" aria-label="已收藏">${icon('heart', 12)}</span>` : ''}
    </div>
    <div class="recipe-body">
      <div class="recipe-top">
        <h3 class="recipe-name">${esc(recipe.name)}${recipe.source === 'ai' ? '<span class="ai-mark">AI</span>' : ''}</h3>
        <span class="match-badge ${match.canMake ? 'is-ready' : 'is-almost'}">${statusLabel}</span>
      </div>
      <p class="recipe-meta">${icon('clock', 13)} ${recipe.time} 分钟 <i>·</i> ${fmtQty(recipe.servings)} 人份 <i>·</i> ${esc(recipe.difficulty)}</p>
      <div class="ing-chip-row">${chips}${more}</div>
    </div>
  </article>`;
}

function recipeEmptyState(data, ui, filtered, evaluated) {
  if (!data.recipes.length) {
    return `<div class="empty-state">
      ${emptyArt('🍳', 'orange')}
      <h3>还没有菜谱</h3>
      <p>把常做的菜记下来，<br>或者让 AI 总结后一键导入。</p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" data-action="open-recipe-form">${icon('plus', 17)} 新建菜谱</button>
        <button type="button" class="btn btn-ghost" data-action="open-import">${icon('sparkles', 16)} 导入 AI 总结</button>
      </div>
    </div>`;
  }
  if (filtered.length) return '';

  if (String(ui.recipeQuery || '').trim()) {
    return `<div class="empty-state empty-state--small">${emptyArt('🔎', 'gold')}<h3>没找到相关菜谱</h3><p>换个菜名或食材试试。</p><button type="button" class="btn btn-ghost" data-action="clear-recipe-filters">清空搜索</button></div>`;
  }
  if (ui.recipeFilter === 'ready') {
    const hasNearly = evaluated.some((entry) => !entry.canMake && entry.missingCount <= 2);
    return `<div class="empty-state empty-state--small">${emptyArt('🧺', 'green')}<h3>暂时做不了整道菜</h3><p>去食材库补充几样，<br>或者看看只差一点的菜谱。</p><div class="empty-actions">${hasNearly ? `<button type="button" class="btn btn-ghost" data-action="set-recipe-filter" data-filter="nearly">看看还差一点的</button>` : ''}<button type="button" class="btn btn-primary" data-action="switch-tab" data-tab="pantry">去添加食材</button></div></div>`;
  }
  if (ui.recipeFilter === 'nearly') {
    return `<div class="empty-state empty-state--small">${emptyArt('✨', 'gold')}<h3>没有只差一点的菜谱</h3><p>要么现在就能做，要么还差得远一点。</p><button type="button" class="btn btn-ghost" data-action="set-recipe-filter" data-filter="all">查看全部菜谱</button></div>`;
  }
  if (ui.recipeFilter === 'favorite') {
    return `<div class="empty-state empty-state--small">${emptyArt('♡', 'berry')}<h3>还没有收藏的菜谱</h3><p>打开菜谱详情，点亮右上角的爱心，<br>它就会出现在这里。</p><button type="button" class="btn btn-ghost" data-action="set-recipe-filter" data-filter="all">去逛逛菜谱</button></div>`;
  }
  return '';
}

export function renderRecipeList(data, ui) {
  const evaluated = L.evaluateAll(data.recipes, data.pantry);
  const filtered = L.filterRecipeMatches(evaluated, ui.recipeFilter, ui.recipeQuery);
  if (!filtered.length) return recipeEmptyState(data, ui, filtered, evaluated);
  return `<div class="recipe-list">${filtered.map(renderRecipeCard).join('')}</div>`;
}

function renderRecipesPage(data, ui) {
  const evaluated = L.evaluateAll(data.recipes, data.pantry);
  const readyCount = evaluated.filter((entry) => entry.canMake).length;
  const almostCount = evaluated.filter((entry) => !entry.canMake && entry.missingCount <= 2).length;
  const favoriteCount = evaluated.filter((entry) => entry.recipe.favorite).length;
  const filters = [
    ['all', '全部', evaluated.length],
    ['ready', '现在能做', readyCount],
    ['nearly', '差一点', almostCount],
    ['favorite', '已收藏', favoriteCount]
  ];
  const hasRecipes = data.recipes.length > 0;

  return `<div class="page page-recipes">
    <header class="page-head">
      <div>
        <p class="eyebrow">今天做什么</p>
        <h1>菜谱库</h1>
        <p class="page-sub">用现有食材，决定今晚吃什么。</p>
      </div>
      <div class="head-actions">
        <button type="button" class="icon-btn icon-btn--surface" data-action="open-import" aria-label="导入 AI 菜谱总结">${icon('sparkles', 20)}</button>
        <button type="button" class="round-add" data-action="open-recipe-form" aria-label="新建菜谱">${icon('plus', 24)}</button>
      </div>
    </header>

    <section class="match-banner">
      <div class="match-banner__row">
        <span class="match-banner__icon">${icon('utensils', 23)}</span>
        <div class="match-banner__copy">
          <p class="match-banner__kicker">SMART MATCH · 智能配菜</p>
          <h2>现在能做 <em>${readyCount}</em> 道菜</h2>
          <p>${almostCount ? `另有 ${almostCount} 道只差 1–2 样食材` : (evaluated.length ? '食材齐备的菜都在这儿了' : '先记录食材和菜谱，灶边帮你算')}</p>
        </div>
      </div>
      <button type="button" class="match-banner__cta" data-action="open-import">${icon('sparkles', 15)}<span>把 AI 的菜谱总结导进来</span>${icon('arrow-right', 15)}</button>
    </section>

    ${hasRecipes ? `
    <div class="chip-scroll recipe-filters" role="group" aria-label="筛选菜谱">
      ${filters.map(([key, label, count]) => {
        const active = ui.recipeFilter === key;
        return `<button type="button" class="filter-chip ${active ? 'is-active' : ''}" data-action="set-recipe-filter" data-filter="${key}" aria-pressed="${active}">${label}<span>${count}</span></button>`;
      }).join('')}
    </div>
    <div class="search-box search-box--slim">
      ${icon('search', 17)}
      <input id="recipe-search" type="search" value="${esc(ui.recipeQuery || '')}" placeholder="搜菜名、食材或标签" autocomplete="off" aria-label="搜索菜谱">
    </div>` : ''}

    <div id="recipe-list">${renderRecipeList(data, ui)}</div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 账本                                                                        */
/* -------------------------------------------------------------------------- */

function expenseRow(expense, { compact = false, index = 0 } = {}) {
  const isPurchase = expense.type === 'purchase';
  const parts = compact
    ? [L.relativeDateCN(expense.date), isPurchase ? '买食材' : (expense.mealType || '用餐')]
    : [isPurchase ? '买食材' : (expense.mealType || '用餐'), expense.note];
  const sub = parts.filter(Boolean).join(' · ');
  return `<button type="button" class="expense-row" data-action="open-expense-form" data-id="${esc(expense.id)}" style="--i:${index}">
    <span class="expense-icon ${isPurchase ? 'is-purchase' : 'is-meal'}">${icon(isPurchase ? 'pantry' : 'utensils', 18)}</span>
    <span class="expense-copy"><strong class="expense-title">${esc(expense.title)}</strong><small class="expense-sub">${esc(sub)}</small></span>
    <span class="expense-amount">¥${fmtMoney(expense.amount)}</span>
  </button>`;
}

function renderLedgerList(monthExpenses, ui) {
  const filtered = L.sortExpensesDesc(monthExpenses.filter((expense) => ui.ledgerFilter === 'all' || expense.type === ui.ledgerFilter));
  if (!filtered.length) {
    if (ui.ledgerFilter !== 'all') {
      return `<div class="empty-state empty-state--small">${emptyArt('🧾', 'gold')}<h3>还没有这类记录</h3><p>换个筛选看看，或者记下新的一笔。</p><button type="button" class="btn btn-ghost" data-action="set-ledger-filter" data-filter="all">查看全部记录</button></div>`;
    }
    return `<div class="empty-state">
      ${emptyArt('🧾', 'gold')}
      <h3>这个月还没有记账</h3>
      <p>买食材、吃顿饭，随手记一笔，<br>月底就知道钱都花在哪儿了。</p>
      <button type="button" class="btn btn-primary" data-action="open-expense-form" data-type="meal">${icon('plus', 17)} 记下第一笔</button>
    </div>`;
  }
  const groups = L.groupExpensesByDate(filtered);
  return `<div class="expense-groups">
    ${groups.map((group, groupIndex) => {
      const relative = L.relativeDateCN(group.date);
      const isRelative = relative === '今天' || relative === '昨天';
      const mainDateLabel = isRelative ? relative : L.formatDateCN(group.date);
      const subDateLabel = isRelative ? L.formatDateCN(group.date, { weekday: true }) : L.weekdayCN(group.date);
      return `<section class="expense-day">
      <div class="day-head">
        <div class="day-title"><strong>${esc(mainDateLabel)}</strong><span>${esc(subDateLabel)}</span></div>
        <span class="day-total">合计 ¥${fmtMoney(group.total)}</span>
      </div>
      <div class="day-list">${group.items.map((expense, index) => expenseRow(expense, { index: groupIndex * 3 + index })).join('')}</div>
    </section>`;
    }).join('')}
  </div>`;
}

function renderLedgerPage(data, ui) {
  const today = todayStr();
  const currentMonth = L.monthOf(today);
  const month = ui.ledgerMonth || currentMonth;
  const monthExpenses = data.expenses.filter((expense) => L.monthOf(expense.date) === month);
  const summary = L.summarizeExpenses(monthExpenses);
  const purchasePct = summary.total > 0 ? Math.round((summary.purchase / summary.total) * 100) : 0;
  const days = L.lastNDays(7, today);
  const daily = L.dailyExpenseTotals(data.expenses, days);
  const maxDaily = Math.max(...daily.map((day) => day.total), 1);
  const sum7 = L.roundQty(daily.reduce((sum, day) => sum + day.total, 0));
  const filterDefs = [
    ['all', '全部', monthExpenses.length],
    ['purchase', '买食材', summary.purchaseCount],
    ['meal', '吃饭', summary.mealCount]
  ];
  const addType = ui.ledgerFilter === 'meal' ? 'meal' : 'purchase';

  return `<div class="page page-ledger">
    <header class="page-head">
      <div>
        <p class="eyebrow">餐饮账本</p>
        <h1>账本</h1>
        <p class="page-sub">买食材、吃顿饭，每一笔都算数。</p>
      </div>
      <button type="button" class="round-add" data-action="open-expense-form" data-type="${addType}" aria-label="记一笔">${icon('plus', 24)}</button>
    </header>

    <div class="month-bar">
      <button type="button" class="month-arrow" data-action="ledger-prev-month" aria-label="上个月">${icon('chevron-left', 19)}</button>
      <div class="month-label"><strong>${L.formatMonthTitle(month)}</strong><span>${month === currentMonth ? '本月账单' : '月度账单'}</span></div>
      <button type="button" class="month-arrow" data-action="ledger-next-month" aria-label="下个月" ${month >= currentMonth ? 'disabled' : ''}>${icon('chevron-right', 19)}</button>
    </div>

    <section class="ledger-card">
      <div class="ledger-top">
        <div class="ledger-total">
          <p class="ledger-caption">本月总开销</p>
          <div class="total-money"><span>¥</span>${fmtMoney(summary.total)}</div>
          <p class="ledger-count">共 ${summary.count} 笔 · 食材 ${summary.purchaseCount} 笔 · 用餐 ${summary.mealCount} 笔</p>
        </div>
        <div class="spend-ring ${summary.total > 0 ? '' : 'is-empty'}" style="--purchase:${purchasePct}%">
          <div class="spend-ring__inner"><strong>${summary.total > 0 ? `${purchasePct}%` : '—'}</strong><span>食材占比</span></div>
        </div>
      </div>

      <div class="split-cards">
        <div class="split-card">
          <span class="split-dot split-dot--purchase"></span>
          <div><span>食材采购</span><strong>¥${fmtMoney(summary.purchase)}</strong></div>
        </div>
        <div class="split-card">
          <span class="split-dot split-dot--meal"></span>
          <div><span>用餐开销</span><strong>¥${fmtMoney(summary.meal)}</strong></div>
        </div>
      </div>

      <div class="week-chart">
        <div class="week-chart__head"><span>近 7 天花费</span><strong>¥${fmtMoney(sum7)}</strong></div>
        <div class="week-bars" role="img" aria-label="近 7 天每日花费柱状图，共 ${sum7} 元">
          ${daily.map((day) => {
            const height = day.total > 0 ? Math.max(8, Math.round((day.total / maxDaily) * 46)) : 3;
            const isToday = day.date === today;
            return `<div class="week-bar ${isToday ? 'is-today' : ''} ${day.total > 0 ? '' : 'is-zero'}" title="${esc(L.formatDateCN(day.date))} · ¥${fmtMoney(day.total)}">
              <div class="week-bar__track"><i style="height:${height}px"></i></div>
              <span>${isToday ? '今' : L.weekdayCN(day.date).replace('周', '')}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>

    <div class="chip-scroll ledger-filters" role="group" aria-label="筛选账目">
      ${filterDefs.map(([key, label, count]) => {
        const active = ui.ledgerFilter === key;
        return `<button type="button" class="filter-chip ${active ? 'is-active' : ''}" data-action="set-ledger-filter" data-filter="${key}" aria-pressed="${active}">${label}<span>${count}</span></button>`;
      }).join('')}
    </div>

    <div id="ledger-list">${renderLedgerList(monthExpenses, ui)}</div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 欢迎页                                                                      */
/* -------------------------------------------------------------------------- */

function renderOnboarding() {
  const features = [
    ['pantry', '食材有数', '到期会提醒'],
    ['utensils', '智能配菜', '缺什么标什么'],
    ['receipt', '餐费账本', '每顿心里有数']
  ];
  return `<div class="onboarding-panel" role="dialog" aria-modal="true" aria-label="欢迎使用灶边" tabindex="-1">
    <div class="onboarding-inner">
      <div class="onboarding-top">
        <div class="brand-lockup">${brandMark(38)}<div class="brand-word"><strong>灶边</strong><span>ZAOBIAN</span></div></div>
        <span class="onboarding-tag">家庭餐桌小管家</span>
      </div>

      <div class="onboarding-art" aria-hidden="true">
        <span class="onboarding-blob onboarding-blob--one"></span>
        <span class="onboarding-blob onboarding-blob--two"></span>
        <span class="onboarding-ring"></span>
        <span class="onboarding-plate"><span>🍲</span></span>
        <span class="float-chip float-chip--left">${icon('leaf', 14)} 食材有数</span>
        <span class="float-chip float-chip--right">${icon('sparkles', 14)} 今晚有谱</span>
        <span class="deco-dot deco-dot--one"></span>
        <span class="deco-dot deco-dot--two"></span>
      </div>

      <div class="onboarding-copy">
        <p class="eyebrow">WELCOME TO ZAOBIAN</p>
        <h1>把冰箱里的，<br><em>变成今晚的。</em></h1>
        <p class="onboarding-lead">记食材、找菜谱、算清每一餐，<br>还能把 AI 的菜谱总结，一键收进菜单。</p>
      </div>

      <div class="onboarding-features">
        ${features.map(([ic, title, text]) => `<div class="onboarding-feature"><span class="onboarding-feature__icon">${icon(ic, 18)}</span><strong>${title}</strong><small>${text}</small></div>`).join('')}
      </div>

      <div class="onboarding-actions">
        <button type="button" class="btn btn-primary btn-lg btn-block" data-action="onboard-sample">先逛逛示例厨房 ${icon('arrow-right', 17)}</button>
        <button type="button" class="btn btn-ghost btn-block" data-action="onboard-empty">从空白开始记录</button>
      </div>
      <p class="onboarding-privacy">${icon('shield', 14)} 数据只保存在你的设备上 · 无需注册 · 可离线使用</p>
    </div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 表单通用                                                                    */
/* -------------------------------------------------------------------------- */

function radioChips(name, options, current, gridClass = '') {
  return `<div class="radio-chips ${gridClass}">
    ${options.map((opt) => `<label class="chip-radio"><input type="radio" name="${esc(name)}" value="${esc(opt.value)}" ${opt.value === current ? 'checked' : ''}><span>${opt.label}</span></label>`).join('')}
  </div>`;
}

function sheetHead(kicker, title, titleId = 'sheet-title') {
  return `<header class="sheet-head">
    <div><p class="eyebrow">${esc(kicker)}</p><h2 id="${titleId}">${esc(title)}</h2></div>
    <button type="button" class="icon-btn icon-btn--soft" data-action="close-overlay" aria-label="关闭">${icon('x', 20)}</button>
  </header>`;
}

function renderPantryForm(overlay, data) {
  const editing = overlay.id ? data.pantry.find((item) => item.id === overlay.id) : null;
  const item = editing || { name: '', amount: null, unit: '', category: '蔬菜', expiresAt: '' };
  const activeCategory = L.PANTRY_CATEGORIES.includes(item.category) ? item.category : '其他';
  const categoryOptions = L.PANTRY_CATEGORIES.map((category) => ({
    value: category,
    label: `${catMeta(category).emoji} ${category}`
  }));

  return `<div class="overlay-panel sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
    <form class="sheet-form" data-form="pantry" data-id="${editing ? esc(editing.id) : ''}" novalidate>
      ${sheetHead(editing ? 'EDIT INGREDIENT' : 'NEW INGREDIENT', editing ? '编辑食材' : '添加食材')}
      <div class="sheet-body">
        <label class="field">
          <span class="field-label">食材名称 <em>*</em></span>
          <input class="input" name="name" value="${esc(item.name)}" placeholder="比如：番茄、鸡蛋" maxlength="30" autocomplete="off" required>
        </label>

        <fieldset class="field">
          <legend class="field-label">分类</legend>
          ${radioChips('category', categoryOptions, activeCategory, 'radio-chips--4')}
        </fieldset>

        <div class="field-grid-two">
          <label class="field">
            <span class="field-label">数量 <small>留空 = 有存货</small></span>
            <input class="input" name="amount" type="number" inputmode="decimal" step="any" min="0.01" value="${item.amount ?? ''}" placeholder="例如 3">
          </label>
          <label class="field">
            <span class="field-label">单位</span>
            <input class="input" name="unit" list="units-list" value="${esc(item.unit || '')}" placeholder="个 / 克 / 盒" maxlength="10" autocomplete="off">
          </label>
        </div>

        <label class="field">
          <span class="field-label">到期日 <small>可选，用来提醒尽快吃完</small></span>
          <input class="input" name="expiresAt" type="date" value="${esc(item.expiresAt || '')}">
        </label>

        <p class="form-hint">${icon('info', 15)}<span>同名食材可以按不同批次、不同单位分别记录，匹配时会自动合并换算。</span></p>
        ${unitsDatalist()}
        <div class="form-error" data-form-error role="alert" hidden></div>
        ${editing ? `<button type="button" class="link-danger" data-action="delete-pantry" data-id="${esc(editing.id)}">${icon('trash', 15)} 移除这项食材</button>` : ''}
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-ghost" data-action="close-overlay">取消</button>
        <button type="submit" class="btn btn-primary">${editing ? '保存修改' : '添加食材'}</button>
      </footer>
    </form>
  </div>`;
}

export function ingredientRowHtml(ingredient = {}) {
  return `<div class="ing-row">
    <input class="input ing-name" value="${esc(ingredient.name || '')}" placeholder="食材" aria-label="食材名称" maxlength="20" autocomplete="off">
    <input class="input ing-amount" type="number" inputmode="decimal" step="any" min="0" value="${ingredient.amount ?? ''}" placeholder="用量" aria-label="食材用量">
    <input class="input ing-unit" list="units-list" value="${esc(ingredient.unit || '')}" placeholder="单位" aria-label="食材单位" maxlength="8" autocomplete="off">
    <label class="req-switch" title="点击切换必需 / 可选"><input type="checkbox" class="ing-required" ${ingredient.required !== false ? 'checked' : ''}><span class="req-text" data-on="必需" data-off="可选"></span></label>
    <button type="button" class="ing-del" data-action="recipe-remove-ingredient" aria-label="移除这行食材">${icon('x', 15)}</button>
  </div>`;
}

function renderRecipeForm(overlay, data) {
  const editing = overlay.id ? data.recipes.find((recipe) => recipe.id === overlay.id) : null;
  const blankRow = { name: '', amount: null, unit: '', required: true };
  const recipe = editing || {
    name: '', summary: '', category: '家常菜', time: 20, servings: 2, difficulty: '简单', emoji: '🍳',
    ingredients: [blankRow, blankRow], steps: [], tips: '', tags: []
  };
  const rows = recipe.ingredients && recipe.ingredients.length ? recipe.ingredients : [blankRow, blankRow];
  const emojiChoices = EMOJI_CHOICES.includes(recipe.emoji) ? EMOJI_CHOICES : [recipe.emoji || '🍳', ...EMOJI_CHOICES].slice(0, 16);
  const categoryOptions = L.RECIPE_CATEGORIES.map((category) => ({ value: category, label: esc(category) }));
  const difficultyOptions = L.DIFFICULTIES.map((difficulty) => ({ value: difficulty, label: esc(difficulty) }));

  return `<div class="overlay-panel sheet-panel sheet-panel--tall" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
    <form class="sheet-form" data-form="recipe" data-id="${editing ? esc(editing.id) : ''}" novalidate>
      ${sheetHead(editing ? 'EDIT RECIPE' : 'NEW RECIPE', editing ? '编辑菜谱' : '新建菜谱')}
      <div class="sheet-body">
        <section class="form-block">
          <label class="field">
            <span class="field-label">菜名 <em>*</em></span>
            <input class="input" name="name" value="${esc(recipe.name)}" placeholder="比如：番茄炒蛋" maxlength="40" autocomplete="off" required>
          </label>
          <label class="field">
            <span class="field-label">一句话介绍 <small>可选</small></span>
            <textarea class="input textarea" name="summary" rows="2" maxlength="240" placeholder="口味、特点，或者你家的做法...">${esc(recipe.summary || '')}</textarea>
          </label>
          <fieldset class="field">
            <legend class="field-label">分类</legend>
            ${radioChips('category', categoryOptions, recipe.category, 'radio-chips--4')}
          </fieldset>
          <div class="field-grid-two">
            <label class="field">
              <span class="field-label">耗时（分钟）</span>
              <input class="input" name="time" type="number" inputmode="numeric" min="1" max="999" value="${recipe.time}" required>
            </label>
            <label class="field">
              <span class="field-label">份量（人份）</span>
              <input class="input" name="servings" type="number" inputmode="decimal" min="0.5" max="20" step="0.5" value="${fmtQty(recipe.servings)}" required>
            </label>
          </div>
          <fieldset class="field">
            <legend class="field-label">难度</legend>
            ${radioChips('difficulty', difficultyOptions, recipe.difficulty, 'radio-chips--3')}
          </fieldset>
        </section>

        <section class="form-block">
          <div class="form-block-title"><span>食材清单 <em>*</em></span><small>调料可点「必需」切换为可选</small></div>
          <div class="ing-head" aria-hidden="true"><span>食材</span><span>用量</span><span>单位</span><span>属性</span><span></span></div>
          <div id="recipe-ingredients" class="ing-rows">${rows.map(ingredientRowHtml).join('')}</div>
          <button type="button" class="btn-dashed" data-action="recipe-add-ingredient">${icon('plus', 16)} 添加一种食材</button>
          ${unitsDatalist()}
        </section>

        <section class="form-block">
          <div class="form-block-title"><span>封面与标签</span><small>选一个最像这道菜的图标</small></div>
          <div class="emoji-grid" role="radiogroup" aria-label="封面图标">
            ${emojiChoices.map((emoji) => `<label class="emoji-radio"><input type="radio" name="emoji" value="${esc(emoji)}" ${emoji === recipe.emoji ? 'checked' : ''}><span>${emoji}</span></label>`).join('')}
          </div>
          <label class="field">
            <span class="field-label">标签 <small>用逗号或顿号分隔，最多 6 个</small></span>
            <input class="input" name="tags" value="${esc((recipe.tags || []).join('、'))}" placeholder="下饭、快手、新手友好" maxlength="80" autocomplete="off">
          </label>
        </section>

        <section class="form-block">
          <div class="form-block-title"><span>做法步骤 <em>*</em></span><small>每行写一步</small></div>
          <label class="field field--nolabel">
            <span class="sr-only">做法步骤</span>
            <textarea class="input textarea" name="steps" rows="6" placeholder="例如：&#10;番茄切块，鸡蛋打散&#10;热锅放油，炒熟鸡蛋后盛出&#10;...">${esc((recipe.steps || []).join('\n'))}</textarea>
          </label>
          <label class="field">
            <span class="field-label">小贴士 <small>可选</small></span>
            <textarea class="input textarea" name="tips" rows="2" maxlength="600" placeholder="火候、替代食材或保存方法...">${esc(recipe.tips || '')}</textarea>
          </label>
        </section>

        <div class="form-error" data-form-error role="alert" hidden></div>
        ${editing ? `<button type="button" class="link-danger" data-action="delete-recipe" data-id="${esc(editing.id)}">${icon('trash', 15)} 删除这道菜谱</button>` : ''}
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-ghost" data-action="close-overlay">取消</button>
        <button type="submit" class="btn btn-primary">${editing ? '保存修改' : '保存菜谱'}</button>
      </footer>
    </form>
  </div>`;
}

function renderExpenseForm(overlay, data) {
  const editing = overlay.id ? data.expenses.find((expense) => expense.id === overlay.id) : null;
  const editingMode = Boolean(editing);
  const type = editing?.type || (overlay.expenseType === 'meal' ? 'meal' : (overlay.expenseType === 'purchase' ? 'purchase' : 'purchase'));
  const initial = editing || {
    title: overlay.title || '',
    amount: '',
    date: todayStr(),
    mealType: overlay.mealType || '午餐',
    note: ''
  };
  const isMeal = type === 'meal';
  const typeOptions = [
    { value: 'purchase', label: `${icon('pantry', 16)} 买食材` },
    { value: 'meal', label: `${icon('utensils', 16)} 吃饭` }
  ];
  const mealOptions = L.MEAL_TYPES.map((mealType) => ({ value: mealType, label: esc(mealType) }));
  const mealSuggestions = data.recipes.map((recipe) => `<option value="${esc(recipe.name)}"></option>`).join('');

  const stockBox = !editingMode ? `<div class="expense-extra" data-for-type="purchase" ${isMeal ? 'hidden' : ''}>
    <div class="stock-box">
      <label class="switch-row">
        <span class="switch-copy"><strong>同时补充食材库存</strong><small>按上面的名称入库；买多种食材建议分开记</small></span>
        <input type="checkbox" name="addStock" id="expense-add-stock" class="switch-input">
        <span class="switch-ui" aria-hidden="true"></span>
      </label>
      <div class="stock-extra" id="stock-extra" hidden>
        <div class="field-grid-two">
          <label class="field">
            <span class="field-label">入库数量 <em>*</em></span>
            <input class="input" id="stock-amount" type="number" inputmode="decimal" step="any" min="0.01" placeholder="例如 500">
          </label>
          <label class="field">
            <span class="field-label">单位</span>
            <input class="input" id="stock-unit" list="units-list" placeholder="克 / 个" maxlength="10" autocomplete="off">
          </label>
        </div>
        <p class="form-hint">${icon('info', 14)}<span>同名同单位会累加数量；新食材会加入食材库，分类先记为「其他」。</span></p>
      </div>
    </div>
  </div>` : '';

  return `<div class="overlay-panel sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
    <form class="sheet-form" data-form="expense" data-id="${editing ? esc(editing.id) : ''}" data-editing="${editingMode}" novalidate>
      ${sheetHead(editingMode ? 'EDIT EXPENSE' : 'NEW EXPENSE', editingMode ? '编辑记录' : '记一笔')}
      <div class="sheet-body">
        ${radioChips('type', typeOptions, type, 'type-toggle')}

        <label class="field">
          <span class="field-label" id="expense-title-label">${isMeal ? '这顿吃了什么' : '买了什么食材'} <em>*</em></span>
          <input class="input" name="title" id="expense-title" value="${esc(initial.title || '')}" placeholder="${isMeal ? '比如：番茄炒蛋、公司午餐' : '比如：番茄、鸡蛋'}" list="meal-suggestions" maxlength="40" autocomplete="off" required>
          <datalist id="meal-suggestions">${mealSuggestions}</datalist>
        </label>

        <div class="field-grid-two">
          <label class="field">
            <span class="field-label">金额 <em>*</em></span>
            <div class="money-input"><span>¥</span><input class="input" name="amount" type="number" inputmode="decimal" step="0.01" min="0.01" value="${initial.amount ?? ''}" placeholder="0.00" required></div>
          </label>
          <label class="field">
            <span class="field-label">日期</span>
            <input class="input" name="date" type="date" value="${esc(initial.date || todayStr())}" required>
          </label>
        </div>

        <div class="expense-extra" data-for-type="meal" ${isMeal ? '' : 'hidden'}>
          <fieldset class="field">
            <legend class="field-label">哪一餐</legend>
            ${radioChips('mealType', mealOptions, initial.mealType || '午餐', 'radio-chips--4')}
          </fieldset>
        </div>

        ${stockBox}

        <label class="field">
          <span class="field-label">备注 <small>可选</small></span>
          <input class="input" name="note" value="${esc(initial.note || '')}" placeholder="在哪买的、和谁吃的，或者味道如何..." maxlength="120" autocomplete="off">
        </label>

        ${unitsDatalist()}
        <div class="form-error" data-form-error role="alert" hidden></div>
        ${editingMode ? `<button type="button" class="link-danger" data-action="delete-expense" data-id="${esc(editing.id)}">${icon('trash', 15)} 删除这笔记录</button>` : ''}
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-ghost" data-action="close-overlay">取消</button>
        <button type="submit" class="btn btn-primary">${editingMode ? '保存修改' : '保存这笔'}</button>
      </footer>
    </form>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 菜谱详情                                                                    */
/* -------------------------------------------------------------------------- */

function resultRow(result) {
  const required = result.required !== false;
  const needAmount = result.amount === null || result.amount === undefined ? '适量' : `${fmtQty(result.amount)}${result.unit || ''}`;
  let cls = 'is-ok';
  let state = '';

  if (result.status === 'enough') {
    cls = required ? 'is-ok' : 'is-optional is-ok';
    const prefix = result.availableText === '有存货' ? '' : '已有 ';
    state = `<span class="ing-state ing-state--ok">${icon('check', 13)} ${esc(prefix)}${esc(result.availableText)}${result.verify ? '<sup>*</sup>' : ''}</span>`;
  } else if (!required) {
    cls = 'is-optional';
    state = '<span class="ing-state ing-state--optional">未备 · 可选</span>';
  } else if (result.status === 'short') {
    cls = 'is-bad';
    state = `<span class="ing-state ing-state--bad">${icon('alert', 13)} ${esc(result.shortageText)}</span><small class="ing-have">现有 ${esc(result.availableText)}</small>`;
  } else {
    cls = 'is-bad';
    state = `<span class="ing-state ing-state--bad">${icon('x', 13)} 缺少</span>`;
  }

  return `<li class="ing-result ${cls}">
    <span class="ing-dot"></span>
    <span class="ing-result-main"><strong>${esc(result.name)}</strong><small>需 ${esc(needAmount)}${required ? '' : ' · 可选'}</small></span>
    <span class="ing-result-state">${state}</span>
  </li>`;
}

function renderRecipeDetail(recipe, data) {
  const match = L.evaluateRecipe(recipe, data.pantry);
  const can = match.canMake;
  const theme = themeOf(recipe);
  const importDate = recipe.importedAt ? L.formatDateCN(L.toDateStr(new Date(recipe.importedAt)), { year: true }) : '';
  const anyVerify = [...match.requiredResults, ...match.optionalResults].some((result) => result.verify);
  const missingNames = match.missing.map((item) => item.name).join('、');

  return `<div class="overlay-panel full-panel detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title" tabindex="-1">
    <div class="detail-scroll">
      <div class="detail-hero theme-${theme}">
        <span class="detail-hero__orb detail-hero__orb--one"></span>
        <span class="detail-hero__orb detail-hero__orb--two"></span>
        <div class="detail-topbar">
          <button type="button" class="glass-btn" data-action="close-overlay" aria-label="返回菜谱列表">${icon('chevron-left', 22)}</button>
          <button type="button" class="glass-btn heart-btn ${recipe.favorite ? 'is-fav' : ''}" data-action="toggle-favorite" data-id="${esc(recipe.id)}" aria-label="${recipe.favorite ? '取消收藏' : '收藏菜谱'}" aria-pressed="${recipe.favorite ? 'true' : 'false'}">${icon('heart', 21)}</button>
        </div>
        <div class="detail-hero__art"><span class="detail-plate"><span class="detail-emoji">${recipe.emoji || '🍲'}</span></span></div>
        <span class="detail-category">${esc(recipe.category)}</span>
      </div>

      <div class="detail-body">
        ${recipe.source === 'ai' ? `<div class="source-pill">${icon('sparkles', 14)}<span>来自 AI 总结${importDate ? ` · ${importDate} 导入` : '导入'}</span></div>` : ''}
        <h1 id="detail-title">${esc(recipe.name)}</h1>
        <div class="detail-meta">
          <span>${icon('clock', 15)} ${recipe.time} 分钟</span><i></i>
          <span>${icon('users', 15)} ${fmtQty(recipe.servings)} 人份</span><i></i>
          <span>${icon('flame', 15)} ${esc(recipe.difficulty)}</span>
        </div>
        ${recipe.summary ? `<p class="detail-summary">${esc(recipe.summary)}</p>` : ''}
        ${(recipe.tags || []).length ? `<div class="detail-tags">${recipe.tags.map((tag) => `<span>#${esc(tag)}</span>`).join('')}</div>` : ''}

        <div class="match-summary ${can ? 'is-ready' : 'is-almost'}">
          <span class="match-summary__icon">${icon(can ? 'check' : 'alert', 21)}</span>
          <div>
            <strong>${can ? '食材齐全，可以开火' : `还差 ${match.missingCount} 样食材`}</strong>
            <p>${can ? '必需食材都已备齐，可选调料按家里现有的来就好。' : `缺少：${esc(missingNames)}`}</p>
          </div>
        </div>

        <section class="detail-section">
          <div class="detail-section__head">
            <h2>所需食材</h2>
            <span class="detail-section__note ${can ? 'is-ready' : ''}">${can ? '必需食材已备齐' : `缺 ${match.missingCount} 样`}</span>
          </div>
          <ul class="ing-result-list">
            ${match.requiredResults.map(resultRow).join('')}
          </ul>
          ${match.optionalResults.length ? `<div class="ing-subhead"><span>调味与可选</span><small>不影响能否开火</small></div>
          <ul class="ing-result-list ing-result-list--optional">
            ${match.optionalResults.map(resultRow).join('')}
          </ul>` : ''}
          ${anyVerify ? `<p class="verify-note">* 单位不同或库存数量未知时，按「已有此食材」计入，请按实际情况确认用量。</p>` : ''}
        </section>

        <section class="detail-section">
          <div class="detail-section__head"><h2>做法</h2><span class="detail-section__note">${recipe.steps.length} 步</span></div>
          <ol class="steps-list">
            ${recipe.steps.map((step, index) => `<li><span class="step-index">${String(index + 1).padStart(2, '0')}</span><p>${esc(step)}</p></li>`).join('')}
          </ol>
        </section>

        ${recipe.tips ? `<section class="tips-card"><span class="tips-card__icon">${icon('leaf', 19)}</span><div><h2>小贴士</h2><p>${esc(recipe.tips)}</p></div></section>` : ''}
      </div>
    </div>
    <footer class="detail-footer">
      <button type="button" class="btn btn-ghost detail-edit" data-action="open-recipe-form" data-id="${esc(recipe.id)}">${icon('pencil', 17)} 编辑</button>
      <button type="button" class="btn btn-primary btn-grow" data-action="log-recipe-meal" data-id="${esc(recipe.id)}">${icon('utensils', 17)} 记一顿</button>
    </footer>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* AI 导入                                                                     */
/* -------------------------------------------------------------------------- */

export function renderImportFeedback(preview, error) {
  if (error) {
    return `<div class="import-error" role="alert"><span class="import-error__icon">${icon('alert', 19)}</span><div><strong>还差一点点</strong><p>${esc(error)}</p></div></div>`;
  }
  if (!preview) return '';
  const newRecipes = preview.recipes || [];
  const duplicateCount = preview.duplicateCount || 0;
  const total = preview.total ?? (newRecipes.length + duplicateCount);

  return `<section class="import-preview" aria-live="polite">
    <div class="import-preview__head">
      <div><p class="eyebrow">解析成功</p><h3>共识别到 ${total} 道菜谱</h3></div>
      <span class="ai-badge">${icon('sparkles', 13)} AI 总结</span>
    </div>
    ${duplicateCount ? `<p class="preview-note">${duplicateCount} 道同名菜谱已经在菜谱库里，将自动跳过。</p>` : ''}
    ${newRecipes.length ? `<div class="preview-list">
      ${newRecipes.map((recipe) => `<div class="preview-item">
        <span class="preview-emoji theme-${themeOf(recipe)}">${recipe.emoji || '🍲'}</span>
        <div><strong>${esc(recipe.name)}</strong><span>${esc(recipe.category)} · ${recipe.ingredients.length} 种食材 · ${recipe.steps.length} 步 · ${recipe.time} 分钟</span></div>
      </div>`).join('')}
    </div>
    <button type="button" class="btn btn-primary btn-block" data-action="confirm-import">${icon('check', 17)} 导入这 ${newRecipes.length} 道菜谱</button>` : `<div class="import-preview__empty">${icon('info', 16)} 这些菜谱都已经在菜谱库里了，无需重复导入。</div>`}
  </section>`;
}

function renderImportOverlay(ui) {
  return `<div class="overlay-panel full-panel import-panel" role="dialog" aria-modal="true" aria-labelledby="import-title" tabindex="-1">
    <header class="full-head">
      <button type="button" class="icon-btn icon-btn--soft" data-action="close-overlay" aria-label="关闭导入">${icon('chevron-left', 21)}</button>
      <h2 id="import-title">导入 AI 菜谱</h2>
      <span class="full-head-spacer"></span>
    </header>
    <div class="full-scroll import-scroll">
      <section class="import-hero">
        <span class="import-hero__badge">${icon('sparkles', 14)} AI 总结 · 一键入库</span>
        <h1>把 AI 的菜谱总结，<br>变成你的私房菜谱。</h1>
        <p>复制提示词发给 AI，再把返回的 JSON 粘贴到下面。一次可以导入多道菜。</p>
      </section>

      <div class="guide-card">
        <div class="guide-step">
          <span class="guide-num">1</span>
          <div class="guide-copy"><strong>复制导入提示词</strong><p>让 AI 按灶边格式整理菜谱。</p></div>
          <button type="button" class="btn btn-soft btn-small" data-action="copy-import-prompt">${icon('copy', 15)} 复制提示词</button>
        </div>
        <div class="guide-step">
          <span class="guide-num">2</span>
          <div class="guide-copy"><strong>把菜谱发给 AI 总结</strong><p>在 DeepSeek 等对话里粘贴提示词，再附上菜谱文字、链接或图片。</p></div>
        </div>
        <div class="guide-step">
          <span class="guide-num">3</span>
          <div class="guide-copy"><strong>粘贴 AI 返回的内容</strong><p>支持 json 代码块、纯 JSON，单道或多道菜谱都可以。</p></div>
        </div>
      </div>

      <section class="import-input-card">
        <div class="import-label-row">
          <label for="import-text">AI 返回的内容</label>
          <button type="button" class="text-link" data-action="fill-import-example">填入示例试试</button>
        </div>
        <textarea id="import-text" class="import-textarea" spellcheck="false" placeholder="在这里粘贴 AI 返回的 JSON...">${esc(ui.importText || '')}</textarea>
        <div class="import-file-row">
          <button type="button" class="btn btn-ghost btn-small" data-action="pick-import-file">${icon('file-text', 15)} 选择文件</button>
          <span>支持 .json / .txt，也可以直接粘贴</span>
          <input type="file" id="import-file" accept=".json,.txt,application/json,text/plain" hidden>
        </div>
        <button type="button" class="btn btn-primary btn-block" data-action="parse-import">${icon('sparkles', 17)} 解析并预览</button>
      </section>

      <div id="import-feedback">${renderImportFeedback(ui.importPreview, ui.importError)}</div>

      <details class="format-help">
        <summary>${icon('info', 15)} 导入格式说明</summary>
        <div class="format-help__body">
          <p>每道菜谱至少需要「菜名、食材清单、做法步骤」。可以是一道菜的对象、菜谱数组，或带 <code>recipes</code> 字段的对象。AI 提示词里已经写好了完整格式。</p>
          <pre>${esc(FORMAT_SNIPPET)}</pre>
        </div>
      </details>
      <p class="import-footnote">${icon('shield', 14)} 解析在本机完成，菜谱只会保存在你的设备上。</p>
    </div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 设置                                                                        */
/* -------------------------------------------------------------------------- */

function renderSettings(data) {
  const totalExpenses = data.expenses.length;
  return `<div class="overlay-panel sheet-panel sheet-panel--tall settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabindex="-1">
    ${sheetHead('SETTINGS', '设置', 'settings-title')}
    <div class="sheet-body settings-body">
      <section class="settings-brand">
        <span class="settings-logo">${brandMark(54)}</span>
        <div><h3>灶边</h3><p>把冰箱里的，变成今晚的。</p><span class="version-pill">v1.0.0 · 可离线使用</span></div>
      </section>

      <div class="settings-stats">
        <div><strong>${data.pantry.length}</strong><span>种食材</span></div>
        <div><strong>${data.recipes.length}</strong><span>道菜谱</span></div>
        <div><strong>${totalExpenses}</strong><span>笔账目</span></div>
      </div>

      <section class="setting-group">
        <h3>菜谱与数据</h3>
        <div class="setting-list">
          <button type="button" class="setting-row" data-action="open-import">
            <span class="setting-icon setting-icon--orange">${icon('sparkles', 18)}</span>
            <span class="setting-copy"><strong>导入 AI 菜谱总结</strong><small>粘贴 AI 生成的 JSON，解析后入库</small></span>
            ${icon('chevron-right', 17)}
          </button>
          <button type="button" class="setting-row" data-action="export-backup">
            <span class="setting-icon setting-icon--green">${icon('download', 18)}</span>
            <span class="setting-copy"><strong>导出数据备份</strong><small>食材、菜谱、账目全部打包为 JSON</small></span>
            ${icon('chevron-right', 17)}
          </button>
          <button type="button" class="setting-row" data-action="export-csv">
            <span class="setting-icon setting-icon--gold">${icon('file-text', 18)}</span>
            <span class="setting-copy"><strong>导出账本 CSV</strong><small>可以用 Excel、WPS 打开继续整理</small></span>
            ${icon('chevron-right', 17)}
          </button>
          <button type="button" class="setting-row" data-action="pick-backup">
            <span class="setting-icon setting-icon--neutral">${icon('upload', 18)}</span>
            <span class="setting-copy"><strong>导入数据备份</strong><small>从备份文件恢复，会覆盖当前全部数据</small></span>
            ${icon('chevron-right', 17)}
          </button>
        </div>
      </section>

      <div class="tip-banner">
        <span class="tip-banner__icon">${icon('shield', 20)}</span>
        <div><strong>数据只保存在这台设备</strong><p>无需注册，不上传云端。换手机或清理浏览器数据前，记得先导出备份。</p></div>
      </div>
      <div class="tip-banner">
        <span class="tip-banner__icon">${icon('download', 20)}</span>
        <div><strong>安装到手机主屏幕</strong><p>在浏览器菜单里选择「添加到主屏幕」，下次可以像 App 一样离线打开。</p></div>
      </div>

      <div class="settings-danger">
        <button type="button" data-action="load-sample">${icon('refresh', 16)} 重新载入示例数据</button>
        <button type="button" class="is-danger" data-action="clear-all">${icon('trash', 16)} 清空所有数据</button>
      </div>
      <p class="settings-foot">灶边 · 好好吃饭，认真生活。</p>
      <input type="file" id="backup-file" accept=".json,application/json" hidden>
    </div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 导出：页面与浮层                                                             */
/* -------------------------------------------------------------------------- */

export function isFullOverlay(type) {
  return type === 'detail' || type === 'import';
}

export function renderPage(data, ui) {
  switch (ui.tab) {
    case 'pantry': return renderPantryPage(data, ui);
    case 'recipes': return renderRecipesPage(data, ui);
    case 'ledger': return renderLedgerPage(data, ui);
    default: return renderHome(data);
  }
}

export function renderOverlay(data, ui) {
  if (!data.onboarded) return renderOnboarding();
  if (!ui.overlay) return '';
  const overlay = ui.overlay;
  switch (overlay.type) {
    case 'pantry': return renderPantryForm(overlay, data);
    case 'recipe': return renderRecipeForm(overlay, data);
    case 'expense': return renderExpenseForm(overlay, data);
    case 'import': return renderImportOverlay(ui);
    case 'settings': return renderSettings(data);
    case 'detail': {
      const recipe = data.recipes.find((item) => item.id === overlay.id);
      if (recipe) return renderRecipeDetail(recipe, data);
      return `<div class="overlay-panel full-panel" role="dialog" aria-modal="true" aria-label="菜谱不存在" tabindex="-1"><div class="empty-state"><h3>这道菜谱找不到了</h3><p>它可能已经被删除。</p><button type="button" class="btn btn-primary" data-action="close-overlay">返回菜谱库</button></div></div>`;
    }
    default: return '';
  }
}
