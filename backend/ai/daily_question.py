"""
每日一题 (Daily Question) system for algorithm engineer interview preparation.

Generates daily interview questions based on:
- Frequency analysis of real interview experiences (面经)
- JD skill requirements from recent job postings
- Company tier weighting (Tier 1-2 companies prioritized)
- Topic coverage balancing (avoid repetition)
"""
from __future__ import annotations

import json
import hashlib
import logging
import random
from collections import Counter, defaultdict
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

import yaml

from company_tiers import get_tier_weight, TIER_DEFAULT

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = PROJECT_ROOT / "config.yaml"
DEFAULT_QUESTION_BANK = PROJECT_ROOT / "data" / "question_bank.json"
DEFAULT_HISTORY_FILE = PROJECT_ROOT / "data" / "question_history.json"

# Comprehensive question taxonomy for algorithm engineer interviews
QUESTION_TAXONOMY: dict[str, list[str]] = {
    "算法与数据结构": [
        "数组与字符串", "链表", "栈与队列", "哈希表",
        "树与二叉树", "图算法", "排序与选择", "动态规划",
        "贪心算法", "分治算法", "回溯搜索", "数据结构设计",
        "字符串匹配", "位运算", "双指针与滑动窗口",
    ],
    "机器学习": [
        "基础理论", "分类模型", "回归模型", "集成学习",
        "正则化", "特征工程", "模型评估", "无监督学习",
        "优化算法", "模型训练", "降维", "概率图模型",
    ],
    "深度学习": [
        "Transformer", "CNN架构", "序列模型", "归一化技术",
        "注意力机制", "正则化", "训练技巧", "模型压缩",
        "损失函数", "基础组件", "网络架构", "生成模型",
    ],
    "计算机视觉": [
        "目标检测", "语义分割", "图像分类", "OCR",
        "视频理解", "图像生成", "3D视觉", "多模态",
    ],
    "NLP": [
        "预训练模型", "文本分类", "序列标注", "机器翻译",
        "信息抽取", "问答系统", "对话系统", "大语言模型",
    ],
    "推荐系统": [
        "召回", "精排", "重排", "CTR预估",
        "多任务学习", "冷启动", "特征工程", "向量检索",
    ],
    "系统设计": [
        "推荐系统", "搜索排序", "特征工程平台", "MLOps",
        "实验平台", "模型服务", "数据流水线", "分布式训练",
    ],
    "C++基础": [
        "面向对象", "内存管理", "现代C++", "STL",
        "模板", "多线程", "编译链接",
    ],
    "Python基础": [
        "语言特性", "并发编程", "内存管理", "标准库",
        "性能优化", "元编程",
    ],
    "数学基础": [
        "概率论", "线性代数", "最优化", "信息论",
        "微积分", "统计学",
    ],
    "项目经验": [
        "项目介绍", "难点与解决方案", "指标与效果", "反思与改进",
    ],
}

DIFFICULTY_LEVELS = ("简单", "中等", "困难")

# Mapping from category Chinese names to short keys (for config compatibility)
CATEGORY_ALIASES: dict[str, str] = {
    "算法": "算法与数据结构",
    "机器学习": "机器学习",
    "深度学习": "深度学习",
    "系统设计": "系统设计",
    "语言基础": "C++基础",  # covers both C++ and Python
    "数学基础": "数学基础",
}


# ---------------------------------------------------------------------------
# DailyQuestion dataclass
# ---------------------------------------------------------------------------

@dataclass
class DailyQuestion:
    """A single daily question with comprehensive metadata."""

    question: str
    category: str                                   # e.g. "算法与数据结构"
    subcategory: str                                # e.g. "动态规划"
    difficulty: str                                  # 简单 / 中等 / 困难
    frequency_score: float = 0.0                    # 0.0–1.0
    source_companies: list[str] = field(default_factory=list)
    detailed_answer: str = ""
    key_points: list[str] = field(default_factory=list)
    follow_up_questions: list[str] = field(default_factory=list)
    code_example: str = ""
    related_topics: list[str] = field(default_factory=list)
    tips: str = ""
    # Internal tracking
    question_id: str = ""
    generated_date: str = field(
        default_factory=lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d")
    )

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, d: dict) -> "DailyQuestion":
        # Filter only known fields
        known = {f.name for f in cls.__dataclass_fields__.values()}
        filtered = {k: v for k, v in d.items() if k in known}
        return cls(**filtered)

    def summary(self) -> str:
        """Short one-line summary for display."""
        return (
            f"[{self.difficulty}][{self.category}/{self.subcategory}] "
            f"{self.question[:60]}..."
            if len(self.question) > 60
            else f"[{self.difficulty}][{self.category}/{self.subcategory}] {self.question}"
        )


