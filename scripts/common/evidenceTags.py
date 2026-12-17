"""文献速览证据标签：高分综述与指南共识。

OCEBM 2011 I–V 等级仍只表达原始研究设计层级；叙述性综述与指南/共识不写进
罗马数字，而是在文献速览中打独立标签，用于筛选与文献级信号强度：
指南共识 = 强信号；高分综述 = 中信号。
"""

from __future__ import annotations

from .guideline_consensus import isGuidelineConsensus

TAG_GUIDELINE_CONSENSUS = "指南共识"
TAG_HIGH_IMPACT_REVIEW = "高分综述"
EVIDENCE_TAGS = (TAG_GUIDELINE_CONSENSUS, TAG_HIGH_IMPACT_REVIEW)
HIGH_IMPACT_REVIEW_IF = 10.0


def isHighImpactReview(article: dict) -> bool:
    """OCEBM 无等级的叙述性综述，且期刊 IF≥10 或新锐 1 区。"""
    if article.get("evidence_level"):
        return False
    study_types = article.get("study_types") or []
    if "Review" not in study_types:
        return False
    pub_types = article.get("pub_types") or []
    title = str(article.get("title") or "").lower()
    # 防分类器把原始队列研究误判成 Review：要求 PubMed 也标 Review，或标题自称 review。
    if "Review" not in pub_types and "review" not in title:
        return False
    try:
        journal_if = float(article.get("journal_if") or 0)
    except (TypeError, ValueError):
        journal_if = 0
    quartile = str(article.get("journal_quartile") or "")
    return journal_if >= HIGH_IMPACT_REVIEW_IF or quartile.startswith("1")


def classifyEvidenceTag(article: dict):
    """返回「指南共识」/「高分综述」/None；不改写 OCEBM evidence_level。"""
    if isGuidelineConsensus(article):
        return TAG_GUIDELINE_CONSENSUS
    if isHighImpactReview(article):
        return TAG_HIGH_IMPACT_REVIEW
    return None


def applyEvidenceTag(article: dict):
    """原地写入/清理 evidence_tag，返回命中的标签。"""
    tag = classifyEvidenceTag(article)
    if tag:
        article["evidence_tag"] = tag
    else:
        article.pop("evidence_tag", None)
    return tag
