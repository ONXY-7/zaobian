import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import * as V from '../js/ui.js';
import { createSeedData } from '../js/seed.js';

function freshSeed() {
  return createSeedData(new Date(2026, 11, 20, 12));
}

function baseUi(extra = {}) {
  return {
    tab: 'home', pantryQuery: '', pantryCategory: '全部', recipeFilter: 'all', recipeQuery: '',
    ledgerFilter: 'all', ledgerMonth: '2026-12', overlay: null, importText: '', importPreview: null, importError: null,
    ...extra
  };
}

test('渲染层：四个主页面与欢迎页均能生成且不报错', () => {
  const data = freshSeed();
  const htmlHome = V.renderPage(data, baseUi({ tab: 'home' }));
  assert.match(htmlHome, /今晚推荐/);
  assert.match(htmlHome, /番茄炒蛋/);
  assert.match(htmlHome, /现在能做/);
  const htmlPantry = V.renderPage(data, baseUi({ tab: 'pantry' }));
  assert.match(htmlPantry, /食材库/);
  assert.match(htmlPantry, /番茄/);
  const htmlRecipes = V.renderPage(data, baseUi({ tab: 'recipes' }));
  assert.match(htmlRecipes, /现在能做 <em>5<\/em> 道菜/);
  assert.match(htmlRecipes, /缺 西兰花/);
  assert.match(htmlRecipes, /缺 猪里脊/);
  assert.match(htmlRecipes, /缺 面条/);
  assert.match(htmlRecipes, /缺 牛腩/);
  assert.match(htmlRecipes, /现在能做/);
  const htmlLedger = V.renderPage(data, baseUi({ tab: 'ledger' }));
  assert.match(htmlLedger, /199\.50/);
  assert.match(htmlLedger, /本月总开销/);
  assert.match(htmlLedger, /番茄、鸡蛋/);

  const onboarding = V.renderOverlay({ ...data, onboarded: false }, baseUi());
  assert.match(onboarding, /把冰箱里的/);
  assert.match(onboarding, /先逛逛示例厨房/);
});

test('渲染层：空数据页面给出引导与空状态', () => {
  const data = L.emptyData(true);
  const home = V.renderPage(data, baseUi());
  assert.match(home, /从第一道拿手菜开始/);
  assert.match(home, /第一步|第一步|第一顿饭，从这里开始/);
  assert.match(V.renderPage(data, baseUi({ tab: 'pantry' })), /食材库还是空的/);
  assert.match(V.renderPage(data, baseUi({ tab: 'recipes' })), /还没有菜谱/);
  assert.match(V.renderPage(data, baseUi({ tab: 'ledger' })), /这个月还没有记账/);
});

test('渲染层：食材搜索、分类筛选、菜谱筛选与空结果', () => {
  const data = freshSeed();
  const pantryFiltered = V.renderPantryList(data, baseUi({ pantryQuery: '番茄', pantryCategory: '全部' }));
  assert.match(pantryFiltered, /番茄/);
  assert.doesNotMatch(pantryFiltered, /鸡蛋/);
  assert.equal(V.pantryCountLabel(data, baseUi({ pantryQuery: '番茄' })), '找到 1 种食材');
  assert.match(V.renderPantryList(data, baseUi({ pantryQuery: '不存在的食材' })), /没找到相关食材/);
  assert.match(V.renderPantryList(data, baseUi({ pantryCategory: '水产' })), /没找到相关食材/);

  const nearly = V.renderRecipeList(data, baseUi({ recipeFilter: 'nearly' }));
  assert.match(nearly, /低脂鸡胸西兰花/);
  assert.doesNotMatch(nearly, /番茄炒蛋/);
  assert.match(V.renderRecipeList(data, baseUi({ recipeQuery: '牛腩' })), /番茄土豆炖牛腩/);
  assert.match(V.renderRecipeList(data, baseUi({ recipeQuery: '不存在' })), /没找到相关菜谱/);
  assert.match(V.renderRecipeList(data, baseUi({ recipeFilter: 'favorite' })), /番茄炒蛋/);
  assert.doesNotMatch(V.renderRecipeList(data, baseUi({ recipeFilter: 'favorite' })), /青椒肉丝/);
});

