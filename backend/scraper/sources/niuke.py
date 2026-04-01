"""
Niuke.com — Interview Experiences scraper.

Method:
  - HTML scraping: fetch experience listing pages, extract post links,
    then parse each post's embedded JSON (window.__INITIAL_STATE__) for
    title, company, content, and interview questions.

Niuke (牛客网) is a Chinese tech interview / job platform.
"""
from __future__ import annotations

import json
import logging
import time
import re
import yaml
from datetime import datetime, timezone
from pathlib import Path

from bs4 import BeautifulSoup
from typing import Optional

from scraper.http_client import NiukeClient
from scraper.models import (
    JobDescription,
    InterviewExperience,
    CompanyInfo,
    SalaryInfo,
    InterviewQuestion,
)
from scraper.filters import normalize_salary, TextFilter

logger = logging.getLogger(__name__)

BASE_URL = "https://www.nowcoder.com"

# Experience tag IDs on nowcoder.com
EXPERIENCE_TAGS = {
    645: "AI/大模型",
    639: "面经综合",
    644: "前端",      # kept for breadth; filter will drop irrelevant ones
}

# Regex patterns to extract company name from post titles like
# "小红书 AI应用开发 一面" or "【字节跳动】算法工程师面经"
_COMPANY_FROM_TITLE = re.compile(
    r"^(?:【(.+?)】|(.+?)\s)"
)


# =============================================================================
# HTML-based Experience Listing Scraper
# =============================================================================

def _list_experience_posts(
    client: NiukeClient,
    tag_id: int = 645,
    page: int = 1,
) -> list[dict]:
    """
    Scrape the experience listing page and return a list of
    {"id": str, "title": str} dicts for each post found.
    """
    url = f"{BASE_URL}/discuss/experience"
    params = {"tagId": tag_id, "order": 3, "page": page}
    posts = []
    seen: set[str] = set()

    try:
        html = client.get_html(url, params=params)
        soup = BeautifulSoup(html, "lxml")

        for link in soup.select('a[href*="/discuss/"]'):
            href = link.get("href", "")
            m = re.search(r"/discuss/(\d+)", href)
            if not m or m.group(1) in seen:
                continue
            seen.add(m.group(1))
            text = link.get_text(strip=True)
            if len(text) > 15:
                posts.append({"id": m.group(1), "title": text[:200]})

    except Exception as e:
        logger.warning(f"[List] tag={tag_id} page={page} failed: {e}")

    return posts


def _fetch_experience_detail(
    client: NiukeClient,
    post_id: str,
) -> Optional[InterviewExperience]:
    """
    Fetch a single discuss post page and extract interview data
    from the embedded JSON in the page source.
    """
    url = f"{BASE_URL}/discuss/{post_id}"
    try:
        html = client.get_html(url)
    except Exception as e:
        logger.warning(f"[Detail] {post_id} fetch failed: {e}")
        return None

    # --- Extract fields via simple string search in the raw HTML ---
    # The page embeds post data as JSON properties in its JS bundle.

    def _extract_str(key: str, max_len: int = 50000) -> str:
        """Pull a JSON string value for a given key from the raw HTML."""
        pattern = f'"{key}":"'
        idx = html.find(pattern)
        if idx < 0:
            return ""
        start = idx + len(pattern)
        # Walk forward to find the unescaped closing quote
        i = start
        while i < len(html) and i < start + max_len:
            if html[i] == '"' and (i == start or html[i - 1] != '\\'):
                raw = html[start:i]
                # Decode JSON-style unicode escapes (\uXXXX) without
                # breaking already-decoded UTF-8 Chinese characters.
                def _replace_unicode_escape(m):
                    return chr(int(m.group(1), 16))
                raw = re.sub(r'\\u([0-9a-fA-F]{4})', _replace_unicode_escape, raw)
                raw = raw.replace("\\n", "\n").replace("\\t", "\t")
                raw = raw.replace('\\"', '"').replace("\\\\", "\\")
                return raw
            i += 1
        return ""

    title = _extract_str("title") or _extract_str("postTitle")
    rich_text = _extract_str("richText")
    company = _extract_str("companyName")
    author_name = _extract_str("nickName") or _extract_str("userName")

    if not title and not rich_text:
        logger.debug(f"[Detail] {post_id}: no title/content found")
        return None

    # Parse HTML content to plain text
    content_soup = BeautifulSoup(rich_text, "lxml")
    content_text = content_soup.get_text(separator="\n", strip=True)

    # If company not found in JSON field, try extracting from title
    if not company:
        m = _COMPANY_FROM_TITLE.match(title)
        if m:
            company = m.group(1) or m.group(2) or ""

    # Extract questions from content (numbered items or headers)
    questions = _extract_questions(content_text)

    # Guess position from title
    position = ""
    for kw in ["算法", "Agent", "大模型", "AI", "推荐", "搜索", "CV", "NLP", "后端", "前端"]:
        if kw in title:
            position = kw + "工程师"
            break

    return InterviewExperience(
        url=f"{BASE_URL}/discuss/{post_id}",
        title=title,
        company=company,
        position=position,
        author=author_name,
        questions=questions,
        content=content_text[:5000],  # cap to avoid huge blobs
        tags=_extract_tags(title + " " + content_text[:500]),
        source="niuke",
        scraped_at=datetime.now(timezone.utc).isoformat(),
    )


