"""第一/通讯作者合作网络：身份消歧、共现边与隐私边界测试。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

PROJECT = Path(__file__).resolve().parents[1]
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.buildAuthorCollaborationNetwork import build_network  # noqa: E402


@pytest.fixture()
def article_graph(tmp_path: Path) -> Path:
    path = tmp_path / "china-author-network.js"
    payload = {
        "generated_at": "2026-12-06 10:00:00",
        "nodes": [
            {"id": "huashan_hospital", "label": "Huashan Hospital", "geo_scope": "mainland",
             "region": "Mainland China", "province": "Shanghai", "city": "Shanghai"},
            {"id": "xiangya_hospital", "label": "Xiangya Hospital", "geo_scope": "mainland",
             "region": "Mainland China", "province": "Hunan", "city": "Changsha"},
        ],
        "papers": {
            "1001": {"authors_graph": [
                {"name": "Zhao Chongbo", "role": "first", "hospitals": ["huashan_hospital"]},
                {"name": "Luo Sushan", "role": "corresponding", "hospitals": ["huashan_hospital"]},
            ]},
            "1002": {"authors_graph": [
                {"name": "Zhao Chongbo", "role": "first", "hospitals": ["huashan_hospital"]},
                {"name": "Luo Sushan", "role": "corresponding", "hospitals": ["huashan_hospital"]},
            ]},
            "1003": {"authors_graph": [
                {"name": "Zhang Wei", "role": "first", "hospitals": ["huashan_hospital"]},
                {"name": "Zhang Wei", "role": "corresponding", "hospitals": ["xiangya_hospital"]},
            ]},
            "1004": {"authors_graph": [
                {"name": "Zhang Wei", "role": "first", "hospitals": ["huashan_hospital"]},
                {"name": "Zhang Wei", "role": "corresponding", "hospitals": ["xiangya_hospital"]},
            ]},
        },
    }
    path.write_text(
        "window.MG_CHINA_AUTHOR_NETWORK = " + json.dumps(payload) + ";\n", encoding="utf-8"
    )
    return path


def test_author_identity_and_edges(article_graph: Path):
    payload = build_network(article_graph)
    summary = payload["summary"]
    assert summary["papers_with_authors"] == 4
    assert summary["papers_with_multiple_authors"] == 4
    assert summary["authors"] == 4  # Zhao / Luo / 两个不同医院的 Zhang Wei（各自独立）

    edges = {(edge["source_label"], edge["target_label"]): edge["weight"] for edge in payload["edges"]}
    assert edges[("Luo Sushan", "Zhao Chongbo")] == 2
    assert ("Zhang Wei", "Zhang Wei") in edges

    zhao = next(node for node in payload["nodes"] if node["label"] == "Zhao Chongbo")
    assert zhao["paper_count"] == 2
    assert zhao["first_author_paper_count"] == 2
    assert zhao["hospital_labels"] == ["Huashan Hospital"]


def test_author_graph_privacy_and_scope(article_graph: Path):
    payload = build_network(article_graph)
    assert payload["inclusion_policy"]["authors"] == "first_and_corresponding_authors_only"
    assert payload["inclusion_policy"]["privacy"] == "aggregate_only_no_email_no_phone"
    assert payload["inclusion_policy"]["identity"] == "name_plus_canonical_hospital_ids"
    assert any("emails" in note for note in payload["audit"]["notes"])
    serialized = json.dumps(payload)
    for forbidden in ("@163.com", "18561811888", "is_corresponding"):
        assert forbidden not in serialized
