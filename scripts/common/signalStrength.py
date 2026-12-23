"""文献级信号强度规则。"""

from __future__ import annotations

import re

from .evidenceTags import TAG_GUIDELINE_CONSENSUS, TAG_HIGH_IMPACT_REVIEW, classifyEvidenceTag
from .mg_relevance import assess_mg_core


EFGAR_TERMS = ("efgar", "vyvgart", "argx-113", "argx113", "艾加莫德")

# 国家级队列/登记/数据库研究：全国性数据源、国家级登记库或全国医保/住院/理赔数据库。
# 供文献级 signal_strength 与周信号强度下限共用，避免两套口径漂移。
NATIONAL_COHORT_SCOPE_RE = re.compile(
    r"(?:"
    r"\bnationwide\b|\bnation-wide\b|\bnation wide\b|\bcountrywide\b|\bcountry-wide\b|"
    r"\bnational\s+(?:population[- ]based\s+)?(?:registry|registries|database|databases|cohort|cohorts|"
    r"claims|health insurance|inpatient|administrative|surveillance|health records?)\b|"
    r"\bnational\s+health\s+insurance\b|"
    r"\b(?:united states|u\.s\.)[- ]based\b|\bus[- ]based\b|"
    r"\b(?:us|u\.s\.|united states)\s+(?:population|retrospective|national|nationwide|claims|registry|database|cohort)\b|"
    r"\b(?:swedish|danish|norwegian|finnish|scottish|english|welsh|australian|canadian|japanese|korean|"
    r"taiwanese|chinese|german|french|italian|spanish|dutch|belgian|israeli)\b[\w\s-]{0,24}?"
    r"\b(?:registry|register|database)\b|"
    r"\bpopulation[- ]based\b|"
    r"\bmgfapr\b|"
    r"\bmyasthenia gravis foundation of america[^.]{0,60}?\bregistry\b|"
    r"\bregistry\b[^.]{0,60}?\bmyasthenia gravis foundation of america\b|"
    r"\bmedicare\b|\bmedicaid\b|\bnationwide inpatient sample\b|\bnationwide emergency department sample\b|"
    r"\bhcup\b|\bnhis\b|\bnhird\b|\bnhsr\b|\buk biobank\b|\bcprd\b|\bqresearch\b|"
    r"\bmarketscan\b|\boptum\b|\btrinetx\b|\btruven\b|\bdpc database\b|"
    r"\bhealth insurance review and assessment\b"
    r")",
    re.I,
)
NATIONAL_CLAIMS_DATABASE_RE = re.compile(
    r"\bclaims(?:[- ]based)?\s+(?:data|database|analysis)\b|\bclaims[- ]based\b",
    re.I,
)
NATIONAL_TERRITORY_HINT_RE = re.compile(
    r"\b(?:united states|u\.s\.|national|nationwide|commercially insured|insurance|medicare|medicaid)\b",
    re.I,
)
NATIONAL_COHORT_DESIGN_RE = re.compile(
    r"\b(?:cohorts?|registry|registries|databases?|claims|administrative data|"
    r"electronic health records?|medical records?|real[- ]world)\b",
    re.I,
)
NATIONAL_COHORT_EXCLUDE_TERMS = (
    "single-center", "single center", "single-centre", "single centre",
    "single institution", "single academic", "single tertiary", "single hospital",
    "case report", "case reports", "case series", "we report a patient",
    "systematic review", "meta-analysis", "narrative review",
    "economic evaluation", "cost-effectiveness analysis", "cost-effectiveness model",
    "budget impact", "markov", "mendelian randomi", "disproportionality",
    "faers", "vigibase", "eudravigilance",
    "in vitro", "animal study", "animal model", "mouse model", "rat model",
    "feline", "veterinary", "network toxicology", "molecular dynamics", "computational study",
)
NON_ORIGINAL_TYPE_TERMS = (
    "case report", "review", "meta-analysis", "letter", "comment", "editorial", "protocol", "animal",
    "cross-sectional", "genetic", "omics", "biomarker", "prediction model", "mechanism",
    "pharmacovigilance", "scale validation",
)


def articleText(article):
    """拼接用于产品关键词识别的文献文本。"""
    parts = [
        article.get("title", ""),
        article.get("abstract", ""),
        " ".join(article.get("pub_types") or []),
        " ".join(article.get("study_types") or []),
    ]
    return " ".join(str(part) for part in parts).lower()


def isEfgarRelated(article):
    """识别 efgartigimod、商品名、研发代号和中文名。"""
    text = articleText(article)
    return any(term in text for term in EFGAR_TERMS)


def isNationalCohortOrDatabaseStudy(article: dict) -> bool:
    """MG 关注方向内的国家级队列、登记或数据库研究。

    用于文献级信号强度与周信号强度下限：全国性数据源（nationwide / national registry /
    population-based / 全国医保、住院、理赔数据库或国家级登记库）且为队列、登记、数据库或
    真实世界研究；排除单中心、病例级、综述/评论/方案、经济模型、动物与体外/纯计算研究。
    """
    study_types = [str(item) for item in (article.get("study_types") or [])]
    pub_types = [str(item) for item in (article.get("pub_types") or [])]
    type_text = " ".join(study_types + pub_types).lower()
    if any(term in type_text for term in NON_ORIGINAL_TYPE_TERMS):
        return False
    if not assess_mg_core(article).is_core:
        return False
    text = " ".join([
        str(article.get("title") or ""),
        str(article.get("abstract") or ""),
        " ".join(study_types),
    ]).lower()
    if any(term in text for term in NATIONAL_COHORT_EXCLUDE_TERMS):
        return False
    if not NATIONAL_COHORT_DESIGN_RE.search(text):
        return False
    if NATIONAL_COHORT_SCOPE_RE.search(text):
        return True
    return bool(NATIONAL_CLAIMS_DATABASE_RE.search(text) and NATIONAL_TERRITORY_HINT_RE.search(text))


def classifySignalStrength(article):
    """按证据设计提供强度基线；产品、地区和期刊声望不直接抬高价值。

    指南共识固定为强信号，高分综述固定为中信号；其余沿用 OCEBM I–V 基线，
    无等级或 V 级的国家级 MG 队列/数据库研究按中等信号处理。
    """
    tag = article.get("evidence_tag") or classifyEvidenceTag(article)
    if tag == TAG_GUIDELINE_CONSENSUS:
        return "强"
    if tag == TAG_HIGH_IMPACT_REVIEW:
        return "中"
    evidenceLevel = str(article.get("evidence_level") or "")
    if evidenceLevel in {"I", "II"}:
        return "强"
    if evidenceLevel in {"III", "IV"}:
        return "中"
    if isNationalCohortOrDatabaseStudy(article):
        return "中"
    return "弱"
