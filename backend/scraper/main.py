#!/usr/bin/env python3
"""
Niuke Scraper — main entry point.

Usage:
    python -m scraper.main                    # run with default config
    python -m scraper.main --max-pages 3      # override max pages
    python -m scraper.main --export-json      # export DB to JSON
    python -m scraper.main --stats            # print DB statistics
"""
from __future__ import annotations

import argparse
import logging
import sys
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# Project root
ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

import yaml
from scraper.models import is_jd, is_experience, JobDescription, InterviewExperience
from scraper.recency import recency_weight, filter_by_recency
from storage.sqlite_store import NiukeDB

# ---------------------------------------------------------------------------
# Logging setup
# ---------------------------------------------------------------------------

def _setup_logging(level: str = "INFO", log_file: str = "data/scraper.log") -> None:
    log_path = ROOT / log_file
    log_path.parent.mkdir(parents=True, exist_ok=True)

    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[
            logging.FileHandler(log_path, encoding="utf-8"),
            logging.StreamHandler(sys.stdout),
        ],
    )


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

def _load_config() -> dict:
    config_path = ROOT / "config.yaml"
    if config_path.exists():
        return yaml.safe_load(config_path.read_text()) or {}
    return {}


# ---------------------------------------------------------------------------
# Profile loading
# ---------------------------------------------------------------------------

def _load_profile() -> tuple[str, str]:
    """Load user profile context and return (context, preference_prompt)."""
    context_path = ROOT / "profile" / "context.md"
    context = context_path.read_text() if context_path.exists() else ""

    # Load feedback for preference prompt
    try:
        from ai.memory import load_feedback, build_preference_prompt
        feedback = load_feedback()
        preference = build_preference_prompt(feedback)
    except Exception:
        preference = ""

    return context, preference


# ---------------------------------------------------------------------------
# AI enrichment
# ---------------------------------------------------------------------------

def _enrich_items(jd_items, exp_items, context, preference):
    """Apply AI enrichment if enabled."""
    try:
        from ai import analyse_jd_batch, analyse_exp_batch
    except ImportError:
        logging.warning("[AI] Could not import AI module — skipping enrichment")
        return jd_items, exp_items

    cfg = _load_config()
    if not cfg.get("ai", {}).get("enabled", False):
        logging.info("[AI] Skipped — not enabled in config.yaml")
        return jd_items, exp_items

    api_key = os.environ.get("GEMINI_API_KEY", "")
    if not api_key:
        logging.info("[AI] Skipped — GEMINI_API_KEY not set")
        return jd_items, exp_items

    logging.info("[AI] Starting enrichment...")
    jd_items = analyse_jd_batch(jd_items, context, preference)
    exp_items = analyse_exp_batch(exp_items, context, preference)
    return jd_items, exp_items


# ---------------------------------------------------------------------------
# Recency helpers
# ---------------------------------------------------------------------------

def _log_recency_stats(
    log: logging.Logger,
    jd_items: list[JobDescription],
    exp_items: list[InterviewExperience],
) -> None:
    """Log a brief summary of recency weight distribution."""
    for label, items, field in [
        ("JD", jd_items, "posted_date"),
        ("EXP", exp_items, "interview_date"),
    ]:
        if not items:
            continue
        weights = [recency_weight(getattr(i, field, "") or "") for i in items]
        fresh = sum(1 for w in weights if w >= 0.8)
        stale = sum(1 for w in weights if w == 0.0)
        log.info(
            f"[Recency] {label}: {len(items)} total, "
            f"{fresh} fresh (w>=0.8), {stale} stale (w=0.0)"
        )


# ---------------------------------------------------------------------------
# Main scrape pipeline
# ---------------------------------------------------------------------------

def run_scrape(max_pages: int = 5, keyword: str = "算法工程师") -> None:
    """Run the full scrape → enrich → store pipeline."""
    cfg = _load_config()
    log_cfg = cfg.get("logging", {})
    _setup_logging(level=log_cfg.get("level", "INFO"), log_file=log_cfg.get("file", "data/scraper.log"))

    log = logging.getLogger(__name__)
    log.info(f"[Niuke] Starting scrape — keyword={keyword}, max_pages={max_pages}")

    # Load user profile
    context, preference = _load_profile()

    # Run scraper — try Playwright first (renders JS, gets more data),
    # fall back to plain HTTP scraper
    try:
        from scraper.sources.playwright_niuke import fetch as pw_fetch
        log.info("[Niuke] Using Playwright scraper (JS rendering)...")
        all_items = pw_fetch(max_pages=max_pages)
    except ImportError:
        log.info("[Niuke] Playwright not available, using HTTP scraper...")
        from scraper.sources.niuke import fetch
        all_items = fetch(keyword=keyword, max_pages=max_pages)
    except Exception as e:
        log.warning(f"[Niuke] Playwright scraper failed: {e}, falling back to HTTP...")
        from scraper.sources.niuke import fetch
        all_items = fetch(keyword=keyword, max_pages=max_pages)

    # Separate by type
    jd_items = [i for i in all_items if is_jd(i)]
    exp_items = [i for i in all_items if is_experience(i)]
    log.info(f"[Filter] {len(jd_items)} JDs, {len(exp_items)} experiences collected")

    # AI enrichment
    jd_items, exp_items = _enrich_items(jd_items, exp_items, context, preference)

    # Recency scoring — log weight distribution
    _log_recency_stats(log, jd_items, exp_items)

    # Store
    storage_cfg = cfg.get("storage", {})
    db_path = storage_cfg.get("sqlite_path", "data/niuke.db")

    db = NiukeDB(db_path=str(ROOT / db_path))
    db.init()

    jd_inserted, jd_skipped = db.upsert_jds(jd_items)
    exp_inserted, exp_skipped = db.upsert_exps(exp_items)

    log.info(f"[Storage] JDs: {jd_inserted} inserted, {jd_skipped} skipped (dup)")
    log.info(f"[Storage] Exps: {exp_inserted} inserted, {exp_skipped} skipped (dup)")

    # Export JSON
    json_path = storage_cfg.get("json_output_path", "data/scraped_data.json")
    db.export_json(str(ROOT / json_path))

    # Refresh recency weights (covers previously-inserted rows too)
    db.refresh_recency_weights()

    # Final stats
    stats = db.stats()
    log.info(f"[Done] DB stats: {stats}")
    print(f"\nScraping complete:")
    print(f"  JDs inserted:    {jd_inserted}")
    print(f"  Exps inserted:   {exp_inserted}")
    print(f"  Duplicates skip: {jd_skipped + exp_skipped}")
    print(f"  Total in DB:     {stats['job_descriptions']} JDs, {stats['interview_experiences']} Exps")

    db.close()


