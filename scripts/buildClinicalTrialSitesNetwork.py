#!/usr/bin/env python3
"""从 ClinicalTrials.gov 分中心构建中国医院试验协作网络。

公开产物只含聚合信息：医院节点、医院-医院边、试验元数据与审计信号。
联系人姓名/电话/邮箱不进入缓存与产物——注册库联系人角色是 CONTACT
而非 PI，既不能当作者，也不应作为可公开的研究者身份信息。
"""

from __future__ import annotations

import argparse
import importlib.util
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from itertools import combinations
from pathlib import Path
from typing import Any

PROJECT = Path(__file__).resolve().parent.parent
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.common.io import atomic_write_js_global, load_js_global, load_json
from scripts.buildChinaAuthorNetwork import (
    compact_space,
    hospital_from_affiliation,
    infer_location,
    slugify,
)


DATA_DIR = Path(os.environ.get("MG_DATA_DIR") or PROJECT / "data")
CT_CACHE_PATH = DATA_DIR / "clinicaltrials-pipeline-cache.json"
AUTHOR_GRAPH_PATH = DATA_DIR / "china-author-network.js"
OUTPUT_PATH = DATA_DIR / "clinical-trial-sites-network.js"
OUTPUT_GLOBAL = "MG_CLINICAL_TRIAL_SITES_NETWORK"
DATA_EDGE_THRESHOLD = 1

CHINA_TERMS = ("china", "hong kong", "hongkong", "macau", "macao", "taiwan")
NORMALIZE_STOPWORDS = re.compile(r"\b(the|of|at|to|and|for|with)\b")
TRAILING_REGISTRY_ID = re.compile(r"\s*-\s*\d{4,}\s*$")
INSTITUTION_MARKERS = (
    "hospital", "medical", "university", "college", "center", "centre",
    "institute", "clinic", "foundation", "department", "school", "health", "academy",
)
GENERIC_TOKENS = {
    "hospital", "affiliated", "first", "second", "third", "people", "s", "general",
    "central", "medical", "university", "college", "research", "clinical", "trial",
    "site", "investigative", "branch", "the", "of", "at", "to", "and", "for", "with",
}


