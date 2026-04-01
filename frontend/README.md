# Frontend

基于 React + TypeScript + Vite 的面试题库展示前端。

当前页面包含：

- 数据总览 Dashboard
- 面经墙
- 题库检索
- LeetCode 题目页
- 学习指南与精选题库

## 启动

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
```

## 数据来源

前端当前通过静态文件读取数据：

- `public/data/questions.json`
- `public/data/premium.json`
- `public/data/experiences.json`
- `public/data/leetcode.json`
- `public/data/stats.json`

如果后续要接真实接口，可以将 `src/hooks/useData.ts` 中的静态路径替换为后端 API。
