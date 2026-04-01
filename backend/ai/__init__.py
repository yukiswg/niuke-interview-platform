"""
AI package — Gemini enrichment layer.
"""
from ai.client import generate
from ai.pipeline import analyse_jd_batch, analyse_exp_batch
from ai.memory import load_feedback, save_feedback, build_preference_prompt

__all__ = [
    "generate",
    "analyse_jd_batch",
    "analyse_exp_batch",
    "load_feedback",
    "save_feedback",
    "build_preference_prompt",
]
