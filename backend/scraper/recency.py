"""
Recency / time-decay scoring for scraped data.

Data relevance decays over time:
  - Last 3 months   -> weight 1.0
  - 3-6 months      -> weight 0.8
  - 6-12 months     -> weight 0.5
  - 12-18 months    -> weight 0.2
  - Older than 18m  -> weight 0.0 (essentially irrelevant)
"""
from __future__ import annotations

import re
import logging
from datetime import date, datetime, timedelta
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Date parsing — handles ISO, Chinese, and relative formats
# ---------------------------------------------------------------------------

_RELATIVE_PATTERNS: list[tuple[re.Pattern, str]] = [
    (re.compile(r"(\d+)\s*秒前"), "seconds"),
    (re.compile(r"(\d+)\s*分钟前"), "minutes"),
    (re.compile(r"(\d+)\s*小时前"), "hours"),
    (re.compile(r"(\d+)\s*天前"), "days"),
    (re.compile(r"(\d+)\s*周前"), "weeks"),
    (re.compile(r"(\d+)\s*个?月前"), "months"),
    (re.compile(r"(\d+)\s*年前"), "years"),
]

_CHINESE_YM = re.compile(r"(\d{4})\s*年\s*(\d{1,2})\s*月")
_CHINESE_YMD = re.compile(r"(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日")


def parse_date(date_str: str) -> Optional[date]:
    """
    Parse a date string in various formats into a ``date`` object.

    Supported formats:
      - ISO: "2025-03-15", "2025-03-15T12:00:00"
      - Chinese: "2025年3月15日", "2025年3月"
      - Relative: "3天前", "昨天", "前天", "今天", "1个月前"
      - Slash/dot: "2025/03/15", "2025.03.15"
    """
    if not date_str or not isinstance(date_str, str):
        return None

    s = date_str.strip()
    today = date.today()

    # Exact keywords
    if s in ("今天", "刚刚"):
        return today
    if s == "昨天":
        return today - timedelta(days=1)
    if s == "前天":
        return today - timedelta(days=2)

    # Relative patterns ("3天前", "2个月前", etc.)
    for pattern, unit in _RELATIVE_PATTERNS:
        m = pattern.search(s)
        if m:
            n = int(m.group(1))
            if unit == "seconds":
                return today
            if unit == "minutes":
                return today
            if unit == "hours":
                return today
            if unit == "days":
                return today - timedelta(days=n)
            if unit == "weeks":
                return today - timedelta(weeks=n)
            if unit == "months":
                # Approximate: 30 days per month
                return today - timedelta(days=n * 30)
            if unit == "years":
                return today - timedelta(days=n * 365)

    # Chinese full date: "2025年3月15日"
    m = _CHINESE_YMD.search(s)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            pass

    # Chinese year-month: "2025年3月"
    m = _CHINESE_YM.search(s)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), 1)
        except ValueError:
            pass

    # ISO / slash / dot formats
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M:%S%z",
                "%Y/%m/%d", "%Y.%m.%d", "%Y-%m", "%Y/%m"):
        try:
            return datetime.strptime(s[:len(s)], fmt).date()
        except ValueError:
            continue

    # Last attempt: try to extract anything that looks like a date
    iso_match = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", s)
    if iso_match:
        try:
            return date(int(iso_match.group(1)), int(iso_match.group(2)),
                        int(iso_match.group(3)))
        except ValueError:
            pass

    logger.debug(f"[Recency] Could not parse date: {date_str!r}")
    return None


# ---------------------------------------------------------------------------
# Weight calculation
# ---------------------------------------------------------------------------

# Boundaries in days and their corresponding weights
_WEIGHT_TIERS: list[tuple[int, float]] = [
    (90,  1.0),   # 0-3 months
    (180, 0.8),   # 3-6 months
    (365, 0.5),   # 6-12 months
    (548, 0.2),   # 12-18 months (18 * 30.44 ≈ 548)
]
_CUTOFF_DAYS = 548  # ~18 months


def recency_weight(date_str: str) -> float:
    """
    Return a weight between 0.0 and 1.0 based on how recent the date is.

    Returns 0.0 for unparseable dates (conservative: treat unknown as stale).
    """
    parsed = parse_date(date_str)
    if parsed is None:
        return 0.0

    days_ago = (date.today() - parsed).days
    if days_ago < 0:
        # Future date — treat as most recent
        return 1.0

    for threshold, weight in _WEIGHT_TIERS:
        if days_ago <= threshold:
            return weight

    return 0.0


def recency_score(base_score: float, date_str: str) -> float:
    """Multiply *base_score* by the recency weight of *date_str*."""
    return base_score * recency_weight(date_str)


# ---------------------------------------------------------------------------
# List helpers
# ---------------------------------------------------------------------------

def filter_by_recency(
    items: list[dict],
    date_field: str = "posted_date",
    min_weight: float = 0.1,
) -> list[dict]:
    """
    Filter out items whose recency weight is below *min_weight*.

    Each surviving item gets an added ``"recency_weight"`` field.
    Returns a new list (the originals are not modified).
    """
    results: list[dict] = []
    for item in items:
        ds = item.get(date_field, "")
        w = recency_weight(ds) if ds else 0.0
        if w >= min_weight:
            enriched = {**item, "recency_weight": w}
            results.append(enriched)
    return results


def sort_by_recency(
    items: list[dict],
    date_field: str = "posted_date",
) -> list[dict]:
    """
    Sort items by recency weight (highest first), then by date (newest first).

    Adds ``"recency_weight"`` to each item if not already present.
    """
    def _sort_key(item: dict) -> tuple[float, date]:
        ds = item.get(date_field, "")
        w = item.get("recency_weight") or recency_weight(ds)
        parsed = parse_date(ds) or date.min
        return (w, parsed)

    enriched: list[dict] = []
    for item in items:
        if "recency_weight" not in item:
            ds = item.get(date_field, "")
            item = {**item, "recency_weight": recency_weight(ds) if ds else 0.0}
        enriched.append(item)

    return sorted(enriched, key=_sort_key, reverse=True)