def load_drug_classifier():
    """复用临床试验构建器的药物机制分类，避免两处词典漂移。"""
    path = PROJECT / "scripts/build-clinical-trials-data.py"
    spec = importlib.util.spec_from_file_location("_ct_builder_for_sites", path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"无法加载药物分类器：{path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.extract_drug_class


def is_china_location(location: dict[str, Any]) -> bool:
    country = str(location.get("country") or "").lower()
    return any(term in country for term in CHINA_TERMS)


def normalize_label(value: str) -> str:
    """保守规范化：仅处理大小写、标点与无实义介词，不做相似度猜测。"""
    text = str(value or "").lower().replace("&", " and ")
    text = re.sub(r"[^a-z0-9]+", " ", text)
    text = NORMALIZE_STOPWORDS.sub(" ", text)
    return " ".join(text.split())


def normalize_facility(value: str) -> str:
    """去掉注册库混入的尾部数字 ID 后再做规范化。"""
    return normalize_label(TRAILING_REGISTRY_ID.sub("", str(value or "")))


def is_non_institution(value: str) -> bool:
    """识别 Research Site / Novartis Investigative Site / 人名等非机构条目。"""
    norm = normalize_label(value)
    if not norm:
        return True
    if "site" in norm.split() and not any(marker in norm for marker in INSTITUTION_MARKERS):
        return True
    return not any(marker in norm for marker in INSTITUTION_MARKERS)


def find_prefix_match(key: str, author_index: dict[str, Any]) -> dict[str, Any] | None:
    """token 级前缀对齐：只在候选唯一且含实质词时接受。

    例如 "huashan hospital fudan university" 可安全对齐 "Huashan Hospital"；
    而 "beijing anzhen hospital capital medical university" 不会命中
    "Beijing Children's Hospital"，避免同机构不同院区的错配。
    """
    tokens = key.split()
    if len(tokens) < 2:
        return None
    candidates: list[tuple[int, dict[str, Any]]] = []
    for norm_label, node in author_index["norm"].items():
        node_tokens = norm_label.split()
        if len(node_tokens) < 2 or len(node_tokens) >= len(tokens):
            continue
        if tokens[:len(node_tokens)] != node_tokens:
            continue
        if not [token for token in node_tokens if token not in GENERIC_TOKENS]:
            continue
        candidates.append((len(node_tokens), node))
    if not candidates:
        return None
    longest = max(length for length, _ in candidates)
    best = [node for length, node in candidates if length == longest]
    if len({str(node.get("id") or "") for node in best}) != 1:
        return None
    return best[0]


def load_author_graph_index() -> dict[str, Any]:
    """读取现有作者网络，建立安全对齐索引；文件缺失时降级为空索引。"""
    index: dict[str, Any] = {"ids": set(), "norm": {}, "available": False}
    if not AUTHOR_GRAPH_PATH.exists():
        return index
    payload = load_js_global(AUTHOR_GRAPH_PATH, "MG_CHINA_AUTHOR_NETWORK")
    for node in payload.get("nodes") or []:
        label = str(node.get("label") or "")
        if not label:
            continue
        index["ids"].add(str(node.get("id") or ""))
        index["norm"].setdefault(normalize_label(label), node)
    index["available"] = True
    return index


def resolve_hospital(facility: str, author_index: dict[str, Any]) -> dict[str, Any]:
    """把 facility 归一为医院节点，返回对齐来源。

    只用两条安全通路：既有 affiliation 解析器，以及规范化后的精确匹配。
    不做 difflib/编辑距离匹配——同机构不同院区（如 Beijing Tongren 与
    Beijing Children's）会被模糊匹配错配，属于不可接受的图误读。
    """
    label = compact_space(facility)
    parsed = hospital_from_affiliation(label)
    if parsed:
        aligned = str(parsed.get("id") or "") in author_index["ids"]
        return {
            "id": str(parsed["id"]),
            "label": parsed["label"],
            "geo_scope": parsed.get("geo_scope") or "mainland",
            "region": parsed.get("region") or "Mainland China",
            "province": parsed.get("province") or "",
            "city": parsed.get("city") or "",
            "aligned": aligned,
            "alignment_source": "affiliation_parser" if aligned else "affiliation_parser_new_node",
        }
    key = normalize_facility(label)
    if key:
        matched = author_index["norm"].get(key)
        source = "normalized_exact"
        if not matched:
            matched = find_prefix_match(key, author_index)
            source = "token_prefix"
        if matched:
            return {
                "id": str(matched["id"]),
                "label": str(matched["label"]),
                "geo_scope": matched.get("geo_scope") or "mainland",
                "region": matched.get("region") or "Mainland China",
                "province": matched.get("province") or "",
                "city": matched.get("city") or "",
                "aligned": True,
                "alignment_source": source,
            }
    location = infer_location(label)
    slug = slugify(key) or slugify(label)
    return {
        "id": slug,
        "label": label,
        **location,
        "aligned": False,
        "alignment_source": "unresolved_facility_slug",
    }


def trial_metadata(study: dict[str, Any], classifier) -> dict[str, Any]:
    """从 compact study 抽取试验展示字段与药物机制分类。"""
    protocol = study.get("protocolSection") or {}
    identification = protocol.get("identificationModule") or {}
    status = protocol.get("statusModule") or {}
    design = protocol.get("designModule") or {}
    sponsor = (protocol.get("sponsorCollaboratorsModule") or {}).get("leadSponsor") or {}
    interventions = [
        str(item.get("name") or "")
        for item in ((protocol.get("armsInterventionsModule") or {}).get("interventions") or [])
        if item.get("type") in {"DRUG", "BIOLOGICAL", "COMBINATION_PRODUCT"}
    ]
    title = str(identification.get("briefTitle") or identification.get("officialTitle") or "")
    phases = [str(phase) for phase in (design.get("phases") or []) if phase]
    return {
        "nct_id": str(identification.get("nctId") or ""),
        "title": title,
        "status": str(status.get("overallStatus") or "UNKNOWN"),
        "sponsor": str(sponsor.get("name") or ""),
        "phase_label": " / ".join(phases) or "未标注",
        "drug_names": sorted({name for name in interventions if name}),
        "drug_class": classifier(title, " ".join(interventions)),
        "start_date": str((status.get("startDateStruct") or {}).get("date") or ""),
        "registered_date": str(
            (status.get("studyFirstPostDateStruct") or {}).get("date")
            or status.get("studyFirstSubmitDate")
            or ""
        ),
    }


def build_network(cache_path: Path = CT_CACHE_PATH, author_graph_path: Path = AUTHOR_GRAPH_PATH) -> dict[str, Any]:
    """构建医院节点、试验共现边与审计信号。"""
    global AUTHOR_GRAPH_PATH
    AUTHOR_GRAPH_PATH = author_graph_path

    cache = load_json(cache_path)
    classifier = load_drug_classifier()
    author_index = load_author_graph_index()

    nodes: dict[str, dict[str, Any]] = {}
    edges: dict[tuple[str, str], dict[str, Any]] = {}
    trials: dict[str, dict[str, Any]] = {}
    heatmap: dict[tuple[str, str, str], dict[str, Any]] = {}
    unresolved: Counter = Counter()
    excluded_non_institution: Counter = Counter()
    alignment_sources: Counter = Counter()

    china_site_occurrences = 0
    studies_with_locations = 0

    for study in cache.get("studies") or []:
        protocol = study.get("protocolSection") or {}
        locations = (protocol.get("contactsLocationsModule") or {}).get("locations") or []
        if locations:
            studies_with_locations += 1
        china_locations = [loc for loc in locations if is_china_location(loc)]
        if not china_locations:
            continue

        meta = trial_metadata(study, classifier)
        nct = meta["nct_id"]
        if not nct:
            continue

        site_ids: list[str] = []
        for location in china_locations:
            facility = str(location.get("facility") or "").strip()
            if not facility:
                continue
            if is_non_institution(facility):
                excluded_non_institution[(facility, str(location.get("country") or ""))] += 1
                continue
            china_site_occurrences += 1
            resolved = resolve_hospital(facility, author_index)
            alignment_sources[resolved["alignment_source"]] += 1
            if resolved["alignment_source"] == "unresolved_facility_slug":
                unresolved[(facility, str(location.get("country") or ""))] += 1
            node = nodes.setdefault(resolved["id"], {
                "id": resolved["id"],
                "label": resolved["label"],
                "geo_scope": resolved["geo_scope"],
                "region": resolved["region"],
                "province": resolved["province"],
                "city": resolved["city"],
                "trial_ids": set(),
                "sponsor_counts": Counter(),
                "drug_class_counts": Counter(),
                "phase_counts": Counter(),
                "source_facility_labels": set(),
                "matched_china_author_node": resolved["aligned"],
                "alignment_source": resolved["alignment_source"],
            })
            node["trial_ids"].add(nct)
            node["source_facility_labels"].add(facility)
            if meta["sponsor"]:
                node["sponsor_counts"][meta["sponsor"]] += 1
            if meta["drug_class"]:
                node["drug_class_counts"][meta["drug_class"]] += 1
            if meta["phase_label"] != "未标注":
                node["phase_counts"][meta["phase_label"]] += 1

            heat_key = (node["geo_scope"], node["province"], node["city"])
            row = heatmap.setdefault(heat_key, {
                "geo_scope": node["geo_scope"],
                "region": node["region"],
                "province": node["province"],
                "city": node["city"],
                "hospital_ids": set(),
                "trial_ids": set(),
            })
            row["hospital_ids"].add(node["id"])
            row["trial_ids"].add(nct)
            if node["id"] not in site_ids:
                site_ids.append(node["id"])

        meta["site_ids"] = site_ids
        meta["china_site_count"] = len(site_ids)
        trials[nct] = meta

        for source, target in combinations(sorted(set(site_ids)), 2):
            edge = edges.setdefault((source, target), {
                "id": f"{source}__{target}",
                "source": source,
                "target": target,
                "trial_ids": set(),
                "drug_class_counts": Counter(),
                "latest_date": "",
            })
            edge["trial_ids"].add(nct)
            if meta["drug_class"]:
                edge["drug_class_counts"][meta["drug_class"]] += 1
            edge["latest_date"] = max(
                edge["latest_date"], meta["start_date"] or meta["registered_date"]
            )

    node_list = []
    for node in nodes.values():
        trial_ids = sorted(node["trial_ids"])
        node_list.append({
            "id": node["id"],
            "label": node["label"],
            "geo_scope": node["geo_scope"],
            "region": node["region"],
            "province": node["province"],
            "city": node["city"],
            "trial_count": len(trial_ids),
            "trial_ids": trial_ids[:200],
            "sponsor_counts": dict(node["sponsor_counts"].most_common(8)),
            "drug_class_counts": dict(node["drug_class_counts"].most_common(8)),
            "phase_counts": dict(node["phase_counts"].most_common(6)),
            "source_facility_labels": sorted(node["source_facility_labels"])[:12],
            "matched_china_author_node": node["matched_china_author_node"],
            "alignment_source": node["alignment_source"],
        })
    node_list.sort(key=lambda item: (-item["trial_count"], item["label"]))

    edge_list = []
    for edge in edges.values():
        weight = len(edge["trial_ids"])
        if weight < DATA_EDGE_THRESHOLD:
            continue
        source = nodes[edge["source"]]
        target = nodes[edge["target"]]
        edge_list.append({
            "id": edge["id"],
            "source": edge["source"],
            "target": edge["target"],
            "source_label": source["label"],
            "target_label": target["label"],
            "weight": weight,
            "trial_ids": sorted(edge["trial_ids"])[:200],
            "latest_date": edge["latest_date"],
            "geo_scopes": sorted({source["geo_scope"], target["geo_scope"]}),
            "drug_class_counts": dict(edge["drug_class_counts"].most_common(8)),
        })
    edge_list.sort(key=lambda item: (-item["weight"], item["source_label"], item["target_label"]))

    heatmap_list = []
    for row in heatmap.values():
        heatmap_list.append({
            "geo_scope": row["geo_scope"],
            "region": row["region"],
            "province": row["province"],
            "city": row["city"],
            "hospital_count": len(row["hospital_ids"]),
            "trial_count": len(row["trial_ids"]),
            "trial_ids": sorted(row["trial_ids"]),
            "top_hospitals": [
                {"id": hid, "label": nodes[hid]["label"], "count": len(
                    set(nodes[hid]["trial_ids"]) & row["trial_ids"]
                )}
                for hid in sorted(
                    row["hospital_ids"],
                    key=lambda hid: (-len(set(nodes[hid]["trial_ids"]) & row["trial_ids"]), nodes[hid]["label"]),
                )[:8]
            ],
        })
    heatmap_list.sort(key=lambda item: (-item["trial_count"], item["geo_scope"], item["province"], item["city"]))

    matched_count = sum(1 for node in node_list if node["matched_china_author_node"])
    aligned_sites = sum(
        count for source, count in alignment_sources.items() if source != "unresolved_facility_slug"
    )
    total_sites = sum(alignment_sources.values())
    mainland_default_edges = [
        edge for edge in edge_list
        if edge["geo_scopes"] == ["mainland"] and edge["weight"] >= DATA_EDGE_THRESHOLD
    ]

    return {
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source_scope": "clinicaltrials_gov_cached_locations",
        "source": {
            "registry": "ClinicalTrials.gov",
            "cache_generated_at": str(cache.get("generated_at") or ""),
            "source_url": str(cache.get("source_url") or ""),
            "indication": "重症肌无力",
            "query": "Myasthenia Gravis",
        },
        "inclusion_policy": {
            "geography": "china_only_mainland_default_hmt_filter_layers",
            "site_source": "contactsLocationsModule.locations",
            "graph_edges": "same_nct_china_site_cooccurrence",
            "node_identity": "canonical_hospital_id_when_aligned_else_facility_slug",
            "alignment_policy": "affiliation_parser_then_normalized_exact_then_unique_token_prefix_no_fuzzy_match",
            "privacy": "aggregate_only_no_contact_name_phone_email",
            "data_edge_threshold": DATA_EDGE_THRESHOLD,
        },
        "display_policy": {
            "default_geo_scope": "mainland",
            "default_edge_weight_min": 2,
            "available_edge_weight_min": [1, 2, 3, 5],
            "edge_weight_basis": "deduplicated NCT count across China sites",
            "node_search_expands_all_edges": True,
        },
        "summary": {
            "input_studies": len(cache.get("studies") or []),
            "studies_with_locations": studies_with_locations,
            "china_studies": len(trials),
            "china_site_occurrences": china_site_occurrences,
            "unique_china_sites": len(nodes),
            "multi_center_studies": sum(1 for trial in trials.values() if trial["china_site_count"] >= 2),
            "nodes": len(node_list),
            "edges": len(edge_list),
            "mainland_default_edges": len(mainland_default_edges),
            "aligned_nodes": matched_count,
            "aligned_sites": aligned_sites,
            "alignment_rate": round(aligned_sites / total_sites, 4) if total_sites else 0,
            "author_graph_available": author_index["available"],
        },
        "nodes": node_list,
        "edges": edge_list,
        "default_edge_ids": [edge["id"] for edge in mainland_default_edges],
        "trials": dict(sorted(trials.items())),
        "heatmap": heatmap_list,
        "audit": {
            "unresolved_facilities": [
                {"label": facility, "country": country, "count": count}
                for (facility, country), count in unresolved.most_common(80)
            ],
            "excluded_non_institutions": [
                {"label": facility, "country": country, "count": count}
                for (facility, country), count in excluded_non_institution.most_common(40)
            ],
            "alignment_sources": dict(sorted(alignment_sources.items())),
            "notes": [
                "节点可对齐到作者网络时复用医院 ID，未对齐者使用 facility 规范化的稳定 slug。",
                "未使用编辑距离/模糊匹配：同机构不同院区会被错配，属于不可接受的图误读。",
                "token 前缀对齐要求候选唯一且含实质词；Research Site 等占位条目与人名不建节点。",
                "边表示同一 NCT 试验的中国分中心共现，不代表学术合作或因果关系。",
                "注册库联系人角色为 CONTACT 而非 PI，不进入公开产物。",
            ],
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build China hospital clinical-trial site network")
    parser.add_argument("--output", default=str(OUTPUT_PATH), help="Output JS path")
    parser.add_argument(
        "--author-graph", default=str(AUTHOR_GRAPH_PATH),
        help="Existing author network JS used for safe hospital alignment",
    )
    args = parser.parse_args()
    payload = build_network(author_graph_path=Path(args.author_graph))
    output = Path(args.output)
    atomic_write_js_global(output, OUTPUT_GLOBAL, payload)
    summary = payload["summary"]
    print(
        f"✅ clinical trial site network written: {output.name} · "
        f"{summary['nodes']} hospitals · {summary['edges']} edges · "
        f"{summary['china_studies']} China trials · "
        f"alignment {summary['alignment_rate']:.0%}"
    )


if __name__ == "__main__":
    main()
