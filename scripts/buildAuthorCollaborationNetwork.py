#!/usr/bin/env python3
"""从第一/通讯作者构建作者级合作网络。

公开产物只含聚合信息：作者节点、作者-作者共现边、文献元数据与审计信号。
原始数据里的 emails 字段不在公开产物使用范围内，联系人信息不进入缓存与产物。
"""

from __future__ import annotations

import argparse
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

from scripts.common.io import atomic_write_js_global, load_js_global
from scripts.buildChinaAuthorNetwork import infer_location


DATA_DIR = Path(os.environ.get("MG_DATA_DIR") or PROJECT / "data")
ARTICLE_GRAPH_PATH = DATA_DIR / "china-author-network.js"
OUTPUT_PATH = DATA_DIR / "author-collaboration-network.js"
OUTPUT_GLOBAL = "MG_AUTHOR_COLLABORATION_NETWORK"
DATA_EDGE_THRESHOLD = 2
DEFAULT_DISPLAY_EDGE_WEIGHT = 2


def normalized_name(value: str) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def author_key(name: str, hospitals: list[str]) -> tuple[str, tuple[str, ...]]:
    """姓名 + 医院集合作为作者身份；同名不同院区不合并。"""
    return normalized_name(name), tuple(sorted(str(item) for item in hospitals if item))


def display_name(name: str) -> str:
    """恢复首字母大写，保留已有连字符与大小写习惯。"""
    text = str(name or "").strip()
    if not text:
        return ""
    return " ".join(part[:1].upper() + part[1:] if part else part for part in text.split(" "))


