/** 灶边 · 应用控制层：状态、持久化、事件与浮层。 */

import * as L from './logic.js';
import * as V from './ui.js';
import { createSeedData } from './seed.js';
import { AI_IMPORT_PROMPT, IMPORT_EXAMPLE } from './import-format.js';
import { icon } from './icons.js';

const STORAGE_KEY = 'zaobian:data:v1';
const TABS = ['home', 'pantry', 'recipes', 'ledger'];
const SHEET_OVERLAYS = new Set(['pantry', 'recipe', 'expense', 'settings']);

const $ = (selector, root = document) => root.querySelector(selector);

function tabFromHash() {
  const candidate = window.location.hash.replace(/^#\/?/, '');
  return TABS.includes(candidate) ? candidate : 'home';
}

function todayStr() {
  return L.toDateStr();
}

function currentMonth() {
  return L.monthOf(todayStr());
}

function loadData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...L.emptyData(false) };
    const clean = L.sanitizeStoredData(JSON.parse(raw), { now: Date.now() });
    return clean || { ...L.emptyData(false) };
  } catch {
    return { ...L.emptyData(false) };
  }
}

function saveData() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function guessMealType(hour = new Date().getHours()) {
  if (hour < 10) return '早餐';
  if (hour < 15) return '午餐';
  if (hour < 21) return '晚餐';
  return '加餐';
}

let data = loadData();
const ui = {
  tab: tabFromHash(),
  pantryQuery: '',
  pantryCategory: '全部',
  recipeFilter: 'all',
  recipeQuery: '',
  ledgerFilter: 'all',
  ledgerMonth: currentMonth(),
  overlay: null,
  overlayPushed: false,
  importText: '',
  importPreview: null,
  importError: null
};

let lastFocused = null;
let dialogState = null;
let dialogReturnFocus = null;
let pendingPopCallback = null;

/* -------------------------------------------------------------------------- */
/* 页面与浮层渲染                                                              */
/* -------------------------------------------------------------------------- */

function updateBodyLock() {
  const locked = Boolean(ui.overlay) || !data.onboarded || Boolean(dialogState);
  document.body.classList.toggle('locked', locked);
  const app = $('#app');
  if (app) app.inert = locked;
  const overlayRoot = $('#overlay-root');
  if (overlayRoot) overlayRoot.inert = Boolean(dialogState);
}

function renderOverlayRoot() {
  const root = $('#overlay-root');
  if (!root) return;
  updateBodyLock();

  if (!data.onboarded) {
    root.className = 'overlay-root is-open overlay-root--onboarding';
    root.innerHTML = V.renderOverlay(data, ui);
    window.requestAnimationFrame(() => root.querySelector('.onboarding-panel')?.focus({ preventScroll: true }));
    return;
  }

  if (!ui.overlay) {
    root.className = 'overlay-root';
    root.innerHTML = '';
    return;
  }

  const full = V.isFullOverlay(ui.overlay.type);
  root.className = `overlay-root is-open ${full ? 'overlay-root--full' : 'overlay-root--sheet'}`;
  root.innerHTML = V.renderOverlay(data, ui);

  if (ui.overlay.type === 'expense') {
    const form = root.querySelector('form[data-form="expense"]');
    if (form) syncExpenseFormType(form);
  }

  window.requestAnimationFrame(() => {
    const panel = root.querySelector('.overlay-panel');
    if (panel) panel.focus({ preventScroll: true });
  });
}

function render() {
  const nav = $('#bottom-nav');
  const view = $('#view');
  if (nav) nav.innerHTML = V.renderBottomNav(ui.tab);
  if (view) view.innerHTML = V.renderPage(data, ui);
  renderOverlayRoot();
}

function switchTab(tab) {
  if (!TABS.includes(tab)) return;
  ui.tab = tab;
  window.history.replaceState({ tab }, '', `#${tab}`);
  render();
  window.scrollTo(0, 0);
}

function restoreLastFocus() {
  const target = lastFocused;
  lastFocused = null;
  if (target && target.isConnected) {
    window.setTimeout(() => target.focus({ preventScroll: true }), 0);
  }
}

function clearImportState() {
  ui.importText = '';
  ui.importPreview = null;
  ui.importError = null;
}

function openOverlay(overlay) {
  if (!ui.overlay) {
    const active = document.activeElement;
    lastFocused = active instanceof HTMLElement ? active : null;
    if (!ui.overlayPushed) {
      window.history.pushState({ ...(window.history.state || {}), zaobianOverlay: true }, '');
      ui.overlayPushed = true;
    }
  }
  ui.overlay = overlay;
  if (overlay.type === 'import') clearImportState();
  renderOverlayRoot();
}

function hideOverlayState() {
  ui.overlay = null;
  clearImportState();
}

