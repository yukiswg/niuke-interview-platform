"""
AI enrichment pipeline — batch Gemini analysis for scraped items.
"""
from __future__ import annotations

import json
import yaml
from pathlib import Path
from typing import Optional

from ai.client import generate
from ai.memory import build_preference_prompt
from scraper.models import JobDescription, InterviewExperience, ScrapedItem


DEFAULT_CONFIG = Path(__file__).parent.parent / "config.yaml"


def analyse_jd_batch(
    items: list[JobDescription],
    context: str = "",
    preference_prompt: str = "",
    config_path: Path = DEFAULT_CONFIG,
) -> list[JobDescription]:
    """
    Analyse a batch of job descriptions with Gemini.
    Enriches: difficulty score, summary, tags, notes.
    """
    cfg = yaml.safe_load(config_path.read_text()) if config_path.exists() else {}
    ai_cfg = cfg.get("ai", {})
    model = ai_cfg.get("model", "gemini-2.5-flash")
    rate_limit = float(ai_cfg.get("rate_limit_seconds", 7.0))
    min_score = float(ai_cfg.get("min_score", 0))
    batch_size = int(ai_cfg.get("batch_size", 5))

    batches = [items[i : i + batch_size] for i in range(0, len(items), batch_size)]
    print(f"  [AI] Analysing {len(items)} JDs → {len(batches)} API calls")

    enriched: list[JobDescription] = []

    for i, batch in enumerate(batches):
        print(f"  [AI] JD Batch {i + 1}/{len(batches)}...")
        prompt = _build_jd_prompt(batch, context, preference_prompt)
        result = generate(prompt, model=model, rate_limit=rate_limit)

        analyses = result.get("analyses", [])
        for j, jd in enumerate(batch):
            ai = analyses[j] if j < len(analyses) else {}
            if ai:
                score = float(ai.get("score", 0))
                if min_score and score < min_score:
                    continue
                jd.difficulty = ai.get("difficulty", score / 20.0)  # scale 0-100 → 0-5
                jd.company.industry = ai.get("industry", jd.company.industry)
            enriched.append(jd)

    return enriched


def analyse_exp_batch(
    items: list[InterviewExperience],
    context: str = "",
    preference_prompt: str = "",
    config_path: Path = DEFAULT_CONFIG,
) -> list[InterviewExperience]:
    """
    Analyse a batch of interview experiences with Gemini.
    Enriches: difficulty score, summary, extracted questions.
    """
    cfg = yaml.safe_load(config_path.read_text()) if config_path.exists() else {}
    ai_cfg = cfg.get("ai", {})
    model = ai_cfg.get("model", "gemini-2.5-flash")
    rate_limit = float(ai_cfg.get("rate_limit_seconds", 7.0))
    batch_size = int(ai_cfg.get("batch_size", 5))

    batches = [items[i : i + batch_size] for i in range(0, len(items), batch_size)]
    print(f"  [AI] Analysing {len(items)} experiences → {len(batches)} API calls")

    enriched: list[InterviewExperience] = []

    for i, batch in enumerate(batches):
        print(f"  [AI] Exp Batch {i + 1}/{len(batches)}...")
        prompt = _build_exp_prompt(batch, context, preference_prompt)
        result = generate(prompt, model=model, rate_limit=rate_limit)

        analyses = result.get("analyses", [])
        for j, exp in enumerate(batch):
            ai = analyses[j] if j < len(analyses) else {}
            if ai:
                exp.difficulty_score = float(ai.get("difficulty_score", 0)) / 20.0
                exp.summary = ai.get("summary", exp.summary)
            enriched.append(exp)

    return enriched


def _build_jd_prompt(batch, context: str, preference_prompt: str) -> str:
    items_text = "\n\n".join(
        json.dumps(
            {
                "title": j.title,
                "company": j.company.name,
                "location": j.location,
                "salary": j.salary.raw_text,
                "tags": j.tags,
                "requirements": j.requirements[:5],
            },
            ensure_ascii=False,
        )
        for j in batch
    )

    return f"""你是职位分析助手。请分析以下 {len(batch)} 个算法工程师职位，返回 JSON。

# 用户背景
{context[:800] if context else "未提供"}

# 用户偏好
{preference_prompt if preference_prompt else "无特殊偏好"}

# 职位列表
{items_text}

# 输出格式
返回格式：{{"analyses": [{{"difficulty": <1.0-5.0>, "score": <0-100>, "industry": "<行业>", "notes": "<简短评语>"}} for each]}}
注意：难度 1.0=很简单，5.0=极难；相关性分数 90+=高度匹配，70-89=较好，<70=一般。"""


def _build_exp_prompt(batch, context: str, preference_prompt: str) -> str:
    items_text = "\n\n".join(
        json.dumps(
            {
                "title": e.title,
                "company": e.company,
                "position": e.position,
                "result": e.result,
                "difficulty": e.difficulty,
                "rounds": e.rounds,
                "content_preview": e.content[:500],
            },
            ensure_ascii=False,
        )
        for e in batch
    )

    return f"""你是面经分析助手。请分析以下 {len(batch)} 篇面试经验，返回 JSON。

# 用户背景
{context[:800] if context else "未提供"}

# 用户偏好
{preference_prompt if preference_prompt else "无特殊偏好"}

# 面经列表
{items_text}

# 输出格式
返回格式：{{"analyses": [{{"difficulty_score": <1.0-5.0>, "summary": "<2句话总结>", "relevance": "<与用户目标的相关性>"}} for each]}}
注意：difficulty_score 1.0=很简单，5.0=极难。"""
