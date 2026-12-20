/**
 * 灶边 · 纯业务逻辑
 * 不依赖 DOM / localStorage，浏览器与 Node 测试共用。
 */

export const SCHEMA_VERSION = 1;

export const PANTRY_CATEGORIES = ['蔬菜', '肉蛋', '水产', '豆乳', '主食', '调味', '水果', '其他'];
export const RECIPE_CATEGORIES = ['家常菜', '快手菜', '汤羹', '主食', '轻食', '甜品', '其他'];
export const DIFFICULTIES = ['简单', '适中', '进阶'];
export const MEAL_TYPES = ['早餐', '午餐', '晚餐', '加餐'];

export const DEFAULT_UNITS = [
  '个', '只', '颗', '枚', '根', '条', '块', '片', '瓣', '棵', '把',
  '克', '千克', '斤', '两', '毫升', '升', '盒', '袋', '瓶', '罐', '包', '碗', '勺', '小勺', '份', '朵', '滴'
];

/* -------------------------------------------------------------------------- */
/* 基础工具                                                                    */
/* -------------------------------------------------------------------------- */

export function uid(prefix = 'id') {
  const random = globalThis.crypto?.randomUUID?.()
    ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`;
}

export function roundQty(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** digits;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function formatQty(value) {
  if (value === null || value === undefined || value === '') return '适量';
  const n = Number(value);
  if (!Number.isFinite(n)) return '适量';
  if (Number.isInteger(n)) return String(n);
  return String(roundQty(n, 2));
}

export function formatMoney(value) {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* -------------------------------------------------------------------------- */
/* 日期（全部按本地日历日处理，避免 UTC 跨天）                                  */
/* -------------------------------------------------------------------------- */

export function toDateStr(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addDays(dateStr, delta) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(delta || 0)));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function daysBetween(fromStr, toStr) {
  const a = Date.parse(`${fromStr}T00:00:00Z`);
  const b = Date.parse(`${toStr}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

export function daysUntil(dateStr, from = toDateStr()) {
  if (!isValidDateStr(dateStr)) return null;
  return daysBetween(from, dateStr);
}

export function shiftMonth(month, delta) {
  const [y, m] = String(month).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + Number(delta || 0), 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthOf(dateStr) {
  return String(dateStr || '').slice(0, 7);
}

export function formatMonthTitle(month) {
  const [y, m] = String(month).split('-').map(Number);
  return `${y}年${m}月`;
}

export function weekdayCN(dateStr) {
  const idx = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return `周${'日一二三四五六'[idx]}`;
}

export function formatDateCN(dateStr, { weekday = false, year = false } = {}) {
  if (!isValidDateStr(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${year ? `${y}年` : ''}${m}月${d}日${weekday ? ` ${weekdayCN(dateStr)}` : ''}`;
}

export function relativeDateCN(dateStr, today = toDateStr()) {
  if (!isValidDateStr(dateStr)) return '';
  const diff = daysBetween(today, dateStr);
  if (diff === 0) return '今天';
  if (diff === -1) return '昨天';
  if (diff === 1) return '明天';
  return formatDateCN(dateStr);
}

export function lastNDays(days = 7, end = toDateStr()) {
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) out.push(addDays(end, -i));
  return out;
}

export function expiryInfo(expiresAt, today = toDateStr()) {
  const days = daysUntil(expiresAt, today);
  if (days === null) return null;
  if (days < 0) return { days, status: 'expired', text: `已过期 ${Math.abs(days)} 天` };
  if (days === 0) return { days, status: 'urgent', text: '今天到期' };
  if (days === 1) return { days, status: 'urgent', text: '明天到期' };
  if (days <= 3) return { days, status: 'soon', text: `${days} 天后到期` };
  return { days, status: 'normal', text: `${formatDateCN(expiresAt)}到期` };
}

/* -------------------------------------------------------------------------- */
/* 食材名称、单位与数量换算                                                     */
/* -------------------------------------------------------------------------- */

const NAME_ALIASES = {
  '西红柿': '番茄',
  '圣女果': '小番茄',
  '马铃薯': '土豆',
  '洋芋': '土豆',
  '大蒜': '蒜',
  '蒜头': '蒜',
  '蒜籽': '蒜',
  '生姜': '姜',
  '青葱': '小葱',
  '香葱': '小葱',
  '葱': '小葱',
  '蛋': '鸡蛋',
  '土豆丝': '土豆'
};

export function normalizeIngredientName(name) {
  const cleaned = String(name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[\s·•・_\-]+/g, '');
  return NAME_ALIASES[cleaned] || cleaned;
}

const UNIT_ALIASES = {
  g: '克', gram: '克', grams: '克', '克': '克',
  kg: '千克', kilogram: '千克', kilograms: '千克', '公斤': '千克', '千克': '千克',
  '斤': '斤', '两': '两',
  ml: '毫升', milliliter: '毫升', milliliters: '毫升', '毫升': '毫升',
  l: '升', liter: '升', liters: '升', '升': '升'
};

export function normalizeUnit(unit) {
  const raw = String(unit ?? '').trim().toLowerCase().replace(/\s+/g, '');
  return UNIT_ALIASES[raw] || raw;
}

const MASS_TO_GRAM = { '克': 1, '千克': 1000, '斤': 500, '两': 50 };
const VOLUME_TO_ML = { '毫升': 1, '升': 1000 };

function unitDimension(unit) {
  const u = normalizeUnit(unit);
  if (!u) return null;
  if (MASS_TO_GRAM[u]) return { dim: 'mass', factor: MASS_TO_GRAM[u] };
  if (VOLUME_TO_ML[u]) return { dim: 'volume', factor: VOLUME_TO_ML[u] };
  return { dim: 'unit', key: u };
}

/** 把 fromUnit 的数量换算成 toUnit；无法换算时返回 null。 */
export function convertAmount(amount, fromUnit, toUnit) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  const from = unitDimension(fromUnit);
  const to = unitDimension(toUnit);
  if (!from || !to || from.dim !== to.dim) return null;
  if (from.dim === 'unit') return from.key === to.key ? n : null;
  return (n * from.factor) / to.factor;
}

/* -------------------------------------------------------------------------- */
/* 食材库存                                                                    */
/* -------------------------------------------------------------------------- */

export function emptyData(onboarded = true) {
  return { schemaVersion: SCHEMA_VERSION, onboarded, pantry: [], recipes: [], expenses: [] };
}

export function sanitizePantryItem(raw, { now = Date.now(), id } = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const name = String(source.name ?? '').trim().slice(0, 30);
  if (!name) throw new Error('食材名称不能为空');

  let amount = null;
  if (source.amount !== null && source.amount !== undefined && source.amount !== '') {
    const n = typeof source.amount === 'string' ? Number(source.amount.trim()) : Number(source.amount);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`「${name}」的数量需要是大于 0 的数字`);
    amount = roundQty(n);
  }

  const unit = String(source.unit ?? '').trim().slice(0, 10);
  const category = PANTRY_CATEGORIES.includes(source.category) ? source.category : '其他';
  const expiresAt = isValidDateStr(source.expiresAt) ? source.expiresAt : '';

  return {
    id: String(source.id || id || uid('ing')),
    name,
    amount,
    unit,
    category,
    expiresAt,
    createdAt: Number(source.createdAt) || now,
    updatedAt: now
  };
}

export function stockTextFromLot(item) {
  if (!item) return '';
  if (item.amount === null || item.amount === undefined) return '有存货';
  return `${formatQty(item.amount)}${item.unit || ''}`;
}

export function findStockLots(pantry, name) {
  const target = normalizeIngredientName(name);
  if (!target) return [];
  return (pantry || []).filter((item) => {
    if (!item || normalizeIngredientName(item.name) !== target) return false;
    return item.amount === null || item.amount === undefined || Number(item.amount) > 0;
  });
}

/**
 * 比较单个食材需求与库存。
 * 返回 status: enough | short | missing
 * - 单位可换算时严格比较数量；
 * - 单位无法换算但有库存时，按「已有此食材」通过，并打上 verify 标记，由用户确认用量；
 * - 数量留空表示「有存货」，不比较具体数字。
 */
export function matchNeedToPantry(need, pantry) {
  const base = {
    name: String(need?.name ?? '').trim(),
    amount: need?.amount === null || need?.amount === undefined || need?.amount === '' ? null : roundQty(need.amount),
    unit: String(need?.unit ?? '').trim(),
    required: need?.required !== false
  };
  const lots = findStockLots(pantry, base.name);
  if (!lots.length) {
    return { ...base, status: 'missing', availableText: '', verify: false, shortage: null, shortageText: '' };
  }

  const availableText = lots.map(stockTextFromLot).join(' + ');
  const needUnit = normalizeUnit(base.unit);
  if (base.amount === null || !Number.isFinite(Number(base.amount)) || Number(base.amount) <= 0 || !needUnit) {
    return { ...base, status: 'enough', availableText, verify: false, shortage: null, shortageText: '' };
  }

  let convertedTotal = 0;
  let hasComparable = false;
  let hasUncertain = false;
  for (const lot of lots) {
    if (lot.amount === null || lot.amount === undefined || !normalizeUnit(lot.unit)) {
      hasUncertain = true;
      continue;
    }
    const converted = convertAmount(lot.amount, lot.unit, needUnit);
    if (converted === null) {
      hasUncertain = true;
      continue;
    }
    hasComparable = true;
    convertedTotal += converted;
  }

  const requiredAmount = Number(base.amount);
  if (hasComparable && convertedTotal + 1e-9 >= requiredAmount) {
    return {
      ...base,
      status: 'enough',
      availableText,
      verify: hasUncertain,
      shortage: null,
      shortageText: ''
    };
  }

  if (hasUncertain) {
    return {
      ...base,
      status: 'enough',
      availableText,
      verify: true,
      shortage: null,
      shortageText: ''
    };
  }

  const haveAmount = roundQty(convertedTotal);
  const shortage = roundQty(requiredAmount - convertedTotal);
  const displayUnit = base.unit || needUnit;
  return {
    ...base,
    unit: displayUnit,
    status: 'short',
    availableText: `${formatQty(haveAmount)}${displayUnit}`,
    verify: false,
    shortage,
    shortageText: `还差 ${formatQty(shortage)}${displayUnit}`
  };
}

export function evaluateRecipe(recipe, pantry) {
  const ingredientResults = (recipe?.ingredients || []).map((ingredient) => {
    const result = matchNeedToPantry(ingredient, pantry);
    return { ...result, required: ingredient.required !== false };
  });
  const requiredResults = ingredientResults.filter((item) => item.required);
  const optionalResults = ingredientResults.filter((item) => !item.required);
  const missing = requiredResults.filter((item) => item.status !== 'enough');
  const totalRequired = requiredResults.length;
  const satisfied = totalRequired - missing.length;
  const percent = totalRequired > 0 ? Math.round((satisfied / totalRequired) * 100) : 100;
  return {
    recipeId: recipe?.id ?? '',
    requiredResults,
    optionalResults,
    missingCount: missing.length,
    missing,
    optionalMissing: optionalResults.filter((item) => item.status !== 'enough').length,
    canMake: missing.length === 0,
    percent
  };
}

export function sortEvaluated(list) {
  return [...list].sort((a, b) => {
    if (a.canMake !== b.canMake) return a.canMake ? -1 : 1;
    if (a.missingCount !== b.missingCount) return a.missingCount - b.missingCount;
    const favDiff = Number(Boolean(b.recipe.favorite)) - Number(Boolean(a.recipe.favorite));
    if (favDiff !== 0) return favDiff;
    if (a.canMake) {
      const ta = Number(a.recipe.time) || 999;
      const tb = Number(b.recipe.time) || 999;
      if (ta !== tb) return ta - tb;
    }
    return (Number(b.recipe.createdAt) || 0) - (Number(a.recipe.createdAt) || 0);
  });
}

/** 按现有食材评估全部菜谱：能做的排前面，其次按缺少数量、收藏、耗时排序。 */
export function evaluateAll(recipes, pantry) {
  const evaluated = (recipes || []).map((recipe) => ({
    recipe,
    ...evaluateRecipe(recipe, pantry)
  }));
  return sortEvaluated(evaluated);
}

export function filterRecipeMatches(list, filter = 'all', query = '') {
  const q = String(query || '').trim().toLowerCase();
  const needle = q.replace(/\s+/g, '');
  return list.filter((entry) => {
    if (filter === 'ready' && !entry.canMake) return false;
    if (filter === 'nearly' && (entry.canMake || entry.missingCount > 2)) return false;
    if (filter === 'favorite' && !entry.recipe.favorite) return false;
    if (!needle) return true;
    const { recipe } = entry;
    const haystack = [
      recipe.name,
      recipe.summary,
      ...(recipe.tags || []),
      ...(recipe.ingredients || []).map((item) => item.name)
    ].join(' ').toLowerCase().replace(/\s+/g, '');
    return haystack.includes(needle);
  });
}

/* -------------------------------------------------------------------------- */
/* 菜谱：规范化、导入解析                                                       */
/* -------------------------------------------------------------------------- */

const DEFAULT_EMOJI = {
  '家常菜': '🍳',
  '快手菜': '🥘',
  '汤羹': '🍲',
  '主食': '🍚',
  '轻食': '🥗',
  '甜品': '🍰',
  '其他': '🍽️'
};

const RECIPE_KEY_GROUPS = {
  name: ['name', 'title', 'dish', '菜名', '名称', '菜谱名'],
  summary: ['summary', 'description', 'desc', 'intro', '简介', '介绍', '描述', '简介总结'],
  category: ['category', 'type', '分类', '类型', '菜系'],
  time: ['time', 'minutes', 'cookTime', 'cook_time', '耗时', '时间', '烹饪时间', '用时'],
  servings: ['servings', 'serving', 'serves', '份量', '分量', '人数', '几人份'],
  difficulty: ['difficulty', 'level', '难度'],
  emoji: ['emoji', 'icon', '图标', '表情'],
  ingredients: ['ingredients', 'ingredient', '食材', '材料', '用料', '原料'],
  steps: ['steps', 'instructions', 'method', 'directions', '做法', '步骤', '烹饪步骤'],
  tips: ['tips', 'tip', 'notes', 'note', '小贴士', '贴士', '提示', '注意事项'],
  tags: ['tags', 'tag', 'keywords', '标签', '关键词']
};

function pickFirst(source, keys) {
  if (!source || typeof source !== 'object') return undefined;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function toBoolean(value, fallback = true) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    if (['false', '0', '否', '不', '可选', 'no', 'n'].includes(s)) return false;
    if (['true', '1', '是', '必需', '必须', '必选', 'yes', 'y'].includes(s)) return true;
  }
  return fallback;
}

function parsePositiveNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : fallback;
  const match = String(value).replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) return fallback;
  const n = Number(match[0]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function cleanUnit(value) {
  let s = String(value ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^(适量|少许|少量|若干|一些)$/.test(s)) return '';
  s = s.replace(/^\d+(?:\.\d+)?/, '');
  return s.slice(0, 10);
}

export function cleanStepText(step) {
  return String(step ?? '')
    .trim()
    .replace(/^(?:步骤\s*\d+|第[一二三四五六七八九十百\d]+步|\d{1,2})\s*[.、:：)）]\s*/u, '')
    .replace(/^[-•·]\s*/u, '')
    .trim();
}

function normalizeIngredient(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    let s = raw.trim();
    if (!s) return null;
    let amount = null;
    let unit = '';
    // "番茄 2个" / "盐 适量" / "牛奶：250ml"
    const withAmount = s.match(/^(.*?)[\s:：]*(\d+(?:\.\d+)?)\s*([^\d\s()（）]+)?$/u);
    if (withAmount && withAmount[1].trim()) {
      s = withAmount[1].trim().replace(/[\s:：]+$/u, '');
      amount = Number(withAmount[2]);
      unit = cleanUnit(withAmount[3] || '');
      if (!unit) {
        const tail = s.match(/^(.*?)(克|千克|公斤|斤|两|毫升|升|个|只|颗|枚|根|条|块|片|瓣|棵|把|盒|袋|瓶|罐|勺|小勺)$/u);
        if (tail) { s = tail[1].trim(); unit = tail[2]; }
      }
    } else {
      s = s.replace(/[\s:：]*(适量|少许|少量|若干|一些)$/u, '').trim();
    }
    if (!s) return null;
    return { name: s, amount, unit, required: true };
  }
  if (typeof raw !== 'object') return null;
  const name = String(pickFirst(raw, ['name', 'ingredient', '食材', '名称', '材料', '用料']) ?? '').trim();
  if (!name) return null;
  const rawAmount = pickFirst(raw, ['amount', 'quantity', 'qty', '用量', '数量', '份量']);
  const amount = parsePositiveNumber(rawAmount, null);
  const rawUnit = pickFirst(raw, ['unit', '单位', '计量单位']);
  const unit = cleanUnit(rawUnit || (typeof rawAmount === 'string' ? rawAmount.replace(/^[\d.\s]+/, '') : ''));
  const required = toBoolean(pickFirst(raw, ['required', 'essential', '必需', '必选', '是否必需']), true);
  return { name: name.slice(0, 30), amount: amount === null ? null : roundQty(amount), unit, required };
}

function normalizeTags(rawTags) {
  let arr = [];
  if (Array.isArray(rawTags)) arr = rawTags;
  else if (typeof rawTags === 'string') arr = rawTags.split(/[,，、#\s]+/);
  const out = [];
  for (const tag of arr) {
    const t = String(tag ?? '').trim().replace(/^#/, '').slice(0, 16);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 6) break;
  }
  return out;
}

function normalizeSteps(rawSteps) {
  let arr = [];
  if (Array.isArray(rawSteps)) arr = rawSteps;
  else if (typeof rawSteps === 'string') arr = rawSteps.split(/\r?\n/);
  const out = [];
  for (const step of arr) {
    let text = step;
    if (step && typeof step === 'object') {
      text = pickFirst(step, ['text', 'content', 'step', 'description', '内容', '步骤', '描述']) ?? '';
    }
    const cleaned = cleanStepText(text);
    if (cleaned) out.push(cleaned.slice(0, 500));
  }
  return out;
}

/**
 * 把手工录入 / AI 导入 / 备份恢复的菜谱统一成应用内部结构。
 * 缺少菜名、食材或步骤时抛出中文错误。
 */
export function normalizeRecipe(raw, options = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const now = Number(options.now) || Date.now();
  const name = String(options.name ?? pickFirst(source, RECIPE_KEY_GROUPS.name) ?? '').trim().slice(0, 40);
  if (!name) throw new Error('缺少菜名');

  const rawIngredients = options.ingredients ?? pickFirst(source, RECIPE_KEY_GROUPS.ingredients);
  let ingredientList = [];
  if (Array.isArray(rawIngredients)) ingredientList = rawIngredients;
  else if (typeof rawIngredients === 'string') ingredientList = rawIngredients.split(/[\n;；]+/);
  else if (rawIngredients && typeof rawIngredients === 'object') ingredientList = Object.entries(rawIngredients).map(([k, v]) => ({ name: k, amount: v }));
  const ingredients = ingredientList.map(normalizeIngredient).filter(Boolean);
  if (!ingredients.length) throw new Error(`「${name}」缺少食材清单`);

  const rawSteps = options.steps ?? pickFirst(source, RECIPE_KEY_GROUPS.steps);
  const steps = normalizeSteps(rawSteps);
  if (!steps.length) throw new Error(`「${name}」缺少做法步骤`);

  const rawCategory = String(options.category ?? pickFirst(source, RECIPE_KEY_GROUPS.category) ?? '').trim();
  const category = RECIPE_CATEGORIES.includes(rawCategory) ? rawCategory : '其他';

  const difficultyRaw = String(options.difficulty ?? pickFirst(source, RECIPE_KEY_GROUPS.difficulty) ?? '').trim();
  const difficultyMap = { '容易': '简单', '新手': '简单', '中等': '适中', '普通': '适中', '较难': '进阶', '困难': '进阶', '难': '进阶' };
  const difficulty = DIFFICULTIES.includes(difficultyRaw) ? difficultyRaw : (difficultyMap[difficultyRaw] || '简单');

  const time = Math.min(999, Math.max(1, Math.round(parsePositiveNumber(options.time ?? pickFirst(source, RECIPE_KEY_GROUPS.time), 20))));
  const servings = Math.min(20, Math.max(0.5, parsePositiveNumber(options.servings ?? pickFirst(source, RECIPE_KEY_GROUPS.servings), 2)));

  const rawEmoji = String(options.emoji ?? pickFirst(source, RECIPE_KEY_GROUPS.emoji) ?? '').trim();
  const emoji = rawEmoji && Array.from(rawEmoji).length <= 4 ? rawEmoji : DEFAULT_EMOJI[category];

  let rawTips = options.tips ?? pickFirst(source, RECIPE_KEY_GROUPS.tips) ?? '';
  if (Array.isArray(rawTips)) rawTips = rawTips.join('；');
  const tips = String(rawTips).trim().slice(0, 600);
  const summary = String(options.summary ?? pickFirst(source, RECIPE_KEY_GROUPS.summary) ?? '').trim().slice(0, 240);
  const tags = normalizeTags(options.tags ?? pickFirst(source, RECIPE_KEY_GROUPS.tags));

  const allowedSources = ['manual', 'ai', 'sample'];
  const resolvedSource = allowedSources.includes(options.source) ? options.source : (allowedSources.includes(source.source) ? source.source : 'manual');
  const resolvedImportedAt = options.importedAt ?? source.importedAt ?? (resolvedSource === 'ai' ? now : null);

  return {
    id: String(options.id || source.id || uid('recipe')),
    name,
    summary,
    category,
    time,
    servings,
    difficulty,
    emoji,
    ingredients,
    steps,
    tips,
    tags,
    favorite: options.favorite !== undefined ? Boolean(options.favorite) : Boolean(source.favorite),
    source: resolvedSource,
    importedAt: resolvedImportedAt,
    createdAt: Number(options.createdAt ?? source.createdAt) || now,
    updatedAt: now
  };
}

function collectJsonCandidates(text) {
  const candidates = [];
  const fenceRe = /```[ \t]*([a-zA-Z]*)[ \t]*\r?\n?([\s\S]*?)```/g;
  let match;
  while ((match = fenceRe.exec(text)) !== null) {
    const lang = String(match[1] || '').toLowerCase();
    const body = String(match[2] || '').trim();
    if (!body) continue;
    if (!lang || ['json', 'jsonc', 'javascript', 'js', 'txt', 'text'].includes(lang) || body.startsWith('{') || body.startsWith('[')) {
      candidates.push(body);
    }
  }
  candidates.push(text.trim());
  // 兼容「好的，这是总结：{...}」这类前后带说明文字的输出
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  const starts = [firstBrace, firstBracket].filter((i) => i >= 0).sort((a, b) => a - b);
  for (const start of starts.slice(0, 2)) {
    const close = start === firstBrace ? text.lastIndexOf('}') : text.lastIndexOf(']');
    if (close > start) candidates.push(text.slice(start, close + 1).trim());
  }
  const objEnd = text.lastIndexOf('}');
  const arrEnd = text.lastIndexOf(']');
  if (firstBracket >= 0 && arrEnd > firstBracket) candidates.push(text.slice(firstBracket, arrEnd + 1).trim());
  if (firstBrace >= 0 && objEnd > firstBrace) candidates.push(text.slice(firstBrace, objEnd + 1).trim());
  return [...new Set(candidates.filter(Boolean))];
}

function extractRecipeArray(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return null;
  const looksLikeRecipe = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value)
    && RECIPE_KEY_GROUPS.name.some((key) => value[key] !== undefined)
    && (RECIPE_KEY_GROUPS.ingredients.some((key) => value[key] !== undefined)
      || RECIPE_KEY_GROUPS.steps.some((key) => value[key] !== undefined)));
  const directKeys = ['recipes', 'recipe', 'items', 'dishes', '菜谱', '菜谱列表', '食谱'];
  for (const key of directKeys) {
    if (Array.isArray(parsed[key])) return parsed[key];
    if (looksLikeRecipe(parsed[key])) return [parsed[key]];
  }
  if (parsed.data) {
    if (Array.isArray(parsed.data)) return parsed.data;
    if (typeof parsed.data === 'object') {
      for (const key of directKeys) {
        if (Array.isArray(parsed.data[key])) return parsed.data[key];
        if (looksLikeRecipe(parsed.data[key])) return [parsed.data[key]];
      }
    }
  }
  return looksLikeRecipe(parsed) ? [parsed] : null;
}

/**
 * 解析 AI 菜谱总结。支持：```json 代码块、纯 JSON、单个菜谱、菜谱数组、{ recipes: [...] }。
 * 一次只要有任何一道菜谱不合法，就会抛出带定位信息的中文错误，避免导入半成品。
 */
export function parseRecipeImport(text, { now = Date.now() } = {}) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('请先粘贴 AI 返回的菜谱内容');
  }
  const cleanedInput = text.replace(/^\uFEFF/, '').trim();
  const candidates = collectJsonCandidates(cleanedInput);
  let parsed = null;
  let sawValidJson = false;
  let lastSyntaxMessage = '';

  for (const candidate of candidates) {
    const attempts = [candidate, candidate.replace(/,\s*([}\]])/g, '$1')];
    for (const attempt of attempts) {
      try {
        const value = JSON.parse(attempt);
        sawValidJson = true;
        if (extractRecipeArray(value)) {
          parsed = value;
          break;
        }
      } catch (error) {
        lastSyntaxMessage = error instanceof Error ? error.message : String(error);
      }
    }
    if (parsed) break;
  }

  if (!parsed) {
    if (sawValidJson) throw new Error('JSON 格式正确，但没有找到菜谱。请让 AI 用 {"recipes": [...]} 的格式返回。');
    throw new Error(`没有解析出有效的 JSON。请确认已完整复制 AI 返回的代码块。${lastSyntaxMessage ? `（${lastSyntaxMessage}）` : ''}`);
  }

  const rawList = extractRecipeArray(parsed);
  if (!rawList.length) throw new Error('AI 返回的菜谱列表是空的');

  const recipes = rawList.map((raw, index) => {
    try {
      return normalizeRecipe(raw, { now, source: 'ai', importedAt: now, id: uid('recipe') });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`第 ${index + 1} 道菜谱：${message}`);
    }
  });

  return { recipes, count: recipes.length };
}