/** 关闭浮层；如果是从主页面 push 出来的历史记录，则回退到主页面后再执行 callback。 */
function closeOverlayThen(callback = null) {
  if (!ui.overlay) {
    if (callback) callback();
    return;
  }
  const wasPushed = ui.overlayPushed;
  hideOverlayState();
  renderOverlayRoot();
  restoreLastFocus();
  if (wasPushed) {
    ui.overlayPushed = false;
    pendingPopCallback = callback || null;
    window.history.back();
  } else if (callback) {
    callback();
  }
}

function closeOverlayNow() {
  closeOverlayThen(null);
}

/* -------------------------------------------------------------------------- */
/* 轻提示与确认弹窗                                                             */
/* -------------------------------------------------------------------------- */

function showToast(message, tone = 'success') {
  const root = $('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  el.setAttribute('role', 'status');
  const iconName = tone === 'error' ? 'alert' : (tone === 'info' ? 'info' : 'check');
  el.innerHTML = `${icon(iconName, 17)}<span>${L.escapeHTML(message)}</span>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstElementChild?.remove();
  window.requestAnimationFrame(() => el.classList.add('is-show'));
  window.setTimeout(() => {
    el.classList.remove('is-show');
    window.setTimeout(() => el.remove(), 260);
  }, 2900);
}

function confirmDialog({
  title,
  message,
  confirmText = '确认',
  cancelText = '取消',
  danger = false
}) {
  return new Promise((resolve) => {
    if (dialogState) {
      const previous = dialogState.resolve;
      dialogState = null;
      previous(false);
    }
    const active = document.activeElement;
    dialogReturnFocus = active instanceof HTMLElement ? active : null;
    dialogState = { resolve };
    const root = $('#dialog-root');
    if (!root) { dialogState = null; resolve(false); return; }
    root.classList.add('is-open');
    root.innerHTML = `<div class="dialog-backdrop">
      <div class="dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="dialog-desc" tabindex="-1">
        <span class="dialog-icon ${danger ? 'is-danger' : ''}">${icon(danger ? 'alert' : 'info', 22)}</span>
        <h2 id="dialog-title">${L.escapeHTML(title)}</h2>
        <p id="dialog-desc">${L.escapeHTML(message)}</p>
        <div class="dialog-actions">
          ${cancelText ? `<button type="button" class="btn btn-ghost" data-action="dialog-cancel">${L.escapeHTML(cancelText)}</button>` : ''}
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="dialog-confirm">${L.escapeHTML(confirmText)}</button>
        </div>
      </div>
    </div>`;
    updateBodyLock();
    window.requestAnimationFrame(() => {
      const preferred = danger
        ? root.querySelector('[data-action="dialog-cancel"]')
        : root.querySelector('[data-action="dialog-confirm"]');
      (preferred || root.querySelector('.dialog-card'))?.focus({ preventScroll: true });
    });
  });
}

function resolveDialog(result) {
  if (!dialogState) return;
  const { resolve } = dialogState;
  dialogState = null;
  const root = $('#dialog-root');
  if (root) {
    root.classList.remove('is-open');
    root.innerHTML = '';
  }
  updateBodyLock();
  const target = dialogReturnFocus;
  dialogReturnFocus = null;
  if (target && target.isConnected) {
    window.setTimeout(() => target.focus({ preventScroll: true }), 0);
  }
  resolve(result);
}

function showAlert(title, message) {
  return confirmDialog({ title, message, confirmText: '知道了', cancelText: null, danger: false });
}

function handlePopState() {
  if (ui.overlay) {
    hideOverlayState();
    ui.overlayPushed = false;
    pendingPopCallback = null;
    renderOverlayRoot();
    restoreLastFocus();
    return;
  }
  ui.overlayPushed = false;
  const callback = pendingPopCallback;
  pendingPopCallback = null;
  if (typeof callback === 'function') callback();
}

function handleHashChange() {
  if (ui.overlay) return;
  const tab = tabFromHash();
  if (tab !== ui.tab) {
    ui.tab = tab;
    render();
    window.scrollTo(0, 0);
  }
}

/* -------------------------------------------------------------------------- */
/* 表单辅助                                                                    */
/* -------------------------------------------------------------------------- */

function showFormError(form, message) {
  const box = form.querySelector('[data-form-error]');
  if (!box) {
    showToast(message, 'error');
    return;
  }
  box.textContent = message;
  box.hidden = false;
  box.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function clearFormError(form) {
  const box = form.querySelector('[data-form-error]');
  if (box) {
    box.hidden = true;
    box.textContent = '';
  }
}

function syncStockExtra(form) {
  const toggle = form.querySelector('#expense-add-stock');
  const extra = form.querySelector('#stock-extra');
  if (extra) extra.hidden = !toggle?.checked;
}

function syncExpenseFormType(form) {
  const type = form.querySelector('input[name="type"]:checked')?.value === 'meal' ? 'meal' : 'purchase';
  form.querySelectorAll('.expense-extra').forEach((section) => {
    section.hidden = section.dataset.forType !== type;
  });
  const label = form.querySelector('#expense-title-label');
  const title = form.querySelector('#expense-title');
  if (label) label.innerHTML = type === 'meal' ? '这顿吃了什么 <em>*</em>' : '买了什么食材 <em>*</em>';
  if (title) title.placeholder = type === 'meal' ? '比如：番茄炒蛋、公司午餐' : '比如：番茄、鸡蛋';
  if (type === 'meal') {
    const checked = form.querySelector('input[name="mealType"]:checked');
    if (!checked) {
      const fallback = form.querySelector(`input[name="mealType"][value="${guessMealType()}"]`)
        || form.querySelector('input[name="mealType"]');
      if (fallback) fallback.checked = true;
    }
  }
  syncStockExtra(form);
}

function readRecipeIngredientRows(form) {
  return [...form.querySelectorAll('.ing-row')].map((row, index) => ({
    index,
    name: row.querySelector('.ing-name')?.value.trim() || '',
    amount: row.querySelector('.ing-amount')?.value.trim() || '',
    unit: row.querySelector('.ing-unit')?.value.trim() || '',
    required: Boolean(row.querySelector('.ing-required')?.checked)
  }));
}

/* -------------------------------------------------------------------------- */
/* 提交：食材 / 菜谱 / 开销                                                     */
/* -------------------------------------------------------------------------- */

function submitPantry(form) {
  clearFormError(form);
  const fd = new FormData(form);
  const id = form.dataset.id || '';
  const existing = id ? data.pantry.find((item) => item.id === id) : null;
  const name = String(fd.get('name') || '').trim();
  if (!name) return showFormError(form, '请先填写食材名称。');
  const amountRaw = String(fd.get('amount') || '').trim();
  let amount = null;
  if (amountRaw !== '') {
    const n = Number(amountRaw);
    if (!Number.isFinite(n) || n <= 0) {
      return showFormError(form, '数量需要是大于 0 的数字；不清楚数量可以留空，表示「有存货」。');
    }
    amount = n;
  }

  let item;
  try {
    item = L.sanitizePantryItem({
      id: existing?.id,
      name,
      amount,
      unit: fd.get('unit') || '',
      category: fd.get('category') || '其他',
      expiresAt: fd.get('expiresAt') || '',
      createdAt: existing?.createdAt
    }, { now: Date.now() });
  } catch (error) {
    return showFormError(form, error.message);
  }

  const previous = data.pantry;
  data.pantry = existing
    ? data.pantry.map((entry) => (entry.id === existing.id ? item : entry))
    : [item, ...data.pantry];
  if (!saveData()) {
    data.pantry = previous;
    return showFormError(form, '保存失败：浏览器存储空间不足或处于无痕模式。');
  }

  const wasEdit = Boolean(existing);
  closeOverlayThen(() => {
    render();
    showToast(wasEdit ? `已更新「${item.name}」` : `已把「${item.name}」放进食材库`);
  });
}

function submitRecipe(form) {
  clearFormError(form);
  const fd = new FormData(form);
  const id = form.dataset.id || '';
  const existing = id ? data.recipes.find((recipe) => recipe.id === id) : null;
  const name = String(fd.get('name') || '').trim();
  if (!name) return showFormError(form, '给这道菜起个名字吧。');

  const rows = readRecipeIngredientRows(form);
  const badRow = rows.find((row) => !row.name && (row.amount || row.unit));
  if (badRow) return showFormError(form, `第 ${badRow.index + 1} 行食材还没有填名称。`);
  const filledRows = rows.filter((row) => row.name || row.amount || row.unit);
  if (!filledRows.length) return showFormError(form, '请至少添加一种食材。');

  const duplicate = data.recipes.some((recipe) => recipe.id !== existing?.id
    && recipe.name.trim().toLowerCase() === name.toLowerCase());
  if (duplicate) return showFormError(form, `菜谱库里已经有「${name}」了，换个名字或直接编辑原来那道吧。`);

  let recipe;
  try {
    recipe = L.normalizeRecipe({
      name,
      summary: fd.get('summary') || '',
      category: fd.get('category') || '其他',
      time: fd.get('time'),
      servings: fd.get('servings'),
      difficulty: fd.get('difficulty') || '简单',
      emoji: fd.get('emoji') || '',
      ingredients: filledRows.map((row) => ({
        name: row.name,
        amount: row.amount === '' ? null : row.amount,
        unit: row.unit,
        required: row.required
      })),
      steps: fd.get('steps') || '',
      tips: fd.get('tips') || '',
      tags: fd.get('tags') || ''
    }, {
      id: existing?.id,
      source: existing?.source || 'manual',
      favorite: existing?.favorite || false,
      createdAt: existing?.createdAt,
      importedAt: existing?.importedAt,
      now: Date.now()
    });
  } catch (error) {
    return showFormError(form, error.message);
  }

  const previous = data.recipes;
  data.recipes = existing
    ? data.recipes.map((entry) => (entry.id === existing.id ? recipe : entry))
    : [recipe, ...data.recipes];
  if (!saveData()) {
    data.recipes = previous;
    return showFormError(form, '保存失败：浏览器存储空间不足或处于无痕模式。');
  }

  const wasEdit = Boolean(existing);
  closeOverlayThen(() => {
    ui.tab = 'recipes';
    ui.recipeFilter = 'all';
    ui.recipeQuery = '';
    window.history.replaceState({ tab: 'recipes' }, '', '#recipes');
    render();
    window.scrollTo(0, 0);
    showToast(wasEdit ? `已更新「${recipe.name}」` : `菜谱「${recipe.name}」已收入菜谱库`);
  });
}

function submitExpense(form) {
  clearFormError(form);
  const id = form.dataset.id || '';
  const existing = id ? data.expenses.find((expense) => expense.id === id) : null;
  const fd = new FormData(form);
  const type = fd.get('type') === 'meal' ? 'meal' : 'purchase';
  const title = String(fd.get('title') || '').trim();
  if (!title) {
    return showFormError(form, type === 'meal' ? '请填写这顿饭吃了什么。' : '请填写买了什么食材。');
  }

  let expense;
  try {
    expense = L.sanitizeExpense({
      id: existing?.id,
      type,
      title,
      amount: fd.get('amount'),
      date: fd.get('date') || todayStr(),
      mealType: type === 'meal' ? (fd.get('mealType') || guessMealType()) : '',
      note: fd.get('note') || '',
      createdAt: existing?.createdAt
    }, { now: Date.now() });
  } catch (error) {
    return showFormError(form, error.message);
  }

  let updatedPantry = null;
  const addStock = !existing && type === 'purchase' && Boolean(form.querySelector('#expense-add-stock')?.checked);
  if (addStock) {
    const quantityRaw = String(form.querySelector('#stock-amount')?.value || '').trim();
    const quantity = Number(quantityRaw);
    if (quantityRaw === '' || !Number.isFinite(quantity) || quantity <= 0) {
      return showFormError(form, '补充库存时，请填写大于 0 的入库数量。');
    }
    const unit = String(form.querySelector('#stock-unit')?.value || '').trim();
    updatedPantry = L.addStockFromPurchase(data.pantry, {
      name: expense.title,
      amount: quantity,
      unit,
      now: Date.now()
    });
  }

  const previousExpenses = data.expenses;
  const previousPantry = data.pantry;
  data.expenses = existing
    ? data.expenses.map((entry) => (entry.id === existing.id ? expense : entry))
    : [expense, ...data.expenses];
  if (updatedPantry) data.pantry = updatedPantry;

  if (!saveData()) {
    data.expenses = previousExpenses;
    data.pantry = previousPantry;
    return showFormError(form, '保存失败：浏览器存储空间不足或处于无痕模式。');
  }

  const wasEdit = Boolean(existing);
  closeOverlayThen(() => {
    ui.tab = 'ledger';
    ui.ledgerFilter = 'all';
    ui.ledgerMonth = L.monthOf(expense.date);
    window.history.replaceState({ tab: 'ledger' }, '', '#ledger');
    render();
    window.scrollTo(0, 0);
    if (wasEdit) showToast(`已更新「${expense.title}」这笔记录`);
    else showToast(addStock
      ? `已记下 ¥${L.formatMoney(expense.amount)}，并更新了食材库存`
      : `已记下 ¥${L.formatMoney(expense.amount)} 的开销`);
  });
}

/* -------------------------------------------------------------------------- */
/* 删除与数据切换                                                              */
/* -------------------------------------------------------------------------- */

async function removePantry(id) {
  const item = data.pantry.find((entry) => entry.id === id);
  if (!item) return;
  const ok = await confirmDialog({
    title: '移除这项食材？',
    message: `「${item.name}」会从食材库移除，已有菜谱和账目不受影响。`,
    confirmText: '移除',
    danger: true
  });
  if (!ok) return;
  const previous = data.pantry;
  data.pantry = data.pantry.filter((entry) => entry.id !== id);
  if (!saveData()) {
    data.pantry = previous;
    return showToast('删除失败，请稍后再试', 'error');
  }
  closeOverlayThen(() => {
    render();
    showToast(`已移除「${item.name}」`);
  });
}

async function removeRecipe(id) {
  const recipe = data.recipes.find((entry) => entry.id === id);
  if (!recipe) return;
  const ok = await confirmDialog({
    title: '删除这道菜谱？',
    message: `「${recipe.name}」和它的食材、步骤都会被删除，且无法恢复。`,
    confirmText: '删除',
    danger: true
  });
  if (!ok) return;
  const previous = data.recipes;
  data.recipes = data.recipes.filter((entry) => entry.id !== id);
  if (!saveData()) {
    data.recipes = previous;
    return showToast('删除失败，请稍后再试', 'error');
  }
  closeOverlayThen(() => {
    ui.tab = 'recipes';
    ui.recipeFilter = 'all';
    ui.recipeQuery = '';
    window.history.replaceState({ tab: 'recipes' }, '', '#recipes');
    render();
    window.scrollTo(0, 0);
    showToast(`已删除「${recipe.name}」`);
  });
}

async function removeExpense(id) {
  const expense = data.expenses.find((entry) => entry.id === id);
  if (!expense) return;
  const ok = await confirmDialog({
    title: '删除这笔开销？',
    message: `「${expense.title}」¥${L.formatMoney(expense.amount)} 将被删除，且无法恢复。`,
    confirmText: '删除',
    danger: true
  });
  if (!ok) return;
  const previous = data.expenses;
  data.expenses = data.expenses.filter((entry) => entry.id !== id);
  if (!saveData()) {
    data.expenses = previous;
    return showToast('删除失败，请稍后再试', 'error');
  }
  closeOverlayThen(() => {
    render();
    showToast('已删除这笔记录');
  });
}

function replaceEverything(nextData, message, nextTab = 'home') {
  const previous = data;
  data = nextData;
  if (!saveData()) {
    data = previous;
    showToast('保存失败：浏览器存储空间不足或处于无痕模式', 'error');
    return false;
  }
  closeOverlayThen(() => {
    ui.tab = nextTab;
    ui.pantryQuery = '';
    ui.pantryCategory = '全部';
    ui.recipeFilter = 'all';
    ui.recipeQuery = '';
    ui.ledgerFilter = 'all';
    ui.ledgerMonth = currentMonth();
    window.history.replaceState({ tab: nextTab }, '', `#${nextTab}`);
    render();
    window.scrollTo(0, 0);
    showToast(message);
  });
  return true;
}

