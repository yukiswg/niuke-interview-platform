#!/usr/bin/env python3
"""
Classify, normalize and standardize interview questions from experiences.json.
Pure rule-based, no model needed.
"""

import json
import re
import os
from collections import Counter

INPUT_PATH = os.path.join(os.path.dirname(__file__),
    "../public/data/experiences.json")
OUTPUT_PATH = os.path.join(os.path.dirname(__file__),
    "../public/data/knowledge/classified_questions.json")

# ─── Classification rules ───────────────────────────────────────────────

CODE_KEYWORDS = ['import ', 'def ', 'class ', 'function ', 'const ', 'var ',
                 'let ', 'public ', 'private ']
UI_NOISE_WORDS = ['收藏', '分享', '浏览', '点赞', '评论', '一键发评',
                  '快捷表情', '畅所欲言', '更多真题', '相关推荐',
                  '查看更多', '订阅专栏', '同时转发', '抢首评',
                  '接好运', '蹲个公司', '求面经', '忍耐王']
NARRATIVE_STARTS = ['看到', '聊了', '接着', '然后', '另外']
CONTEXT_WORDS = ['自我介绍', '反问', '闲聊', '寒暄', '手撕']
# Verbs that can start a valid short question
VALID_VERB_STARTS = ['介绍', '描述', '解释', '说说', '讲讲', '谈谈',
                     '分析', '比较', '对比', '列举', '设计', '实现',
                     '优化', '如何', '怎么', '什么', '为什么', '哪些',
                     '是否', '能否', '有没有', '了解', '用过', '做过',
                     '写', '画', '算', '举例']


def is_pure_number(text):
    return bool(re.match(r'^[\d\s.、,，]+$', text.strip()))


def classify_question(q_text, prev_questions, next_questions, title, tags):
    """Return classification: A, B, C, or D."""
    text = q_text.strip()

    # ── D class: noise ──
    # Code snippets
    for kw in CODE_KEYWORDS:
        if kw in text:
            return 'D'
    # Pure number
    if is_pure_number(text):
        return 'D'
    # Too short
    if len(text) < 3:
        return 'D'
    # UI noise
    for nw in UI_NOISE_WORDS:
        if nw in text:
            return 'D'
    # Lines that look like code: contain {, }, ;, =>, //, /* etc.
    if re.match(r'^[\w\s<>\(\)\{\};=\.\,\[\]:\*/\+\-&\|!@#\$%\^]+$', text) and (
        '{' in text or '}' in text or '=>' in text or '//' in text or
        '/*' in text or '();' in text):
        return 'D'

    # ── C class: narrative context ──
    if text.endswith('...') or text.endswith('…'):
        return 'C'
    for ns in NARRATIVE_STARTS:
        if text.startswith(ns):
            return 'C'
    # Short non-question without verb start
    if '？' not in text and '?' not in text and len(text) < 10:
        starts_with_verb = any(text.startswith(v) for v in VALID_VERB_STARTS)
        if not starts_with_verb:
            return 'C'
    for cw in CONTEXT_WORDS:
        if cw in text:
            return 'C'

    # ── B class: partial question ──
    is_short = 5 <= len(text) <= 15
    has_question_mark = '？' in text or '?' in text
    starts_with_wen = text.startswith('问')

    # Ambiguous short question with ? but no clear subject
    if has_question_mark and len(text) <= 15 and not any(
            text.startswith(v) for v in ['什么', '为什么', '如何', '怎么',
                                          '哪些', '是否', '能否']):
        # Check if subject is missing (very short with ?)
        if len(text) <= 10:
            return 'B'

    if starts_with_wen and len(text) <= 20:
        return 'B'

    if is_short and not has_question_mark:
        return 'B'

    # ── A class: valid question ──
    return 'A'


# ─── Normalization rules ────────────────────────────────────────────────

def strip_leading_number(text):
    """Remove leading numbering like '1.', '(1)', 'Q1:', '（1）' etc."""
    text = re.sub(r'^[\s]*[\(（]?\d+[\)）]?[\s]*[\.、:：]?\s*', '', text)
    text = re.sub(r'^[Qq]\d+[\s]*[\.、:：]?\s*', '', text)
    return text.strip()


def strip_trailing_punctuation(text):
    """Remove excessive trailing punctuation (keep one ? or period)."""
    text = text.rstrip()
    # Remove trailing noise chars but keep meaningful punctuation
    text = re.sub(r'[。，,;；\s]+$', '', text)
    return text