def _extract_questions(text: str) -> list[InterviewQuestion]:
    """
    Pull individual interview questions from the post content.
    Looks for numbered items like "1. xxx" or "Q: xxx".
    """
    questions: list[InterviewQuestion] = []
    # Match lines starting with a number, or "Q:" or "问:"
    for m in re.finditer(
        r"(?:^|\n)\s*(?:\d{1,2}[\.\、\)\s]|[Qq][:：]|问[:：])\s*(.+)",
        text,
    ):
        q_text = m.group(1).strip()
        if len(q_text) > 5 and len(q_text) < 500:
            qtype = _classify_question(q_text)
            questions.append(InterviewQuestion(question=q_text, question_type=qtype))

    return questions


def _classify_question(text: str) -> str:
    """Rough classification of a question."""
    if any(k in text for k in ["代码", "算法", "LeetCode", "排序", "数组", "链表", "树", "手撕"]):
        return "编程题"
    if any(k in text for k in ["设计", "架构", "系统", "高并发", "分布式"]):
        return "系统设计"
    if any(k in text for k in ["项目", "实习", "做过", "负责"]):
        return "项目深挖"
    if any(k in text for k in ["优缺点", "为什么", "团队", "冲突", "职业"]):
        return "行为面试"
    return "八股文"


_TAG_KEYWORDS = {
    "Agent": ["agent", "Agent", "智能体", "tool calling", "function calling"],
    "RAG": ["RAG", "rag", "检索增强", "向量检索", "知识库"],
    "LLM": ["大模型", "LLM", "llm", "GPT", "Transformer", "transformer"],
    "RLHF": ["RLHF", "rlhf", "DPO", "对齐", "reward"],
    "推荐系统": ["推荐", "召回", "排序", "CTR"],
    "多模态": ["多模态", "CLIP", "视觉", "图像"],
    "Fine-tuning": ["微调", "fine-tune", "LoRA", "lora", "SFT"],
}


def _extract_tags(text: str) -> list[str]:
    """Extract skill tags from text."""
    tags = []
    for tag, keywords in _TAG_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            tags.append(tag)
    return tags


# =============================================================================
# Helpers
# =============================================================================

def _split_bullets(text: str) -> list[str]:
    """Split bullet point strings into a clean list."""
    if not text:
        return []
    items = re.split(r"[；;；\n\r·•]", text)
    return [s.strip() for s in items if s.strip()]


def _split_list(value) -> list[str]:
    """Normalise a list-like field."""
    if isinstance(value, list):
        return [str(v).strip() for v in value if v]
    if isinstance(value, str):
        return [s.strip() for s in re.split(r"[,，、\n]", value) if s.strip()]
    return []


# =============================================================================
# Main entry point for this source
# =============================================================================

def fetch(keyword: str = "算法工程师", max_pages: int = 5) -> list:
    """
    Top-level fetch function used by main.py.
    Scrapes interview experience posts from Niuke's experience pages
    (HTML-based), extracting questions and metadata from each post.
    """
    config = yaml.safe_load((Path(__file__).parent.parent.parent / "config.yaml").read_text())
    scraper_cfg = config.get("scraper", {})

    import os
    username = os.environ.get("NIUKE_USERNAME", "")
    password = os.environ.get("NIUKE_PASSWORD", "")

    client = NiukeClient(username=username, password=password)
    client.rate_limit = float(scraper_cfg.get("rate_limit_seconds", 2.0))
    client.max_retries = int(scraper_cfg.get("max_retries", 3))

    all_items: list = []
    seen_ids: set[str] = set()
    text_filter = TextFilter.from_config()

    # Scrape all available tags to maximize coverage
    tags_to_scrape = [645, 639, 641, 642, 643, 644, 649]

    try:
        for tag_id in tags_to_scrape:
            tag_name = EXPERIENCE_TAGS.get(tag_id, str(tag_id))
            logger.info(f"[Niuke] Scraping tag '{tag_name}' (id={tag_id})...")

            for page in range(1, max_pages + 1):
                logger.info(f"[Niuke] tag={tag_id} page={page}...")

                posts = _list_experience_posts(client, tag_id=tag_id, page=page)
                if not posts:
                    logger.info(f"[Niuke] No more posts at tag={tag_id} page={page}")
                    break

                for post_info in posts:
                    pid = post_info["id"]
                    if pid in seen_ids:
                        continue
                    seen_ids.add(pid)

                    exp = _fetch_experience_detail(client, pid)
                    if not exp:
                        continue

                    # Apply text filter (include content snippet for matching)
                    combined = f"{exp.title} {exp.company} {' '.join(exp.tags)} {exp.content[:300]}"
                    if not text_filter.is_relevant(combined):
                        logger.debug(f"  [SKIP] {exp.title} (filter)")
                        continue

                    all_items.append(exp)
                    logger.info(
                        f"  [OK] {exp.title} @ {exp.company} "
                        f"({len(exp.questions)} questions)"
                    )

                time.sleep(client.rate_limit)

    finally:
        client.close()

    logger.info(f"[Niuke] Total experiences collected: {len(all_items)}")
    return all_items