function chooseOnboarding(useSample) {
  data = useSample ? createSeedData(new Date()) : { ...L.emptyData(true) };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    showToast('浏览器无法保存数据，请检查隐私模式或存储空间', 'error');
  }
  ui.tab = 'home';
  ui.pantryQuery = '';
  ui.pantryCategory = '全部';
  ui.recipeFilter = 'all';
  ui.recipeQuery = '';
  ui.ledgerFilter = 'all';
  ui.ledgerMonth = currentMonth();
  window.history.replaceState({ tab: 'home' }, '', '#home');
  render();
  window.scrollTo(0, 0);
  if (useSample) showToast('示例厨房已备好，随便逛逛吧');
}

/* -------------------------------------------------------------------------- */
/* 收藏与导入                                                                  */
/* -------------------------------------------------------------------------- */

function toggleFavorite(id) {
  const recipe = data.recipes.find((entry) => entry.id === id);
  if (!recipe) return;
  const previous = recipe.favorite;
  recipe.favorite = !recipe.favorite;
  recipe.updatedAt = Date.now();
  if (!saveData()) {
    recipe.favorite = previous;
    return showToast('操作失败，请稍后再试', 'error');
  }
  const detailScroll = $('.detail-scroll')?.scrollTop || 0;
  render();
  if (ui.overlay?.type === 'detail') {
    const scroller = $('.detail-scroll');
    if (scroller) scroller.scrollTop = detailScroll;
  }
  showToast(recipe.favorite ? '已收藏，可在「已收藏」里找到' : '已取消收藏', 'info');
}