test('渲染层：菜谱详情标注缺料、可选调料与 AI 来源', () => {
  const data = freshSeed();
  const salad = data.recipes.find((recipe) => recipe.name === '低脂鸡胸西兰花');
  const html = V.renderOverlay(data, baseUi({ overlay: { type: 'detail', id: salad.id } }));
  assert.match(html, /还差 1 样食材/);
  assert.match(html, /缺少：西兰花/);
  assert.match(html, /缺 1 样/);
  assert.match(html, /ing-state--bad/);
  assert.match(html, /未备 · 可选/);
  assert.match(html, /记一顿/);

  const egg = data.recipes.find((recipe) => recipe.name === '番茄炒蛋');
  const eggHtml = V.renderOverlay(data, baseUi({ overlay: { type: 'detail', id: egg.id } }));
  assert.match(eggHtml, /食材齐全，可以开火/);
  assert.match(eggHtml, /已有 3个/);
  assert.match(eggHtml, /已有 1把\*|已有 1瓶\*|已有/);
  assert.match(eggHtml, /按「已有此食材」计入/);

  const ai = L.parseRecipeImport(JSON.stringify({ recipes: [{ name: 'AI 测试菜', ingredients: [{ name: '番茄', amount: 1, unit: '个' }], steps: ['切块'] }] }), { now: 1700000000000 }).recipes[0];
  const aiHtml = V.renderOverlay({ ...data, recipes: [ai, ...data.recipes] }, baseUi({ overlay: { type: 'detail', id: ai.id } }));
  assert.match(aiHtml, /来自 AI 总结/);
  assert.match(aiHtml, /导入/);
});

test('渲染层：表单和 AI 导入预览', () => {
  const data = freshSeed();
  const pantryForm = V.renderOverlay(data, baseUi({ overlay: { type: 'pantry', id: null } }));
  assert.match(pantryForm, /添加食材/);
  assert.match(pantryForm, /name="amount"/);
  assert.match(V.ingredientRowHtml({ name: '番茄', amount: 2, unit: '个', required: false }), /value="番茄"/);
  assert.match(V.ingredientRowHtml({ name: '番茄', amount: 2, unit: '个', required: false }), /data-on="必需" data-off="可选"/);

  const recipeForm = V.renderOverlay(data, baseUi({ overlay: { type: 'recipe', id: null } }));
  assert.match(recipeForm, /新建菜谱/);
  assert.match(recipeForm, /添加一种食材/);
  assert.match(recipeForm, /name="steps"/);

  const expenseForm = V.renderOverlay(data, baseUi({ overlay: { type: 'expense', expenseType: 'purchase' } }));
  assert.match(expenseForm, /记一笔/);
  assert.match(expenseForm, /同时补充食材库存/);
  assert.match(expenseForm, /name="type"/);
  const editExpense = V.renderOverlay(data, baseUi({ overlay: { type: 'expense', id: data.expenses[0].id } }));
  assert.match(editExpense, /编辑记录/);
  assert.match(editExpense, /删除这笔记录/);

  const preview = L.parseRecipeImport(JSON.stringify({ recipes: [{ name: '测试菜', ingredients: [{ name: '番茄', amount: 1, unit: '个' }], steps: ['切块'] }] }), { now: 1 });
  const feedback = V.renderImportFeedback({ recipes: preview.recipes, duplicateCount: 0, total: 1 }, null);
  assert.match(feedback, /共识别到 1 道菜谱/);
  assert.match(feedback, /导入这 1 道菜谱/);
  assert.match(feedback, /测试菜/);
  assert.match(V.renderImportFeedback(null, '格式错误'), /还差一点点/);
  const importOverlay = V.renderOverlay(data, baseUi({ overlay: { type: 'import' } }));
  assert.match(importOverlay, /把 AI 的菜谱总结/);
  assert.match(importOverlay, /复制提示词/);

  const settings = V.renderOverlay(data, baseUi({ overlay: { type: 'settings' } }));
  assert.match(settings, /导出数据备份/);
  assert.match(settings, /导出账本 CSV/);
  assert.match(settings, /清空所有数据/);
});

test('渲染层：用户输入会进行 HTML 转义，避免注入', () => {
  const data = L.emptyData(true);
  data.pantry = [L.sanitizePantryItem({ name: '<img src=x onerror=alert(1)>', amount: 1, unit: '个' })];
  const html = V.renderPage(data, baseUi({ tab: 'pantry' }));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});