# ---------------------------------------------------------------------------
# FrequencyAnalyzer
# ---------------------------------------------------------------------------

class FrequencyAnalyzer:
    """
    Analyze JD requirements and interview questions to find hot topics.

    Processes scraped data to determine which skills and questions appear
    most frequently, weighted by company tier and recency.
    """

    # Keywords mapped to categories for extraction
    _SKILL_KEYWORDS: dict[str, list[str]] = {
        "算法与数据结构": [
            "数据结构", "算法", "排序", "动态规划", "DP", "二叉树", "链表",
            "图论", "哈希表", "堆", "栈", "队列", "LeetCode", "刷题",
        ],
        "机器学习": [
            "机器学习", "ML", "分类", "回归", "聚类", "特征工程",
            "XGBoost", "LightGBM", "随机森林", "SVM", "逻辑回归",
            "交叉验证", "过拟合", "正则化", "AUC", "ROC",
        ],
        "深度学习": [
            "深度学习", "DL", "神经网络", "CNN", "RNN", "LSTM",
            "Transformer", "Attention", "BERT", "GPT", "ResNet",
            "BatchNorm", "Dropout", "反向传播", "梯度下降",
            "PyTorch", "TensorFlow",
        ],
        "计算机视觉": [
            "计算机视觉", "CV", "目标检测", "YOLO", "图像分类",
            "语义分割", "OCR", "图像处理", "OpenCV",
        ],
        "NLP": [
            "NLP", "自然语言处理", "文本分类", "命名实体",
            "情感分析", "机器翻译", "大模型", "LLM", "预训练",
        ],
        "推荐系统": [
            "推荐系统", "推荐", "召回", "排序", "CTR",
            "协同过滤", "双塔", "多任务", "DIN", "DIEN",
        ],
        "系统设计": [
            "系统设计", "架构", "分布式", "高并发",
            "微服务", "缓存", "消息队列", "A/B测试",
        ],
        "C++基础": [
            "C++", "虚函数", "智能指针", "内存管理",
            "多线程", "STL", "模板", "RAII",
        ],
        "Python基础": [
            "Python", "GIL", "装饰器", "生成器",
            "多进程", "asyncio", "列表推导",
        ],
        "数学基础": [
            "概率", "统计", "线性代数", "矩阵",
            "最优化", "梯度", "贝叶斯", "信息熵",
        ],
    }

    def __init__(self) -> None:
        self._jd_skills: Counter = Counter()
        self._interview_topics: Counter = Counter()
        self._company_topic_map: dict[str, Counter] = defaultdict(Counter)
        self._recency_weights: dict[str, float] = {}

    def analyze_jd_requirements(self, jds: list[dict]) -> dict[str, float]:
        """
        Extract skill / knowledge requirements from recent JDs.

        Args:
            jds: List of JD dicts (from DB rows or serialised models).

        Returns:
            Dict mapping skill category -> weighted frequency count.
        """
        self._jd_skills.clear()

        for jd in jds:
            company = jd.get("company_name") or jd.get("company", "")
            tier_weight = get_tier_weight(company)

            # Combine text fields to search
            text_fields = [
                " ".join(jd.get("requirements", []) if isinstance(jd.get("requirements"), list) else []),
                " ".join(jd.get("responsibilities", []) if isinstance(jd.get("responsibilities"), list) else []),
                " ".join(jd.get("tags", []) if isinstance(jd.get("tags"), list) else []),
                jd.get("title", ""),
            ]
            text = " ".join(text_fields).lower()

            # Parse JSON strings if needed
            for field_name in ("requirements", "responsibilities", "tags"):
                raw = jd.get(field_name, "")
                if isinstance(raw, str):
                    try:
                        parsed = json.loads(raw)
                        if isinstance(parsed, list):
                            text += " " + " ".join(str(x) for x in parsed)
                    except (json.JSONDecodeError, TypeError):
                        text += " " + raw

            for category, keywords in self._SKILL_KEYWORDS.items():
                hits = sum(1 for kw in keywords if kw.lower() in text)
                if hits > 0:
                    self._jd_skills[category] += hits * tier_weight

        # Normalize to 0-1 range
        max_val = max(self._jd_skills.values(), default=1.0)
        return {k: v / max_val for k, v in self._jd_skills.most_common()}

    def analyze_interview_questions(self, exps: list[dict]) -> dict[str, float]:
        """
        Extract and categorize questions from interview experiences.

        Args:
            exps: List of experience dicts.

        Returns:
            Dict mapping topic category -> weighted frequency count.
        """
        self._interview_topics.clear()
        self._company_topic_map.clear()

        for exp in exps:
            company = exp.get("company", "")
            tier_weight = get_tier_weight(company)

            # Recency weight: more recent -> higher weight
            recency = self._compute_recency_weight(
                exp.get("interview_date") or exp.get("scraped_at", "")
            )
            combined_weight = tier_weight * recency

            # Extract from structured questions
            questions_raw = exp.get("questions", [])
            if isinstance(questions_raw, str):
                try:
                    questions_raw = json.loads(questions_raw)
                except (json.JSONDecodeError, TypeError):
                    questions_raw = []

            question_texts: list[str] = []
            for q in questions_raw:
                if isinstance(q, dict):
                    question_texts.append(q.get("question", ""))
                elif isinstance(q, str):
                    question_texts.append(q)

            # Also search the full content
            full_text = " ".join(question_texts) + " " + exp.get("content", "")
            full_text_lower = full_text.lower()

            for category, keywords in self._SKILL_KEYWORDS.items():
                hits = sum(1 for kw in keywords if kw.lower() in full_text_lower)
                if hits > 0:
                    score = hits * combined_weight
                    self._interview_topics[category] += score
                    if company:
                        self._company_topic_map[category][company] += score

        max_val = max(self._interview_topics.values(), default=1.0)
        return {k: v / max_val for k, v in self._interview_topics.most_common()}

    def get_hot_topics(self, top_n: int = 20) -> list[dict]:
        """
        Return the most frequently tested topics with metadata.

        Combines JD requirements and interview question frequency.
        """
        all_categories = set(self._jd_skills.keys()) | set(self._interview_topics.keys())
        if not all_categories:
            # Fallback: return categories from taxonomy
            return [
                {"category": cat, "score": 1.0 / (i + 1), "source": "taxonomy"}
                for i, cat in enumerate(QUESTION_TAXONOMY.keys())
            ][:top_n]

        # Normalize independently
        jd_max = max(self._jd_skills.values(), default=1.0)
        int_max = max(self._interview_topics.values(), default=1.0)

        results: list[dict] = []
        for cat in all_categories:
            jd_score = self._jd_skills.get(cat, 0) / jd_max
            int_score = self._interview_topics.get(cat, 0) / int_max
            # Weighted combination: interview frequency matters more
            combined = 0.4 * jd_score + 0.6 * int_score

            top_companies = []
            if cat in self._company_topic_map:
                top_companies = [
                    c for c, _ in self._company_topic_map[cat].most_common(5)
                ]

            results.append({
                "category": cat,
                "score": round(combined, 4),
                "jd_score": round(jd_score, 4),
                "interview_score": round(int_score, 4),
                "top_companies": top_companies,
            })

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:top_n]

    @staticmethod
    def _compute_recency_weight(date_str: str, half_life_days: int = 90) -> float:
        """
        Exponential decay weight based on how recent the date is.
        Half-life of 90 days: data from 90 days ago has weight 0.5.
        """
        if not date_str:
            return 0.5  # unknown date gets moderate weight

        try:
            dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
            # Ensure timezone-aware
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
        except (ValueError, TypeError):
            return 0.5

        now = datetime.now(timezone.utc)
        days_ago = (now - dt).days
        if days_ago < 0:
            days_ago = 0
        # Exponential decay: weight = 2^(-days_ago / half_life)
        return 2.0 ** (-days_ago / half_life_days)