function updateImportFeedback() {
  const box = $('#import-feedback');
  if (box) box.innerHTML = V.renderImportFeedback(ui.importPreview, ui.importError);
}

function fillImportExample() {
  const textarea = $('#import-text');
  if (!textarea) return;
  const text = `\`\`\`json\n${JSON.stringify(IMPORT_EXAMPLE, null, 2)}\n\`\`\``;
  textarea.value = text;
  ui.importText = text;
  ui.importPreview = null;
  ui.importError = null;
  updateImportFeedback();
  textarea.focus();
  showToast('已填入示例，点击「解析并预览」试试', 'info');
}

function parseImportFromUI() {
  const textarea = $('#import-text');
  if (!textarea) return;
  ui.importText = textarea.value;
  ui.importPreview = null;
  ui.importError = null;
  try {
    const parsed = L.parseRecipeImport(textarea.value, { now: Date.now() });
    const seen = new Set(data.recipes.map((recipe) => recipe.name.trim().toLowerCase()));
    const fresh = [];
    let duplicateCount = 0;
    for (const recipe of parsed.recipes) {
      const key = recipe.name.trim().toLowerCase();
      if (seen.has(key)) duplicateCount += 1;
      else {
        seen.add(key);
        fresh.push(recipe);
      }
    }
    ui.importPreview = { recipes: fresh, duplicateCount, total: parsed.count };
  } catch (error) {
    ui.importError = error instanceof Error ? error.message : String(error);
  }
  updateImportFeedback();
  const feedback = $('#import-feedback');
  if (feedback && (ui.importError || ui.importPreview?.recipes.length)) {
    feedback.scrollIntoView({ behavior: 'smooth', block: ui.importError ? 'nearest' : 'center' });
  }
}

