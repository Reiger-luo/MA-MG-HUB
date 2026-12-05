"""试验中心协作网络的保守对齐与隐私契约测试。

核心风险：注册库 facility 与 PubMed affiliation 命名规则不同，模糊匹配会把
同机构不同院区错配；占位条目（Research Site）和人名会被误建成医院节点。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

PROJECT = Path(__file__).resolve().parents[1]
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.buildClinicalTrialSitesNetwork import (  # noqa: E402
    OUTPUT_GLOBAL,
    build_network,
    find_prefix_match,
    is_non_institution,
    load_author_graph_index,
    normalize_facility,
)


@pytest.fixture()
def author_graph(tmp_path: Path) -> Path:
    path = tmp_path / "china-author-network.js"
    nodes = [
        {"id": "huashan-hospital", "label": "Huashan Hospital", "geo_scope": "mainland",
         "province": "Shanghai", "city": "Shanghai", "region": "Mainland China"},
        {"id": "beijing-children-s-hospital-capital-medical-university",
         "label": "Beijing Children's Hospital, Capital Medical University",
         "geo_scope": "mainland", "province": "Beijing", "city": "Beijing", "region": "Mainland China"},
    ]
    path.write_text(
        "window.MG_CHINA_AUTHOR_NETWORK = " + json.dumps({"nodes": nodes}) + ";\n",
        encoding="utf-8",
    )
    return path


@pytest.fixture()
def trial_cache(tmp_path: Path) -> Path:
    def study(nct: str, facilities: list[str]) -> dict:
        return {
            "protocolSection": {
                "identificationModule": {"nctId": nct, "briefTitle": f"Trial {nct} in myasthenia gravis"},
                "statusModule": {"overallStatus": "RECRUITING"},
                "designModule": {"phases": ["PHASE3"]},
                "sponsorCollaboratorsModule": {"leadSponsor": {"name": "Test Sponsor"}},
                "armsInterventionsModule": {"interventions": [{"type": "DRUG", "name": "efgartigimod"}]},
                "contactsLocationsModule": {
                    "locations": [
                        {"facility": name, "country": "China", "city": "Beijing"}
                        for name in facilities
                    ]
                },
            }
        }

    path = tmp_path / "clinicaltrials-pipeline-cache.json"
    path.write_text(json.dumps({
        "generated_at": "2026-12-02T00:00:00+00:00",
        "source_url": "https://clinicaltrials.gov/api/v2/studies",
        "studies": [
            study("NCT00000001", [
                "Huashan Hospital, Fudan University",
                "Research Site",
                "Beijing Anzhen Hospital, Capital Medical University",
            ]),
            study("NCT00000002", ["Huashan Hospital", "Beijing Hospital"]),
        ],
    }), encoding="utf-8")
    return path


def test_non_institution_filter():
    assert is_non_institution("Research Site")
    assert is_non_institution("Novartis Investigative Site")
    assert is_non_institution("Genglong Liu")
    assert not is_non_institution("Huashan Hospital, Fudan University")
    assert not is_non_institution("Peking Union Medical College Hospital")


def test_prefix_alignment_rejects_cross_hospital(author_graph: Path):
    from scripts import buildClinicalTrialSitesNetwork as module

    original = module.AUTHOR_GRAPH_PATH
    module.AUTHOR_GRAPH_PATH = author_graph
    try:
        loaded = module.load_author_graph_index()
        huashan = find_prefix_match(normalize_facility("Huashan Hospital, Fudan University"), loaded)
        assert huashan and huashan["id"] == "huashan-hospital"

        anzhen = find_prefix_match(
            normalize_facility("Beijing Anzhen Hospital, Capital Medical University"), loaded
        )
        assert anzhen is None, "不得把北京安贞医院对齐到北京儿童医院"
    finally:
        module.AUTHOR_GRAPH_PATH = original


def test_build_network_contract(trial_cache: Path, author_graph: Path):
    from scripts import buildClinicalTrialSitesNetwork as module

    original = module.AUTHOR_GRAPH_PATH
    module.AUTHOR_GRAPH_PATH = author_graph
    try:
        payload = build_network(cache_path=trial_cache, author_graph_path=author_graph)
    finally:
        module.AUTHOR_GRAPH_PATH = original

    nodes = {node["label"]: node for node in payload["nodes"]}
    assert "Huashan Hospital" in nodes
    assert nodes["Huashan Hospital"]["matched_china_author_node"] is True
    assert nodes["Huashan Hospital"]["trial_count"] == 2
    assert "Beijing Hospital" in nodes

    labels = {node["label"] for node in payload["nodes"]}
    assert "Research Site" not in labels
    # 安贞是真实医院，应保留为独立节点，但不得错配到北京儿童医院。
    assert "Beijing Anzhen Hospital" in labels
    assert nodes["Beijing Anzhen Hospital"]["matched_china_author_node"] is False
    assert any(
        item["label"] == "Research Site"
        for item in payload["audit"]["excluded_non_institutions"]
    )

    assert payload["inclusion_policy"]["alignment_policy"].endswith("no_fuzzy_match")
    assert payload["inclusion_policy"]["privacy"] == "aggregate_only_no_contact_name_phone_email"
    assert payload["display_policy"]["default_edge_weight_min"] == 2
    assert payload["summary"]["china_studies"] == 2
    assert payload["summary"]["multi_center_studies"] == 2

    serialized = json.dumps(payload)
    for forbidden in ("Chuanzhu Yan", "chuanzhuyan@163.com", "18561811888"):
        assert forbidden not in serialized

    assert OUTPUT_GLOBAL == "MG_CLINICAL_TRIAL_SITES_NETWORK"