def build_network(article_graph_path: Path = ARTICLE_GRAPH_PATH) -> dict[str, Any]:
    """构建作者节点、共现边与审计信号。"""
    payload = load_js_global(article_graph_path, "MG_CHINA_AUTHOR_NETWORK")
    papers = payload.get("papers") or {}
    node_index = {str(node.get("id") or ""): node for node in payload.get("nodes") or []}

    author_papers: dict[tuple[str, tuple[str, ...]], set[str]] = defaultdict(set)
    author_roles: dict[tuple[str, tuple[str, ...]], Counter] = defaultdict(Counter)
    author_names: dict[tuple[str, tuple[str, ...]], str] = {}
    author_hospitals: dict[tuple[str, tuple[str, ...]], list[str]] = {}
    paper_authors: dict[str, list[tuple[str, tuple[str, ...]]]] = {}
    ambiguous_names: dict[str, set[tuple[str, ...]]] = defaultdict(set)

    for pmid, paper in papers.items():
        ids: list[tuple[str, tuple[str, ...]]] = []
        for author in paper.get("authors_graph") or []:
            name = str(author.get("name") or "").strip()
            if not name:
                continue
            key = author_key(name, list(author.get("hospitals") or []))
            ids.append(key)
            author_papers[key].add(str(pmid))
            author_roles[key][str(author.get("role") or "")] += 1
            author_names.setdefault(key, display_name(name))
            author_hospitals.setdefault(key, list(key[1]))
            if key[1]:
                ambiguous_names[key[0]].add(key[1])
        paper_authors[str(pmid)] = sorted(set(ids))

    edges: dict[tuple[tuple[str, ...], tuple[str, ...]], dict[str, Any]] = {}
    for pmid, ids in paper_authors.items():
        for source, target in combinations(ids, 2):
            edge = edges.setdefault((source, target), {
                "paper_ids": set(),
                "latest_date": "",
            })
            edge["paper_ids"].add(pmid)
            paper_obj = papers.get(pmid) or {}
            edge["latest_date"] = max(
                edge["latest_date"],
                str(paper_obj.get("entry_date") or paper_obj.get("pub_date") or ""),
            )

    node_list = []
    for key, pmids in author_papers.items():
        hospitals = author_hospitals.get(key) or []
        primary = node_index.get(hospitals[0]) if hospitals else None
        location = infer_location(primary.get("label") or hospitals[0]) if hospitals else {
            "geo_scope": "unknown", "region": "", "province": "", "city": "",
        }
        paper_ids = sorted(pmids)
        node_list.append({
            "id": f"{key[0]}::{'-'.join(key[1]) or 'no_hospital'}",
            "label": author_names.get(key, key[0]),
            "name_key": key[0],
            "hospitals": hospitals,
            "hospital_labels": [node_index.get(hid, {}).get("label") or hid for hid in hospitals],
            "geo_scope": primary.get("geo_scope") if primary else location["geo_scope"],
            "region": primary.get("region") if primary else location["region"],
            "province": primary.get("province") if primary else location["province"],
            "city": primary.get("city") if primary else location["city"],
            "paper_count": len(paper_ids),
            "paper_ids": paper_ids[:200],
            "first_author_paper_count": author_roles[key].get("first", 0),
            "corresponding_author_paper_count": author_roles[key].get("corresponding", 0),
            "roles": dict(sorted(author_roles[key].items())),
        })
    node_list.sort(key=lambda item: (-item["paper_count"], item["label"]))

    edge_list = []
    for (source, target), edge in edges.items():
        weight = len(edge["paper_ids"])
        if weight < DATA_EDGE_THRESHOLD:
            continue
        source_node = next(item for item in node_list if item["name_key"] == source[0] and tuple(item["hospitals"]) == source[1])
        target_node = next(item for item in node_list if item["name_key"] == target[0] and tuple(item["hospitals"]) == target[1])
        edge_list.append({
            "id": f"{source_node['id']}__{target_node['id']}",
            "source": source_node["id"],
            "target": target_node["id"],
            "source_label": source_node["label"],
            "target_label": target_node["label"],
            "weight": weight,
            "paper_ids": sorted(edge["paper_ids"])[:200],
            "latest_date": edge["latest_date"],
        })
    edge_list.sort(key=lambda item: (-item["weight"], item["source_label"], item["target_label"]))

    mainland_edges = [edge for edge in edge_list if edge["weight"] >= DEFAULT_DISPLAY_EDGE_WEIGHT]
    return {
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source_scope": "china_author_network_first_corresponding_authors",
        "source": {
            "article_graph": str(article_graph_path.name),
            "article_generated_at": str(payload.get("generated_at") or ""),
        },
        "inclusion_policy": {
            "authors": "first_and_corresponding_authors_only",
            "identity": "name_plus_canonical_hospital_ids",
            "edges": "same_pmid_author_cooccurrence",
            "privacy": "aggregate_only_no_email_no_phone",
            "data_edge_threshold": DATA_EDGE_THRESHOLD,
        },
        "display_policy": {
            "default_edge_weight_min": DEFAULT_DISPLAY_EDGE_WEIGHT,
            "available_edge_weight_min": [2, 3, 5],
            "edge_weight_basis": "deduplicated PMID count between two authors",
        },
        "summary": {
            "input_papers": len(papers),
            "papers_with_authors": sum(1 for paper in papers.values() if paper.get("authors_graph")),
            "papers_with_multiple_authors": sum(1 for ids in paper_authors.values() if len(ids) >= 2),
            "authors": len(node_list),
            "edges": len(edge_list),
            "default_edges": len(mainland_edges),
            "ambiguous_name_groups": sum(1 for hospitals in ambiguous_names.values() if len(hospitals) > 1),
        },
        "nodes": node_list,
        "edges": edge_list,
        "default_edge_ids": [edge["id"] for edge in mainland_edges],
        "papers": dict(sorted(papers.items())),
        "audit": {
            "ambiguous_names": [
                {"name": name, "hospital_groups": len(hospitals)}
                for name, hospitals in sorted(ambiguous_names.items())
                if len(hospitals) > 1
            ][:80],
            "notes": [
                "只纳入第一与通讯作者，不覆盖中间作者；连线表示共同署名，不代表私人关系或因果。",
                "作者身份使用姓名加医院 ID，同名不同院区视为不同作者，避免误合并。",
                "原始数据中的 emails 字段不进入公开产物。",
            ],
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build first/corresponding author collaboration network")
    parser.add_argument("--output", default=str(OUTPUT_PATH), help="Output JS path")
    args = parser.parse_args()
    payload = build_network()
    output = Path(args.output)
    atomic_write_js_global(output, OUTPUT_GLOBAL, payload)
    summary = payload["summary"]
    print(
        f"✅ author collaboration network written: {output.name} · "
        f"{summary['authors']} authors · {summary['edges']} edges · "
        f"{summary['default_edges']} default edges"
    )


if __name__ == "__main__":
    main()
