"""文章×试验交叉分层的阈值、象限与对齐边界测试。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

PROJECT = Path(__file__).resolve().parents[1]
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.buildChinaNetworkCrossLens import build_crosslens  # noqa: E402


@pytest.fixture()
def source_graphs(tmp_path: Path):
    article_path = tmp_path / "china-author-network.js"
    trial_path = tmp_path / "clinical-trial-sites-network.js"

    def node(node_id, label, count, **extra):
        return {"id": node_id, "label": label, "paper_count": count, **extra}

    article = {
        "generated_at": "2026-12-02 10:00:00",
        "nodes": [
            node("a1", "Huashan Hospital", 10, geo_scope="mainland", province="Shanghai", city="Shanghai",
                 top_topics=[{"label": "MG", "count": 4}]),
            node("a2", "Beijing Anzhen Hospital", 2, geo_scope="mainland", province="Beijing", city="Beijing"),
            node("a4", "Harbin Medical University", 12, geo_scope="mainland", province="Heilongjiang", city="Harbin"),
            node("a5", "Union Hospital", 1, geo_scope="mainland", province="Hubei", city="Wuhan"),
            node("article-only", "Article Only Hospital", 99, geo_scope="mainland"),
        ],
    }
    trial = {
        "generated_at": "2026-12-02 10:30:00",
        "nodes": [
            {"id": "a1", "label": "Huashan Hospital", "trial_count": 5, "geo_scope": "mainland",
             "drug_class_counts": {"FcRn 拮抗剂": 3}, "sponsor_counts": {"Test Sponsor": 2}},
            {"id": "a2", "label": "Beijing Anzhen Hospital", "trial_count": 1, "geo_scope": "mainland"},
            {"id": "a4", "label": "Harbin Medical University", "trial_count": 1, "geo_scope": "mainland"},
            {"id": "a5", "label": "Union Hospital", "trial_count": 4, "geo_scope": "mainland"},
            {"id": "trial-only", "label": "Trial Only Hospital", "trial_count": 7, "geo_scope": "mainland"},
        ],
        "edges": [
            {"source": "a1", "target": "a5", "weight": 2},
            {"source": "a4", "target": "a5", "weight": 1},
        ],
    }
    article_path.write_text(
        "window.MG_CHINA_AUTHOR_NETWORK = " + json.dumps(article) + ";\n", encoding="utf-8"
    )
    trial_path.write_text(
        "window.MG_CLINICAL_TRIAL_SITES_NETWORK = " + json.dumps(trial) + ";\n", encoding="utf-8"
    )
    return article_path, trial_path


def test_crosslens_median_and_quadrants(source_graphs):
    payload = build_crosslens(*source_graphs)
    method = payload["method"]
    assert method["paper_threshold"] == 6
    assert method["trial_threshold"] == 2

    summary = payload["summary"]
    assert summary["aligned_nodes"] == 4
    assert summary["article_only_nodes"] == 1
    assert summary["trial_only_nodes"] == 1
    assert summary["quadrant_counts"] == {
        "both_high": 1,
        "article_high_trial_low": 1,
        "article_low_trial_high": 1,
        "both_low": 1,
    }

    rows = {row["id"]: row for row in payload["rows"]}
    assert rows["a1"]["quadrant"] == "both_high"
    assert rows["a2"]["quadrant"] == "both_low"
    assert rows["a4"]["quadrant"] == "article_high_trial_low"
    assert rows["a5"]["quadrant"] == "article_low_trial_high"
    assert "article-only" not in rows
    assert "trial-only" not in rows


def test_crosslens_carries_both_view_metrics(source_graphs):
    payload = build_crosslens(*source_graphs)
    rows = {row["id"]: row for row in payload["rows"]}
    huashan = rows["a1"]
    assert huashan["paper_count"] == 10
    assert huashan["trial_count"] == 5
    assert huashan["trial_collaborators"] == 1
    assert huashan["drug_classes"][0]["label"] == "FcRn 拮抗剂"
    assert huashan["sponsors"][0]["label"] == "Test Sponsor"
    assert huashan["top_topics"][0]["label"] == "MG"
    assert rows["a5"]["trial_collaborators"] == 2

    serialized = json.dumps(payload)
    assert "phone" not in serialized
    assert "email" not in serialized
    assert any("不代表学术合作" in note for note in payload["notes"])
