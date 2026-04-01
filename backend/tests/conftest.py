"""
pytest configuration and shared fixtures for niuke-scraper test suite.
"""
from __future__ import annotations

import json
import sys
import os
from pathlib import Path
from datetime import datetime, timezone
from typing import Generator, Any
from unittest.mock import MagicMock, patch

import pytest

# Ensure scraper package is importable
sys.path.insert(0, str(Path(__file__).parent.parent))


# ---------------------------------------------------------------------------
# Sample HTML Fixtures
# ---------------------------------------------------------------------------

SAMPLE_JD_LIST_HTML = """
<!DOCTYPE html>
<html>
<head><title>Job Listings - Niuke</title></head>
<body>
<div class="job-list">
    <div class="job-item" data-id="jd001">
        <h3 class="job-title">算法工程师</h3>
        <a class="company-name" href="/company/1">字节跳动</a>
        <span class="salary">35k-60k·15薪</span>
        <span class="location">北京</span>
        <span class="education">本科</span>
        <span class="experience">3-5年</span>
        <span class="job-type">全职</span>
    </div>
    <div class="job-item" data-id="jd002">
        <h3 class="job-title">C++算法工程师</h3>
        <a class="company-name" href="/company/2">腾讯</a>
        <span class="salary">40k-70k</span>
        <span class="location">深圳</span>
        <span class="education">硕士</span>
        <span class="experience">5-10年</span>
        <span class="job-type">全职</span>
    </div>
    <div class="job-item" data-id="jd003">
        <h3 class="job-title">机器学习算法工程师</h3>
        <a class="company-name" href="/company/3">阿里巴巴</a>
        <span class="salary">面议</span>
        <span class="location">杭州</span>
        <span class="education">硕士</span>
        <span class="experience">不限</span>
        <span class="job-type">全职</span>
    </div>
</div>
</body>
</html>
"""

SAMPLE_EXPERIENCE_LIST_HTML = """
<!DOCTYPE html>
<html>
<head><title>Interview Experiences - Niuke</title></head>
<body>
<div class="experience-list">
    <div class="exp-item" data-id="exp001">
        <h3 class="exp-title">字节跳动算法工程师面经</h3>
        <span class="company">字节跳动</span>
        <span class="position">算法工程师</span>
        <span class="diff-level">中等</span>
        <span class="rounds">4轮</span>
    </div>
    <div class="exp-item" data-id="exp002">
        <h3 class="exp-title">腾讯C++后端面经</h3>
        <span class="company">腾讯</span>
        <span class="position">C++后台开发</span>
        <span class="diff-level">困难</span>
        <span class="rounds">5轮</span>
    </div>
</div>
</body>
</html>
"""

SAMPLE_JD_DETAIL_HTML = """
<!DOCTYPE html>
<html>
<head><title>算法工程师 - 字节跳动</title></head>
<body>
<div class="job-detail">
    <h1 class="job-title">算法工程师</h1>
    <div class="company-info">
        <span class="company-name">字节跳动</span>
        <span class="company-size">2000-5000人</span>
        <span class="company-industry">互联网</span>
        <span class="company-stage">上市公司</span>
    </div>
    <div class="salary-range">35k-60k·15薪</div>
    <div class="location">北京</div>
    <div class="education">本科</div>
    <div class="experience">3-5年</div>
    <div class="job-type">全职</div>
    <ul class="requirements">
        <li>熟悉C++和Python</li>
        <li>掌握机器学习和深度学习算法</li>
        <li>有ACM竞赛经验优先</li>
    </ul>
    <ul class="responsibilities">
        <li>负责推荐算法研发</li>
        <li>优化线上模型效果</li>
    </ul>
    <ul class="benefits">
        <li>六险一金</li>
        <li>免费三餐</li>
        <li>股票期权</li>
    </ul>
    <div class="tags">
        <span class="tag">算法</span>
        <span class="tag">C++</span>
        <span class="tag">Python</span>
        <span class="tag">机器学习</span>
    </div>
    <div class="posted-date">2024-01-15</div>
</div>
</body>
</html>
"""

