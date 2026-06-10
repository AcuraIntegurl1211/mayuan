# 马原选择题复习网页

这是一个纯前端的本地选择题刷题应用，适合用来复习单选题和多选题。项目不需要后端、不需要数据库，也不依赖复杂框架，题目从本地 `questions.json` 读取，答题进度保存在浏览器 `localStorage` 中。

当前 `questions.json` 已从 `20260420《马原理》练习题` 文件夹中的 DOCX 题库批量抽取生成，共 341 题，其中单选题 192 道、多选题 149 道。

## 功能

- 支持单选题和多选题
- 支持顺序刷题、随机刷题、只刷错题、只刷收藏题
- 支持按章节、难度、题型筛选
- 支持提交判题、查看解析、上一题/下一题
- 答错自动加入错题本
- 支持收藏/取消收藏题目
- 支持清空错题本、从错题本移除单题
- 实时显示总题数、当前练习题数、已答题数、正确率、错题数、收藏数
- 刷新页面后尽量恢复当前题目、已选答案、提交状态、错题本、收藏和筛选条件
- 支持手机端自适应布局

## 文件结构

```text
.
├── index.html       # 页面结构
├── style.css        # 页面样式
├── script.js        # 刷题逻辑和本地存储
├── questions.json   # 题目数据
└── README.md        # 使用说明
```

## 题目格式

`questions.json` 是一个数组，每道题格式如下：

```json
{
  "id": 1,
  "type": "single",
  "chapter": "第一章",
  "difficulty": "简单",
  "tags": ["Java", "基础"],
  "question": "Java 中哪个关键字用于定义类？",
  "options": {
    "A": "class",
    "B": "function",
    "C": "define",
    "D": "struct"
  },
  "answer": ["A"],
  "explanation": "Java 使用 class 关键字来定义类。"
}
```

字段说明：

- `id`：题目编号，建议保持唯一
- `type`：`single` 表示单选题，`multiple` 表示多选题
- `chapter`：章节名称
- `difficulty`：难度，例如 `简单`、`中等`、`困难`
- `tags`：标签数组
- `question`：题干
- `options`：选项，可以是 A/B/C/D，也可以继续增加 E/F 等
- `answer`：正确答案，统一使用数组；单选题也写成数组，例如 `["A"]`
- `explanation`：题目解析

## 添加自己的题目

打开 `questions.json`，按照上面的格式继续追加题目即可。注意：

- 每道题的 `id` 不要重复
- 多选题的 `answer` 写入全部正确选项，例如 `["A", "C", "D"]`
- 选项顺序不影响判题，程序会排序后比较答案
- 修改 `questions.json` 后刷新网页即可加载新题

## 本地运行

推荐使用本地服务器打开项目：

```bash
python3 -m http.server 8000
```

然后在浏览器打开：

```text
http://localhost:8000
```

如果直接双击 `index.html` 无法读取 `questions.json`，请使用上面的本地服务器方式打开网页。
