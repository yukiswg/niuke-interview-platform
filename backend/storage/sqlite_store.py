"""
SQLite storage layer for scraped data.
Supports deduplication, schema migration, recency scoring, and export.
"""
from __future__ import annotations

import json
import logging
import sqlite3
from collections import Counter
from dataclasses import asdict
from datetime import datetime, date, timedelta, timezone
from pathlib import Path
from typing import Optional

from scraper.models import JobDescription, InterviewExperience, ScrapedItem
from scraper.recency import recency_weight

logger = logging.getLogger(__name__)


def _ts() -> str:
    return datetime.now(timezone.utc).isoformat()


class NiukeDB:
    """
    SQLite-backed storage with:
    - Two tables: job_descriptions, interview_experiences
    - Deduplication by URL
    - JSON export
    """

    SCHEMA = """
    CREATE TABLE IF NOT EXISTS job_descriptions (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        url          TEXT UNIQUE NOT NULL,
        title        TEXT,
        company_name TEXT,
        location     TEXT,
        salary_raw   TEXT,
        salary_min   INTEGER,
        salary_max   INTEGER,
        education    TEXT,
        experience   TEXT,
        job_type     TEXT,
        requirements TEXT,          -- JSON list
        responsibilities TEXT,      -- JSON list
        benefits     TEXT,         -- JSON list
        tags         TEXT,         -- JSON list
        posted_date  TEXT,
        difficulty   REAL,
        recency_weight REAL DEFAULT 1.0,
        raw_json     TEXT,         -- full original JSON
        scraped_at   TEXT,
        created_at   TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS interview_experiences (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        url             TEXT UNIQUE NOT NULL,
        title           TEXT,
        company         TEXT,
        position        TEXT,
        author          TEXT,
        interview_date  TEXT,
        result          TEXT,
        difficulty      TEXT,
        difficulty_score REAL,
        rounds          INTEGER,
        questions       TEXT,       -- JSON list of {q, type}
        content         TEXT,
        summary         TEXT,
        tags            TEXT,       -- JSON list
        views           INTEGER,
        likes           INTEGER,
        recency_weight  REAL DEFAULT 1.0,
        raw_json        TEXT,
        scraped_at      TEXT,
        created_at      TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_jd_url     ON job_descriptions(url);
    CREATE INDEX IF NOT EXISTS idx_jd_company ON job_descriptions(company_name);
    CREATE INDEX IF NOT EXISTS idx_exp_url    ON interview_experiences(url);
    CREATE INDEX IF NOT EXISTS idx_exp_company ON interview_experiences(company);
    CREATE INDEX IF NOT EXISTS idx_jd_posted   ON job_descriptions(posted_date);
    CREATE INDEX IF NOT EXISTS idx_exp_date    ON interview_experiences(interview_date);
    """

    # SQL to add the recency_weight column to existing tables (migration)
    _MIGRATION_ADD_RECENCY = [
        "ALTER TABLE job_descriptions ADD COLUMN recency_weight REAL DEFAULT 1.0",
        "ALTER TABLE interview_experiences ADD COLUMN recency_weight REAL DEFAULT 1.0",
    ]

    def __init__(self, db_path: str = "data/niuke.db"):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._connection: Optional[sqlite3.Connection] = None

    def _get_conn(self) -> sqlite3.Connection:
        if self._connection is None:
            self._connection = sqlite3.connect(self.db_path, check_same_thread=False)
            self._connection.row_factory = sqlite3.Row
        return self._connection

    @property
    def conn(self) -> sqlite3.Connection:
        return self._get_conn()

    def init(self) -> None:
        """Create tables if they don't exist, and run migrations."""
        self.conn.executescript(self.SCHEMA)
        self.conn.commit()
        self._migrate()
        logger.info(f"[DB] Initialised at {self.db_path}")

    def _migrate(self) -> None:
        """Run schema migrations idempotently."""
        for sql in self._MIGRATION_ADD_RECENCY:
            try:
                self.conn.execute(sql)
                self.conn.commit()
            except sqlite3.OperationalError:
                # Column already exists — expected on subsequent runs
                pass

    # ---- Deduplication helpers ----

    def existing_urls(self, table: str) -> set[str]:
        rows = self.conn.execute(f"SELECT url FROM {table}").fetchall()
        return {r["url"] for r in rows if r["url"]}

    # ---- Job Description operations ----

    def upsert_jd(self, jd: JobDescription) -> bool:
        """Insert a job description. Returns True if inserted, False if duplicate."""
        existing = self.existing_urls("job_descriptions")
        if jd.url in existing:
            logger.debug(f"[JD] Duplicate URL skipped: {jd.url}")
            return False

        weight = recency_weight(jd.posted_date) if jd.posted_date else 1.0

        self.conn.execute(
            """
            INSERT INTO job_descriptions (
                url, title, company_name, location,
                salary_raw, salary_min, salary_max,
                education, experience, job_type,
                requirements, responsibilities, benefits,
                tags, posted_date, difficulty, recency_weight,
                raw_json, scraped_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                jd.url,
                jd.title,
                jd.company.name,
                jd.location,
                jd.salary.raw_text,
                jd.salary.min_monthly,
                jd.salary.max_monthly,
                jd.education,
                jd.experience,
                jd.job_type,
                json.dumps(jd.requirements, ensure_ascii=False),
                json.dumps(jd.responsibilities, ensure_ascii=False),
                json.dumps(jd.benefits, ensure_ascii=False),
                json.dumps(jd.tags, ensure_ascii=False),
                jd.posted_date,
                jd.difficulty,
                weight,
                json.dumps(jd.to_dict(), ensure_ascii=False),
                jd.scraped_at,
            ),
        )
        self.conn.commit()
        logger.info(f"[JD] Inserted: {jd.title} @ {jd.company.name} (recency={weight})")
        return True

    def upsert_jds(self, items: list[JobDescription]) -> tuple[int, int]:
        """Bulk insert JDs. Returns (inserted, skipped)."""
        inserted = skipped = 0
        for jd in items:
            if self.upsert_jd(jd):
                inserted += 1
            else:
                skipped += 1
        return inserted, skipped

    def get_all_jds(self, limit: int = 100, offset: int = 0) -> list[dict]:
        rows = self.conn.execute(
            "SELECT * FROM job_descriptions ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        return [dict(r) for r in rows]

    # ---- Interview Experience operations ----

    def upsert_exp(self, exp: InterviewExperience) -> bool:
        """Insert an interview experience. Returns True if inserted, False if duplicate."""
        existing = self.existing_urls("interview_experiences")
        if exp.url in existing:
            logger.debug(f"[EXP] Duplicate URL skipped: {exp.url}")
            return False

        weight = recency_weight(exp.interview_date) if exp.interview_date else 1.0

        self.conn.execute(
            """
            INSERT INTO interview_experiences (
                url, title, company, position, author,
                interview_date, result, difficulty, difficulty_score,
                rounds, questions, content, summary,
                tags, views, likes, recency_weight,
                raw_json, scraped_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                exp.url,
                exp.title,
                exp.company,
                exp.position,
                exp.author,
                exp.interview_date,
                exp.result,
                exp.difficulty,
                exp.difficulty_score,
                exp.rounds,
                json.dumps([asdict(q) for q in exp.questions], ensure_ascii=False),
                exp.content,
                exp.summary,
                json.dumps(exp.tags, ensure_ascii=False),
                exp.views,
                exp.likes,
                weight,
                json.dumps(exp.to_dict(), ensure_ascii=False),
                exp.scraped_at,
            ),
        )
        self.conn.commit()
        logger.info(f"[EXP] Inserted: {exp.title} @ {exp.company} (recency={weight})")
        return True

    def upsert_exps(self, items: list[InterviewExperience]) -> tuple[int, int]:
        """Bulk insert experiences. Returns (inserted, skipped)."""
        inserted = skipped = 0
        for exp in items:
            if self.upsert_exp(exp):
                inserted += 1
            else:
                skipped += 1
        return inserted, skipped

    def get_all_exps(self, limit: int = 100, offset: int = 0) -> list[dict]:
        rows = self.conn.execute(
            "SELECT * FROM interview_experiences ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        return [dict(r) for r in rows]

    # ---- Unified helpers ----

    def upsert(self, item: ScrapedItem) -> bool:
        """Auto-detect type and upsert."""
        from scraper.models import is_jd, is_experience
        if is_jd(item):
            return self.upsert_jd(item)
        if is_experience(item):
            return self.upsert_exp(item)
        logger.warning(f"[DB] Unknown item type: {type(item)}")
        return False

    def upsert_all(self, items: list[ScrapedItem]) -> tuple[int, int]:
        inserted = skipped = 0
        for item in items:
            if self.upsert(item):
                inserted += 1
            else:
                skipped += 1
        return inserted, skipped

    def export_json(self, path: Optional[str] = None) -> str:
        """Export all data as JSON."""
        if path is None:
            path = f"data/niuke_export_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"

        out = {
            "exported_at": _ts(),
            "job_descriptions": self.get_all_jds(limit=999999),
            "interview_experiences": self.get_all_exps(limit=999999),
        }

        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(json.dumps(out, ensure_ascii=False, indent=2))
        logger.info(f"[DB] Exported to {path}")
        return path

    def stats(self) -> dict:
        """Return table counts."""
        jd_count = self.conn.execute(
            "SELECT COUNT(*) FROM job_descriptions"
        ).fetchone()[0]
        exp_count = self.conn.execute(
            "SELECT COUNT(*) FROM interview_experiences"
        ).fetchone()[0]
        return {"job_descriptions": jd_count, "interview_experiences": exp_count}

    # ---- Recency-aware queries ----

    def _cutoff_date(self, months: int) -> str:
        """Return an ISO date string *months* ago from today."""
        d = date.today() - timedelta(days=months * 30)
        return d.isoformat()

    def get_recent_jds(
        self, months: int = 18, limit: int = 500, offset: int = 0,
    ) -> list[dict]:
        """Return job descriptions from the last *months* months."""
        cutoff = self._cutoff_date(months)
        rows = self.conn.execute(
            """
            SELECT * FROM job_descriptions
            WHERE posted_date >= ? AND posted_date != ''
            ORDER BY recency_weight DESC, posted_date DESC
            LIMIT ? OFFSET ?
            """,
            (cutoff, limit, offset),
        ).fetchall()
        return [dict(r) for r in rows]

    def get_recent_exps(
        self, months: int = 18, limit: int = 500, offset: int = 0,
    ) -> list[dict]:
        """Return interview experiences from the last *months* months."""
        cutoff = self._cutoff_date(months)
        rows = self.conn.execute(
            """
            SELECT * FROM interview_experiences
            WHERE interview_date >= ? AND interview_date != ''
            ORDER BY recency_weight DESC, interview_date DESC
            LIMIT ? OFFSET ?
            """,
            (cutoff, limit, offset),
        ).fetchall()
        return [dict(r) for r in rows]

    def get_trending_questions(
        self, months: int = 6, limit: int = 50,
    ) -> list[dict]:
        """
        Extract questions from recent interview experiences, count
        frequency (weighted by recency), and return the most common ones.

        Returns a list of dicts:
          [{"question": str, "type": str, "weighted_count": float, "raw_count": int}, ...]
        """
        cutoff = self._cutoff_date(months)
        rows = self.conn.execute(
            """
            SELECT questions, recency_weight
            FROM interview_experiences
            WHERE interview_date >= ? AND interview_date != ''
              AND questions IS NOT NULL AND questions != '[]'
            """,
            (cutoff,),
        ).fetchall()

        weighted_counts: Counter[str] = Counter()
        raw_counts: Counter[str] = Counter()
        question_types: dict[str, str] = {}

        for row in rows:
            weight = row["recency_weight"] or 1.0
            try:
                questions = json.loads(row["questions"])
            except (json.JSONDecodeError, TypeError):
                continue

            for q in questions:
                if not isinstance(q, dict):
                    continue
                text = (q.get("question") or q.get("q", "")).strip()
                if not text:
                    continue
                qtype = q.get("question_type") or q.get("type", "")
                weighted_counts[text] += weight
                raw_counts[text] += 1
                if text not in question_types:
                    question_types[text] = qtype

        # Sort by weighted count descending
        results: list[dict] = []
        for text, wc in weighted_counts.most_common(limit):
            results.append({
                "question": text,
                "type": question_types.get(text, ""),
                "weighted_count": round(wc, 2),
                "raw_count": raw_counts[text],
            })
        return results

    def refresh_recency_weights(self) -> None:
        """Recalculate recency weights for all rows (e.g. after time passes)."""
        for table, date_col in [
            ("job_descriptions", "posted_date"),
            ("interview_experiences", "interview_date"),
        ]:
            rows = self.conn.execute(
                f"SELECT id, {date_col} FROM {table}"
            ).fetchall()
            for row in rows:
                ds = row[date_col] or ""
                w = recency_weight(ds) if ds else 0.0
                self.conn.execute(
                    f"UPDATE {table} SET recency_weight = ? WHERE id = ?",
                    (w, row["id"]),
                )
            self.conn.commit()
        logger.info("[DB] Recency weights refreshed for all rows")

    def close(self) -> None:
        if self._connection is not None:
            self._connection.close()
            self._connection = None