SAMPLE_QUESTION_LIST_HTML = """
<!DOCTYPE html>
<html>
<head><title>Interview Questions - Niuke</title></head>
<body>
<div class="question-list">
    <div class="question-item">
        <span class="q-text">介绍一下快速排序的原理</span>
        <span class="q-type">算法</span>
        <span class="q-freq">12</span>
        <span class="q-diff">中等</span>
    </div>
    <div class="question-item">
        <span class="q-text">什么是Trie树？有哪些应用场景？</span>
        <span class="q-type">算法</span>
        <span class="q-freq">8</span>
        <span class="q-diff">中等</span>
    </div>
    <div class="question-item">
        <span class="q-text">介绍一下LRU缓存的实现</span>
        <span class="q-type">算法</span>
        <span class="q-freq">15</span>
        <span class="q-diff">困难</span>
    </div>
    <div class="question-item">
        <span class="q-text">Redis集群是如何工作的？</span>
        <span class="q-type">系统设计</span>
        <span class="q-freq">6</span>
        <span class="q-diff">困难</span>
    </div>
    <div class="question-item">
        <span class="q-text">介绍一下自己的项目经历</span>
        <span class="q-type">行为面</span>
        <span class="q-freq">20</span>
        <span class="q-diff">简单</span>
    </div>
</div>
</body>
</html>
"""

SAMPLE_INVALID_HTML = """
<!DOCTYPE html>
<html>
<body>
<div class="broken">This page has no valid job items.</div>
<script>window.location.href = '/login';</script>
</body>
</html>
"""

