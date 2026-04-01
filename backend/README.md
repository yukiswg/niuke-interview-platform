# Backend

牛客网内容抓取与数据处理后端。

主要能力：

- 抓取岗位与面经内容
- 计算时效性与去重
- 写入 SQLite
- 导出 JSON
- 可选 AI 分析增强

快速开始：

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m scraper.main --max-pages 3
```

测试：

```bash
pytest
```