def normalize_question(text):
    """Light normalization for A and B class questions."""
    text = strip_leading_number(text)
    text = strip_trailing_punctuation(text)
    # Remove "查看更多" suffix
    text = re.sub(r'\s*\.{3}\s*查看更多\s*$', '', text)
    text = re.sub(r'\s*\.\.\.\s*查看更多\s*$', '', text)
    return text.strip()


def try_complete_partial(text, title, tags, prev_qs, next_qs):
    """For B class: try to add context from the experience."""
    normalized = normalize_question(text)

    # If starts with "问", strip it and try to enrich
    if normalized.startswith('问'):
        core = normalized[1:].strip().rstrip(':：')
        # Build context from title and tags
        context_parts = []
        if tags:
            context_parts.extend(tags)
        if title:
            context_parts.append(title)
        context_str = '、'.join(context_parts)
        if core:
            return f"{core}（上下文：{context_str}）"
        else:
            return normalized

    return normalized


# ─── Category / Difficulty / Subtype ────────────────────────────────────

CATEGORY_RULES = [
    ('Agent', [r'agent', r'工具调用', r'function\s*call', r'react\s*框架',
               r'multi[\-\s]?agent', r'tool\s*use', r'mcp', r'工具使用',
               r'function calling']),
    ('RAG', [r'rag', r'检索增强', r'向量', r'embedding', r'chunk', r'rerank',
             r'召回', r'知识库', r'检索', r'向量数据库', r'pgvector',
             r'faiss', r'倒排索引']),
    ('LLM', [r'llm', r'大模型', r'transformer', r'attention', r'微调',
             r'lora', r'rlhf', r'dpo', r'prompt', r'cot', r'peft',
             r'deepseek', r'gpt', r'token', r'分词', r'预训练',
             r'sft', r'对齐', r'幻觉', r'hallucination', r'moe',
             r'kv[\s\-]?cache', r'量化', r'推理', r'生成']),
    ('推荐系统', [r'推荐', r'召回', r'排序', r'ctr', r'deepfm', r'双塔',
                r'协同过滤', r'特征工程']),
    ('算法', [r'算法', r'排序', r'二叉树', r'动态规划', r'链表', r'哈希',
             r'栈', r'队列', r'堆', r'图论', r'bfs', r'dfs', r'dp',
             r'贪心', r'回溯', r'滑动窗口', r'leetcode', r'手撕代码']),
    ('数据库', [r'mysql', r'redis', r'数据库', r'索引', r'事务', r'缓存',
              r'sql', r'mongodb', r'elasticsearch', r'es\b']),
    ('网络', [r'tcp', r'http', r'网络', r'dns', r'三次握手', r'四次挥手',
             r'websocket', r'https', r'udp', r'socket']),
    ('操作系统', [r'进程', r'线程', r'内存', r'操作系统', r'死锁',
                r'虚拟内存', r'调度', r'锁机制']),
    ('编程语言', [r'\bjava\b', r'jvm', r'spring', r'\bgo\b', r'goroutine',
                r'python', r'gc', r'垃圾回收', r'多态', r'继承',
                r'接口', r'泛型', r'并发']),
    ('项目/行为', [r'项目', r'做过', r'经历', r'为什么', r'团队', r'挑战',
                 r'实习', r'离职', r'职业']),
    ('系统设计', [r'系统设计', r'高可用', r'分布式', r'负载均衡',
                r'微服务', r'架构', r'限流', r'熔断']),
]


def classify_category(text, tags=None):
    """Classify question into a domain category using keyword matching."""
    text_lower = text.lower()
    for cat, patterns in CATEGORY_RULES:
        for pat in patterns:
            if re.search(pat, text_lower, re.IGNORECASE):
                return cat
    return '其他'


DIFFICULTY_HARD = [r'设计', r'架构', r'如何从0到1', r'大规模', r'高并发',
                   r'分布式']
DIFFICULTY_MEDIUM = [r'原理', r'底层', r'源码', r'为什么', r'区别',
                     r'优化', r'对比', r'差异', r'如何实现']


def classify_difficulty(text):
    text_lower = text.lower()
    for pat in DIFFICULTY_HARD:
        if re.search(pat, text_lower):
            return '困难'
    for pat in DIFFICULTY_MEDIUM:
        if re.search(pat, text_lower):
            return '中等'
    return '简单'


SUBTYPE_RULES = [
    ('系统设计', [r'设计', r'架构', r'如何搭建', r'链路']),
    ('项目深挖', [r'项目', r'做过', r'经历', r'为什么选']),
    ('行为面试', [r'介绍', r'团队', r'为什么', r'优缺点', r'离职']),
    ('编程题', [r'写', r'实现', r'代码', r'算法题', r'手撕']),
]


