import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { createSeedData } from '../js/seed.js';
import { IMPORT_EXAMPLE, AI_IMPORT_PROMPT } from '../js/import-format.js';

const TODAY = '2026-12-20';

test('日期与月份工具按日历日计算', () => {
  assert.equal(L.toDateStr(new Date(2026, 11, 20, 23, 59)), '2026-12-20');
  assert.equal(L.addDays(TODAY, 3), '2026-12-23');
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.daysBetween('2026-12-20', '2026-12-23'), 3);
  assert.equal(L.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(L.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(L.formatMonthTitle('2026-12'), '2026年12月');
  assert.equal(L.weekdayCN('2026-12-20'), '周日');
  assert.deepEqual(L.lastNDays(3, TODAY), ['2026-12-18', '2026-12-19', '2026-12-20']);
  assert.equal(L.expiryInfo(TODAY, TODAY).text, '今天到期');
  assert.equal(L.expiryInfo(L.addDays(TODAY, -2), TODAY).text, '已过期 2 天');
  assert.equal(L.expiryInfo(L.addDays(TODAY, 3), TODAY).text, '3 天后到期');
  assert.equal(L.relativeDateCN(L.addDays(TODAY, -1), TODAY), '昨天');
});

test('食材名归一化：别名、括号和空格', () => {
  assert.equal(L.normalizeIngredientName(' 西红柿 '), '番茄');
  assert.equal(L.normalizeIngredientName('马铃薯（黄心）'), '土豆');
  assert.equal(L.normalizeIngredientName('大 蒜'), '蒜');
  assert.equal(L.normalizeIngredientName('Tomato'), 'tomato');
});

test('单位换算只在同一维度内进行', () => {
  assert.equal(L.convertAmount(1, '千克', '克'), 1000);
  assert.equal(L.convertAmount(500, '克', '斤'), 1);
  assert.equal(L.convertAmount(1, 'L', '毫升'), 1000);
  assert.equal(L.convertAmount(2, '个', '个'), 2);
  assert.equal(L.convertAmount(2, '个', '克'), null);
  assert.equal(L.convertAmount(1, '盒', '个'), null);
});

test('食材匹配：数量足够、库存不足、缺少', () => {
  const pantry = [{ name: '番茄', amount: 3, unit: '个' }, { name: '土豆', amount: 300, unit: '克' }];
  const ok = L.matchNeedToPantry({ name: '番茄', amount: 2, unit: '个' }, pantry);
  assert.equal(ok.status, 'enough');
  assert.equal(ok.availableText, '3个');
  assert.equal(ok.verify, false);

  const short = L.matchNeedToPantry({ name: '土豆', amount: 500, unit: '克' }, pantry);
  assert.equal(short.status, 'short');
  assert.equal(short.shortage, 200);
  assert.equal(short.shortageText, '还差 200克');
  assert.equal(short.availableText, '300克');

  const missing = L.matchNeedToPantry({ name: '西兰花', amount: 1, unit: '颗' }, pantry);
  assert.equal(missing.status, 'missing');
  assert.equal(missing.name, '西兰花');
});

test('食材匹配：支持单位换算、别名和未知用量', () => {
  const pantry = [{ name: '西红柿', amount: 1, unit: '千克' }, { name: '鸡蛋', amount: null, unit: '' }];
  const converted = L.matchNeedToPantry({ name: '番茄', amount: 600, unit: '克' }, pantry);
  assert.equal(converted.status, 'enough');
  assert.equal(converted.verify, false);

  const unknown = L.matchNeedToPantry({ name: '鸡蛋', amount: 4, unit: '个' }, pantry);
  assert.equal(unknown.status, 'enough');
  assert.equal(unknown.verify, true, '库存数量未知时通过匹配，但应提示确认用量');

  const needNoAmount = L.matchNeedToPantry({ name: '番茄', amount: null, unit: '' }, pantry);
  assert.equal(needNoAmount.status, 'enough');
});

test('食材匹配：单位不可换算时按已有通过，但标记需确认', () => {
  const pantry = [{ name: '小葱', amount: 1, unit: '把' }, { name: '食用油', amount: 1, unit: '瓶' }];
  const scallion = L.matchNeedToPantry({ name: '小葱', amount: 1, unit: '根' }, pantry);
  assert.equal(scallion.status, 'enough');
  assert.equal(scallion.verify, true);

  const oil = L.matchNeedToPantry({ name: '食用油', amount: 3, unit: '勺' }, pantry);
  assert.equal(oil.status, 'enough');
  assert.equal(oil.verify, true);
});

test('食材匹配：多批次库存可合并；可换算数量不足但存在未知批次时需确认', () => {
  const pantry = [
    { name: '番茄', amount: 1, unit: '个' },
    { name: '番茄', amount: 2, unit: '个' }
  ];
  assert.equal(L.matchNeedToPantry({ name: '番茄', amount: 3, unit: '个' }, pantry).status, 'enough');
  assert.equal(L.matchNeedToPantry({ name: '番茄', amount: 4, unit: '个' }, pantry).status, 'short');

  const mixed = [
    { name: '番茄', amount: 1, unit: '个' },
    { name: '番茄', amount: 500, unit: '克' }
  ];
  const result = L.matchNeedToPantry({ name: '番茄', amount: 3, unit: '个' }, mixed);
  assert.equal(result.status, 'enough');
  assert.equal(result.verify, true);
  assert.equal(result.availableText, '1个 + 500克');
});

test('菜谱评估：缺失的必需食材计入 missingCount，可选调料不阻塞', () => {
  const recipe = {
    id: 'r1', name: '测试菜',
    ingredients: [
      { name: '番茄', amount: 2, unit: '个', required: true },
      { name: '土豆', amount: 500, unit: '克', required: true },
      { name: '盐', amount: 2, unit: '克', required: false }
    ]
  };
  const pantry = [{ name: '番茄', amount: 3, unit: '个' }, { name: '土豆', amount: 300, unit: '克' }];
  const result = L.evaluateRecipe(recipe, pantry);
  assert.equal(result.canMake, false);
  assert.equal(result.missingCount, 1);
  assert.equal(result.optionalMissing, 1);
  assert.equal(result.missing[0].name, '土豆');
  assert.equal(result.requiredResults.length, 2);
  assert.equal(result.optionalResults.length, 1);
  assert.equal(result.percent, 50);
});

test('菜谱排序与筛选：能做优先，其次缺得少、收藏、耗时', () => {
  const recipes = [
    { id: 'a', name: '缺一样慢菜', time: 40, ingredients: [{ name: '牛肉', amount: 100, unit: '克' }, { name: '番茄', amount: 1, unit: '个' }] },
    { id: 'b', name: '快菜', time: 10, ingredients: [{ name: '番茄', amount: 1, unit: '个' }] },
    { id: 'c', name: '慢菜', time: 30, ingredients: [{ name: '番茄', amount: 1, unit: '个' }] },
    { id: 'd', name: '缺两样', time: 10, ingredients: [{ name: '牛肉', amount: 100, unit: '克' }, { name: '面条', amount: 100, unit: '克' }] }
  ];
  const pantry = [{ name: '番茄', amount: 2, unit: '个' }];
  const evaluated = L.evaluateAll(recipes, pantry);
  assert.deepEqual(evaluated.map((item) => item.recipe.id), ['b', 'c', 'a', 'd']);
  assert.deepEqual(L.filterRecipeMatches(evaluated, 'ready').map((item) => item.recipe.id), ['b', 'c']);
  assert.deepEqual(L.filterRecipeMatches(evaluated, 'nearly').map((item) => item.recipe.id), ['a', 'd']);
  assert.deepEqual(L.filterRecipeMatches(evaluated, 'all', '牛肉').map((item) => item.recipe.id), ['a', 'd']);
  assert.deepEqual(L.filterRecipeMatches(evaluated, 'all', '番茄 快菜').map((item) => item.recipe.id), []);
});

test('菜谱规范化：兼容中文键名、字符串食材和带编号的步骤', () => {
  const recipe = L.normalizeRecipe({
    '菜名': '清炒时蔬', '简介': '清爽', '分类': '快手菜', '耗时': '10分钟', '份量': '2人份', '难度': '容易', '图标': '🥬',
    '食材': ['西兰花 1颗', '盐 适量', { '名称': '蒜', '用量': '2瓣', '必需': false }],
    '步骤': ['1. 西兰花掰小朵焯水', '2、热锅爆香蒜末', '3) 大火翻炒，加盐调味'],
    '小贴士': '大火快炒', '标签': '清淡、快手'
  }, { now: 1000, source: 'ai' });
  assert.equal(recipe.name, '清炒时蔬');
  assert.equal(recipe.category, '快手菜');
  assert.equal(recipe.time, 10);
  assert.equal(recipe.servings, 2);
  assert.equal(recipe.difficulty, '简单');
  assert.deepEqual(recipe.tags, ['清淡', '快手']);
  assert.equal(recipe.ingredients[0].name, '西兰花');
  assert.equal(recipe.ingredients[0].amount, 1);
  assert.equal(recipe.ingredients[0].unit, '颗');
  assert.equal(recipe.ingredients[1].name, '盐');
  assert.equal(recipe.ingredients[1].amount, null);
  assert.equal(recipe.ingredients[1].required, true);
  assert.equal(recipe.ingredients[2].required, false);
  assert.deepEqual(recipe.steps, ['西兰花掰小朵焯水', '热锅爆香蒜末', '大火翻炒，加盐调味']);
  assert.equal(recipe.importedAt, 1000);
});

test('菜谱规范化：缺少菜名、食材或步骤时拒绝', () => {
  assert.throws(() => L.normalizeRecipe({ ingredients: [{ name: '番茄' }], steps: ['炒'] }), /缺少菜名/);
  assert.throws(() => L.normalizeRecipe({ name: '番茄炒蛋', ingredients: [], steps: ['炒'] }), /缺少食材/);
  assert.throws(() => L.normalizeRecipe({ name: '番茄炒蛋', ingredients: [{ name: '番茄' }], steps: [] }), /缺少做法步骤/);
});

test('AI 导入：解析带说明文字和 json 代码块的多菜谱', () => {
  const aiText = [
    '好的，我已经为你整理好了：',
    '```json',
    JSON.stringify({ recipes: IMPORT_EXAMPLE.recipes.concat([{
      name: '凉拌黄瓜', category: '快手菜', time: 8, servings: 2, difficulty: '简单', emoji: '🥒',
      ingredients: [{ name: '黄瓜', amount: 2, unit: '根', required: true }],
      steps: ['黄瓜拍碎切段', '加蒜末和醋拌匀'], tags: ['爽口']
    }]) }, null, 2),
    '```',
    '希望你喜欢！'
  ].join('\n');
  const result = L.parseRecipeImport(aiText, { now: 123456 });
  assert.equal(result.count, 2);
  assert.equal(result.recipes[0].name, '香菇滑鸡');
  assert.equal(result.recipes[1].name, '凉拌黄瓜');
  assert.equal(result.recipes[0].source, 'ai');
  assert.equal(result.recipes[0].importedAt, 123456);
  assert.equal(result.recipes[0].ingredients.length, 5);
  assert.equal(result.recipes[0].ingredients[2].required, false);
  assert.equal(result.recipes[0].ingredients[0].amount, 300);
});

test('AI 导入：支持纯 JSON、数组、单个对象、中文包装键和尾逗号', () => {
  const single = { name: '蒸蛋', category: '快手菜', ingredients: [{ name: '鸡蛋', amount: 2, unit: '个' }], steps: ['打散加水蒸熟'] };
  assert.equal(L.parseRecipeImport(JSON.stringify(single)).recipes[0].name, '蒸蛋');
  assert.equal(L.parseRecipeImport(JSON.stringify([single, single])).count, 2);
  assert.equal(L.parseRecipeImport(JSON.stringify({ '菜谱': [single] })).count, 1);
  const trailing = '{"recipes":[{"name":"蒸蛋","ingredients":[{"name":"鸡蛋","amount":2,"unit":"个"}],"steps":["蒸熟"],},],}';
  assert.equal(L.parseRecipeImport(trailing).recipes[0].ingredients[0].unit, '个');
  assert.ok(AI_IMPORT_PROMPT.includes('"recipes"'));
});

test('AI 导入：错误提示清楚，一道不合法则整批不导入', () => {
  assert.throws(() => L.parseRecipeImport(''), /请先粘贴/);
  assert.throws(() => L.parseRecipeImport('我今天想做番茄炒蛋'), /没有解析出有效的 JSON/);
  assert.throws(() => L.parseRecipeImport('{"recipes":[]}'), /列表是空的/);
  assert.throws(() => L.parseRecipeImport('{"recipes":{"x":1}}'), /没有解析出有效的 JSON|没有找到菜谱/);
  const bad = {
    recipes: [
      { name: '好菜', ingredients: [{ name: '番茄', amount: 1, unit: '个' }], steps: ['切块'] },
      { name: '坏菜', ingredients: [], steps: ['炒'] }
    ]
  };
  assert.throws(() => L.parseRecipeImport(JSON.stringify(bad)), /第 2 道菜谱.*缺少食材清单/);
});

test('开销：规范化、月度汇总、近 7 天和按日分组', () => {
  const purchase = L.sanitizeExpense({ type: 'purchase', title: '番茄', amount: '12.345', date: '2026-12-20' }, { now: 1 });
  assert.equal(purchase.amount, 12.35);
  assert.equal(purchase.mealType, '');
  const meal = L.sanitizeExpense({ type: 'meal', title: '午餐', amount: 20, date: '2026-12-20', mealType: '午餐' }, { now: 2 });
  const old = L.sanitizeExpense({ type: 'meal', title: '上月', amount: 99, date: '2026-11-30' }, { now: 3 });
  assert.throws(() => L.sanitizeExpense({ type: 'meal', title: '', amount: 10, date: TODAY }), /请填写/);
  assert.throws(() => L.sanitizeExpense({ type: 'purchase', title: '菜', amount: 0, date: TODAY }), /大于 0/);
  assert.equal(meal.mealType, '午餐');
  const all = [purchase, meal, old];
  const sum = L.summarizeExpenses(all, '2026-12');
  assert.deepEqual(sum, { total: 32.35, purchase: 12.35, meal: 20, count: 2, purchaseCount: 1, mealCount: 1 });
  assert.equal(L.summarizeExpenses(all, '2026-11').total, 99);
  const dates = ['2026-12-18', '2026-12-19', '2026-12-20'];
  assert.deepEqual(L.dailyExpenseTotals(all, dates).map((d) => d.total), [0, 0, 32.35]);
  const groups = L.groupExpensesByDate(all);
  assert.equal(groups[0].date, '2026-12-20');
  assert.equal(groups[0].total, 32.35);
  assert.equal(groups[0].items.length, 2);
});

test('开销 CSV 带表头并正确转义逗号和引号', () => {
  const csv = L.expensesToCSV([
    { type: 'meal', title: '早餐,豆浆', amount: 8.5, date: '2026-12-20', mealType: '早餐', note: '他说"好吃"' },
    { type: 'purchase', title: '番茄', amount: 12, date: '2026-12-19', mealType: '', note: '' }
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], '日期,类型,项目,餐次,金额,备注');
  assert.ok(lines[1].includes('"早餐,豆浆"'));
  assert.ok(lines[1].includes('"他说""好吃"""'));
  assert.ok(lines[2].includes('食材采购'));
});

test('采购补充库存：同名同单位累加，新食材或不同单位作为新批次', () => {
  const pantry = [
    { id: 'i1', name: '番茄', amount: 2, unit: '个', category: '蔬菜', expiresAt: '', createdAt: 1, updatedAt: 1 }
  ];
  const merged = L.addStockFromPurchase(pantry, { name: '西红柿', amount: 3, unit: '个', now: 20 });
  assert.equal(merged.length, 1);
  assert.equal(merged[0].amount, 5);
  assert.equal(merged[0].updatedAt, 20);
  assert.equal(pantry[0].amount, 2);

  const newLot = L.addStockFromPurchase(pantry, { name: '番茄', amount: 500, unit: '克', now: 30 });
  assert.equal(newLot.length, 2);
  assert.equal(newLot[1].unit, '克');

  const added = L.addStockFromPurchase(pantry, { name: '面条', amount: 1, unit: '袋', now: 40 });
  assert.equal(added.length, 2);
  assert.equal(added[1].name, '面条');
  assert.equal(added[1].category, '其他');
  assert.equal(L.addStockFromPurchase(pantry, { name: '面条', amount: 0 }), pantry);
});

test('备份：导出再导入完整保留食材、AI 菜谱、收藏和账目', () => {
  const seed = createSeedData(new Date(2026, 11, 20, 12));
  const aiRecipe = L.parseRecipeImport(JSON.stringify(IMPORT_EXAMPLE), { now: 1700000000000 }).recipes[0];
  aiRecipe.favorite = true;
  const data = { ...seed, recipes: [aiRecipe, ...seed.recipes] };
  const json = JSON.stringify(L.buildBackup(data, new Date('2026-12-20T04:00:00Z')));
  const restored = L.parseBackup(json, { now: 1800000000000 });
  assert.equal(restored.onboarded, true);
  assert.equal(restored.pantry.length, seed.pantry.length);
  assert.equal(restored.recipes.length, seed.recipes.length + 1);
  assert.equal(restored.recipes[0].source, 'ai');
  assert.equal(restored.recipes[0].favorite, true);
  assert.equal(restored.recipes[0].importedAt, 1700000000000);
  assert.equal(restored.expenses.length, seed.expenses.length);
  assert.throws(() => L.parseBackup('{bad'), /不是有效的 JSON/);
  assert.throws(() => L.parseBackup('{"app":"other","data":{}}'), /不是灶边/);
  assert.throws(() => L.parseBackup('{"app":"zaobian","data":{"pantry":[]}}'), /缺少/);
  assert.throws(() => L.parseBackup(JSON.stringify({ app: 'zaobian', data: { pantry: [{ name: '' }], recipes: [], expenses: [] } })), /校验失败/);
});

test('示例数据：食材与开销日期跟随当天，匹配结果为 5 道能做、4 道还差食材', () => {
  const data = createSeedData(new Date(2026, 11, 20, 12));
  assert.equal(data.onboarded, true);
  assert.equal(data.pantry.length, 13);
  assert.equal(data.recipes.length, 9);
  assert.equal(data.expenses.length, 12);
  assert.ok(data.pantry.some((item) => item.name === '番茄' && item.expiresAt === '2026-12-22'));
  assert.equal(L.expiryInfo(data.pantry.find((item) => item.name === '嫩豆腐').expiresAt, '2026-12-20').text, '今天到期');

  const evaluated = L.evaluateAll(data.recipes, data.pantry);
  const ready = evaluated.filter((item) => item.canMake);
  const nearly = evaluated.filter((item) => !item.canMake);
  assert.equal(ready.length, 5);
  assert.equal(nearly.length, 4);
  assert.deepEqual(ready.map((item) => item.recipe.name).sort(), ['土豆鸡胸肉焖饭', '牛奶吐司布丁', '番茄炒蛋', '番茄豆腐汤', '青椒土豆丝'].sort());
  for (const item of nearly) assert.equal(item.missingCount, 1);

  const egg = evaluated.find((item) => item.recipe.name === '番茄炒蛋');
  assert.ok(egg.optionalMissing >= 1, '示例里应当展示可选调料未备齐但不影响能做');
  const soup = evaluated.find((item) => item.recipe.name === '番茄豆腐汤');
  assert.equal(soup.canMake, true);
  const salad = evaluated.find((item) => item.recipe.name === '低脂鸡胸西兰花');
  assert.equal(salad.canMake, false);
  assert.equal(salad.missing[0].name, '西兰花');

  const expenseMonths = L.summarizeExpenses(data.expenses, '2026-12');
  assert.equal(expenseMonths.count, 12);
  assert.equal(expenseMonths.total, 199.5);
});

test('存储数据清洗：有效数据保留，格式损坏返回 null', () => {
  const data = createSeedData(new Date(2026, 11, 20, 12));
  const clean = L.sanitizeStoredData(data, { now: 1 });
  assert.equal(clean.recipes.length, 9);
  assert.equal(L.sanitizeStoredData({ pantry: [] }), null);
  assert.equal(L.sanitizeStoredData({ pantry: [{ name: '' }], recipes: [], expenses: [] }), null);
});
