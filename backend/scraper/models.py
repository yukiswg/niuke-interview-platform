"""
Data models / schemas for scraped Niuke.com data.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from typing import Optional


@dataclass
class CompanyInfo:
    """Company details."""
    name: str = ""
    size: str = ""          # e.g. "2000-5000人"
    industry: str = ""      # e.g. "互联网"
    stage: str = ""         # e.g. "上市公司", "B轮", "D轮"
    location: str = ""
    website: str = ""


@dataclass
class SalaryInfo:
    """Salary range information."""
    min_monthly: Optional[int] = None   # RMB/month (None if not stated)
    max_monthly: Optional[int] = None
    min_yearly: Optional[int] = None    # RMB/year
    max_yearly: Optional[int] = None
    raw_text: str = ""                  # original salary string


@dataclass
class JobDescription:
    """Job description / posting schema."""
    url: str
    title: str
    company: CompanyInfo = field(default_factory=CompanyInfo)
    salary: SalaryInfo = field(default_factory=SalaryInfo)
    location: str = ""
    education: str = ""           # e.g. "本科", "硕士"
    experience: str = ""          # e.g. "3-5年", "不限"
    job_type: str = ""            # "全职" / "实习" / "校招"
    requirements: list[str] = field(default_factory=list)   # bullet points
    responsibilities: list[str] = field(default_factory=list)
    benefits: list[str] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)          # e.g. ["算法", "C++"]
    posted_date: str = ""         # ISO date string
    source: str = "niuke"
    scraped_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    difficulty: Optional[float] = None  # 1.0–5.0 scale (enriched by AI)

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, d: dict) -> "JobDescription":
        d["company"] = CompanyInfo(**d.get("company", {}))
        d["salary"] = SalaryInfo(**d.get("salary", {}))
        return cls(**d)


@dataclass
class InterviewQuestion:
    """Individual interview question."""
    question: str
    question_type: str = ""   # "算法" | "系统设计" | "行为面" | "智力题"
    frequency: int = 1        # how many times it appeared
    difficulty: Optional[float] = None


@dataclass
class InterviewExperience:
    """User-shared interview experience."""
    url: str
    title: str
    company: str
    position: str = ""
    author: str = ""
    interview_date: str = ""          # ISO date
    result: str = ""                   # "通过" | "未通过" | "等待中"
    difficulty: str = ""               # "简单" | "中等" | "困难"
    difficulty_score: Optional[float] = None  # 1.0–5.0
    rounds: int = 0
    questions: list[InterviewQuestion] = field(default_factory=list)
    content: str = ""                  # full text content
    summary: str = ""                 # AI summary
    tags: list[str] = field(default_factory=list)
    views: int = 0
    likes: int = 0
    source: str = "niuke"
    scraped_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def to_dict(self) -> dict:
        # asdict() recursively converts nested dataclasses, so questions
        # are already plain dicts — no need to call asdict again.
        return asdict(self)

    @classmethod
    def from_dict(cls, d: dict) -> "InterviewExperience":
        questions = [
            InterviewQuestion(**q) for q in d.get("questions", [])
        ]
        d["questions"] = questions
        return cls(**d)


# ---- Unified output format ----
ScrapedItem = JobDescription | InterviewExperience


def is_jd(item: ScrapedItem) -> bool:
    return isinstance(item, JobDescription)


def is_experience(item: ScrapedItem) -> bool:
    return isinstance(item, InterviewExperience)


def serialize_item(item: ScrapedItem) -> dict:
    return item.to_dict()


def serialize_items(items: list[ScrapedItem]) -> str:
    return json.dumps([i.to_dict() for i in items], ensure_ascii=False, indent=2)
