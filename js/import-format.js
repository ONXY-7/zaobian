/** 给 AI 的导入提示词与示例，应用内「导入 AI 菜谱」和 README 共用同一份格式。 */

export const AI_IMPORT_PROMPT = `请把下面的菜谱整理成「灶边」App 可以导入的 JSON。

只输出一个 \`\`\`json 代码块，不要输出任何其他文字。格式必须严格如下：
{
  "recipes": [
    {
      "name": "菜名",
      "summary": "一句话介绍这道菜的口味或特点（40 字以内）",
      "category": "家常菜",
      "time": 20,
      "servings": 2,
      "difficulty": "简单",
      "emoji": "🍅",
      "ingredients": [
        { "name": "番茄", "amount": 2, "unit": "个", "required": true },
        { "name": "盐", "amount": 2, "unit": "克", "required": false }
      ],
      "steps": ["第一步的完整做法", "第二步的完整做法"],
      "tips": "一句实用的小贴士，没有就留空字符串",
      "tags": ["下饭", "新手友好"]
    }
  ]
}

填写要求：
1. category 只能是：家常菜、快手菜、汤羹、主食、轻食、甜品、其他。
2. difficulty 只能是：简单、适中、进阶。
3. emoji 选一个最贴切的食物表情。
4. ingredients 要列全食材和调料。主料、配料 required 填 true；盐、油、糖、生抽、葱姜蒜等可按口味增减的调料 required 填 false。
5. amount 用数字，不要写“适量”；实在无法量化时 amount 填 null、unit 填 ""。
6. unit 用常见单位（个、根、片、克、毫升、勺、盒等），同一道菜里保持统一。
7. steps 每一步写清一个动作，按顺序放进数组。
8. 如果原文包含多道菜，就把它们都放进 recipes 数组。
9. 只输出合法 JSON，不要加注释，不要遗漏引号或逗号。

下面是我要总结的菜谱：`;

export const IMPORT_EXAMPLE = {
  recipes: [
    {
      name: '香菇滑鸡',
      summary: '鸡肉滑嫩、香菇浓香，酱汁拌饭尤其好吃。',
      category: '家常菜',
      time: 30,
      servings: 2,
      difficulty: '适中',
      emoji: '🍗',
      ingredients: [
        { name: '鸡腿肉', amount: 300, unit: '克', required: true },
        { name: '干香菇', amount: 6, unit: '朵', required: true },
        { name: '姜', amount: 3, unit: '片', required: false },
        { name: '生抽', amount: 1, unit: '勺', required: false },
        { name: '淀粉', amount: 1, unit: '勺', required: false }
      ],
      steps: [
        '干香菇提前泡发后切片，泡香菇的水过滤留用；鸡腿肉切块。',
        '鸡块加生抽、淀粉抓匀，腌制 10 分钟。',
        '锅中少油爆香姜片，下鸡块煎至表面变色。',
        '加入香菇和两勺香菇水，盖盖中小火焖 12 分钟，最后大火收汁即可。'
      ],
      tips: '用泡香菇的水一起焖，香味会更浓；没有干香菇也可以用鲜香菇 6 朵代替。',
      tags: ['下饭', '家常', '一锅出']
    }
  ]
};