# ---------------------------------------------------------------------------
# CLI commands
# ---------------------------------------------------------------------------

def cmd_stats():
    """Print database statistics."""
    _setup_logging(level="WARNING")
    cfg = _load_config()
    storage_cfg = cfg.get("storage", {})
    db_path = str(ROOT / storage_cfg.get("sqlite_path", "data/niuke.db"))

    if not Path(db_path).exists():
        print("No database found. Run the scraper first.")
        return

    db = NiukeDB(db_path)
    stats = db.stats()
    print(f"\nDatabase: {db_path}")
    print(f"  Job Descriptions:      {stats['job_descriptions']}")
    print(f"  Interview Experiences: {stats['interview_experiences']}")

    # Top companies
    rows = db.conn.execute("""
        SELECT company_name, COUNT(*) as cnt
        FROM job_descriptions
        GROUP BY company_name
        ORDER BY cnt DESC
        LIMIT 10
    """).fetchall()
    if rows:
        print("\n  Top companies (by JD count):")
        for r in rows:
            print(f"    {r['company_name']}: {r['cnt']}")

    db.close()


def cmd_trending(months: int = 6, limit: int = 50):
    """Print trending interview questions from recent experiences."""
    _setup_logging(level="WARNING")
    cfg = _load_config()
    storage_cfg = cfg.get("storage", {})
    db_path = str(ROOT / storage_cfg.get("sqlite_path", "data/niuke.db"))

    if not Path(db_path).exists():
        print("No database found. Run the scraper first.")
        return

    db = NiukeDB(db_path)
    db.init()
    questions = db.get_trending_questions(months=months, limit=limit)
    db.close()

    if not questions:
        print(f"No interview questions found in the last {months} months.")
        return

    print(f"\nTrending interview questions (last {months} months):\n")
    for i, q in enumerate(questions, 1):
        qtype = f" [{q['type']}]" if q["type"] else ""
        print(f"  {i:>3}. {q['question']}{qtype}")
        print(f"       count={q['raw_count']}, weighted={q['weighted_count']}")
    print()


def cmd_refresh_recency():
    """Recalculate recency weights for all stored data."""
    _setup_logging(level="INFO")
    cfg = _load_config()
    storage_cfg = cfg.get("storage", {})
    db_path = str(ROOT / storage_cfg.get("sqlite_path", "data/niuke.db"))

    if not Path(db_path).exists():
        print("No database found. Run the scraper first.")
        return

    db = NiukeDB(db_path)
    db.init()
    db.refresh_recency_weights()
    db.close()
    print("Recency weights refreshed.")


def cmd_export():
    """Export database to JSON."""
    _setup_logging(level="INFO")
    cfg = _load_config()
    storage_cfg = cfg.get("storage", {})
    db_path = str(ROOT / storage_cfg.get("sqlite_path", "data/niuke.db"))
    json_path = str(ROOT / storage_cfg.get("json_output_path", "data/scraped_data.json"))

    db = NiukeDB(db_path)
    path = db.export_json(json_path)
    print(f"Exported to: {path}")
    db.close()


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Niuke.com Scraper")
    parser.add_argument("--max-pages", type=int, default=5, help="Max pages to scrape per source")
    parser.add_argument("--keyword", type=str, default="算法工程师", help="Search keyword")
    parser.add_argument("--export-json", action="store_true", help="Export DB to JSON")
    parser.add_argument("--stats", action="store_true", help="Show DB statistics")
    parser.add_argument("--trending", action="store_true", help="Show trending interview questions")
    parser.add_argument("--trending-months", type=int, default=6, help="Months to look back for trending")
    parser.add_argument("--trending-limit", type=int, default=50, help="Max trending questions to show")
    parser.add_argument("--refresh-recency", action="store_true", help="Recalculate recency weights")
    parser.add_argument("--log-level", type=str, default="INFO", help="Logging level")
    args = parser.parse_args()

    if args.stats:
        cmd_stats()
    elif args.export_json:
        cmd_export()
    elif args.trending:
        cmd_trending(months=args.trending_months, limit=args.trending_limit)
    elif args.refresh_recency:
        cmd_refresh_recency()
    else:
        _setup_logging(level=args.log_level)
        run_scrape(max_pages=args.max_pages, keyword=args.keyword)


if __name__ == "__main__":
    main()