function confirmImportFromUI() {
  const preview = ui.importPreview;
  if (!preview || !preview.recipes.length) return;
  const now = Date.now();
  const imported = preview.recipes.map((recipe) => ({
    ...recipe,
    source: 'ai',
    importedAt: recipe.importedAt || now,
    updatedAt: now
  }));
  const previous = data.recipes;
  data.recipes = [...imported, ...data.recipes];
  if (!saveData()) {
    data.recipes = previous;
    return showToast('导入失败：浏览器存储空间不足', 'error');
  }
  const count = imported.length;
  closeOverlayThen(() => {
    ui.tab = 'recipes';
    ui.recipeFilter = 'all';
    ui.recipeQuery = '';
    window.history.replaceState({ tab: 'recipes' }, '', '#recipes');
    render();
    window.scrollTo(0, 0);
    showToast(`已导入 ${count} 道菜谱，并标记为 AI 总结`);
  });
}

async function handleImportFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 1024 * 1024) {
    input.value = '';
    await showAlert('文件太大了', '请选择 1MB 以内的 .json 或 .txt 文件；较大的内容可以直接粘贴。');
    return;
  }
  try {
    const text = await file.text();
    const textarea = $('#import-text');
    if (textarea) textarea.value = text;
    ui.importText = text;
    ui.importPreview = null;
    ui.importError = null;
    updateImportFeedback();
    showToast('已读取文件，点击「解析并预览」继续', 'info');
  } catch {
    await showAlert('读取文件失败', '没有读到文件内容，请重新选择或直接粘贴文本。');
  } finally {
    input.value = '';
  }
}

