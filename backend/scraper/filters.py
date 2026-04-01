"""
Rule-based pre-filtering — runs before AI enrichment.
Keeps scraper fast and reduces API costs.
"""
from __future__ import annotations

import re
import yaml
from pathlib import Path
from typing import Optional

_CONFIG_PATH = Path(__file__).parent.parent / "config.yaml"


def _load_config() -> dict:
    if _CONFIG_PATH.exists():
        return yaml.safe_load(_CONFIG_PATH.read_text()) or {}
    return {}


class TextFilter:
    """Keyword-based text filter."""

    def __init__(
        self,
        required: Optional[list[str]] = None,
        blocked: Optional[list[str]] = None,
        companies: Optional[list[str]] = None,
    ):
        self.required = required or []
        self.blocked = blocked or []
        self.companies = [c.strip() for c in (companies or []) if c.strip()]

    @classmethod
    def from_config(cls) -> "TextFilter":
        cfg = _load_config()
        f = cfg.get("filters", {})
        return cls(
            required=f.get("required_keywords", []),
            blocked=f.get("blocked_keywords", []),
            companies=f.get("target_companies", []),
        )

    def is_relevant(self, text: str) -> bool:
        """
        Returns True if `text` passes all filter rules.
        """
        text_lower = text.lower()

        # Blocked — reject immediately
        for kw in self.blocked:
            if kw.lower() in text_lower:
                return False

        # Company whitelist — if set, reject anything not in the list
        if self.companies:
            matched = any(c.lower() in text_lower for c in self.companies)
            if not matched:
                return False

        # Required keywords — at least one must be present
        if self.required:
            if not any(kw.lower() in text_lower for kw in self.required):
                return False

        return True

    def filter_items(self, items: list[dict]) -> list[dict]:
        """Filter a list of dicts by checking their combined text representation."""
        results = []
        for item in items:
            combined = " ".join(str(v) for v in item.values())
            if self.is_relevant(combined):
                results.append(item)
        return results


def normalize_salary(raw: str) -> dict:
    """
    Parse salary strings like '25k-45k', '25K-45K·13薪', '面议', '25-45K·14薪' etc.

    Returns dict with min_monthly, max_monthly, raw_text.
    """
    result = {
        "min_monthly": None,
        "max_monthly": None,
        "min_yearly": None,
        "max_yearly": None,
        "raw_text": raw,
    }

    raw = raw.strip()
    if not raw or raw in ("面议", "薪资面议", "工资面议"):
        return result

    # Extract bonus months (e.g. ·13薪 → 13)
    months = 12
    m = re.search(r"[··](\d+)薪", raw)
    if m:
        months = int(m.group(1))

    # Remove bonus part for number parsing
    clean = re.sub(r"[··]\d+薪", "", raw)
    clean = clean.replace("k", "K").replace("K", "")
    clean = re.sub(r"[^\d\-–]", "", clean)

    # Match ranges like "25-45", "20-30"
    range_match = re.search(r"(\d+)\s*[-–~]\s*(\d+)", clean)
    if range_match:
        lo, hi = int(range_match.group(1)), int(range_match.group(2))
        # In case the string was "25k-45k", multiply by 1000
        if lo < 1000:
            lo *= 1000
        if hi < 1000:
            hi *= 1000

        result["min_monthly"] = lo
        result["max_monthly"] = hi
        result["min_yearly"] = lo * months
        result["max_yearly"] = hi * months

    return result