/* -------------------------------------------------------------------------- */
/* 开销账本                                                                    */
/* -------------------------------------------------------------------------- */

export function sanitizeExpense(raw, { now = Date.now() } = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const type = source.type === 'meal' ? 'meal' : 'purchase';
  const title = String(source.title ?? '').trim().slice(0, 40);
  if (!title) throw new Error(type === 'meal' ? '请填写这顿饭吃了什么' : '请填写买了什么食材');
  const n = typeof source.amount === 'string' ? Number(source.amount.trim()) : Number(source.amount);
  if (!Number.isFinite(n) || n <= 0) throw new Error('金额需要是大于 0 的数字');
  if (n > 9999999) throw new Error('金额过大，请检查后再保存');
  const date = isValidDateStr(source.date) ? source.date : toDateStr();
  const mealType = type === 'meal' && MEAL_TYPES.includes(source.mealType) ? source.mealType : (type === 'meal' ? '午餐' : '');
  return {
    id: String(source.id || uid('expense')),
    type,
    title,
    amount: Math.round(n * 100) / 100,
    date,
    mealType,
    note: String(source.note ?? '').trim().slice(0, 120),
    createdAt: Number(source.createdAt) || now,
    updatedAt: now
  };
}

/** 由一笔「买食材」开销补充库存：同名同单位且数量已知时累加，否则作为新批次加入。 */
export function addStockFromPurchase(pantry, { name, amount, unit = '', category = '其他', now = Date.now(), id } = {}) {
  const cleanName = String(name ?? '').trim().slice(0, 30);
  const qty = Number(amount);
  if (!cleanName || !Number.isFinite(qty) || qty <= 0) return pantry;
  const cleanUnitValue = String(unit ?? '').trim().slice(0, 10);
  const normName = normalizeIngredientName(cleanName);
  const normUnit = normalizeUnit(cleanUnitValue);
  const list = [...(pantry || [])];
  const idx = list.findIndex((item) => item
    && normalizeIngredientName(item.name) === normName
    && normalizeUnit(item.unit) === normUnit
    && (item.amount === null || item.amount === undefined || Number.isFinite(Number(item.amount))));

  if (idx >= 0) {
    const existing = list[idx];
    const previous = existing.amount === null || existing.amount === undefined ? 0 : Number(existing.amount) || 0;
    list[idx] = { ...existing, amount: roundQty(previous + qty), unit: existing.unit || cleanUnitValue, updatedAt: now };
    return list;
  }

  list.push({
    id: id || uid('ing'),
    name: cleanName,
    amount: roundQty(qty),
    unit: cleanUnitValue,
    category: PANTRY_CATEGORIES.includes(category) ? category : '其他',
    expiresAt: '',
    createdAt: now,
    updatedAt: now
  });
  return list;
}