async function handleBackupFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    input.value = '';
    await showAlert('备份文件太大了', '请选择 5MB 以内的灶边数据备份文件。');
    return;
  }
  let restored;
  try {
    restored = L.parseBackup(await file.text(), { now: Date.now() });
  } catch (error) {
    input.value = '';
    await showAlert('备份导入失败', error instanceof Error ? error.message : '无法读取这个备份文件。');
    return;
  }
  input.value = '';
  const ok = await confirmDialog({
    title: '从备份恢复数据？',
    message: `备份里有 ${restored.pantry.length} 种食材、${restored.recipes.length} 道菜谱、${restored.expenses.length} 笔账目。恢复后会覆盖当前全部数据。`,
    confirmText: '覆盖并恢复',
    danger: true
  });
  if (!ok) return;
  replaceEverything(restored, '已从备份恢复，全部数据回来了');
}

/* -------------------------------------------------------------------------- */
/* 导出与复制                                                                  */
/* -------------------------------------------------------------------------- */

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportBackup() {
  if (!data.pantry.length && !data.recipes.length && !data.expenses.length) {
    showToast('还没有数据可以导出', 'info');
    return;
  }
  const backup = L.buildBackup(data, new Date());
  downloadFile(`灶边-数据备份-${todayStr()}.json`, JSON.stringify(backup, null, 2), 'application/json;charset=utf-8');
  showToast('已导出数据备份');
}

function exportCSV() {
  if (!data.expenses.length) {
    showToast('还没有账目可以导出', 'info');
    return;
  }
  downloadFile(`灶边-账本-${todayStr()}.csv`, `\uFEFF${L.expensesToCSV(data.expenses)}`, 'text/csv;charset=utf-8');
  showToast('已导出账本 CSV');
}

async function copyText(text, successMessage) {
  let ok = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.left = '-9999px';
      helper.style.top = '0';
      document.body.appendChild(helper);
      helper.select();
      ok = document.execCommand('copy');
      helper.remove();
    } catch {
      ok = false;
    }
  }
  showToast(ok ? successMessage : '复制没有成功，请点开下方「导入格式说明」手动选择内容', ok ? 'success' : 'error');
}

