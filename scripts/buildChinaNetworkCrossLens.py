#!/usr/bin/env python3
"""构建文章量与试验数交叉分层视图。

只纳入两图都能对齐到同一医院 ID 的节点；阈值取交集内的中位数，
分层结果用于导航与中心筛选，不代表因果关系或学术合作结论。
"""

from __future__ import annotations

import argparse
import os
import statistics
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

PROJECT = Path(__file__).resolve().parent.parent
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.common.io import atomic_write_js_global, load_js_global


DATA_DIR = Path(os.environ.get("MG_DATA_DIR") or PROJECT / "data")
ARTICLE_PATH = DATA_DIR / "china-author-network.js"
TRIAL_PATH = DATA_DIR / "clinical-trial-sites-network.js"
OUTPUT_PATH = DATA_DIR / "china-network-crosslens.js"
OUTPUT_GLOBAL = "MG_CHINA_NETWORK_CROSSLENS"

QUADRANT_LABELS = {
    "both_high": "双高 · 核心枢纽",
    "article_high_trial_low": "高文章 · 低试验 · 合作机会",
    "article_low_trial_high": "低文章 · 高试验 · 执行型",
    "both_low": "双低",
}
QUADRANT_ORDER = ("both_high", "article_high_trial_low", "article_low_trial_high", "both_low")


def top_items(value: Any, limit: int = 6) -> list[dict[str, Any]]:
    """兼容 Counter/dict/列表三种计数形态，统一为标签计数数组。"""
    if isinstance(value, dict):
        pairs = [(str(key), number) for key, number in value.items()]
    elif isinstance(value, list):
        pairs = [(str(item.get("label") or ""), item.get("count") or 0) for item in value if isinstance(item, dict)]
    elif isinstance(value, Counter):
        pairs = list(value.items())
    else:
        pairs = []
    pairs = [(label, number) for label, number in pairs if label]
    pairs.sort(key=lambda item: (-int(item[1] or 0), item[0]))
    return [{"label": label, "count": int(count or 0)} for label, count in pairs[:limit]]


def build_crosslens(
    article_path: Path = ARTICLE_PATH,
    trial_path: Path = TRIAL_PATH,
) -> dict[str, Any]:
    """按医院 ID join 两图并划分四象限。"""
    article_payload = load_js_global(article_path, "MG_CHINA_AUTHOR_NETWORK")
    trial_payload = load_js_global(trial_path, "MG_CLINICAL_TRIAL_SITES_NETWORK")
    article_nodes = {str(node.get("id") or ""): node for node in article_payload.get("nodes") or []}
    trial_nodes = {str(node.get("id") or ""): node for node in trial_payload.get("nodes") or []}
    trial_degree: dict[str, int] = {}
    for edge in trial_payload.get("edges") or []:
        source = str(edge.get("source") or "")
        target = str(edge.get("target") or "")
        if source and target:
            trial_degree[source] = trial_degree.get(source, 0) + 1
            trial_degree[target] = trial_degree.get(target, 0) + 1
    aligned_ids = sorted(set(article_nodes) & set(trial_nodes))

    paper_counts = [int(article_nodes[node_id].get("paper_count") or 0) for node_id in aligned_ids]
    trial_counts = [int(trial_nodes[node_id].get("trial_count") or 0) for node_id in aligned_ids]
    paper_threshold = int(statistics.median(paper_counts)) if paper_counts else 0
    trial_threshold = int(statistics.median(trial_counts)) if trial_counts else 0

    rows: list[dict[str, Any]] = []
    for node_id in aligned_ids:
        article = article_nodes[node_id]
        trial = trial_nodes[node_id]
        paper_count = int(article.get("paper_count") or 0)
        trial_count = int(trial.get("trial_count") or 0)
        paper_high = paper_count >= paper_threshold
        trial_high = trial_count >= trial_threshold
        quadrant = (
            "both_high" if paper_high and trial_high
            else "article_high_trial_low" if paper_high
            else "article_low_trial_high" if trial_high
            else "both_low"
        )
        rows.append({
            "id": node_id,
            "label": str(article.get("label") or trial.get("label") or node_id),
            "geo_scope": article.get("geo_scope") or trial.get("geo_scope") or "mainland",
            "region": article.get("region") or trial.get("region") or "",
            "province": article.get("province") or trial.get("province") or "",
            "city": article.get("city") or trial.get("city") or "",
            "paper_count": paper_count,
            "trial_count": trial_count,
            "article_collaborators": int(article.get("collaborator_count") or article.get("degree") or 0),
            "trial_collaborators": trial_degree.get(node_id, 0),
            "quadrant": quadrant,
            "quadrant_label": QUADRANT_LABELS[quadrant],
            "top_topics": top_items(article.get("top_topics")),
            "drug_classes": top_items(trial.get("drug_class_counts")),
            "sponsors": top_items(trial.get("sponsor_counts"), 4),
            "article_paper_ids": list(article.get("paper_ids") or [])[:4],
            "trial_ids": list(trial.get("trial_ids") or [])[:4],
        })

    rows.sort(key=lambda row: (QUADRANT_ORDER.index(row["quadrant"]), -row["trial_count"], -row["paper_count"], row["label"]))
    quadrant_counts = Counter(row["quadrant"] for row in rows)

    return {
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source_scope": "article_and_trial_network_join",
        "sources": {
            "article": str(article_path.name),
            "trial": str(trial_path.name),
            "article_generated_at": str(article_payload.get("generated_at") or ""),
            "trial_generated_at": str(trial_payload.get("generated_at") or ""),
        },
        "method": {
            "join_key": "canonical hospital id from clinical trial site alignment",
            "threshold_basis": "median among aligned hospitals only",
            "paper_threshold": paper_threshold,
            "trial_threshold": trial_threshold,
            "quadrant_rule": "paper_count >= paper_threshold and trial_count >= trial_threshold -> both_high",
            "quadrant_labels": QUADRANT_LABELS,
            "quadrant_order": list(QUADRANT_ORDER),
        },
        "summary": {
            "article_nodes": len(article_nodes),
            "trial_nodes": len(trial_nodes),
            "aligned_nodes": len(aligned_ids),
            "article_only_nodes": len(set(article_nodes) - set(trial_nodes)),
            "trial_only_nodes": len(set(trial_nodes) - set(article_nodes)),
            "rows": len(rows),
            "quadrant_counts": {key: quadrant_counts.get(key, 0) for key in QUADRANT_ORDER},
        },
        "rows": rows,
        "notes": [
            "交叉分层只用于中心筛选与导航，不代表学术合作、疗效或因果关系。",
            "阈值取可对齐医院内的中位数，随周更自动重算，不固定人工数字。",
            "仅纳入两图可对齐节点；单边节点不参与分层，避免用缺失数据下结论。",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build article/trial cross-lens table")
    parser.add_argument("--output", default=str(OUTPUT_PATH), help="Output JS path")
    args = parser.parse_args()
    payload = build_crosslens()
    output = Path(args.output)
    atomic_write_js_global(output, OUTPUT_GLOBAL, payload)
    summary = payload["summary"]
    print(
        f"✅ cross lens written: {output.name} · {summary['aligned_nodes']} aligned hospitals · "
        f"thresholds {payload['method']['paper_threshold']} papers / "
        f"{payload['method']['trial_threshold']} trials"
    )


if __name__ == "__main__":
    main()
