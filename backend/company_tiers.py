"""
Company Tier Definitions for JD Skill Analyzer.
头部大厂 (Top-tier) JDs are given higher weight because:
  1. They recruit the most algorithm engineers
  2. Their interview questions set industry standards
  3. Other companies often follow their patterns

Tier  Weight  Description
----  ------  -------------------------------------------------------
  1    1.0    头部大厂 — ByteDance, Alibaba, Tencent, Meituan
  2    0.8    中上大厂 — Kuaishou, JD.com, Pinduoduo, Baidu, Xiaohongshu, DiDi, NetEase, Bilibili, Ant Group
  3    0.6    成长型公司 — AI独角兽、新能源车企、硬件大厂等
  4    0.4    潜力公司 — 互联网服务、金融科技等
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

# -------------------------------------------------------------------------- #
# Tier mappings  (Chinese name → weight, English name → weight)
# -------------------------------------------------------------------------- #

#: Primary weights dict — maps canonical company name → tier weight.
COMPANY_TIERS: dict[str, float] = {
    # ---- Tier 1: 头部大厂 (weight 1.0) ----
    "字节跳动": 1.0,
    "ByteDance": 1.0,
    "抖音": 1.0,        # ByteDance subsidiary
    "TikTok": 1.0,
    "阿里巴巴": 1.0,
    "Alibaba": 1.0,
    "阿里云": 1.0,
    "淘宝": 1.0,
    "腾讯": 1.0,
    "Tencent": 1.0,
    "微信": 1.0,
    "美团": 1.0,
    "Meituan": 1.0,
    "大众点评": 1.0,
    "字节": 1.0,         # Short form of 字节跳动

    # ---- Tier 2: 中上大厂 (weight 0.8) ----
    "快手": 0.8,
    "Kuaishou": 0.8,
    "京东": 0.8,
    "JD.com": 0.8,
    "拼多多": 0.8,
    "Pinduoduo": 0.8,
    "PDD": 0.8,
    "百度": 0.8,
    "Baidu": 0.8,
    "小红书": 0.8,
    "Xiaohongshu": 0.8,
    "滴滴": 0.8,
    "DiDi": 0.8,
    "滴滴出行": 0.8,
    "网易": 0.8,
    "NetEase": 0.8,
    "网易游戏": 0.8,
    "哔哩哔哩": 0.8,
    "Bilibili": 0.8,
    "B站": 0.8,
    "蚂蚁集团": 0.8,
    "Ant Group": 0.8,
    "支付宝": 0.8,

    # ---- Tier 3: 成长型公司 (weight 0.6) ----
    # AI独角兽
    "商汤科技": 0.6,
    "商汤": 0.6,
    "SenseTime": 0.6,
    "旷视科技": 0.6,
    "旷视": 0.6,
    "Megvii": 0.6,
    "智谱AI": 0.6,
    "智谱": 0.6,
    "月之暗面": 0.6,
    "Moonshot": 0.6,
    "百川智能": 0.6,
    "MiniMax": 0.6,
    "零一万物": 0.6,
    "阶跃星辰": 0.6,
    "深度求索": 0.6,
    "DeepSeek": 0.6,
    "面壁智能": 0.6,
    # 互联网/科技大厂
    "昆仑万维": 0.6,
    "科大讯飞": 0.6,
    "三六零": 0.6,
    "360": 0.6,
    "OPPO": 0.6,
    "vivo": 0.6,
    "荣耀": 0.6,
    "小米": 0.6,
    "Xiaomi": 0.6,
    "米哈游": 0.6,
    # 新能源车企
    "理想汽车": 0.6,
    "蔚来": 0.6,
    "NIO": 0.6,
    "小鹏汽车": 0.6,
    "XPeng": 0.6,
    # 硬件/机器人
    "地平线": 0.6,
    "Horizon Robotics": 0.6,
    "大疆创新": 0.6,
    "大疆": 0.6,
    "DJI": 0.6,
    "海康威视": 0.6,
    "Hikvision": 0.6,
    # 其他知名独角兽
    "依图": 0.6,
    "寒武纪": 0.6,
    "第四范式": 0.6,
    "云从科技": 0.6,

    # ---- Tier 4: 潜力公司 (weight 0.4) ----
    "猎聘": 0.4,
    "BOSS直聘": 0.4,
    "得物": 0.4,
    "货拉拉": 0.4,
    "哈啰出行": 0.4,
    "哈啰": 0.4,
    "同程旅行": 0.4,
    "去哪儿": 0.4,
    "携程": 0.4,
    "Trip.com": 0.4,
    "微众银行": 0.4,
    "度小满": 0.4,
    "京东科技": 0.4,
    "蚂蚁数科": 0.4,
}

#: Reverse index — maps weight → list of canonical names.
TIER_BUCKETS: dict[float, list[str]] = {
    1.0: ["字节跳动", "阿里巴巴", "腾讯", "美团"],
    0.8: ["快手", "京东", "拼多多", "百度", "小红书", "滴滴", "网易", "哔哩哔哩", "蚂蚁集团"],
    0.6: [
        "商汤科技", "旷视科技", "智谱AI", "月之暗面", "百川智能", "MiniMax",
        "零一万物", "阶跃星辰", "深度求索", "面壁智能", "昆仑万维", "科大讯飞",
        "三六零", "OPPO", "vivo", "荣耀", "小米", "理想汽车", "蔚来", "小鹏汽车",
        "地平线", "大疆创新", "海康威视",
    ],
    0.4: [
        "猎聘", "BOSS直聘", "得物", "货拉拉", "哈啰出行", "同程旅行",
        "去哪儿", "携程", "微众银行", "度小满", "京东科技", "蚂蚁数科",
    ],
}


# -------------------------------------------------------------------------- #
# Dataclass helpers
# -------------------------------------------------------------------------- #

@dataclass(frozen=True, slots=True)
class TierInfo:
    """Immutable tier metadata."""
    tier: int                          # 1–4
    name: str                          # e.g. "头部大厂"
    weight: float                      # e.g. 1.0
    canonical_names: tuple[str, ...]  # known aliases


TIER_DEFINITIONS: dict[int, TierInfo] = {
    1: TierInfo(tier=1, name="头部大厂",  weight=1.0,
                canonical_names=("字节跳动", "阿里巴巴", "腾讯", "美团")),
    2: TierInfo(tier=2, name="中上大厂",  weight=0.8,
                canonical_names=("快手", "京东", "拼多多", "百度", "小红书", "滴滴", "网易", "哔哩哔哩", "蚂蚁集团")),
    3: TierInfo(tier=3, name="成长型公司", weight=0.6,
                canonical_names=(
                    "商汤科技", "旷视科技", "智谱AI", "月之暗面", "百川智能", "MiniMax",
                    "零一万物", "阶跃星辰", "深度求索", "面壁智能", "昆仑万维", "科大讯飞",
                    "三六零", "OPPO", "vivo", "荣耀", "小米", "理想汽车", "蔚来", "小鹏汽车",
                    "地平线", "大疆创新", "海康威视",
                )),
    4: TierInfo(tier=4, name="潜力公司",  weight=0.4,
                canonical_names=(
                    "猎聘", "BOSS直聘", "得物", "货拉拉", "哈啰出行", "同程旅行",
                    "去哪儿", "携程", "微众银行", "度小满", "京东科技", "蚂蚁数科",
                )),
}

TIER_DEFAULT: float = 0.2   # Default weight for completely unknown companies


# -------------------------------------------------------------------------- #
# Company metadata — name, tier, weight, AI focus description
# -------------------------------------------------------------------------- #

@dataclass(frozen=True, slots=True)
class CompanyInfo:
    """Metadata for a known company."""
    name: str
    tier: int
    weight: float
    description: str   # AI focus area (Chinese)


COMPANY_DIRECTORY: dict[str, CompanyInfo] = {
    # ---- Tier 1: 头部大厂 ----
    "字节跳动": CompanyInfo("字节跳动", 1, 1.0, "大模型、推荐算法、AIGC内容生成、多模态理解"),
    "阿里巴巴": CompanyInfo("阿里巴巴", 1, 1.0, "通义大模型、电商AI、Agent智能体平台"),
    "腾讯":     CompanyInfo("腾讯",     1, 1.0, "混元大模型、多模态、游戏AI、社交AI"),
    "美团":     CompanyInfo("美团",     1, 1.0, "LLM应用、智能客服、本地生活推荐算法"),

    # ---- Tier 2: 中上大厂 ----
    "快手":     CompanyInfo("快手",     2, 0.8, "短视频推荐、AIGC创作工具、多模态理解"),
    "京东":     CompanyInfo("京东",     2, 0.8, "言犀大模型、电商Agent、智能供应链"),
    "拼多多":   CompanyInfo("拼多多",   2, 0.8, "电商推荐算法、LLM应用、智能客服"),
    "百度":     CompanyInfo("百度",     2, 0.8, "文心大模型、自动驾驶、AI搜索、RLHF"),
    "小红书":   CompanyInfo("小红书",   2, 0.8, "内容理解、多模态Embedding、AIGC创作"),
    "滴滴":     CompanyInfo("滴滴",     2, 0.8, "智能调度、LLM客服、出行场景AI"),
    "网易":     CompanyInfo("网易",     2, 0.8, "游戏AI、教育AI、音乐生成、伏羲大模型"),
    "哔哩哔哩": CompanyInfo("哔哩哔哩", 2, 0.8, "视频理解、推荐算法、AIGC弹幕/字幕"),
    "蚂蚁集团": CompanyInfo("蚂蚁集团", 2, 0.8, "金融大模型、风控AI、Agent智能体、CodeFuse"),

    # ---- Tier 3: 成长型公司 ----
    "商汤科技":  CompanyInfo("商汤科技",  3, 0.6, "日日新大模型、多模态、自动驾驶感知"),
    "旷视科技":  CompanyInfo("旷视科技",  3, 0.6, "计算机视觉、智能物流、AIoT"),
    "智谱AI":    CompanyInfo("智谱AI",    3, 0.6, "GLM大模型、Agent平台、开源大模型生态"),
    "月之暗面":  CompanyInfo("月之暗面",  3, 0.6, "Kimi长文本大模型、RAG、对话式AI"),
    "百川智能":  CompanyInfo("百川智能",  3, 0.6, "百川大模型、搜索增强生成、企业AI"),
    "MiniMax":   CompanyInfo("MiniMax",   3, 0.6, "海螺AI、语音合成、多模态对话"),
    "零一万物":  CompanyInfo("零一万物",  3, 0.6, "Yi大模型系列、多模态、开源LLM"),
    "阶跃星辰":  CompanyInfo("阶跃星辰",  3, 0.6, "Step大模型、多模态理解与生成"),
    "深度求索":  CompanyInfo("深度求索",  3, 0.6, "DeepSeek大模型、代码生成、数学推理"),
    "面壁智能":  CompanyInfo("面壁智能",  3, 0.6, "CPM大模型、模型压缩、端侧部署"),
    "昆仑万维":  CompanyInfo("昆仑万维",  3, 0.6, "天工大模型、AI搜索、AIGC应用"),
    "科大讯飞":  CompanyInfo("科大讯飞",  3, 0.6, "星火大模型、语音AI、教育AI"),
    "三六零":    CompanyInfo("三六零",    3, 0.6, "360智脑、安全AI、企业级Agent"),
    "OPPO":      CompanyInfo("OPPO",      3, 0.6, "端侧大模型、AndesGPT、手机AI助手"),
    "vivo":      CompanyInfo("vivo",      3, 0.6, "蓝心大模型、端侧AI、手机智能体"),
    "荣耀":      CompanyInfo("荣耀",      3, 0.6, "端侧AI、魔法大模型、意图识别"),
    "小米":      CompanyInfo("小米",      3, 0.6, "小爱大模型、AIoT、自动驾驶"),
    "理想汽车":  CompanyInfo("理想汽车",  3, 0.6, "智能驾驶、车载大模型、多模态感知"),
    "蔚来":      CompanyInfo("蔚来",      3, 0.6, "自动驾驶、NOMI大模型、智能座舱"),
    "小鹏汽车":  CompanyInfo("小鹏汽车",  3, 0.6, "智能驾驶、端到端大模型、感知算法"),
    "地平线":    CompanyInfo("地平线",    3, 0.6, "自动驾驶芯片、BPU架构、感知算法"),
    "大疆创新":  CompanyInfo("大疆创新",  3, 0.6, "无人机视觉、自动驾驶、嵌入式AI"),
    "海康威视":  CompanyInfo("海康威视",  3, 0.6, "视觉AI、智能安防、AIoT平台"),

    # ---- Tier 4: 潜力公司 ----
    "猎聘":      CompanyInfo("猎聘",      4, 0.4, "招聘推荐算法、人岗匹配AI"),
    "BOSS直聘":  CompanyInfo("BOSS直聘",  4, 0.4, "招聘推荐、NLP简历解析、对话式匹配"),
    "得物":      CompanyInfo("得物",      4, 0.4, "电商推荐、图像鉴别AI、AIGC"),
    "货拉拉":    CompanyInfo("货拉拉",    4, 0.4, "物流调度AI、路径优化、LLM客服"),
    "哈啰出行":  CompanyInfo("哈啰出行",  4, 0.4, "出行调度、LLM应用、智能运维"),
    "同程旅行":  CompanyInfo("同程旅行",  4, 0.4, "旅游推荐、智能客服、LLM应用"),
    "去哪儿":    CompanyInfo("去哪儿",    4, 0.4, "旅游搜索、推荐算法、LLM客服"),
    "携程":      CompanyInfo("携程",      4, 0.4, "旅游AI助手、推荐系统、Agent客服"),
    "微众银行":  CompanyInfo("微众银行",  4, 0.4, "金融风控AI、联邦学习、隐私计算"),
    "度小满":    CompanyInfo("度小满",    4, 0.4, "金融大模型、风控AI、智能营销"),
    "京东科技":  CompanyInfo("京东科技",  4, 0.4, "金融AI、供应链大模型、智能风控"),
    "蚂蚁数科":  CompanyInfo("蚂蚁数科",  4, 0.4, "隐私计算、区块链AI、数据智能"),
}


# -------------------------------------------------------------------------- #
# Public API
# -------------------------------------------------------------------------- #

def get_tier_weight(company_name: str) -> float:
    """
    Return the company tier weight for `company_name`.

    Matching is case-insensitive and uses substring matching so that
    "字节跳动算法工程师" and "字节" both resolve to weight 1.0.

    Returns ``TIER_DEFAULT`` (0.2) for unknown companies.
    """
    if not company_name:
        return TIER_DEFAULT

    name_lower = company_name.lower()

    # 1. Exact match (case-insensitive)
    for known, weight in COMPANY_TIERS.items():
        if known.lower() == name_lower:
            return weight

    # 2. Substring match — handles suffixes like "字节跳动上海"
    for known, weight in COMPANY_TIERS.items():
        if known.lower() in name_lower or name_lower in known.lower():
            return weight

    return TIER_DEFAULT


def get_tier_level(company_name: str) -> int:
    """
    Return the tier level (1–4) for `company_name`.
    Convenience wrapper around ``get_tier_weight``.
    """
    weight = get_tier_weight(company_name)
    if weight >= 1.0:
        return 1
    if weight >= 0.8:
        return 2
    if weight >= 0.6:
        return 3
    if weight >= 0.4:
        return 4
    return 4


def get_tier_name(company_name: str) -> str:
    """Return the human-readable tier label."""
    level = get_tier_level(company_name)
    return TIER_DEFINITIONS[level].name


def is_top_tier(company_name: str, threshold: float = 0.8) -> bool:
    """
    Return True if `company_name` meets or exceeds `threshold` weight.

    Default threshold 0.8 matches Tier 1 and Tier 2 companies.
    Use threshold=1.0 to match only Tier 1 (头部大厂).
    """
    return get_tier_weight(company_name) >= threshold


# -------------------------------------------------------------------------- #
# Batch helpers
# -------------------------------------------------------------------------- #

def annotate_items(items: list[dict]) -> list[dict]:
    """
    Add ``company_tier`` and ``company_tier_weight`` fields to each dict.

    Works with both raw DB rows and serialised model dicts that have a
    ``company_name`` (JD) or ``company`` (Experience) field.
    """
    for item in items:
        name = item.get("company_name") or item.get("company", "")
        item["company_tier_weight"] = get_tier_weight(name)
        item["company_tier"] = get_tier_level(name)
        item["company_tier_name"] = get_tier_name(name)
    return items


def filter_top_tier(
    items: list[dict],
    threshold: float = 0.8,
    tier_field: str = "company_tier_weight",
) -> list[dict]:
    """
    Return only items whose ``tier_field`` >= ``threshold``.

    Args:
        items:     List of dicts (DB rows or serialised models).
        threshold: Minimum weight to keep (default 0.8 = Tier 1+2).
        tier_field: Which field to compare against.
    """
    # Eagerly annotate if not already done
    if tier_field not in items[0] if items else False:
        annotate_items(items)
    return [i for i in items if i.get(tier_field, 0) >= threshold]


def tier_summary(items: list[dict]) -> dict[int, int]:
    """
    Count items per tier level.

    Returns dict e.g. {1: 42, 2: 30, 3: 15, 4: 13}
    """
    counts: dict[int, int] = {1: 0, 2: 0, 3: 0, 4: 0}
    for item in items:
        level = item.get("company_tier") or get_tier_level(
            item.get("company_name") or item.get("company", "")
        )
        counts[level] = counts.get(level, 0) + 1
    return counts
