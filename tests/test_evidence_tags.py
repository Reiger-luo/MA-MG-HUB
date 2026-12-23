import importlib.util
import json
import re
import sys
from pathlib import Path

from scripts.common.evidenceTags import classifyEvidenceTag
from scripts.common.signalStrength import classifySignalStrength
from scripts.common.io import load_js_global


PROJECT = Path(__file__).resolve().parents[1]


def load_script(name: str):
    path = PROJECT / "scripts" / name
    spec = importlib.util.spec_from_file_location(name.replace(".py", "_mod"), path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.path.insert(0, str(PROJECT / "scripts"))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.pop(0)
    return module


def review(pmid="r1", level=10.0, quartile="1区", study_types=("Review",), pub_types=("Journal Article", "Review"), title="Myasthenia gravis review"):
    return {
        "pmid": pmid,
        "title": title,
        "abstract": "This narrative review summarizes treatment options in myasthenia gravis.",
        "study_types": list(study_types),
        "pub_types": list(pub_types),
        "evidence_level": None,
        "journal_if": level,
        "journal_quartile": quartile,
    }


def test_guideline_consensus_tag_is_strong_and_does_not_change_evidence_level():
    article = {
        "pmid": "g1",
        "title": "International consensus guidance for management of myasthenia gravis",
        "study_types": ["Consensus"],
        "pub_types": ["Journal Article"],
        "evidence_level": None,
    }
    assert classifyEvidenceTag(article) == "指南共识"
    assert classifySignalStrength(article) == "强"


def test_high_impact_review_requires_high_if_or_first_quartile_and_is_medium():
    highIf = review(level=12.0, quartile="2区")
    firstQuartile = review(level=9.7, quartile="1区")
    low = review(level=4.0, quartile="3区")

    assert classifyEvidenceTag(highIf) == "高分综述"
    assert classifySignalStrength(highIf) == "中"
    assert classifyEvidenceTag(firstQuartile) == "高分综述"
    assert classifySignalStrength(firstQuartile) == "中"
    assert classifyEvidenceTag(low) is None
    assert classifySignalStrength(low) == "弱"


def test_tag_does_not_apply_to_graded_systematic_reviews_or_misclassified_cohort():
    graded = review()
    graded["evidence_level"] = "I"
    graded["study_types"] = ["Systematic Review"]
    assert classifyEvidenceTag(graded) is None
    assert classifySignalStrength(graded) == "强"

    misclassified = review(title="Autoimmune diseases and risk of adverse pregnancy outcomes: a population-based cohort study")
    misclassified["pub_types"] = ["Journal Article"]
    assert classifyEvidenceTag(misclassified) is None


def test_merge_and_split_keep_tagged_items_with_signal_strength(tmp_path, monkeypatch):
    merge = load_script("merge-weekly-literature.py")
    incoming = [
        {
            "pmid": "guide",
            "title": "Practical Guidance on Initiating Targeted Immunotherapies in Generalised Myasthenia Gravis",
            "abstract": "Myasthenia gravis expert opinion recommendations.",
            "study_types": ["Single Arm"],
            "pub_types": ["Journal Article"],
            "evidence_level": "IV",
        },
        review("high", level=13.5, quartile="1区"),
        review("low", level=3.0, quartile="3区"),
    ]
    eligible, _ = merge.filterEligibleIncoming(incoming)
    byPmid = {item["pmid"]: item for item in eligible}
    assert set(byPmid) == {"guide", "high"}
    assert byPmid["guide"]["evidence_tag"] == "指南共识"
    assert classifySignalStrength(byPmid["guide"]) == "强"
    assert byPmid["high"]["evidence_tag"] == "高分综述"
    assert classifySignalStrength(byPmid["high"]) == "中"

    recent_path = PROJECT / "data" / "literature-recent.js"
    recent = load_js_global(recent_path, "MG_LITERATURE_DATA")
    tagged = [item for item in recent if item.get("evidence_tag")]
    assert tagged, "近一年文献速览应包含指南共识/高分综述标签"
    assert all(item.get("evidence_level") in {None, "I", "II", "III", "IV", "V"} for item in tagged)
    for item in tagged:
        expected = "强" if item["evidence_tag"] == "指南共识" else "中"
        assert item["signal_strength"] == expected


def test_literature_filter_exposes_two_new_evidence_options():
    html = (PROJECT / "pages" / "literature.html").read_text(encoding="utf-8")
    js = (PROJECT / "assets" / "literature.js").read_text(encoding="utf-8")
    assert 'value="指南共识"' in html
    assert 'value="高分综述"' in html
    assert "articleEvidenceCategory" in js
    assert "article.evidence_tag" in js


def test_national_mg_database_study_without_ocebm_level_is_medium_signal():
    claims = {
        "pmid": "n1",
        "title": "Treatment Characteristics Among Patients with Myasthenia Gravis: A US Claims Database Analysis",
        "abstract": "This retrospective cohort study used de-identified US claims data from a national database.",
        "study_types": ["HEOR"],
        "pub_types": ["Journal Article"],
        "evidence_level": None,
    }
    single_center = {
        **claims,
        "pmid": "n2",
        "title": "Single-center myasthenia gravis claims cohort",
        "abstract": "A single-center retrospective cohort using claims data.",
    }
    economic = {
        **claims,
        "pmid": "n3",
        "title": "Cost-effectiveness of thymectomy in myasthenia gravis using a national database",
        "abstract": "A Markov model economic evaluation used a national database.",
    }
    non_mg = {
        **claims,
        "pmid": "n4",
        "title": "Nationwide diabetes registry cohort study",
        "abstract": "A nationwide diabetes registry cohort study.",
        "study_types": ["Single Arm"],
        "mesh_terms": [],
        "keywords": [],
    }
    review = {
        **claims,
        "pmid": "n5",
        "study_types": ["Review"],
        "pub_types": ["Journal Article", "Review"],
        "title": "Nationwide myasthenia gravis claims database cohort: a narrative review",
    }
    assert classifySignalStrength(claims) == "中"
    assert classifySignalStrength(single_center) == "弱"
    assert classifySignalStrength(economic) == "弱"
    assert classifySignalStrength(non_mg) == "弱"
    assert classifySignalStrength(review) == "弱"