# ---------------------------------------------------------------------------
# DailyQuestionGenerator
# ---------------------------------------------------------------------------

class DailyQuestionGenerator:
    """
    Generate daily interview questions for algorithm engineer preparation.

    Picks questions based on frequency, JD relevance, company tier, and
    topic coverage to avoid repetition.
    """

    def __init__(
        self,
        config_path: Path = DEFAULT_CONFIG,
        question_bank_path: Path = DEFAULT_QUESTION_BANK,
        history_file: Optional[Path] = None,
    ) -> None:
        self._config = self._load_config(config_path)
        self._bank: list[dict] = self._load_question_bank(question_bank_path)
        if history_file:
            self._history_file = history_file
        else:
            cfg_path = self._config.get("history_file")
            if cfg_path:
                self._history_file = PROJECT_ROOT / cfg_path
            else:
                self._history_file = DEFAULT_HISTORY_FILE
        self._history: list[dict] = self._load_history()
        self._analyzer = FrequencyAnalyzer()
        self._hot_topics: list[dict] = []

    # ---- Configuration ----

    def _load_config(self, path: Path) -> dict:
        """Load daily_question config section."""
        if path.exists():
            try:
                full = yaml.safe_load(path.read_text(encoding="utf-8"))
                return full.get("daily_question", {})
            except Exception:
                logger.warning(f"Failed to load config from {path}")
        return {}

    def _load_question_bank(self, path: Path) -> list[dict]:
        """Load the pre-populated question bank JSON."""
        if not path.exists():
            logger.warning(f"Question bank not found at {path}")
            return []
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            questions = data.get("questions", [])
            logger.info(f"[DailyQ] Loaded {len(questions)} questions from bank")
            return questions
        except Exception as e:
            logger.error(f"Failed to load question bank: {e}")
            return []

    def _load_history(self) -> list[dict]:
        """Load question history for coverage tracking."""
        if self._history_file.exists():
            try:
                return json.loads(self._history_file.read_text(encoding="utf-8"))
            except Exception:
                pass
        return []

    def _save_history(self) -> None:
        """Persist question history."""
        self._history_file.parent.mkdir(parents=True, exist_ok=True)
        self._history_file.write_text(
            json.dumps(self._history, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    # ---- Hot topic integration ----

    def update_hot_topics(
        self, jds: list[dict] | None = None, exps: list[dict] | None = None
    ) -> None:
        """
        Refresh hot topics from scraped data. Call this before generating
        questions to incorporate latest JD / interview trends.
        """
        if jds:
            self._analyzer.analyze_jd_requirements(jds)
        if exps:
            self._analyzer.analyze_interview_questions(exps)
        self._hot_topics = self._analyzer.get_hot_topics()

    # ---- Question generation ----

    def generate_question(self, topic: str | None = None) -> DailyQuestion:
        """
        Generate a single daily question.

        Args:
            topic: Optional category or subcategory to focus on.
                   If None, picks based on frequency + coverage.

        Returns:
            A fully populated DailyQuestion.
        """
        candidates = self._select_candidates(topic=topic, count=10)
        if not candidates:
            logger.warning("[DailyQ] No candidates found, using random selection")
            candidates = self._bank[:10] if self._bank else []

        if not candidates:
            return self._fallback_question(topic)

        # Score and rank candidates
        scored = [(self._score_candidate(c), c) for c in candidates]
        scored.sort(key=lambda x: x[0], reverse=True)

        # Weighted random selection from top candidates (add some variety)
        top = scored[:5]
        weights = [s for s, _ in top]
        total = sum(weights) or 1.0
        probs = [w / total for w in weights]

        chosen = random.choices([c for _, c in top], weights=probs, k=1)[0]

        question = DailyQuestion.from_dict(chosen)
        question.question_id = chosen.get("id", self._generate_id(chosen))
        question.generated_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        # Record in history
        self._record_history(question)

        return question

    def generate_weekly_plan(self) -> list[DailyQuestion]:
        """
        Generate a week (7 days) of questions covering different topics.

        Distribution follows config difficulty_distribution and ensures
        no two consecutive days have the same category.
        """
        difficulty_dist = self._config.get("difficulty_distribution", {
            "简单": 0.2, "中等": 0.5, "困难": 0.3,
        })

        # Plan difficulty for each day
        difficulties = self._plan_difficulties(7, difficulty_dist)

        # Plan categories for each day (maximize coverage)
        categories = self._plan_categories(7)

        plan: list[DailyQuestion] = []
        used_ids: set[str] = set()

        for day_idx in range(7):
            target_cat = categories[day_idx]
            target_diff = difficulties[day_idx]

            candidates = self._select_candidates(
                topic=target_cat,
                difficulty=target_diff,
                count=10,
                exclude_ids=used_ids,
            )
            if not candidates:
                # Relax difficulty constraint
                candidates = self._select_candidates(
                    topic=target_cat, count=10, exclude_ids=used_ids
                )
            if not candidates:
                # Relax category constraint too
                candidates = self._select_candidates(
                    count=10, exclude_ids=used_ids
                )

            if candidates:
                scored = [(self._score_candidate(c), c) for c in candidates]
                scored.sort(key=lambda x: x[0], reverse=True)
                chosen = scored[0][1]
            else:
                chosen = self._bank[day_idx % len(self._bank)] if self._bank else {}

            if chosen:
                q = DailyQuestion.from_dict(chosen)
                q.question_id = chosen.get("id", self._generate_id(chosen))
                q.generated_date = (
                    datetime.now(timezone.utc) + timedelta(days=day_idx)
                ).strftime("%Y-%m-%d")
                plan.append(q)
                used_ids.add(q.question_id)

        return plan

    # ---- Internal helpers ----

    def _select_candidates(
        self,
        topic: str | None = None,
        difficulty: str | None = None,
        count: int = 10,
        exclude_ids: set[str] | None = None,
    ) -> list[dict]:
        """Select candidate questions from the bank matching filters."""
        exclude_ids = exclude_ids or set()

        # Resolve topic alias
        if topic and topic in CATEGORY_ALIASES:
            topic = CATEGORY_ALIASES[topic]

        candidates: list[dict] = []
        for q in self._bank:
            qid = q.get("id", self._generate_id(q))
            if qid in exclude_ids:
                continue

            if topic:
                cat = q.get("category", "")
                subcat = q.get("subcategory", "")
                if topic not in cat and topic not in subcat:
                    continue

            if difficulty and q.get("difficulty") != difficulty:
                continue

            candidates.append(q)

        random.shuffle(candidates)
        return candidates[:count]

    def _score_candidate(self, candidate: dict) -> float:
        """
        Score a candidate question. Higher = more desirable.

        Scoring factors:
        1. Frequency score from the bank (direct)
        2. Hot topic alignment (from analyzer)
        3. Company tier bonus (higher tier sources → bonus)
        4. Recency penalty (avoid recently shown questions)
        """
        score = 0.0

        # 1. Intrinsic frequency score
        freq = candidate.get("frequency_score", 0.5)
        score += freq * 40.0  # 0-40 points

        # 2. Hot topic alignment
        cat = candidate.get("category", "")
        hot_score = 0.0
        for ht in self._hot_topics:
            if ht["category"] == cat:
                hot_score = ht["score"]
                break
        score += hot_score * 30.0  # 0-30 points

        # 3. Company tier bonus
        sources = candidate.get("source_companies", [])
        if sources:
            avg_tier = sum(get_tier_weight(c) for c in sources) / len(sources)
            score += avg_tier * 15.0  # 0-15 points

        # 4. Coverage penalty (recently shown topics get penalty)
        recent_cats = [
            h.get("category", "") for h in self._history[-14:]
        ]
        cat_count = recent_cats.count(cat)
        score -= cat_count * 5.0  # -5 per recent appearance

        # 5. Difficulty bonus (中等 and 困难 slightly preferred)
        diff = candidate.get("difficulty", "中等")
        if diff == "困难":
            score += 5.0
        elif diff == "中等":
            score += 3.0

        return max(score, 0.0)

    def _plan_difficulties(
        self, n_days: int, distribution: dict[str, float]
    ) -> list[str]:
        """Plan difficulty levels for n days following the distribution."""
        counts: dict[str, int] = {}
        for diff, ratio in distribution.items():
            counts[diff] = max(1, round(n_days * ratio))

        # Adjust to exactly n_days
        plan: list[str] = []
        for diff in DIFFICULTY_LEVELS:
            plan.extend([diff] * counts.get(diff, 0))

        while len(plan) < n_days:
            plan.append("中等")
        plan = plan[:n_days]

        random.shuffle(plan)
        return plan

    def _plan_categories(self, n_days: int) -> list[str]:
        """
        Plan categories for n days maximizing coverage.
        Uses hot topics if available, otherwise cycles through taxonomy.
        """
        enabled_categories = self._config.get("categories", [])
        if enabled_categories:
            # Resolve aliases
            cats = [CATEGORY_ALIASES.get(c, c) for c in enabled_categories]
        elif self._hot_topics:
            cats = [ht["category"] for ht in self._hot_topics]
        else:
            cats = list(QUESTION_TAXONOMY.keys())

        # Avoid recent categories at the start
        recent_cats = [h.get("category", "") for h in self._history[-7:]]
        # Sort: less recently used first
        cat_recency = Counter(recent_cats)
        cats_sorted = sorted(cats, key=lambda c: cat_recency.get(c, 0))

        plan: list[str] = []
        idx = 0
        for _ in range(n_days):
            plan.append(cats_sorted[idx % len(cats_sorted)])
            idx += 1

        return plan

    def _record_history(self, question: DailyQuestion) -> None:
        """Record a generated question in history."""
        self._history.append({
            "question_id": question.question_id,
            "category": question.category,
            "subcategory": question.subcategory,
            "difficulty": question.difficulty,
            "date": question.generated_date,
            "question_preview": question.question[:80],
        })

        # Keep history bounded (last 365 entries)
        if len(self._history) > 365:
            self._history = self._history[-365:]

        self._save_history()

    @staticmethod
    def _generate_id(q: dict) -> str:
        """Generate a stable ID for a question dict."""
        text = q.get("question", "") + q.get("category", "")
        return hashlib.md5(text.encode("utf-8")).hexdigest()[:12]

    @staticmethod
    def _fallback_question(topic: str | None = None) -> DailyQuestion:
        """Return a minimal fallback question when bank is empty."""
        return DailyQuestion(
            question="请解释Transformer中Self-Attention的计算过程。",
            category=topic or "深度学习",
            subcategory="Transformer",
            difficulty="中等",
            frequency_score=0.95,
            source_companies=["字节跳动", "阿里巴巴", "腾讯"],
            detailed_answer=(
                "Self-Attention的计算过程：输入X经过三个线性变换得到Q、K、V，"
                "注意力分数 = softmax(QK^T / sqrt(dk)) * V。"
                "除以sqrt(dk)是为了防止点积过大导致softmax梯度消失。"
            ),
            key_points=["Q/K/V线性变换", "Scaled Dot-Product", "softmax归一化"],
            follow_up_questions=["Multi-Head Attention的作用？", "Self-Attention的复杂度？"],
            tips="Transformer是必考题，公式和代码都要能写出来。",
        )


# ---------------------------------------------------------------------------
# Convenience functions
# ---------------------------------------------------------------------------

def load_question_bank(path: Path = DEFAULT_QUESTION_BANK) -> list[DailyQuestion]:
    """Load the full question bank as DailyQuestion objects."""
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return [DailyQuestion.from_dict(q) for q in data.get("questions", [])]


def get_daily_question(
    topic: str | None = None,
    config_path: Path = DEFAULT_CONFIG,
) -> DailyQuestion:
    """One-shot convenience: generate today's question."""
    gen = DailyQuestionGenerator(config_path=config_path)
    return gen.generate_question(topic=topic)


def get_weekly_plan(
    config_path: Path = DEFAULT_CONFIG,
) -> list[DailyQuestion]:
    """One-shot convenience: generate this week's plan."""
    gen = DailyQuestionGenerator(config_path=config_path)
    return gen.generate_weekly_plan()
