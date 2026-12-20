import {
  SCHEMA_VERSION, addDays, toDateStr, normalizeRecipe, sanitizePantryItem, sanitizeExpense, uid
} from './logic.js';

/** 生成一份日期永远「新鲜」的示例厨房，方便第一次打开时体验完整流程。 */
export function createSeedData(now = new Date()) {
  const timestamp = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const today = toDateStr(now instanceof Date ? now : new Date(timestamp));
  const pantryRaw = [
    ['番茄', 3, '个', '蔬菜', 2],
    ['鸡蛋', 6, '个', '肉蛋', 8],
    ['小葱', 1, '把', '蔬菜', 1],
    ['土豆', 500, '克', '蔬菜', 12],
    ['鸡胸肉', 300, '克', '肉蛋', 1],
    ['青椒', 2, '个', '蔬菜', 4],
    ['洋葱', 1, '个', '蔬菜', 10],
    ['大米', 1000, '克', '主食', 45],
    ['牛奶', 1, '盒', '豆乳', 3],
    ['吐司', 4, '片', '主食', 1],
    ['生抽', 1, '瓶', '调味', 90],
    ['食用油', 1, '瓶', '调味', 120],
    ['嫩豆腐', 1, '盒', '豆乳', 0]
  ];

  const pantry = pantryRaw.map(([name, amount, unit, category, expiryOffset], index) => sanitizePantryItem({
    id: uid('ing'),
    name,
    amount,
    unit,
    category,
    expiresAt: addDays(today, expiryOffset),
    createdAt: timestamp - (index + 1) * 3600000
  }, { now: timestamp - (index + 1) * 3600000 }));

  const pc = (name, amount, unit, required = true) => ({ name, amount, unit, required });

  const recipeDrafts = [
    {
      name: '番茄炒蛋', summary: '酸甜多汁的番茄裹住嫩滑鸡蛋，十几分钟就能端上桌的国民家常菜。',
      category: '家常菜', time: 15, servings: 2, difficulty: '简单', emoji: '🍅',
      tags: ['下饭', '新手友好', '15分钟快手'], favorite: true,
      ingredients: [pc('番茄', 2, '个'), pc('鸡蛋', 3, '个'), pc('小葱', 1, '根', false), pc('食用油', 1, '勺', false), pc('盐', 2, '克', false), pc('白糖', 1, '小勺', false)],
      steps: [
        '番茄顶部划十字，用开水烫 30 秒后去皮，切成小块；小葱切末。',
        '鸡蛋加一小撮盐打散。热锅放油，倒入蛋液，半凝固时用铲子推散，盛出备用。',
        '原锅补少许油，下番茄块中火翻炒出汁，加盐和白糖调味。',
        '倒回鸡蛋快速翻匀，让蛋块裹上番茄汁，撒葱花即可出锅。'
      ],
      tips: '想要汤汁更浓，番茄可以多炒一会儿；鸡蛋不要炒太老，口感更嫩。'
    },
    {
      name: '土豆鸡胸肉焖饭', summary: '有肉有菜的一锅焖饭，米饭吸饱鸡汁和土豆的绵香，省事又满足。',
      category: '主食', time: 40, servings: 2, difficulty: '适中', emoji: '🍲',
      tags: ['一锅出', '饱腹', '便当'], favorite: true,
      ingredients: [pc('大米', 200, '克'), pc('鸡胸肉', 180, '克'), pc('土豆', 200, '克'), pc('洋葱', 0.5, '个'), pc('生抽', 1, '勺', false), pc('食用油', 1, '勺', false), pc('黑胡椒', 1, '克', false), pc('小葱', 1, '根', false)],
      steps: [
        '大米洗净后浸泡 10 分钟；鸡胸肉切小丁，加生抽和黑胡椒抓匀，腌 10 分钟。',
        '土豆和洋葱去皮切丁，小葱切末备用。',
        '锅中放少许油，下鸡肉丁炒至变色，再加入土豆丁和洋葱丁翻炒 1 分钟。',
        '把炒好的配料连同大米放入电饭煲，加入比平时煮饭略少一点的水，按正常煮饭程序。',
        '煮好后不要马上开盖，焖 5 分钟，再拌入葱花即可。'
      ],
      tips: '水量比平时煮饭略少一点，米饭更分明；想更入味可以加半勺老抽上色。'
    },
    {
      name: '青椒土豆丝', summary: '脆爽的土豆丝配上清香青椒，刀工不重要，大火快炒到位就好吃。',
      category: '快手菜', time: 15, servings: 2, difficulty: '简单', emoji: '🥔',
      tags: ['爽脆', '下饭', '素食'], favorite: false,
      ingredients: [pc('土豆', 300, '克'), pc('青椒', 1, '个'), pc('蒜', 2, '瓣', false), pc('醋', 1, '勺', false), pc('盐', 2, '克', false), pc('食用油', 1, '勺', false)],
      steps: [
        '土豆和青椒切成细丝；土豆丝放入清水中泡去表面淀粉，捞出沥干。',
        '热锅放油，下蒜末爆香。',
        '倒入土豆丝，大火快速翻炒约 1 分钟。',
        '加入青椒丝和盐，沿锅边淋入醋，继续大火翻炒至土豆丝断生即可。'
      ],
      tips: '土豆丝泡水后一定要沥干，大火快炒才够脆。'
    },
    {
      name: '低脂鸡胸西兰花', summary: '嫩煎鸡胸配清爽西兰花，高蛋白低负担，工作日午餐也能吃得很认真。',
      category: '轻食', time: 25, servings: 1, difficulty: '适中', emoji: '🥗',
      tags: ['高蛋白', '轻食', '健身'], favorite: false,
      ingredients: [pc('鸡胸肉', 200, '克'), pc('西兰花', 1, '颗'), pc('橄榄油', 1, '勺', false), pc('黑胡椒', 1, '克', false), pc('盐', 2, '克', false), pc('柠檬', 0.5, '个', false)],
      steps: [
        '鸡胸肉横切成两片，用刀背轻轻拍松，加盐和黑胡椒腌 10 分钟。',
        '西兰花掰成小朵，沸水中加少许盐，焯 1–2 分钟后捞出。',
        '平底锅刷一层薄油，中火将鸡胸肉每面煎约 2 分钟，至表面金黄、内部熟透。',
        '鸡胸肉静置 2 分钟后切片，与西兰花一起摆盘，挤上柠檬汁即可。'
      ],
      tips: '鸡胸肉煎好后静置 2 分钟再切，肉汁不容易流失。'
    },
    {
      name: '番茄豆腐汤', summary: '酸鲜开胃的番茄汤底，配上滑嫩豆腐，冷天里喝一碗特别舒服。',
      category: '汤羹', time: 20, servings: 2, difficulty: '简单', emoji: '🍲',
      tags: ['暖胃', '低脂', '快手汤'], favorite: false,
      ingredients: [pc('番茄', 1, '个'), pc('嫩豆腐', 1, '盒'), pc('鸡蛋', 1, '个', false), pc('小葱', 1, '根', false), pc('盐', 2, '克', false), pc('香油', 2, '滴', false)],
      steps: [
        '番茄切小块，嫩豆腐切成小方块，鸡蛋打散，小葱切末。',
        '锅中放少许油，下番茄块炒出汁水，加入约 600 毫升热水煮开。',
        '放入豆腐块，转小火煮 3 分钟，让豆腐入味。',
        '转圈淋入蛋液形成蛋花，加盐和香油调味，撒上葱花即可。'
      ],
      tips: '豆腐下锅后用勺背轻轻推动，不要大力翻搅，才能保持完整。'
    },
    {
      name: '青椒肉丝', summary: '青椒清香微辣，肉丝滑嫩入味，是米饭最可靠的老搭档。',
      category: '家常菜', time: 20, servings: 2, difficulty: '适中', emoji: '🫑',
      tags: ['下饭', '经典小炒'], favorite: false,
      ingredients: [pc('猪里脊', 200, '克'), pc('青椒', 2, '个'), pc('蒜', 2, '瓣', false), pc('生抽', 1, '勺', false), pc('淀粉', 1, '勺', false), pc('食用油', 1, '勺', false), pc('盐', 2, '克', false)],
      steps: [
        '猪里脊切细丝，加生抽、淀粉和一小勺清水抓匀，腌 10 分钟；青椒切丝，蒜切末。',
        '热锅放油，下肉丝快速滑散，变色后盛出备用。',
        '原锅留底油，爆香蒜末，倒入青椒丝大火翻炒至断生。',
        '倒回肉丝，加盐调味，快速翻炒均匀即可出锅。'
      ],
      tips: '肉丝逆着纹理切，再加一点淀粉抓匀，炒出来会更嫩。'
    },
    {
      name: '牛奶吐司布丁', summary: '外脆里嫩的烤布丁，把快吃完的吐司和牛奶变成一份温暖甜品。',
      category: '甜品', time: 30, servings: 2, difficulty: '简单', emoji: '🍞',
      tags: ['早餐', '消耗吐司', '少糖'], favorite: true,
      ingredients: [pc('吐司', 3, '片'), pc('牛奶', 1, '盒'), pc('鸡蛋', 2, '个'), pc('白糖', 10, '克', false), pc('黄油', 10, '克', false)],
      steps: [
        '吐司切成小块，放入可以进烤箱的碗中。',
        '鸡蛋、牛奶和白糖搅匀，过筛后倒在吐司上，让每一块都吸饱蛋奶液。',
        '表面点上几小块黄油，放入预热到 180℃ 的烤箱。',
        '烤 15–18 分钟，直到表面金黄、中心凝固即可。'
      ],
      tips: '没有烤箱可以用空气炸锅 170℃ 烤约 12 分钟，中途观察上色。'
    },
    {
      name: '葱油拌面', summary: '焦香葱油裹住每一根面条，酱香浓郁，简单的食材也有大满足。',
      category: '主食', time: 15, servings: 1, difficulty: '简单', emoji: '🍜',
      tags: ['面食', '深夜食堂', '快手'], favorite: false,
      ingredients: [pc('面条', 150, '克'), pc('小葱', 1, '把'), pc('生抽', 2, '勺', false), pc('老抽', 0.5, '勺', false), pc('白糖', 1, '小勺', false), pc('食用油', 3, '勺', false)],
      steps: [
        '小葱洗净沥干，切成约 5 厘米长的葱段，葱白和葱绿分开放。',
        '冷锅倒入食用油，先下葱白小火慢熬，再下葱绿，熬到葱段微焦变脆后捞出。',
        '关火后趁热加入生抽、老抽和白糖，利用余温搅匀成葱油酱汁。',
        '面条煮熟后过一遍温水沥干，淋上葱油酱汁和焦葱段，拌匀即可。'
      ],
      tips: '全程小火慢慢熬葱，葱香才会完全释放；酱汁本身有咸味，不用额外加盐。'
    },
    {
      name: '番茄土豆炖牛腩', summary: '牛腩炖到软烂，番茄的酸甜和土豆的绵密融进浓郁汤汁，值得周末慢慢等。',
      category: '家常菜', time: 90, servings: 3, difficulty: '进阶', emoji: '🥩',
      tags: ['硬菜', '周末慢炖', '汤汁浓郁'], favorite: false,
      ingredients: [pc('牛腩', 500, '克'), pc('番茄', 3, '个'), pc('土豆', 200, '克'), pc('洋葱', 1, '个'), pc('番茄酱', 2, '勺', false), pc('生抽', 1, '勺', false), pc('姜', 3, '片', false), pc('盐', 3, '克', false)],
      steps: [
        '牛腩切大块，冷水下锅，加两片姜煮开撇去浮沫，捞出沥干。',
        '番茄切块，土豆和洋葱切滚刀块。',
        '锅中少油，下洋葱和番茄炒软出汁，加入牛腩、生抽和番茄酱翻炒均匀。',
        '加入没过食材的热水和剩余姜片，大火煮开后转小火，盖盖炖 60 分钟。',
        '放入土豆块继续炖 20 分钟，至牛腩软烂、汤汁浓稠，加盐调味即可。'
      ],
      tips: '中途需要加水时一定加热水，冷水会让肉质收紧；汤汁留多一点拌饭更好吃。'
    }
  ];

  const recipes = recipeDrafts.map((draft, index) => normalizeRecipe(draft, {
    id: uid('recipe'),
    source: 'sample',
    favorite: Boolean(draft.favorite),
    createdAt: timestamp - (index + 1) * 1800000,
    now: timestamp - (index + 1) * 1800000
  }));

  const expenseDrafts = [
    { offset: 0, type: 'purchase', title: '番茄、鸡蛋', amount: 16.8, note: '菜市场' },
    { offset: 0, type: 'meal', title: '豆浆和饭团', amount: 8.5, mealType: '早餐', note: '' },
    { offset: 0, type: 'meal', title: '公司食堂午餐', amount: 18, mealType: '午餐', note: '' },
    { offset: -1, type: 'purchase', title: '鸡胸肉 300克', amount: 13.9, note: '' },
    { offset: -1, type: 'meal', title: '番茄豆腐汤配米饭', amount: 12.5, mealType: '晚餐', note: '在家做' },
    { offset: -2, type: 'purchase', title: '牛奶、吐司', amount: 21.5, note: '' },
    { offset: -2, type: 'meal', title: '牛奶吐司布丁', amount: 9.8, mealType: '早餐', note: '' },
    { offset: -3, type: 'meal', title: '青椒肉丝盖饭', amount: 22, mealType: '午餐', note: '楼下小馆' },
    { offset: -5, type: 'purchase', title: '大米 5千克', amount: 39.9, note: '' },
    { offset: -5, type: 'meal', title: '番茄炒蛋 + 米饭', amount: 11, mealType: '晚餐', note: '在家做' },
    { offset: -7, type: 'purchase', title: '青椒、土豆', amount: 9.6, note: '' },
    { offset: -9, type: 'meal', title: '葱油拌面', amount: 16, mealType: '晚餐', note: '' }
  ];

  const expenses = expenseDrafts.map((draft, index) => sanitizeExpense({
    id: uid('expense'),
    type: draft.type,
    title: draft.title,
    amount: draft.amount,
    date: addDays(today, draft.offset),
    mealType: draft.mealType || '',
    note: draft.note || '',
    createdAt: timestamp - index * 60000
  }, { now: timestamp - index * 60000 }));

  return { schemaVersion: SCHEMA_VERSION, onboarded: true, pantry, recipes, expenses };
}