export function sortExpensesDesc(expenses) {
  return [...(expenses || [])].sort((a, b) => {
    const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });
}

export function summarizeExpenses(expenses, month = '') {
  const scoped = (expenses || []).filter((expense) => !month || String(expense.date || '').startsWith(month));
  const summary = { total: 0, purchase: 0, meal: 0, count: scoped.length, purchaseCount: 0, mealCount: 0 };
  for (const expense of scoped) {
    const amount = Number(expense.amount) || 0;
    summary.total += amount;
    if (expense.type === 'meal') {
      summary.meal += amount;
      summary.mealCount += 1;
    } else {
      summary.purchase += amount;
      summary.purchaseCount += 1;
    }
  }
  summary.total = roundQty(summary.total);
  summary.purchase = roundQty(summary.purchase);
  summary.meal = roundQty(summary.meal);
  return summary;
}

export function dailyExpenseTotals(expenses, dates) {
  const map = new Map(dates.map((date) => [date, 0]));
  for (const expense of expenses || []) {
    if (map.has(expense.date)) map.set(expense.date, roundQty((map.get(expense.date) || 0) + (Number(expense.amount) || 0)));
  }
  return dates.map((date) => ({ date, total: map.get(date) || 0 }));
}

export function groupExpensesByDate(expenses) {
  const groups = [];
  const map = new Map();
  for (const expense of sortExpensesDesc(expenses)) {
    if (!map.has(expense.date)) {
      const group = { date: expense.date, items: [], total: 0 };
      map.set(expense.date, group);
      groups.push(group);
    }
    const group = map.get(expense.date);
    group.items.push(expense);
    group.total = roundQty(group.total + (Number(expense.amount) || 0));
  }
  return groups;
}