def classify_subtype(text):
    text_lower = text.lower()
    for subtype, patterns in SUBTYPE_RULES:
        for pat in patterns:
            if re.search(pat, text_lower):
                return subtype
    return '八股文'


# ─── Round extraction ───────────────────────────────────────────────────

def extract_round(title):
    """Extract interview round from title."""
    if not title:
        return ''
    m = re.search(r'([一二三四五六七八九十\d]+)\s*面', title)
    if m:
        round_map = {'一': '1', '二': '2', '三': '3', '四': '4', '五': '5',
                     '六': '6', '七': '7', '八': '8', '九': '9', '十': '10'}
        val = m.group(1)
        val = round_map.get(val, val)
        return f"第{val}面"
    if 'hr' in title.lower():
        return 'HR面'
    return ''


# ─── Main processing ────────────────────────────────────────────────────

def get_context_questions(questions, idx, window=2):
    """Get surrounding questions as context string."""
    ctx = []
    for i in range(max(0, idx - window), min(len(questions), idx + window + 1)):
        if i != idx:
            ctx.append(questions[i].get('question', ''))
    return ' | '.join(ctx)


def main():
    with open(INPUT_PATH, 'r', encoding='utf-8') as f:
        experiences = json.load(f)

    results = []
    stats = Counter()
    category_stats = Counter()
    difficulty_stats = Counter()
    seq = 0

    for exp in experiences:
        exp_id = exp.get('id', '')
        title = exp.get('title', '')
        company = exp.get('company', '')
        position = exp.get('position', '')
        tags = exp.get('tags', [])
        questions = exp.get('questions', [])
        source_round = extract_round(title)

        # If company is empty, try extracting from title
        if not company and title:
            # Common pattern: "公司名 岗位 X面"
            parts = title.split()
            if len(parts) >= 2:
                company = parts[0]

        for idx, q_obj in enumerate(questions):
            q_text = q_obj.get('question', '').strip()
            if not q_text:
                continue

            prev_qs = [questions[i].get('question', '')
                       for i in range(max(0, idx-2), idx)]
            next_qs = [questions[i].get('question', '')
                       for i in range(idx+1, min(len(questions), idx+3))]

            classification = classify_question(
                q_text, prev_qs, next_qs, title, tags)
            stats[classification] += 1

            if classification in ('C', 'D'):
                continue

            seq += 1
            q_id = f"cq_{seq:05d}"

            if classification == 'B':
                normalized = try_complete_partial(
                    q_text, title, tags, prev_qs, next_qs)
            else:
                normalized = normalize_question(q_text)

            category = classify_category(normalized, tags)
            difficulty = classify_difficulty(normalized)
            subtype = classify_subtype(normalized)
            context = get_context_questions(questions, idx, window=2)

            results.append({
                'id': q_id,
                'original_question': q_text,
                'normalized_question': normalized,
                'classification': classification,
                'category': category,
                'subtype': subtype,
                'difficulty': difficulty,
                'source_experience_id': exp_id,
                'source_company': company,
                'source_position': position,
                'source_round': source_round,
                'context': context,
            })

            category_stats[category] += 1
            difficulty_stats[difficulty] += 1

    # Write output
    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(results, f, ensure_ascii=False, indent=2)

    # ── Print report ──
    total = sum(stats.values())
    print("=" * 60)
    print(f"面经问题分类统计报告")
    print("=" * 60)
    print(f"\n总问题数: {total}")
    print(f"\n【分类统计】")
    for cls in ['A', 'B', 'C', 'D']:
        count = stats[cls]
        pct = count / total * 100 if total else 0
        label = {'A': 'valid_question', 'B': 'partial_question',
                 'C': 'narrative_context', 'D': 'noise'}[cls]
        print(f"  {cls}类 ({label:20s}): {count:5d}  ({pct:5.1f}%)")

    print(f"\n输出问题数 (A+B): {len(results)}")

    print(f"\n【按领域分布】")
    for cat, count in category_stats.most_common():
        print(f"  {cat:12s}: {count:5d}")

    print(f"\n【按难度分布】")
    for diff, count in difficulty_stats.most_common():
        print(f"  {diff:6s}: {count:5d}")

    mvp_count = sum(1 for r in results
                    if r['category'] in ('LLM', 'Agent', 'RAG'))
    print(f"\n【MVP范围 (LLM+Agent+RAG)】: {mvp_count} 道题")
    print(f"\n输出文件: {os.path.abspath(OUTPUT_PATH)}")
    print("=" * 60)


if __name__ == '__main__':
    main()
