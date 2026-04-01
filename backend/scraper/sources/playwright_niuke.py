"""
Niuke.com — Playwright-based scraper for JS-rendered pages.

Method: Playwright (headless Chromium) to render pages, scroll for more
content, and extract interview experiences that are invisible to plain
HTTP scraping.

Falls back gracefully if Playwright is not installed.
"""
from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timezone
from typing import Optional

from bs4 import BeautifulSoup

from scraper.models import InterviewExperience, InterviewQuestion
from scraper.sources.niuke import (
    _extract_questions,
    _extract_tags,
    _COMPANY_FROM_TITLE,
)

logger = logging.getLogger(__name__)

# Experience tag IDs on nowcoder.com
TAGS_TO_SCRAPE = [
    (645, "AI/大模型"),
    (639, "面经综合"),
    (641, "iOS/C++"),
    (644, "前端"),
    (649, "PHP/Go"),
]


def _scroll_and_collect(page, max_scrolls: int = 15) -> list[dict]:
    """
    Scroll down the listing page to trigger JS lazy-loading,
    collecting all discuss post links.
    """
    posts = {}
    prev_count = 0
    stale_rounds = 0

    for i in range(max_scrolls):
        # Scroll to bottom
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        time.sleep(1.5)

        # Collect links
        links = page.query_selector_all('a[href*="/discuss/"]')
        for link in links:
            href = link.get_attribute("href") or ""
            m = re.search(r"/discuss/(\d+)", href)
            if not m:
                continue
            pid = m.group(1)
            if pid in posts:
                continue
            try:
                text = link.inner_text().strip()
            except Exception:
                text = ""
            if len(text) > 15:
                posts[pid] = text[:200]

        if len(posts) == prev_count:
            stale_rounds += 1
            if stale_rounds >= 3:
                break
        else:
            stale_rounds = 0
        prev_count = len(posts)

        logger.debug(f"  Scroll {i+1}: {len(posts)} posts")

    return [{"id": pid, "title": title} for pid, title in posts.items()]


def _parse_detail_page(page, post_id: str) -> Optional[InterviewExperience]:
    """
    Navigate to a post detail page and extract interview data
    from the rendered DOM.
    """
    url = f"https://www.nowcoder.com/discuss/{post_id}"
    try:
        page.goto(url, timeout=20000)
        page.wait_for_load_state("networkidle", timeout=10000)
    except Exception as e:
        logger.warning(f"[Detail] {post_id} navigation failed: {e}")
        return None

    # --- Extract from rendered DOM (Playwright renders the React app) ---
    # Get title from page title (format: "标题_牛客网")
    page_title = page.title() or ""
    title = page_title.replace("_牛客网", "").strip()

    # Get content from the rendered DOM
    content_text = ""
    for sel in ['[class*=content]', 'article', 'main']:
        el = page.query_selector(sel)
        if el:
            text = el.inner_text().strip()
            if len(text) > 50:
                content_text = text
                break

    if not title and not content_text:
        return None

    # Try to extract author and company from the content header
    # The rendered page often shows: "作者名\n时间\n学校 职位\n发布于...\n关注\n标题\n内容"
    company = ""
    author_name = ""

    # Extract company from title if not in JSON
    if not company:
        m = _COMPANY_FROM_TITLE.match(title)
        if m:
            company = m.group(1) or m.group(2) or ""

    questions = _extract_questions(content_text)
    tags = _extract_tags(title + " " + content_text[:500])

    # Guess position
    position = ""
    for kw in ["算法", "Agent", "大模型", "AI", "推荐", "搜索", "CV", "后端", "前端"]:
        if kw in title:
            position = kw + "工程师"
            break

    return InterviewExperience(
        url=url,
        title=title,
        company=company,
        position=position,
        author=author_name,
        questions=questions,
        content=content_text[:5000],
        tags=tags,
        source="niuke",
        scraped_at=datetime.now(timezone.utc).isoformat(),
    )


def fetch(max_pages: int = 5, rate_limit: float = 2.0) -> list[InterviewExperience]:
    """
    Main entry point: use Playwright to scrape interview experiences.
    Scrolls listing pages for more posts, then fetches each detail page.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        logger.error("[Playwright] Not installed. Run: pip install playwright && python -m playwright install chromium")
        return []

    from scraper.filters import TextFilter
    text_filter = TextFilter.from_config()

    all_items: list[InterviewExperience] = []
    seen_ids: set[str] = set()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"
            ),
        )
        page = context.new_page()

        # --- Phase 1: Collect post IDs from listing pages ---
        all_posts: list[dict] = []

        for tag_id, tag_name in TAGS_TO_SCRAPE:
            logger.info(f"[Playwright] Listing tag '{tag_name}' (id={tag_id})...")

            for pg in range(1, max_pages + 1):
                url = f"https://www.nowcoder.com/discuss/experience?tagId={tag_id}&order=3&page={pg}"
                try:
                    page.goto(url, timeout=20000)
                    page.wait_for_load_state("networkidle", timeout=10000)
                except Exception as e:
                    logger.warning(f"[Playwright] Failed to load {url}: {e}")
                    break

                # Scroll to load more posts
                posts = _scroll_and_collect(page, max_scrolls=10)
                new_posts = [p for p in posts if p["id"] not in seen_ids]
                for p in new_posts:
                    seen_ids.add(p["id"])
                all_posts.extend(new_posts)

                logger.info(f"  tag={tag_id} page={pg}: {len(new_posts)} new posts (total: {len(all_posts)})")

                if not new_posts:
                    break

                time.sleep(rate_limit)

        logger.info(f"[Playwright] Total posts to fetch: {len(all_posts)}")

        # --- Phase 2: Fetch each post detail ---
        for i, post_info in enumerate(all_posts):
            pid = post_info["id"]
            logger.info(f"[Playwright] Fetching {i+1}/{len(all_posts)}: {post_info['title'][:50]}...")

            exp = _parse_detail_page(page, pid)
            if not exp:
                continue

            # Apply text filter
            combined = f"{exp.title} {exp.company} {' '.join(exp.tags)} {exp.content[:300]}"
            if not text_filter.is_relevant(combined):
                logger.debug(f"  [SKIP] {exp.title} (filter)")
                continue

            all_items.append(exp)
            logger.info(
                f"  [OK] {exp.title} @ {exp.company} "
                f"({len(exp.questions)} questions)"
            )

            time.sleep(rate_limit)

        browser.close()

    logger.info(f"[Playwright] Total experiences collected: {len(all_items)}")
    return all_items