function csvCell(value) {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function expensesToCSV(expenses) {
  const rows = [['日期', '类型', '项目', '餐次', '金额', '备注']];
  for (const expense of sortExpensesDesc(expenses)) {
    rows.push([
      expense.date,
      expense.type === 'meal' ? '用餐开销' : '食材采购',
      expense.title,
      expense.type === 'meal' ? (expense.mealType || '') : '',
      Number(expense.amount || 0).toFixed(2),
      expense.note || ''
    ]);
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

/* -------------------------------------------------------------------------- */
/* 备份与恢复                                                                  */
/* -------------------------------------------------------------------------- */

export function buildBackup(data, now = new Date()) {
  return {
    app: 'zaobian',
    version: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data: {
      pantry: data?.pantry || [],
      recipes: data?.recipes || [],
      expenses: data?.expenses || []
    }
  };
}

export function parseBackup(text, { now = Date.now() } = {}) {
  let parsed;
  try {
    parsed = JSON.parse(String(text ?? '').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('备份文件不是有效的 JSON');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'zaobian') {
    throw new Error('这不是灶边的数据备份文件');
  }
  const backupData = parsed.data;
  if (!backupData || !Array.isArray(backupData.pantry) || !Array.isArray(backupData.recipes) || !Array.isArray(backupData.expenses)) {
    throw new Error('备份文件缺少食材、菜谱或账目数据');
  }
  try {
    const pantry = backupData.pantry.map((item) => sanitizePantryItem(item, { now }));
    const recipes = backupData.recipes.map((item) => normalizeRecipe(item, {
      now,
      id: item.id,
      source: item.source,
      favorite: item.favorite,
      createdAt: item.createdAt,
      importedAt: item.importedAt
    }));
    const expenses = backupData.expenses.map((item) => {
      const clean = sanitizeExpense(item, { now });
      return { ...clean, createdAt: Number(item.createdAt) || clean.createdAt };
    });
    return { schemaVersion: SCHEMA_VERSION, onboarded: true, pantry, recipes, expenses };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`备份数据校验失败：${message}`);
  }
}

/** 从 localStorage 读到的对象做容错整理；损坏时返回 null，由界面回退为空数据。 */
export function sanitizeStoredData(raw, { now = Date.now() } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pantry) || !Array.isArray(raw.recipes) || !Array.isArray(raw.expenses)) {
    return null;
  }
  try {
    return {
      schemaVersion: SCHEMA_VERSION,
      onboarded: Boolean(raw.onboarded),
      pantry: raw.pantry.map((item) => sanitizePantryItem(item, { now })),
      recipes: raw.recipes.map((item) => normalizeRecipe(item, {
        now,
        id: item.id,
        source: item.source,
        favorite: item.favorite,
        createdAt: item.createdAt,
        importedAt: item.importedAt
      })),
      expenses: raw.expenses.map((item) => {
        const clean = sanitizeExpense(item, { now });
        return { ...clean, createdAt: Number(item.createdAt) || clean.createdAt };
      })
    };
  } catch {
    return null;
  }
}