SAMPLE_EMPTY_HTML = """
<!DOCTYPE html>
<html>
<head><title>Empty Results</title></head>
<body>
<div class="no-results">No matching results found.</div>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# Sample Dict Fixtures
# ---------------------------------------------------------------------------

SAMPLE_JD_DICT = {
    "url": "https://www.nowcoder.com/jobs/123",
    "title": "算法工程师",
    "company": {
        "name": "字节跳动",
        "size": "2000-5000人",
        "industry": "互联网",
        "stage": "上市公司",
        "location": "北京",
        "website": "",
    },
    "salary": {
        "min_monthly": 35000,
        "max_monthly": 60000,
        "min_yearly": 437500,
        "max_yearly": 750000,
        "raw_text": "35k-60k·15薪",
    },
    "location": "北京",
    "education": "本科",
    "experience": "3-5年",
    "job_type": "全职",
    "requirements": ["熟悉C++和Python", "掌握机器学习算法", "有ACM竞赛经验优先"],
    "responsibilities": ["负责推荐算法研发", "优化线上模型效果"],
    "benefits": ["六险一金", "免费三餐", "股票期权"],
    "tags": ["算法", "C++", "Python", "机器学习"],
    "posted_date": "2024-01-15",
    "source": "niuke",
    "scraped_at": "2024-01-20T10:00:00+00:00",
    "difficulty": 3.5,
}

SAMPLE_JD_DICT_NO_SALARY = {
    "url": "https://www.nowcoder.com/jobs/456",
    "title": "深度学习算法工程师",
    "company": {
        "name": "阿里巴巴",
        "size": "5000人以上",
        "industry": "互联网",
        "stage": "上市公司",
        "location": "杭州",
        "website": "",
    },
    "salary": {
        "min_monthly": None,
        "max_monthly": None,
        "min_yearly": None,
        "max_yearly": None,
        "raw_text": "面议",
    },
    "location": "杭州",
    "education": "硕士",
    "experience": "3-5年",
    "job_type": "全职",
    "requirements": ["熟悉深度学习框架", "有大规模训练经验"],
    "responsibilities": ["研发深度学习算法", "优化模型性能"],
    "benefits": [],
    "tags": ["深度学习", "算法", "Python"],
    "posted_date": "2024-02-01",
    "source": "niuke",
    "scraped_at": "2024-02-05T08:00:00+00:00",
    "difficulty": 4.0,
}

SAMPLE_EXPERIENCE_DICT = {
    "url": "https://www.nowcoder.com/exp/789",
    "title": "字节跳动算法工程师面经",
    "company": "字节跳动",
    "position": "算法工程师",
    "author": "user123",
    "interview_date": "2024-01-10",
    "result": "通过",
    "difficulty": "中等",
    "difficulty_score": 3.0,
    "rounds": 4,
    "questions": [
        {"question": "手撕：快速排序", "question_type": "算法", "frequency": 1, "difficulty": 2.0},
        {"question": "介绍项目经历", "question_type": "行为面", "frequency": 1, "difficulty": None},
        {"question": "算法：二叉树层序遍历", "question_type": "算法", "frequency": 1, "difficulty": 2.5},
        {"question": "系统设计：设计短链接服务", "question_type": "系统设计", "frequency": 1, "difficulty": 4.0},
    ],
    "content": "一面：...二面：...三面：...HR面：...",
    "summary": "面试难度中等，主要考察算法和项目经验。",
    "tags": ["算法", "系统设计", "行为面"],
    "views": 1523,
    "likes": 45,
    "source": "niuke",
    "scraped_at": "2024-01-15T12:00:00+00:00",
}

SAMPLE_QUESTIONS_LIST = [
    {"question": "手撕：快速排序", "question_type": "算法", "frequency": 12, "difficulty": 2.0},
    {"question": "算法：二叉树层序遍历", "question_type": "算法", "frequency": 10, "difficulty": 2.5},
    {"question": "介绍项目经历", "question_type": "行为面", "frequency": 20, "difficulty": None},
    {"question": "Redis集群原理", "question_type": "系统设计", "frequency": 6, "difficulty": 4.0},
    {"question": "什么是Trie树？", "question_type": "算法", "frequency": 8, "difficulty": 3.0},
    {"question": "LRU缓存实现", "question_type": "算法", "frequency": 15, "difficulty": 3.5},
    {"question": "介绍自己的优缺点", "question_type": "行为面", "frequency": 18, "difficulty": None},
    {"question": "数据库事务隔离级别", "question_type": "系统设计", "frequency": 7, "difficulty": 3.0},
]


# ---------------------------------------------------------------------------
# Fixture Factories
# ---------------------------------------------------------------------------

@pytest.fixture
def sample_jd_html() -> str:
    """Sample job description list page HTML."""
    return SAMPLE_JD_LIST_HTML


@pytest.fixture
def sample_experience_html() -> str:
    """Sample interview experience list page HTML."""
    return SAMPLE_EXPERIENCE_LIST_HTML


@pytest.fixture
def sample_jd_detail_html() -> str:
    """Sample job description detail page HTML."""
    return SAMPLE_JD_DETAIL_HTML


@pytest.fixture
def sample_question_list_html() -> str:
    """Sample question list page HTML."""
    return SAMPLE_QUESTION_LIST_HTML


@pytest.fixture
def sample_invalid_html() -> str:
    """Sample invalid/malformed HTML."""
    return SAMPLE_INVALID_HTML


@pytest.fixture
def sample_empty_html() -> str:
    """Sample empty results HTML."""
    return SAMPLE_EMPTY_HTML


@pytest.fixture
def sample_jd_dict() -> dict:
    """Sample job description dict."""
    return SAMPLE_JD_DICT.copy()


@pytest.fixture
def sample_jd_dict_no_salary() -> dict:
    """Sample job description dict with negotiable salary."""
    return SAMPLE_JD_DICT_NO_SALARY.copy()


@pytest.fixture
def sample_experience_dict() -> dict:
    """Sample interview experience dict."""
    return SAMPLE_EXPERIENCE_DICT.copy()


@pytest.fixture
def sample_questions_list() -> list[dict]:
    """Sample list of interview questions."""
    return SAMPLE_QUESTIONS_LIST.copy()


# ---------------------------------------------------------------------------
# Model Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def sample_job_description() -> "JobDescription":
    """Create a sample JobDescription object."""
    from scraper.models import JobDescription, CompanyInfo, SalaryInfo
    return JobDescription(
        url="https://www.nowcoder.com/jobs/123",
        title="算法工程师",
        company=CompanyInfo(
            name="字节跳动",
            size="2000-5000人",
            industry="互联网",
            stage="上市公司",
            location="北京",
        ),
        salary=SalaryInfo(
            min_monthly=35000,
            max_monthly=60000,
            min_yearly=437500,
            max_yearly=750000,
            raw_text="35k-60k·15薪",
        ),
        location="北京",
        education="本科",
        experience="3-5年",
        job_type="全职",
        requirements=["熟悉C++和Python", "掌握机器学习算法"],
        responsibilities=["负责推荐算法研发"],
        benefits=["六险一金", "免费三餐"],
        tags=["算法", "C++", "Python", "机器学习"],
        posted_date="2024-01-15",
        difficulty=3.5,
    )


@pytest.fixture
def sample_interview_experience() -> "InterviewExperience":
    """Create a sample InterviewExperience object."""
    from scraper.models import InterviewExperience, InterviewQuestion
    return InterviewExperience(
        url="https://www.nowcoder.com/exp/789",
        title="字节跳动算法工程师面经",
        company="字节跳动",
        position="算法工程师",
        author="user123",
        interview_date="2024-01-10",
        result="通过",
        difficulty="中等",
        difficulty_score=3.0,
        rounds=4,
        questions=[
            InterviewQuestion(
                question="手撕：快速排序",
                question_type="算法",
                frequency=1,
                difficulty=2.0,
            ),
            InterviewQuestion(
                question="介绍项目经历",
                question_type="行为面",
                frequency=1,
                difficulty=None,
            ),
        ],
        content="一面：...二面：...",
        summary="面试难度中等，主要考察算法和项目经验。",
        tags=["算法", "系统设计", "行为面"],
        views=1523,
        likes=45,
    )


# ---------------------------------------------------------------------------
# Configuration Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def mock_config() -> dict:
    """Provide a test configuration dict."""
    return {
        "filters": {
            "required_keywords": ["算法", "算法工程师", "C++", "Python", "机器学习"],
            "blocked_keywords": ["实习", "外包"],
        },
        "scraper": {
            "rate_limit_seconds": 0.5,
            "max_retries": 3,
            "request_timeout": 10,
            "max_pages_per_source": 5,
            "user_agent": "test-agent/1.0",
        },
        "targets": {
            "jd_list_url": "https://www.nowcoder.com/jobs/social",
            "experience_list_url": "https://www.nowcoder.com/interface/",
            "jd_search_url": "https://www.nowcoder.com/search?query=算法工程师&type=job",
            "target_companies": [],
        },
        "storage": {
            "provider": "json",
            "json_output_path": "data/test_output.json",
            "deduplicate_by": "url",
        },
        "ai": {
            "enabled": False,
        },
        "logging": {
            "level": "DEBUG",
            "file": "data/test_scraper.log",
            "console": False,
        },
    }


@pytest.fixture
def mock_config_path(tmp_path: Path) -> Generator[Path, None, None]:
    """Create a temporary config.yaml for testing."""
    config_content = """
