# Niuke Interview Platform

一个用于整理牛客网岗位信息和面经内容的全栈项目，包含：

- `backend/`: Python 爬虫与数据处理逻辑
- `frontend/`: React + Vite 前端展示站点

## 项目结构

```text
niuke-interview-platform/
├── backend/
│   ├── scraper/        # 牛客抓取逻辑
│   ├── storage/        # SQLite 存储
│   ├── ai/             # AI 分析与推荐
│   ├── tests/          # pytest 测试
│   └── data/           # 运行时产物目录（默认不提交）
└── frontend/
    ├── src/            # React 页面与组件
    ├── public/data/    # 前端示例数据
    └── package.json
```

## Backend

环境要求：

- Python 3.10+
- 可选：Playwright（用于渲染动态页面）

启动方式：

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m scraper.main --max-pages 3
```

如果需要启用 Playwright：

```bash
python -m playwright install
```

常用命令：

```bash
python -m scraper.main --stats
python -m scraper.main --export-json
pytest
```

## Frontend

环境要求：

- Node.js 18+

启动方式：

```bash
cd frontend
npm install
npm run dev
```

构建：

```bash
npm run build
```

前端当前直接读取 `frontend/public/data/*.json` 里的静态数据，可用于本地展示和部署演示。

## 说明

- 仓库默认不提交运行生成的数据库、日志和抓取结果。
- `backend/profile/context.md` 为本地个性化配置，仓库中仅保留模板文件。
- 如果后续要把后端产出的数据接到前端，可以将处理后的 JSON 输出到 `frontend/public/data/`。