/* -------------------------------------------------------------------------- */
/* 事件处理                                                                    */
/* -------------------------------------------------------------------------- */

async function handleClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  if (target.classList.contains('dialog-backdrop')) {
    resolveDialog(false);
    return;
  }

  if (target.id === 'overlay-root' && ui.overlay && SHEET_OVERLAYS.has(ui.overlay.type)) {
    closeOverlayNow();
    return;
  }

  const actionEl = target.closest('[data-action]');
  if (!actionEl) return;
  if (actionEl instanceof HTMLButtonElement && actionEl.disabled) return;
  const action = actionEl.dataset.action;

  switch (action) {
    case 'dialog-confirm':
      resolveDialog(true);
      break;
    case 'dialog-cancel':
      resolveDialog(false);
      break;

    case 'switch-tab':
      switchTab(actionEl.dataset.tab);
      break;
    case 'go-recipes-ready':
      ui.tab = 'recipes';
      ui.recipeFilter = 'ready';
      ui.recipeQuery = '';
      window.history.replaceState({ tab: 'recipes' }, '', '#recipes');
      render();
      window.scrollTo(0, 0);
      break;
    case 'open-settings':
      openOverlay({ type: 'settings' });
      break;
    case 'open-import':
      openOverlay({ type: 'import' });
      break;
    case 'close-overlay':
      closeOverlayNow();
      break;
    case 'onboard-sample':
      chooseOnboarding(true);
      break;
    case 'onboard-empty':
      chooseOnboarding(false);
      break;

    case 'open-pantry-form':
      openOverlay({ type: 'pantry', id: actionEl.dataset.id || null });
      break;
    case 'set-pantry-category':
      ui.pantryCategory = actionEl.dataset.category || '全部';
      render();
      break;
    case 'clear-pantry-filter':
      ui.pantryCategory = '全部';
      ui.pantryQuery = '';
      render();
      break;
    case 'delete-pantry':
      if (actionEl.dataset.id) await removePantry(actionEl.dataset.id);
      break;

    case 'open-recipe':
      openOverlay({ type: 'detail', id: actionEl.dataset.id });
      break;
    case 'open-recipe-form':
      openOverlay({ type: 'recipe', id: actionEl.dataset.id || null });
      break;
    case 'set-recipe-filter':
      ui.recipeFilter = actionEl.dataset.filter || 'all';
      render();
      break;
    case 'clear-recipe-filters':
      ui.recipeFilter = 'all';
      ui.recipeQuery = '';
      render();
      break;
    case 'toggle-favorite':
      if (actionEl.dataset.id) toggleFavorite(actionEl.dataset.id);
      break;
    case 'recipe-add-ingredient': {
      const form = actionEl.closest('form');
      const rows = form?.querySelector('#recipe-ingredients');
      if (!rows) break;
      rows.insertAdjacentHTML('beforeend', V.ingredientRowHtml());
      rows.lastElementChild?.querySelector('.ing-name')?.focus();
      break;
    }
    case 'recipe-remove-ingredient': {
      const row = actionEl.closest('.ing-row');
      const rows = row?.parentElement;
      if (!row || !rows) break;
      if (rows.querySelectorAll('.ing-row').length <= 1) {
        showToast('至少保留一行食材', 'info');
        break;
      }
      row.remove();
      break;
    }
    case 'delete-recipe':
      if (actionEl.dataset.id) await removeRecipe(actionEl.dataset.id);
      break;
    case 'log-recipe-meal': {
      const recipe = data.recipes.find((entry) => entry.id === actionEl.dataset.id);
      if (!recipe) break;
      openOverlay({ type: 'expense', expenseType: 'meal', title: recipe.name, mealType: guessMealType() });
      break;
    }

    case 'set-ledger-filter':
      ui.ledgerFilter = actionEl.dataset.filter || 'all';
      render();
      break;
    case 'ledger-prev-month':
      ui.ledgerMonth = L.shiftMonth(ui.ledgerMonth, -1);
      render();
      break;
    case 'ledger-next-month': {
      const next = L.shiftMonth(ui.ledgerMonth, 1);
      if (next <= currentMonth()) {
        ui.ledgerMonth = next;
        render();
      }
      break;
    }
    case 'open-expense-form': {
      const id = actionEl.dataset.id || '';
      if (id) {
        openOverlay({ type: 'expense', id });
      } else {
        const expenseType = actionEl.dataset.type === 'meal' ? 'meal' : 'purchase';
        openOverlay({ type: 'expense', expenseType, title: '', mealType: guessMealType() });
      }
      break;
    }
    case 'delete-expense':
      if (actionEl.dataset.id) await removeExpense(actionEl.dataset.id);
      break;

    case 'copy-import-prompt':
      await copyText(AI_IMPORT_PROMPT, '已复制导入提示词，去发给 AI 吧');
      break;
    case 'fill-import-example':
      fillImportExample();
      break;
    case 'pick-import-file':
      $('#import-file')?.click();
      break;
    case 'parse-import':
      parseImportFromUI();
      break;
    case 'confirm-import':
      confirmImportFromUI();
      break;

    case 'export-backup':
      exportBackup();
      break;
    case 'export-csv':
      exportCSV();
      break;
    case 'pick-backup':
      $('#backup-file')?.click();
      break;
    case 'load-sample': {
      const ok = await confirmDialog({
        title: '重新载入示例数据？',
        message: '当前所有食材、菜谱和账目都会被示例数据替换，且无法撤销。建议先导出备份。',
        confirmText: '载入示例',
        danger: true
      });
      if (ok) replaceEverything(createSeedData(new Date()), '已重新载入示例数据');
      break;
    }
    case 'clear-all': {
      const ok = await confirmDialog({
        title: '清空所有数据？',
        message: '食材、菜谱和账目都会被永久删除，且无法恢复。建议先导出备份。',
        confirmText: '全部清空',
        danger: true
      });
      if (ok) replaceEverything({ ...L.emptyData(true) }, '已清空，一切从零开始');
      break;
    }
    default:
      break;
  }
}

function handleInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  if (target.id === 'pantry-search') {
    ui.pantryQuery = target.value;
    const list = $('#pantry-list');
    if (list) list.innerHTML = V.renderPantryList(data, ui);
    const label = $('#pantry-count-label');
    if (label) label.textContent = V.pantryCountLabel(data, ui);
    return;
  }
  if (target.id === 'recipe-search') {
    ui.recipeQuery = target.value;
    const list = $('#recipe-list');
    if (list) list.innerHTML = V.renderRecipeList(data, ui);
    return;
  }
  if (target.id === 'import-text') {
    ui.importText = target.value;
    if (ui.importPreview || ui.importError) {
      ui.importPreview = null;
      ui.importError = null;
      updateImportFeedback();
    }
  }
}

function handleChange(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.matches('input[name="type"]')) {
    const form = target.closest('form');
    if (form) syncExpenseFormType(form);
    return;
  }
  if (target.id === 'expense-add-stock') {
    const form = target.closest('form');
    if (form) syncStockExtra(form);
    return;
  }
  if (target.id === 'import-file') {
    void handleImportFile(target);
    return;
  }
  if (target.id === 'backup-file') {
    void handleBackupFile(target);
  }
}

function handleSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
  event.preventDefault();
  if (form.dataset.form === 'pantry') submitPantry(form);
  else if (form.dataset.form === 'recipe') submitRecipe(form);
  else if (form.dataset.form === 'expense') submitExpense(form);
}

function getFocusable(container) {
  return [...container.querySelectorAll('button:not([disabled]):not([hidden]), a[href], input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el instanceof HTMLElement && el.offsetParent !== null && !el.closest('[hidden]'));
}

function trapFocus(event, container) {
  const items = getFocusable(container);
  if (!items.length) {
    event.preventDefault();
    container.querySelector('.overlay-panel, .dialog-card')?.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey) {
    if (active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape') {
    if (dialogState) {
      event.preventDefault();
      resolveDialog(false);
      return;
    }
    if (ui.overlay) {
      event.preventDefault();
      closeOverlayNow();
      return;
    }
  }

  if (event.key === 'Tab') {
    if (dialogState) {
      trapFocus(event, $('#dialog-root'));
      return;
    }
    if (!data.onboarded || ui.overlay) {
      trapFocus(event, $('#overlay-root'));
      return;
    }
  }

  const active = document.activeElement;
  if (active instanceof HTMLElement && active.matches('[role="button"][data-action]')
    && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    active.click();
  }
}

/* -------------------------------------------------------------------------- */
/* 启动                                                                        */
/* -------------------------------------------------------------------------- */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol === 'file:') return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('[灶边] Service Worker 注册失败：', error);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function init() {
  const aside = $('#desktop-aside');
  if (aside) aside.innerHTML = V.renderDesktopAside();

  if (!window.location.hash || !TABS.includes(window.location.hash.slice(1))) {
    window.history.replaceState({ tab: ui.tab }, '', `#${ui.tab}`);
  }

  document.addEventListener('click', (event) => { void handleClick(event); });
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleChange);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('keydown', handleKeyDown);
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('hashchange', handleHashChange);

  render();
  registerServiceWorker();
}

init();