filters:
  required_keywords:
    - "算法"
    - "算法工程师"
  blocked_keywords:
    - "实习"
    - "外包"
  targets:
    target_companies: []

scraper:
  rate_limit_seconds: 0.5
  max_retries: 3
  request_timeout: 10
  user_agent: "test-agent/1.0"

targets:
  jd_list_url: "https://www.nowcoder.com/jobs/social"
  experience_list_url: "https://www.nowcoder.com/interface/"

storage:
  provider: "json"
  json_output_path: "data/test_output.json"
  deduplicate_by: "url"

logging:
  level: "DEBUG"
"""
    config_path = tmp_path / "config.yaml"
    config_path.write_text(config_content)
    yield config_path


# ---------------------------------------------------------------------------
# Storage Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def temp_data_dir(tmp_path: Path) -> Path:
    """Provide a temporary data directory."""
    data_dir = tmp_path / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir


@pytest.fixture
def temp_json_output(temp_data_dir: Path) -> Path:
    """Provide a temporary JSON output file path."""
    return temp_data_dir / "test_output.json"


@pytest.fixture
def temp_db_path(temp_data_dir: Path) -> Path:
    """Provide a temporary SQLite database path."""
    return temp_data_dir / "test_niuke.db"


# ---------------------------------------------------------------------------
# HTTP / Network Mocking Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def mock_response() -> MagicMock:
    """Create a mock requests.Response object."""
    response = MagicMock()
    response.status_code = 200
    response.headers = {"Content-Type": "text/html; charset=utf-8"}
    response.encoding = "utf-8"
    response.text = SAMPLE_JD_LIST_HTML
    response.raise_for_status = MagicMock()
    response.json = MagicMock(return_value={"code": 0, "data": []})
    return response


@pytest.fixture
def mock_response_404() -> MagicMock:
    """Create a mock 404 response."""
    response = MagicMock()
    response.status_code = 404
    response.raise_for_status = MagicMock(
        side_effect=requests.HTTPError("404 Not Found")
    )
    return response


@pytest.fixture
def mock_response_429() -> MagicMock:
    """Create a mock 429 Too Many Requests response."""
    response = MagicMock()
    response.status_code = 429
    response.raise_for_status = MagicMock(
        side_effect=requests.HTTPError("429 Too Many Requests")
    )
    return response


# ---------------------------------------------------------------------------
# Session / Client Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def niuke_client(mock_config: dict) -> "NiukeClient":
    """Create a NiukeClient with mocked config."""
    from scraper.http_client import NiukeClient
    with patch("scraper.http_client._load_config", return_value=mock_config):
        client = NiukeClient()
        client.rate_limit = 0.01  # Speed up tests
        client.timeout = 5
        yield client


@pytest.fixture
def text_filter(mock_config: dict) -> "TextFilter":
    """Create a TextFilter with mocked config."""
    from scraper.filters import TextFilter
    with patch("scraper.filters._load_config", return_value=mock_config):
        return TextFilter.from_config()


# ---------------------------------------------------------------------------
# Recommendation Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def recommendation_config() -> dict:
    """Provide recommendation system configuration."""
    return {
        "daily_question_count": 5,
        "difficulty_weights": {"easy": 0.2, "medium": 0.5, "hard": 0.3},
        "type_distribution": {"算法": 0.5, "系统设计": 0.3, "行为面": 0.2},
        "min_frequency_threshold": 1,
        "max_frequency_weight": 10,
        "freshness_weight": 0.3,
        "difficulty_balance": True,
        "diversity_boost": 0.2,
    }


# ---------------------------------------------------------------------------
# Utility Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def sample_items_list(
    sample_jd_dict: dict,
    sample_jd_dict_no_salary: dict,
    sample_experience_dict: dict,
) -> list[dict]:
    """Create a mixed list of job descriptions and experiences."""
    return [sample_jd_dict, sample_jd_dict_no_salary, sample_experience_dict]


@pytest.fixture
def duplicate_jd_dict(sample_jd_dict: dict) -> dict:
    """Create a duplicate of sample_jd_dict with same URL."""
    dup = sample_jd_dict.copy()
    dup["title"] = "算法工程师 (Duplicate)"
    return dup


# ---------------------------------------------------------------------------
# Monkey-patch responses import for fixtures
# ---------------------------------------------------------------------------

import requests  # noqa: E402
