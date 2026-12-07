"""CRAZY YOLO 과수원 드론 통합 콘솔 — Streamlit 100% UI/UX Replica (Colab + Cloudflare Tunnel)."""

from __future__ import annotations
import base64
import html
import io
import json
import os
import time
from pathlib import Path
from typing import Any

import streamlit as st
import streamlit.components.v1 as components

from crazy_yolo_data import (
    CODE_TEMPLATES,
    CROP_GROUP_META,
    CROP_GROUP_ORDER,
    DRONE_HARDWARE_IMAGE,
    EDGE_DEVICES,
    FRUIT_CATEGORY_LIST,
    FRUIT_PRESETS,
    HARDWARE_BOM,
    HYDRO_DRONE_IMAGE,
    IRRIGATION_ZONES,
    MODEL_VARIANTS,
    NOZZLE_MODES,
    PHOTO_VERIFIED_CROPS,
    PRECISIONS,
    ROS2_NODES,
    ROS2_WILTING_SPRAY_NODE_PY,
    SITL_STEPS,
    SPRAY_DRONE_SPECS,
    SWARM_TOPOLOGIES,
    WILTING_PRESETS,
    WILTING_PRESET_LIST,
    WILTING_STAGES,
    YOLO26_WEIGHTS,
    ZONE_DEFS,
    build_workspace_bundle_sh,
    compute_benchmark,
    estimate_hsv_ripeness,
    format_detections_yolo_txt,
    format_wilting_yolo_txt,
    generate_data_yaml,
    generate_initial_trees,
    generate_orchard_sdf,
    generate_trt_commands,
    generate_wilting_data_yaml,
    get_crops_by_group,
    summarize_zones,
)

# ---------------------------------------------------------------------------
# 1. Page Config & Global Precision Lab CSS (matches Tailwind slate + #0F766E)
# ---------------------------------------------------------------------------
st.set_page_config(
    page_title="CRAZY YOLO 과수원 드론 통합 콘솔",
    layout="wide",
    initial_sidebar_state="collapsed",
)

CUSTOM_CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap');

:root {
  --bg-canvas: #F8FAFC;
  --surface: #FFFFFF;
  --surface-sub: #F1F5F9;
  --border: #E2E8F0;
  --border-strong: #CBD5E1;
  --ink: #0F172A;
  --ink-muted: #64748B;
  --accent: #0F766E;
  --accent-hover: #115E59;
  --accent-soft: #F0FDFA;
  --orange: #C2410C;
}

html, body, [data-testid="stAppViewContainer"], .stApp {
  background-color: var(--bg-canvas) !important;
  color: var(--ink) !important;
  font-family: "Plus Jakarta Sans", "Noto Sans KR", ui-sans-serif, system-ui, sans-serif !important;
}

/* Remove default Streamlit header/footer/menu for clean 3-zone top bar */
#MainMenu, header[data-testid="stHeader"], footer, [data-testid="stToolbar"], [data-testid="stDecoration"] {
  display: none !important;
}

.block-container {
  max-width: 1440px !important;
  padding-top: 0 !important;
  padding-bottom: 2.5rem !important;
  padding-left: 1.5rem !important;
  padding-right: 1.5rem !important;
}

/* Sticky 3-Zone Top Bar Bar wrapper */
.cz-topbar-bg {
  position: relative;
  background: #FFFFFF;
  border-bottom: 1px solid #E2E8F0;
  margin: 0 -1.5rem 1.5rem -1.5rem;
  padding: 0 1.5rem;
}

.cz-brand {
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0F172A;
  line-height: 54px;
  white-space: nowrap;
}

/* Typography utilities */
.cz-kicker {
  font-size: 12px;
  color: #64748B;
  margin: 0 0 4px 0;
}
.cz-h1 {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #0F172A;
  margin: 0;
  line-height: 1.25;
}
.cz-h2 {
  font-size: 14px;
  font-weight: 600;
  color: #0F172A;
  margin: 0;
}
.cz-sub {
  font-size: 12px;
  color: #64748B;
  margin: 2px 0 0 0;
}
.cz-mono {
  font-family: "IBM Plex Mono", monospace !important;
  font-variant-numeric: tabular-nums !important;
}

/* Flat 4-column KPI strip matching React divide-x */
.cz-kpi-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  overflow: hidden;
  margin: 16px 0 22px 0;
}
.cz-kpi-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 14px;
}
.cz-kpi-cell {
  padding: 16px;
  border-right: 1px solid #E2E8F0;
}
.cz-kpi-cell:last-child { border-right: none; }
.cz-kpi-label { font-size: 12px; color: #64748B; }
.cz-kpi-val {
  font-family: "IBM Plex Mono", monospace;
  font-variant-numeric: tabular-nums;
  font-size: 24px;
  font-weight: 600;
  color: #0F172A;
  margin-top: 4px;
  line-height: 1.2;
}
.cz-kpi-val.teal { color: #0F766E; }
.cz-kpi-val.orange { color: #C2410C; }
.cz-kpi-val.amber { color: #B45309; }
.cz-kpi-unit { font-size: 12px; font-weight: 400; color: #64748B; margin-left: 4px; }
.cz-kpi-meta {
  font-size: 12px;
  color: #64748B;
  margin-top: 4px;
  font-family: "IBM Plex Mono", monospace;
  font-variant-numeric: tabular-nums;
}

/* Single-elevation flat panel */
.cz-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  overflow: hidden;
}
.cz-card-head {
  padding: 12px 16px;
  border-bottom: 1px solid #E2E8F0;
  background: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.cz-card-foot {
  padding: 10px 16px;
  border-top: 1px solid #E2E8F0;
  background: #F8FAFC;
  font-size: 12px;
  color: #475569;
}

/* Precision Data Tables */
.cz-table-wrap {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  overflow-x: auto;
}
table.cz-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}
table.cz-table thead tr {
  background: #F8FAFC;
  border-bottom: 1px solid #E2E8F0;
  color: #64748B;
}
table.cz-table th {
  padding: 10px 14px;
  font-weight: 500;
  white-space: nowrap;
}
table.cz-table td {
  padding: 10px 14px;
  border-bottom: 1px solid #F1F5F9;
  color: #334155;
}
table.cz-table tbody tr:hover { background: #F8FAFC; }
table.cz-table tbody tr.sel { background: rgba(240, 253, 250, 0.9); }
table.cz-table td.num, table.cz-table th.num {
  text-align: right;
  font-family: "IBM Plex Mono", monospace;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
table.cz-table tfoot td {
  background: #F8FAFC;
  border-top: 1px solid #E2E8F0;
  font-weight: 600;
  color: #0F172A;
  padding: 10px 14px;
}

/* Streamlit button refinements */
div.stButton > button, div.stDownloadButton > button {
  font-family: "Plus Jakarta Sans", "Noto Sans KR", sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  border-radius: 6px !important;
  padding: 0.42rem 0.85rem !important;
  border: 1px solid #CBD5E1 !important;
  background-color: #FFFFFF !important;
  color: #334155 !important;
  white-space: nowrap !important;
  transition: all 140ms cubic-bezier(0.16, 1, 0.3, 1) !important;
}
div.stButton > button:hover, div.stDownloadButton > button:hover {
  background-color: #F8FAFC !important;
  border-color: #94A3B8 !important;
  color: #0F172A !important;
}
div.stButton > button[kind="primary"], div.stDownloadButton > button[kind="primary"] {
  background-color: #0F766E !important;
  border-color: #0F766E !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
}
div.stButton > button[kind="primary"]:hover, div.stDownloadButton > button[kind="primary"]:hover {
  background-color: #115E59 !important;
  border-color: #115E59 !important;
}

/* Dark-slate navigation button override inside top bar */
.cz-export-dark div.stDownloadButton > button {
  background-color: #0F172A !important;
  border-color: #0F172A !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
}
.cz-export-dark div.stDownloadButton > button:hover {
  background-color: #1E293B !important;
}

/* Clean text-link style top navigation */
.cz-nav-btn div.stButton > button {
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 0 !important;
  padding: 16px 4px !important;
  font-size: 14px !important;
  font-weight: 500 !important;
  color: #475569 !important;
  border-bottom: 2px solid transparent !important;
}
.cz-nav-btn div.stButton > button:hover {
  color: #0F172A !important;
  background: transparent !important;
}
.cz-nav-btn.active div.stButton > button {
  color: #0F172A !important;
  font-weight: 600 !important;
  border-bottom: 2px solid #0F766E !important;
}

/* Dark code block styling */
.stCodeBlock pre, pre.cz-code {
  background-color: #020617 !important;
  color: #E2E8F0 !important;
  font-family: "IBM Plex Mono", monospace !important;
  font-size: 12px !important;
  border-radius: 6px !important;
  line-height: 1.55 !important;
}

/* Sliders & inputs */
[data-testid="stSlider"] label, [data-testid="stSelectbox"] label {
  font-size: 12px !important;
  font-weight: 600 !important;
  color: #0F172A !important;
}

/* Quiet bordered column container */
div[data-testid="stVerticalBlockBorderWrapper"] {
  background: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  border-radius: 8px !important;
}

/* Footer */
.cz-footer {
  margin-top: 2.5rem;
  padding-top: 1rem;
  border-top: 1px solid #E2E8F0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #64748B;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 900px) {
  .cz-kpi-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cz-kpi-cell { border-bottom: 1px solid #E2E8F0; }
}
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# ---------------------------------------------------------------------------
# 2. Session State Initialization
# ---------------------------------------------------------------------------
def init_state() -> None:
    defaults: dict[str, Any] = {
        "active_tab": "swarm",
        "active_fruit": "tomato",
        "vision_crop_group": "all",
        "drone_count": 3,
        "mission_mode": "priority",
        "cruise_alt": 5.0,
        "priority_threshold": 50,
        "speed_scale": 1.4,
        "is_running": True,
        "show_heatmap": True,
        "show_paths": True,
        "selected_zone": "E",
        "ugv_zone": None,
        "trees_by_fruit": {},
        "agent_messages": [
            {
                "role": "agent",
                "text": "CRAZY AI 멀티에이전트 오케스트레이터가 연결되었습니다. 자연어로 구역별 성숙도를 질의하거나 드론 스웜·지상 수확 로봇(UGV) 미션을 바로 지시할 수 있습니다.",
                "timestamp": "준비됨",
                "trace": [
                    {"agent": "Perception Agent", "tool": "crazy_yolo_trt_node", "detail": "Edge-YOLOv11-SE FP16 (42 FPS) 활성"},
                    {"agent": "Mapping Agent", "tool": "georef_mapper_node", "detail": "A~F 6개 구역 · 72그루 초기 맵 로드"},
                ],
            }
        ],
        "vision_live_dets": None,
        "vision_live_summary": None,
        "vision_live_action": None,
        "vision_live_latency": None,
        "vision_source": "baseline",
        "vision_source_label": "",
        "vision_engine": "yolo26",
        "vision_yolo_weight": "yolo26s",
        "vision_nms_free": True,
        "vision_bench_rows": None,
        "vision_stage_filter": "all",
        "vision_error": None,
        "selected_ros_node": "yolo",
        "active_code_file": "yolo26_nsm_inference",
        "yaml_fruits": list(PHOTO_VERIFIED_CROPS),
        "yaml_mode": "single_multiclass",
        "trt_device": "orin_nano_8",
        "trt_model": "yolo26s",
        "trt_precision": "fp16",
        "trt_imgsz": 640,
        "sitl_checked": [],
        "swarm_topology_cnt": 4,
        "wilt_preset": "apple_tree",
        "wilt_subtab": "detect",
        "wilt_drone_model": "hydro_x16",
        "wilt_drone_cnt": 2,
        "wilt_min_stage": 1,
        "wilt_nozzle": "standard_cone",
        "wilt_wind_ms": 1.8,
        "wilt_live_dets": None,
        "wilt_live_summary": None,
        "wilt_live_action": None,
    }
    for k, v in defaults.items():
        if k not in st.session_state:
            st.session_state[k] = v


init_state()


def get_trees(fruit_key: str) -> list[dict[str, Any]]:
    cache = st.session_state["trees_by_fruit"]
    if fruit_key not in cache:
        cache[fruit_key] = generate_initial_trees(fruit_key)
    return cache[fruit_key]


def img_to_data_uri(path_str: str) -> str | None:
    p = Path(path_str)
    if not p.exists():
        return None
    raw = p.read_bytes()
    b64 = base64.b64encode(raw).decode("ascii")
    suf = p.suffix.lower()
    if suf == ".svg":
        mime = "image/svg+xml"
    elif suf == ".png":
        mime = "image/png"
    else:
        mime = "image/jpeg"
    return f"data:{mime};base64,{b64}"


def _iou(a: list[int], b: list[int]) -> float:
    ay1, ax1, ay2, ax2 = a
    by1, bx1, by2, bx2 = b
    iw = max(0, min(ax2, bx2) - max(ax1, bx1))
    ih = max(0, min(ay2, by2) - max(ay1, by1))
    inter = iw * ih
    ua = max(1, (ax2 - ax1) * (ay2 - ay1))
    ub = max(1, (bx2 - bx1) * (by2 - by1))
    return inter / (ua + ub - inter)


def apply_nms(dets: list[dict[str, Any]], iou_thresh: float) -> list[dict[str, Any]]:
    kept: list[dict[str, Any]] = []
    for cand in sorted(dets, key=lambda d: d["confidence"], reverse=True):
        if not any(_iou(k["box_2d"], cand["box_2d"]) > iou_thresh for k in kept):
            kept.append(cand)
    return kept


@st.cache_resource(show_spinner=False)
def load_yolo26_model(weight_ref: str) -> Any:
    """Load an Ultralytics YOLO26 .pt weight (prefers local ./weights/ if pre-downloaded)."""
    try:
        from ultralytics import YOLO
    except ImportError as exc:
        raise RuntimeError(
            "ultralytics 패키지가 설치되지 않았습니다. 2번 셀(pip install ultralytics)을 먼저 실행하세요."
        ) from exc

    local_candidate = Path("weights") / Path(weight_ref).name
    target = str(local_candidate) if local_candidate.exists() else weight_ref
    return YOLO(target)


def _resolve_device_name() -> str:
    try:
        import torch
        if torch.cuda.is_available():
            return f"CUDA ({torch.cuda.get_device_name(0)})"
    except Exception:
        pass
    return "CPU"


def run_yolo26_inference(
    raw_bytes: bytes,
    weight_ref: str,
    fruit_key: str,
    conf_th: float,
    iou_th: float,
    nms_free: bool,
    display_name: str | None = None,
) -> dict[str, Any]:
    """Run real Ultralytics YOLO26 inference on an image and attach 4-stage ripeness scores."""
    from PIL import Image

    img_pil = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    img_w, img_h = img_pil.size
    preset = FRUIT_PRESETS[fruit_key]
    model = load_yolo26_model(weight_ref)

    t0 = time.perf_counter()
    try:
        results = model.predict(
            source=img_pil,
            imgsz=640,
            conf=conf_th,
            iou=iou_th,
            nms=(not nms_free),
            verbose=False,
        )
    except TypeError:
        results = model.predict(
            source=img_pil,
            imgsz=640,
            conf=conf_th,
            iou=iou_th,
            verbose=False,
        )
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    fps = round(1000.0 / max(0.5, elapsed_ms), 1)
    device_name = _resolve_device_name()

    names_map = model.names if hasattr(model, "names") else {}
    if isinstance(names_map, list):
        names_dict = {i: n for i, n in enumerate(names_map)}
    else:
        names_dict = dict(names_map)

    stage_keys = {s["key"].lower(): s["id"] for s in preset["stages"]}
    known_ripeness_tokens = set(stage_keys.keys()) | {
        "unripe", "mid_ripe", "ripe", "overripe", "rotten", "partially_ripe",
        "fully_ripe", "early_ripe", "color_changed", "color_transition", "red_ripe", "spotted",
    }
    lower_names = {str(v).lower() for v in names_dict.values()}
    is_custom_ripeness = any(
        any(tok in nm for tok in known_ripeness_tokens) for nm in lower_names
    )

    coco_fruit_filter = {
        "tomato": {"apple", "orange", "sports ball"},
        "paprika": {"apple", "orange", "broccoli", "carrot"},
        "apple": {"apple", "orange"},
        "pear": {"apple", "orange"},
        "citrus": {"orange", "apple"},
        "grape": {"apple", "orange", "broccoli"},
        "peach": {"apple", "orange"},
        "persimmon": {"orange", "apple"},
        "strawberry": {"apple", "orange"},
        "mango": {"apple", "orange", "banana"},
        "banana": {"banana"},
        "chamoe": {"orange", "apple", "banana"},
        "melon": {"orange", "apple", "sports ball"},
        "watermelon": {"apple", "orange", "sports ball"},
        "plum": {"apple", "orange"},
        "kiwi": {"apple", "orange"},
        "blueberry": {"apple", "orange"},
        "maesil": {"apple", "orange"},
        "fig": {"apple", "orange"},
        "cherry": {"apple", "orange"},
        "yuja": {"orange", "apple"},
        "jujube": {"apple", "orange"},
        "apricot": {"orange", "apple"},
        "omija": {"apple", "orange"},
    }.get(fruit_key, {"apple", "orange", "banana"})

    res0 = results[0]
    boxes = res0.boxes
    all_raw = []
    if boxes is not None and len(boxes) > 0:
        xyxy_list = boxes.xyxy.cpu().tolist()
        conf_list = boxes.conf.cpu().tolist()
        cls_list = boxes.cls.cpu().tolist()
        for xyxy, conf_v, cls_v in zip(xyxy_list, conf_list, cls_list):
            cid_raw = int(cls_v)
            cls_name = str(names_dict.get(cid_raw, f"cls_{cid_raw}"))
            all_raw.append((xyxy, float(conf_v), cid_raw, cls_name))

    if not is_custom_ripeness and all_raw:
        fruit_only = [item for item in all_raw if item[3].lower() in coco_fruit_filter]
        chosen = fruit_only if fruit_only else all_raw
    else:
        chosen = all_raw

    detections: list[dict[str, Any]] = []
    for idx, (xyxy, conf_v, cid_raw, cls_name) in enumerate(chosen):
        x1_px, y1_px, x2_px, y2_px = [int(round(v)) for v in xyxy]
        x1_px = max(0, min(img_w - 2, x1_px))
        y1_px = max(0, min(img_h - 2, y1_px))
        x2_px = max(x1_px + 2, min(img_w, x2_px))
        y2_px = max(y1_px + 2, min(img_h, y2_px))

        xmin = max(0, min(999, int(round(x1_px / img_w * 1000))))
        ymin = max(0, min(999, int(round(y1_px / img_h * 1000))))
        xmax = max(xmin + 8, min(1000, int(round(x2_px / img_w * 1000))))
        ymax = max(ymin + 8, min(1000, int(round(y2_px / img_h * 1000))))

        if is_custom_ripeness:
            lname = cls_name.lower()
            matched_id = None
            for sk, sid in stage_keys.items():
                if sk in lname:
                    matched_id = sid
                    break
            st_idx = matched_id if matched_id is not None else max(0, min(3, cid_raw % 4))
            score_map = {0: 0.20, 1: 0.48, 2: 0.78, 3: 0.94}
            st_def = preset["stages"][st_idx]
            r_score = score_map.get(st_idx, 0.5)
            h_action = "즉시 수확" if st_def["isHarvestTarget"] else ("폐기/선별 격리" if st_idx == 3 else "생육 관찰")
            note_txt = f"custom:{cls_name}"
        else:
            crop = img_pil.crop((x1_px, y1_px, x2_px, y2_px))
            hsv_res = estimate_hsv_ripeness(crop, fruit_key)
            st_idx = hsv_res["stageIndex"]
            r_score = hsv_res["ripenessScore"]
            h_action = hsv_res["harvestAction"]
            note_txt = f"coco:{cls_name} · {hsv_res['hsvNote']}"

        st_def = preset["stages"][st_idx]
        detections.append({
            "id": f"y26-{idx+1}",
            "trackId": 201 + idx,
            "classId": st_def["id"],
            "stageIndex": st_idx,
            "label": st_def["key"],
            "labelKo": st_def["labelKo"],
            "confidence": round(max(0.05, min(0.99, conf_v)), 3),
            "ripenessScore": r_score,
            "occlusionPct": 0,
            "box_2d": [ymin, xmin, ymax, xmax],
            "harvestAction": h_action,
            "notes": note_txt,
        })

    w_label = display_name or Path(weight_ref).name
    mode_txt = "NMS-Free (nms=False)" if nms_free else f"NMS (iou={iou_th:.2f})"
    if is_custom_ripeness:
        summary = (
            f"커스텀 파인튜닝 가중치 {w_label} ({mode_txt}, {device_name})로 "
            f"{len(detections)}개 과실을 {elapsed_ms:.1f} ms ({fps:.1f} FPS)에 직접 분류했습니다."
        )
    else:
        summary = (
            f"COCO 사전학습 가중치 {w_label} ({mode_txt}, {device_name})로 "
            f"{len(detections)}개 객체를 {elapsed_ms:.1f} ms ({fps:.1f} FPS)에 탐지하고 HSV 색상 분석으로 4단계 성숙도를 추정했습니다. "
            f"(딸기·망고 등 COCO 미포함 작물은 전용 데이터셋으로 파인튜닝한 .pt 가중치 업로드를 권장합니다.)"
        )

    harvest_cnt = sum(1 for d in detections if preset["stages"][d["stageIndex"]]["isHarvestTarget"])
    action = (
        f"수확 대상 {harvest_cnt}개 탐지됨 — 완숙 밀집 좌표를 Mission Agent 수확 경로에 우선 등록하세요."
        if harvest_cnt > 0
        else "즉시 수확 대상이 적습니다 — 3~5일 후 동일 고도(4.5m) 재스캔 또는 Confidence 임계값 조정을 권장합니다."
    )
    return {
        "detections": detections,
        "summary": summary,
        "recommendedDroneAction": action,
        "latencyMs": elapsed_ms,
        "fps": fps,
        "device": device_name,
        "weightLabel": w_label,
        "modeText": mode_txt,
        "isCustomModel": is_custom_ripeness,
    }


def call_gemini_vision(img_bytes: bytes, mime_type: str, fruit_key: str, conf_thresh: float) -> dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY 환경 변수가 설정되지 않았습니다. Colab 좌측 열쇠(Secrets) 패널에 GEMINI_API_KEY를 등록한 뒤 6번 셀을 다시 실행하세요."
        )
    from google import genai
    from google.genai import types

    preset = FRUIT_PRESETS[fruit_key]
    class_desc = "\n".join(
        f"- classId {s['id']}: \"{s['key']}\" ({s['shortKo']}) — {s['harvestNote']}"
        for s in preset["stages"]
    )
    prompt = (
        f"You are the CRAZY YOLO fruit ripeness perception head analyzing an agricultural inspection image.\n"
        f"Target fruit category: {preset['nameKo']} ({fruit_key}).\n"
        f"Valid ripeness classes:\n{class_desc}\n"
        f"Detect every clearly visible individual fruit (for banana sorting tables, detect each banana hand).\n"
        f"Return tight normalized bounding boxes [ymin, xmin, ymax, xmax] scaled 0..1000 integers, "
        f"confidence (0..1 >= {conf_thresh:.2f}), continuous ripenessScore (0..1), occlusionPct (0..100 int), "
        f"concise Korean harvestAction, notes, summary (1-2 Korean sentences), and recommendedDroneAction (Korean)."
    )
    client = genai.Client(api_key=api_key)
    t0 = time.time()
    resp = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=[
            types.Part.from_bytes(data=img_bytes, mime_type=mime_type),
            prompt,
        ],
        config=types.GenerateContentConfig(
            thinking_config=types.ThinkingConfig(thinking_level="LOW"),
            response_mime_type="application/json",
            response_schema={
                "type": "OBJECT",
                "properties": {
                    "detections": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "classId": {"type": "INTEGER"},
                                "label": {"type": "STRING"},
                                "labelKo": {"type": "STRING"},
                                "confidence": {"type": "NUMBER"},
                                "ripenessScore": {"type": "NUMBER"},
                                "occlusionPct": {"type": "INTEGER"},
                                "box_2d": {"type": "ARRAY", "items": {"type": "INTEGER"}},
                                "harvestAction": {"type": "STRING"},
                                "notes": {"type": "STRING"},
                            },
                            "required": ["classId", "label", "labelKo", "confidence", "ripenessScore", "occlusionPct", "box_2d", "harvestAction"],
                        },
                    },
                    "summary": {"type": "STRING"},
                    "recommendedDroneAction": {"type": "STRING"},
                },
                "required": ["detections", "summary", "recommendedDroneAction"],
            },
        ),
    )
    parsed = json.loads((resp.text or "{}").strip())
    clean_dets = []
    for idx, d in enumerate(parsed.get("detections", [])):
        box = d.get("box_2d", [])
        if len(box) != 4:
            continue
        cid = max(0, min(3, int(d.get("classId", 0))))
        st_def = preset["stages"][cid]
        y1, x1, y2, x2 = [max(0, min(1000, int(v))) for v in box]
        clean_dets.append({
            "id": f"live-{idx+1}",
            "trackId": 101 + idx,
            "classId": cid,
            "stageIndex": cid,
            "label": st_def["key"],
            "labelKo": st_def["shortKo"],
            "confidence": max(0.1, min(0.99, float(d.get("confidence", 0.8)))),
            "ripenessScore": max(0.0, min(1.0, float(d.get("ripenessScore", 0.5)))),
            "occlusionPct": max(0, min(95, int(d.get("occlusionPct", 0)))),
            "box_2d": [min(y1, y2), min(x1, x2), max(y1, y2), max(x1, x2)],
            "harvestAction": d.get("harvestAction", "상태 확인"),
            "notes": d.get("notes", ""),
        })
    return {
        "detections": clean_dets,
        "summary": parsed.get("summary", f"총 {len(clean_dets)}개 객체를 탐지했습니다."),
        "recommendedDroneAction": parsed.get("recommendedDroneAction", "완숙 밀집 구역을 우선 수확 경로에 등록하세요."),
        "latencyMs": int((time.time() - t0) * 1000),
    }


def call_gemini_agent(command: str, orchard_state: dict[str, Any]) -> dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY 환경 변수가 설정되지 않았습니다. Colab Secrets에 키를 등록한 뒤 6번 셀을 다시 실행하세요."
        )
    from google import genai
    from google.genai import types

    sys_inst = (
        "You are the CRAZY AI Framework Multi-Agent Orchard Orchestrator (Perception / Mapping / Mission Agent). "
        "Respond concisely in Korean (2-4 sentences) using exact numbers from orchardState JSON. "
        "Return executable actions from: SELECT_ZONE(A..F), HIGHLIGHT_PRIORITY_ZONES(10..90), "
        "SET_DRONE_COUNT(1..4), SET_MISSION_MODE(coverage|priority|spot), SET_ALTITUDE(3..12), "
        "DISPATCH_UGV(A..F), START_SIMULATION(true), PAUSE_SIMULATION(true), TOGGLE_HEATMAP(true|false)."
    )
    client = genai.Client(api_key=api_key)
    t0 = time.time()
    resp = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=f"현재 과수원 실시간 상태 JSON:\n{json.dumps(orchard_state, ensure_ascii=False)}\n\n사용자 명령: {command}",
        config=types.GenerateContentConfig(
            system_instruction=sys_inst,
            thinking_config=types.ThinkingConfig(thinking_level="LOW"),
            response_mime_type="application/json",
            response_schema={
                "type": "OBJECT",
                "properties": {
                    "reply": {"type": "STRING"},
                    "agentTrace": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "agent": {"type": "STRING"},
                                "tool": {"type": "STRING"},
                                "detail": {"type": "STRING"},
                            },
                            "required": ["agent", "tool", "detail"],
                        },
                    },
                    "actions": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "type": {"type": "STRING"},
                                "value": {"type": "STRING"},
                            },
                            "required": ["type", "value"],
                        },
                    },
                },
                "required": ["reply", "agentTrace", "actions"],
            },
        ),
    )
    parsed = json.loads((resp.text or "{}").strip())
    parsed["latencyMs"] = int((time.time() - t0) * 1000)
    return parsed


# ---------------------------------------------------------------------------
# 3. Strict 3-Zone Top Navigation Bar (Brand — 5 single-line tabs — 1 CTA)
# ---------------------------------------------------------------------------
active_fruit = st.session_state["active_fruit"]
current_trees = get_trees(active_fruit)
current_summaries = summarize_zones(current_trees, active_fruit, st.session_state["ugv_zone"])
bundle_sh = build_workspace_bundle_sh(
    st.session_state["yaml_fruits"], st.session_state["yaml_mode"], current_summaries
)

st.markdown('<div class="cz-topbar-bg">', unsafe_allow_html=True)
nav_cols = st.columns([1.9, 0.95, 1.05, 0.95, 1.0, 0.95, 0.95, 0.75, 1.8], vertical_alignment="center")

with nav_cols[0]:
    st.markdown('<div class="cz-brand">CRAZY YOLO</div>', unsafe_allow_html=True)

NAV_ITEMS = [
    ("swarm", "미션·스웜"),
    ("vision", "성숙도 탐지"),
    ("irrigation", "관수·시듦"),
    ("ros2", "ROS2·코드"),
    ("tensorrt", "TensorRT"),
    ("sitl", "SITL·구축"),
]
for i, (tab_id, tab_label) in enumerate(NAV_ITEMS):
    with nav_cols[i + 1]:
        cls = "cz-nav-btn active" if st.session_state["active_tab"] == tab_id else "cz-nav-btn"
        st.markdown(f'<div class="{cls}">', unsafe_allow_html=True)
        if st.button(tab_label, key=f"nav_{tab_id}", use_container_width=True):
            st.session_state["active_tab"] = tab_id
            st.rerun()
        st.markdown("</div>", unsafe_allow_html=True)

with nav_cols[8]:
    st.markdown('<div class="cz-export-dark" style="display:flex;justify-content:flex-end;">', unsafe_allow_html=True)
    st.download_button(
        "패키지 내보내기 (.sh)",
        data=bundle_sh,
        file_name="crazy_yolo_drone_bundle.sh",
        mime="text/x-shellscript",
        key="top_export_sh",
        use_container_width=True,
    )
    st.markdown("</div>", unsafe_allow_html=True)
st.markdown("</div>", unsafe_allow_html=True)


# ---------------------------------------------------------------------------
# 4. TAB 1 — 미션·스웜 (Interactive 60fps HTML5 Canvas + CRAZY AI Agent)
# ---------------------------------------------------------------------------
def render_swarm_canvas_html(
    trees: list[dict[str, Any]],
    fruit_key: str,
    drone_count: int,
    mission_mode: str,
    cruise_alt: float,
    priority_thresh: int,
    speed_scale: float,
    is_running: bool,
    show_heatmap: bool,
    show_paths: bool,
    selected_zone: str,
    ugv_zone: str | None,
) -> str:
    preset = FRUIT_PRESETS[fruit_key]
    harvest_ids = [s["id"] for s in preset["stages"] if s["isHarvestTarget"]]
    cfg_json = json.dumps({
        "trees": trees,
        "harvestIds": harvest_ids,
        "droneCount": drone_count,
        "missionMode": mission_mode,
        "cruiseAlt": cruise_alt,
        "priorityThresh": priority_thresh,
        "speedScale": speed_scale,
        "isRunning": is_running,
        "showHeatmap": show_heatmap,
        "showPaths": show_paths,
        "selectedZone": selected_zone,
        "ugvZone": ugv_zone,
    })
    return f"""
<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=Noto+Sans+KR:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{ background: #FFFFFF; font-family: "Noto Sans KR", sans-serif; color: #0F172A; overflow: hidden; }}
  .wrap {{ border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; background: #FFFFFF; }}
  .bar {{ padding: 10px 16px; border-bottom: 1px solid #E2E8F0; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #475569; }}
  .bar strong {{ color: #0F172A; }}
  .stage {{ position: relative; width: 100%; height: 420px; }}
  canvas {{ width: 100%; height: 100%; display: block; cursor: crosshair; }}
  .hud {{
    position: absolute; bottom: 10px; left: 10px; display: none;
    background: rgba(255,255,255,0.95); border: 1px solid #E2E8F0; border-radius: 4px;
    padding: 4px 10px; font-family: "IBM Plex Mono", monospace; font-size: 11px; color: #334155;
  }}
  .foot {{
    padding: 9px 16px; border-top: 1px solid #E2E8F0; background: #F8FAFC;
    display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: #475569; flex-wrap: wrap; gap: 10px;
  }}
  .leg {{ display: flex; gap: 14px; align-items: center; }}
  .dot {{ width: 9px; height: 9px; border-radius: 50%; display: inline-block; margin-right: 4px; vertical-align: middle; }}
  .mono {{ font-family: "IBM Plex Mono", monospace; font-variant-numeric: tabular-nums; }}
</style>
</head>
<body>
<div class="wrap">
  <div class="bar">
    <div><strong>과수원 ENU 좌표 맵 (120×80 m)</strong> &nbsp;·&nbsp; 클릭: 구역 하이라이트 &nbsp;·&nbsp; Shift+클릭: Waypoint 추가</div>
    <div class="mono" id="wpCount"></div>
  </div>
  <div class="stage">
    <canvas id="c"></canvas>
    <div class="hud" id="hud"></div>
  </div>
  <div class="foot">
    <div class="leg">
      <span><i class="dot" style="background:#15803D"></i>미숙 우세</span>
      <span><i class="dot" style="background:#CA8A04"></i>착색·반숙</span>
      <span><i class="dot" style="background:#EA580C"></i>완숙 밀집 (수확)</span>
      <span><i class="dot" style="background:#CBD5E1;border:1px solid #94A3B8"></i>미스캔</span>
    </div>
    <div class="mono" id="scanStat">스캔 진행률 계산 중...</div>
  </div>
</div>
<script>
const CFG = {cfg_json};
const WORLD_W = 120, WORLD_H = 80, ORIGIN_LAT = 33.2541, ORIGIN_LON = 126.5601;
const ZONES = [
  {{ id:'A', x0:0, y0:0, x1:40, y1:40 }}, {{ id:'B', x0:40, y0:0, x1:80, y1:40 }}, {{ id:'C', x0:80, y0:0, x1:120, y1:40 }},
  {{ id:'D', x0:0, y0:40, x1:40, y1:80 }}, {{ id:'E', x0:40, y0:40, x1:80, y1:80 }}, {{ id:'F', x0:80, y0:40, x1:120, y1:80 }},
];
const COLORS = ['#0F766E', '#1D4ED8', '#B45309', '#6D28D9'];
const trees = CFG.trees.map(t => ({{ ...t, scanProg: t.scanned ? 1 : 0 }}));
let selectedZone = CFG.selectedZone;
let customWps = [];

function zoneRatio(zId) {{
  let tot = 0, ripe = 0;
  for (const t of trees) {{
    if (t.zoneId !== zId) continue;
    tot += t.counts[0]+t.counts[1]+t.counts[2]+t.counts[3];
    for (const h of CFG.harvestIds) ripe += t.counts[h];
  }}
  return tot ? (ripe / tot) * 100 : 0;
}}

const ordered = (CFG.missionMode === 'priority' || CFG.missionMode === 'spot')
  ? [...ZONES].sort((a,b) => zoneRatio(b.id) - zoneRatio(a.id)).map(z => z.id)
  : ['A','D','B','E','C','F'];
const buckets = Array.from({{length: CFG.droneCount}}, () => []);
ordered.forEach((z,i) => buckets[i % CFG.droneCount].push(z));

function buildWps(zIds, alt) {{
  const wps = [];
  if (CFG.missionMode === 'spot') {{
    trees.filter(t => zIds.includes(t.zoneId)).sort((a,b)=>b.avgRipeness-a.avgRipeness).slice(0,5)
      .forEach(t => wps.push({{x:t.x, y:t.y}}));
  }} else {{
    for (const zid of zIds) {{
      const z = ZONES.find(v => v.id === zid);
      [8, 20, 32].forEach((ry, ri) => {{
        const lx = z.x0 + 6.5, rx = z.x1 - 6.5;
        wps.push({{x: ri%2===0?lx:rx, y: z.y0+ry}});
        wps.push({{x: ri%2===0?rx:lx, y: z.y0+ry}});
      }});
    }}
  }}
  return wps;
}}

const drones = buckets.map((zs, i) => {{
  const alt = Number((CFG.cruiseAlt + i * 1.2).toFixed(1));
  return {{
    id: 'PX4-0' + (i+1), x: 6 + i*4, y: 75, alt, heading: -Math.PI/2,
    speed: 5.5, batt: 98 - i*2, zones: zs, wps: buildWps(zs, alt), wi: 0,
    color: COLORS[i % COLORS.length], mode: CFG.isRunning ? 'OFFBOARD' : 'HOLD'
  }};
}});

const ugv = {{ x: 6, y: 76, tx: 6, ty: 76, zone: CFG.ugvZone }};
if (ugv.zone) {{
  const zd = ZONES.find(z => z.id === ugv.zone);
  if (zd) {{ ugv.tx = (zd.x0 + zd.x1)/2; ugv.ty = (zd.y0 + zd.y1)/2 + 4; }}
}}

const canvas = document.getElementById('c');
const hud = document.getElementById('hud');
const scanStat = document.getElementById('scanStat');
const wpCount = document.getElementById('wpCount');

function toWorld(ev) {{
  const r = canvas.getBoundingClientRect(), pad = 20;
  const wx = Math.max(0, Math.min(WORLD_W, ((ev.clientX - r.left - pad)/(r.width - pad*2))*WORLD_W));
  const wy = Math.max(0, Math.min(WORLD_H, ((ev.clientY - r.top - pad)/(r.height - pad*2))*WORLD_H));
  const zid = ['A','B','C','D','E','F'][Math.min(1,Math.floor(wy/40))*3 + Math.min(2,Math.floor(wx/40))];
  const lat = ORIGIN_LAT + (WORLD_H - wy)/111320;
  const lon = ORIGIN_LON + wx/(111320 * Math.cos(ORIGIN_LAT*Math.PI/180));
  return {{ wx, wy, zid, lat, lon }};
}}

canvas.addEventListener('mousemove', e => {{
  const w = toWorld(e);
  hud.style.display = 'block';
  hud.textContent = `${{w.zid}}구역 · E ${{w.wx.toFixed(1)}}m · N ${{(WORLD_H-w.wy).toFixed(1)}}m (${{w.lat.toFixed(5)}}, ${{w.lon.toFixed(5)}})`;
}});
canvas.addEventListener('mouseleave', () => hud.style.display = 'none');
canvas.addEventListener('click', e => {{
  const w = toWorld(e);
  selectedZone = w.zid;
  if (e.shiftKey) {{
    customWps.push({{x: w.wx, y: w.wy, zid: w.zid}});
    if (drones[0]) drones[0].wps.unshift({{x: w.wx, y: w.wy}});
    wpCount.textContent = `커스텀 WP ${{customWps.length}}개`;
  }}
}});

let last = performance.now();
function frame(now) {{
  const rawDt = Math.min(0.08, (now - last)/1000); last = now;
  const dt = CFG.isRunning ? rawDt * CFG.speedScale : 0;

  if (dt > 0) {{
    drones.forEach((d, di) => {{
      if (d.batt <= 22) d.mode = 'RTL'; else d.mode = 'OFFBOARD';
      const tx = d.mode === 'RTL' ? 6+di*4 : (d.wps[d.wi % d.wps.length]?.x ?? d.x);
      const ty = d.mode === 'RTL' ? 75 : (d.wps[d.wi % d.wps.length]?.y ?? d.y);
      const dx = tx - d.x, dy = ty - d.y, dist = Math.hypot(dx, dy);
      if (dist < 0.8) {{
        if (d.mode === 'RTL') {{ d.batt = Math.min(100, d.batt + dt*18); if (d.batt >= 96) d.mode = 'OFFBOARD'; }}
        else if (d.wps.length) d.wi = (d.wi + 1) % d.wps.length;
      }} else {{
        const st = Math.min(dist, d.speed * dt);
        d.x += (dx/dist)*st; d.y += (dy/dist)*st; d.heading = Math.atan2(dy, dx);
        d.batt = Math.max(18, d.batt - dt*0.24);
      }}
      const fov = 4.2 + d.alt * 0.65;
      for (const t of trees) {{
        if (!t.scanned && Math.hypot(t.x-d.x, t.y-d.y) <= fov) {{
          t.scanProg = Math.min(1, t.scanProg + dt*2.2);
          if (t.scanProg >= 1) t.scanned = true;
        }}
      }}
    }});
    if (ugv.zone) {{
      const dx = ugv.tx - ugv.x, dy = ugv.ty - ugv.y, dist = Math.hypot(dx, dy);
      if (dist > 0.7) {{ const st = Math.min(dist, 3.2*dt); ugv.x += (dx/dist)*st; ugv.y += (dy/dist)*st; }}
    }}
  }}

  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(rect.width*dpr) || canvas.height !== Math.floor(rect.height*dpr)) {{
    canvas.width = Math.max(300, Math.floor(rect.width*dpr));
    canvas.height = Math.max(200, Math.floor(rect.height*dpr));
  }}
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(dpr, dpr);
  const cw = rect.width, ch = rect.height, pad = 20, pw = cw-pad*2, ph = ch-pad*2;
  const sx = x => pad + (x/WORLD_W)*pw, sy = y => pad + (y/WORLD_H)*ph;

  ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0,0,cw,ch);
  ctx.fillStyle = '#F1F5F2'; ctx.fillRect(pad,pad,pw,ph);

  ctx.strokeStyle = 'rgba(100,116,139,0.13)'; ctx.lineWidth = 1;
  for (let gx=0; gx<=WORLD_W; gx+=10) {{ ctx.beginPath(); ctx.moveTo(sx(gx),pad); ctx.lineTo(sx(gx),pad+ph); ctx.stroke(); }}
  for (let gy=0; gy<=WORLD_H; gy+=10) {{ ctx.beginPath(); ctx.moveTo(pad,sy(gy)); ctx.lineTo(pad+pw,sy(gy)); ctx.stroke(); }}

  for (const z of ZONES) {{
    const x0 = sx(z.x0), y0 = sy(z.y0), zw = sx(z.x1)-x0, zh = sy(z.y1)-y0;
    const ratio = zoneRatio(z.id), hot = ratio >= CFG.priorityThresh, sel = z.id === selectedZone;
    if (CFG.showHeatmap) {{
      const col = ratio >= 52 ? '234,88,12' : (ratio >= 38 ? '202,138,4' : '21,128,61');
      ctx.fillStyle = `rgba(${{col}},${{hot ? 0.14 : 0.06}})`;
      ctx.fillRect(x0+1, y0+1, zw-2, zh-2);
    }}
    ctx.strokeStyle = sel ? '#0F766E' : (hot ? 'rgba(234,88,12,0.55)' : '#CBD5E1');
    ctx.lineWidth = sel ? 2 : 1;
    ctx.strokeRect(x0+0.5, y0+0.5, zw-1, zh-1);
    ctx.fillStyle = sel ? '#0F766E' : '#334155';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText('ZONE ' + z.id, x0+8, y0+17);
    ctx.fillStyle = hot ? '#C2410C' : '#64748B';
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.fillText(`완숙 ${{ratio.toFixed(0)}}%`, x0+zw-58, y0+17);
  }}

  let scannedCnt = 0;
  for (const t of trees) {{
    if (t.scanned) scannedCnt++;
    const tx = sx(t.x), ty = sy(t.y), r = Math.max(4.5, Math.min(8.5, pw/105));
    if (CFG.showHeatmap && t.scanned) {{
      const g = ctx.createRadialGradient(tx,ty,1,tx,ty,r*2.4);
      g.addColorStop(0, t.avgRipeness>=0.68?'rgba(234,88,12,0.28)':(t.avgRipeness>=0.48?'rgba(202,138,4,0.22)':'rgba(21,128,61,0.16)'));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx,ty,r*2.4,0,Math.PI*2); ctx.fill();
    }}
    ctx.beginPath(); ctx.arc(tx,ty,r,0,Math.PI*2);
    if (!t.scanned) {{ ctx.fillStyle='#E2E8F0'; ctx.strokeStyle='#94A3B8'; }}
    else if (t.avgRipeness>=0.68) {{ ctx.fillStyle='#EA580C'; ctx.strokeStyle='#9A3412'; }}
    else if (t.avgRipeness>=0.48) {{ ctx.fillStyle='#CA8A04'; ctx.strokeStyle='#854D0E'; }}
    else {{ ctx.fillStyle='#15803D'; ctx.strokeStyle='#14532D'; }}
    ctx.lineWidth = 1.2; ctx.fill(); ctx.stroke();
    if (t.scanned && t.avgRipeness>=0.74) {{
      ctx.beginPath(); ctx.arc(tx,ty,r*0.34,0,Math.PI*2); ctx.fillStyle='#FFF'; ctx.fill();
    }}
  }}
  scanStat.textContent = `실시간 스캔: ${{scannedCnt}}/${{trees.length}} 그루 (${{Math.round(scannedCnt/trees.length*100)}}%) · 선택 ${{selectedZone}}구역`;

  // Home pad
  ctx.fillStyle='#0F172A'; ctx.fillRect(sx(5)-7, sy(75)-7, 14, 14);
  ctx.fillStyle='#FFF'; ctx.font='700 9px "IBM Plex Mono", monospace'; ctx.fillText('H', sx(5)-3, sy(75)+3);

  // Paths
  if (CFG.showPaths) {{
    for (const d of drones) {{
      if (d.wps.length < 2) continue;
      ctx.save(); ctx.strokeStyle = d.color; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.5; ctx.setLineDash([4,4]);
      ctx.beginPath(); d.wps.forEach((w,i)=> i?ctx.lineTo(sx(w.x),sy(w.y)):ctx.moveTo(sx(w.x),sy(w.y)));
      ctx.stroke(); ctx.restore();
    }}
  }}

  // Custom waypoints
  customWps.forEach((w,i)=> {{
    const x=sx(w.x), y=sy(w.y);
    ctx.strokeStyle='#0F172A'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(x-6,y); ctx.lineTo(x+6,y); ctx.moveTo(x,y-6); ctx.lineTo(x,y+6); ctx.stroke();
    ctx.fillStyle='#0F172A'; ctx.font='600 9px "IBM Plex Mono", monospace'; ctx.fillText('WP'+(i+1), x+6, y-5);
  }});

  // UGV
  if (ugv.zone) {{
    ctx.save(); ctx.strokeStyle='#0F172A'; ctx.setLineDash([2,3]); ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.moveTo(sx(ugv.x),sy(ugv.y)); ctx.lineTo(sx(ugv.tx),sy(ugv.ty)); ctx.stroke(); ctx.restore();
  }}
  ctx.fillStyle='#0F172A'; ctx.fillRect(sx(ugv.x)-8, sy(ugv.y)-5, 16, 10);
  ctx.strokeStyle='#FFF'; ctx.lineWidth=1.2; ctx.strokeRect(sx(ugv.x)-8, sy(ugv.y)-5, 16, 10);
  ctx.fillStyle='#0F172A'; ctx.font='600 9px "IBM Plex Mono", monospace'; ctx.fillText('UGV', sx(ugv.x)-9, sy(ugv.y)+15);

  // Drones
  for (const d of drones) {{
    const dx = sx(d.x), dy = sy(d.y), fovPx = ((4.2 + d.alt*0.65)/WORLD_W)*pw;
    ctx.save(); ctx.fillStyle = d.color; ctx.globalAlpha = 0.09; ctx.beginPath(); ctx.arc(dx,dy,fovPx,0,Math.PI*2); ctx.fill();
    ctx.globalAlpha = 0.35; ctx.strokeStyle = d.color; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(dx,dy); ctx.rotate(d.heading + Math.PI/4);
    ctx.strokeStyle = d.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(7,0); ctx.moveTo(0,-7); ctx.lineTo(0,7); ctx.stroke();
    [[-7,0],[7,0],[0,-7],[0,7]].forEach(([rx,ry])=> {{
      ctx.beginPath(); ctx.arc(rx,ry,2.7,0,Math.PI*2); ctx.fillStyle='#FFF'; ctx.fill(); ctx.stroke();
    }});
    ctx.beginPath(); ctx.arc(0,0,3,0,Math.PI*2); ctx.fillStyle=d.color; ctx.fill(); ctx.restore();
    ctx.fillStyle='#0F172A'; ctx.font='600 10px "IBM Plex Mono", monospace';
    ctx.fillText(`${{d.id}} · ${{d.alt.toFixed(1)}}m`, dx+10, dy-8);
  }}

  ctx.fillStyle='#64748B'; ctx.font='500 9px "IBM Plex Mono", monospace';
  ctx.fillText('0m', pad, ch-6); ctx.fillText('60m E', sx(60)-14, ch-6);
  ctx.fillText('120m E', sx(120)-30, ch-6); ctx.fillText('80m N', pad, pad-6);
  ctx.restore();
  requestAnimationFrame(frame);
}}
requestAnimationFrame(frame);
</script>
</body>
</html>
"""


def render_swarm_tab() -> None:
    fk = st.session_state["active_fruit"]
    preset = FRUIT_PRESETS[fk]
    trees = get_trees(fk)
    summaries = summarize_zones(trees, fk, st.session_state["ugv_zone"])
    total_scanned = sum(1 for t in trees if t["scanned"])
    total_fruits = sum(z["totalFruits"] for z in summaries)
    avg_ripe = sum(z["ripeRatioPct"] for z in summaries) / len(summaries)
    top_z = sorted(summaries, key=lambda z: z["ripeRatioPct"], reverse=True)[0]
    p_thresh = st.session_state["priority_threshold"]
    hot_cnt = sum(1 for z in summaries if z["ripeRatioPct"] >= p_thresh)

    # Header + Action buttons
    h1, h2 = st.columns([7, 5], vertical_alignment="bottom")
    with h1:
        st.markdown(
            f'<p class="cz-kicker">Physical AI 관제 · PX4 + ROS2 Offboard · {preset["nameKo"]} ({preset["recommendedModel"]})</p>'
            f'<h1 class="cz-h1">성숙도 기반 미션 플래너 및 멀티 드론 스웜</h1>',
            unsafe_allow_html=True,
        )
    with h2:
        b1, b2, b3 = st.columns(3)
        with b1:
            lbl = "일시정지" if st.session_state["is_running"] else "시뮬레이션 시작"
            if st.button(lbl, type="primary", use_container_width=True):
                st.session_state["is_running"] = not st.session_state["is_running"]
                st.rerun()
        with b2:
            if st.button("재스캔 초기화", use_container_width=True):
                fresh = generate_initial_trees(fk)
                for t in fresh:
                    t["scanned"] = False
                st.session_state["trees_by_fruit"][fk] = fresh
                st.session_state["ugv_zone"] = None
                st.session_state["is_running"] = True
                st.rerun()
        with b3:
            wp_json = json.dumps({
                "schema": "crazy_yolo_px4_mission_v1",
                "fruit": fk,
                "mission_mode": st.session_state["mission_mode"],
                "drone_count": st.session_state["drone_count"],
                "cruise_alt_m": st.session_state["cruise_alt"],
                "ugv_target_zone": st.session_state["ugv_zone"],
                "zone_summaries": summaries,
            }, ensure_ascii=False, indent=2)
            st.download_button("Waypoint JSON", data=wp_json, file_name=f"crazy_yolo_mission_{fk}.json", mime="application/json", use_container_width=True)

    # 4-Column Flat KPI Strip
    ugv_lbl = f"수확 작업 ({st.session_state['ugv_zone']}구역)" if st.session_state["ugv_zone"] else "대기"
    mode_lbl = "OFFBOARD 비행" if st.session_state["is_running"] else "HOLD 대기"
    st.markdown(
        f'''
        <div class="cz-kpi-grid-4">
          <div class="cz-kpi-cell">
            <div class="cz-kpi-label">과수원 매핑 진행률</div>
            <div class="cz-kpi-val">{round(total_scanned/len(trees)*100)}<span class="cz-kpi-unit">%</span></div>
            <div class="cz-kpi-meta">{total_scanned} / {len(trees)} 그루 · {total_fruits:,}개 과실</div>
          </div>
          <div class="cz-kpi-cell">
            <div class="cz-kpi-label">평균 완숙 비율</div>
            <div class="cz-kpi-val orange">{avg_ripe:.1f}<span class="cz-kpi-unit">%</span></div>
            <div class="cz-kpi-meta">임계치 {p_thresh}% 이상 · {hot_cnt}개 구역</div>
          </div>
          <div class="cz-kpi-cell">
            <div class="cz-kpi-label">최우선 수확 구역</div>
            <div class="cz-kpi-val">{top_z["id"]}구역<span class="cz-kpi-unit" style="color:#C2410C">완숙 {top_z["ripeRatioPct"]:.1f}%</span></div>
            <div class="cz-kpi-meta">UGV-01 상태: {ugv_lbl}</div>
          </div>
          <div class="cz-kpi-cell">
            <div class="cz-kpi-label">활성 드론 스웜</div>
            <div class="cz-kpi-val teal">{st.session_state["drone_count"]}<span class="cz-kpi-unit">대 · 1.2m 고도분리</span></div>
            <div class="cz-kpi-meta">기준 고도 {st.session_state["cruise_alt"]:.1f}m · {mode_lbl}</div>
          </div>
        </div>
        ''',
        unsafe_allow_html=True,
    )

    # Asymmetric Split: Left Controls (3) + Right Canvas & Agent/Table (9)
    left_col, main_col = st.columns([3.1, 8.9], gap="medium")
    with left_col:
        with st.container(border=True):
            chosen_fruit = st.selectbox(
                f"대상 스마트팜·과수 작물 ({len(FRUIT_CATEGORY_LIST)}종)",
                FRUIT_CATEGORY_LIST,
                index=FRUIT_CATEGORY_LIST.index(fk) if fk in FRUIT_CATEGORY_LIST else 0,
                format_func=lambda k: (
                    f"[{CROP_GROUP_META[FRUIT_PRESETS[k]['group']]['shortKo']}] "
                    f"{FRUIT_PRESETS[k]['nameKo']} ({FRUIT_PRESETS[k]['benchmarkMap50']:.1f}% mAP50)"
                    f"{'' if FRUIT_PRESETS[k].get('hasSamplePhoto', True) else ' · 업로드'}"
                ),
            )
            if chosen_fruit != fk:
                st.session_state["active_fruit"] = chosen_fruit
                st.session_state["ugv_zone"] = None
                st.rerun()

            sf_env = preset.get("smartFarm", {})
            st.caption(f"권장 모델: {preset['recommendedModel']}")
            if sf_env:
                st.markdown(
                    f'<div style="font-size:11px;color:#64748B;line-height:1.5;border-top:1px solid #F1F5F9;padding-top:6px;margin-bottom:8px;">'
                    f'{html.escape(sf_env.get("cultivationLabelKo", ""))} · {html.escape(sf_env.get("regionsKo", ""))} · '
                    f'주간 <span class="cz-mono" style="color:#334155;">{html.escape(sf_env.get("tempDayC", ""))}</span> · '
                    f'<span class="cz-mono" style="color:#334155;">{html.escape(sf_env.get("targetBrix", ""))}</span> · '
                    f'{html.escape(sf_env.get("robotPlatformKo", ""))}</div>',
                    unsafe_allow_html=True,
                )
            if st.button("실물 탐지 화면으로 이동 →", use_container_width=True):
                st.session_state["active_tab"] = "vision"
                st.rerun()

            st.divider()
            mode_map = {"priority": "완숙 우선", "coverage": "전체 스캔", "spot": "집중 점검"}
            new_mode = st.radio(
                "미션 경로 전략",
                list(mode_map.keys()),
                index=list(mode_map.keys()).index(st.session_state["mission_mode"]),
                format_func=lambda m: mode_map[m],
                horizontal=True,
            )
            st.session_state["mission_mode"] = new_mode

            st.session_state["drone_count"] = st.select_slider(
                "스웜 드론 대수", options=[1, 2, 3, 4], value=st.session_state["drone_count"]
            )
            st.session_state["cruise_alt"] = st.slider(
                "기준 순항 고도 (m)", 3.0, 12.0, float(st.session_state["cruise_alt"]), 0.5
            )
            st.session_state["priority_threshold"] = st.slider(
                "우선 수확 임계 비율 (%)", 25, 80, int(st.session_state["priority_threshold"]), 5
            )
            st.session_state["speed_scale"] = st.slider(
                "시뮬레이션 배속", 0.5, 3.0, float(st.session_state["speed_scale"]), 0.1
            )

            c_hm, c_pt = st.columns(2)
            with c_hm:
                st.session_state["show_heatmap"] = st.checkbox("히트맵", value=st.session_state["show_heatmap"])
            with c_pt:
                st.session_state["show_paths"] = st.checkbox("비행경로", value=st.session_state["show_paths"])

            st.divider()
            st.markdown('<div style="font-size:12px;font-weight:600;margin-bottom:6px;">기체별 상태 (PX4 DDS)</div>', unsafe_allow_html=True)
            d_colors = ["#0F766E", "#1D4ED8", "#B45309", "#6D28D9"]
            rows_html = ""
            for di in range(st.session_state["drone_count"]):
                alt_l = st.session_state["cruise_alt"] + di * 1.2
                rows_html += (
                    f'<div style="display:flex;justify-content:space-between;font-size:11.5px;padding:4px 0;border-bottom:1px solid #F1F5F9;font-family:IBM Plex Mono,monospace;">'
                    f'<span><i style="display:inline-block;width:8px;height:8px;background:{d_colors[di]};margin-right:6px;"></i>PX4-0{di+1}</span>'
                    f'<span style="color:#475569">{alt_l:.1f}m · {98-di*2}% · {42+(di%2)*3} FPS</span></div>'
                )
            st.markdown(rows_html, unsafe_allow_html=True)

            st.divider()
            sel_z = st.selectbox("UGV 호출 대상 구역", ["A", "B", "C", "D", "E", "F"], index=["A", "B", "C", "D", "E", "F"].index(st.session_state["selected_zone"]))
            st.session_state["selected_zone"] = sel_z
            if st.button(f"{sel_z}구역으로 UGV 호출", type="primary", use_container_width=True):
                st.session_state["ugv_zone"] = sel_z
                st.toast(f"지상 수확 로봇(UGV-01)을 {sel_z}구역으로 호출했습니다.")
                st.rerun()

    with main_col:
        canvas_html = render_swarm_canvas_html(
            trees=trees,
            fruit_key=fk,
            drone_count=st.session_state["drone_count"],
            mission_mode=st.session_state["mission_mode"],
            cruise_alt=st.session_state["cruise_alt"],
            priority_thresh=st.session_state["priority_threshold"],
            speed_scale=st.session_state["speed_scale"],
            is_running=st.session_state["is_running"],
            show_heatmap=st.session_state["show_heatmap"],
            show_paths=st.session_state["show_paths"],
            selected_zone=st.session_state["selected_zone"],
            ugv_zone=st.session_state["ugv_zone"],
        )
        components.html(canvas_html, height=505, scrolling=False)

        # Bottom Split: CRAZY AI Agent Console + Zone Table
        ag_col, tbl_col = st.columns(2, gap="medium")

        with ag_col:
            with st.container(border=True):
                st.markdown('<div class="cz-h2">CRAZY AI 멀티에이전트 명령 (Tool-Use)</div><div class="cz-sub">자연어 질의 → Perception / Mapping / Mission 도구 실시간 실행</div>', unsafe_allow_html=True)
                st.markdown("<hr style='margin:10px 0;border:none;border-top:1px solid #E2E8F0;'/>", unsafe_allow_html=True)

                msg_html = '<div style="max-height:230px;overflow-y:auto;padding-right:4px;">'
                for m in st.session_state["agent_messages"][-8:]:
                    if m["role"] == "user":
                        msg_html += f'<div style="background:#F1F5F9;padding:8px 10px;border-radius:6px;margin:6px 0 6px 28px;font-size:12px;">{html.escape(m["text"])}</div>'
                    elif m["role"] == "error":
                        msg_html += f'<div style="background:#FFF1F2;border:1px solid #FECDD3;color:#9F1239;padding:8px 10px;border-radius:6px;margin:6px 0;font-size:12px;"><strong>호출 오류:</strong> {html.escape(m["text"])}</div>'
                    else:
                        tr_html = ""
                        for step in m.get("trace", []):
                            tr_html += f'<div style="font-family:IBM Plex Mono,monospace;font-size:10.5px;color:#64748B;"><span style="color:#0F766E;font-weight:600;">{html.escape(step["agent"])}</span> · {html.escape(step["tool"])} — {html.escape(step["detail"])}</div>'
                        lat = f" · {m['latencyMs']} ms" if m.get("latencyMs") else ""
                        msg_html += f'<div style="border-bottom:1px solid #F1F5F9;padding:8px 0;font-size:12px;color:#334155;"><div>{html.escape(m["text"])}</div><div style="margin-top:6px;">{tr_html}</div><div style="font-size:10px;color:#94A3B8;font-family:IBM Plex Mono,monospace;margin-top:4px;">{m["timestamp"]}{lat}</div></div>'
                msg_html += "</div>"
                st.markdown(msg_html, unsafe_allow_html=True)

                quick_prompts = [
                    "A구역 완숙 과일 비율 알려줘",
                    "완숙 최고 구역에 UGV 호출해줘",
                    "드론 4대 완숙 우선 경로 전환",
                ]
                qcols = st.columns(3)
                chosen_quick = None
                for qi, qp in enumerate(quick_prompts):
                    with qcols[qi]:
                        if st.button(qp, key=f"qp_{qi}", use_container_width=True):
                            chosen_quick = qp

                with st.form("agent_form", clear_on_submit=True):
                    fc1, fc2 = st.columns([4.2, 1.1])
                    with fc1:
                        user_cmd = st.text_input("명령", label_visibility="collapsed", placeholder="예: A구역 완숙 비율 알려주고 UGV 호출해줘")
                    with fc2:
                        submitted = st.form_submit_button("실행", type="primary", use_container_width=True)

                final_cmd = chosen_quick or (user_cmd.strip() if submitted and user_cmd.strip() else None)
                if final_cmd:
                    ts = time.strftime("%H:%M:%S")
                    st.session_state["agent_messages"].append({"role": "user", "text": final_cmd, "timestamp": ts})
                    state_payload = {
                        "fruitCategory": preset["nameKo"],
                        "droneCount": st.session_state["drone_count"],
                        "missionMode": st.session_state["mission_mode"],
                        "cruiseAltM": st.session_state["cruise_alt"],
                        "priorityThresholdPct": st.session_state["priority_threshold"],
                        "ugvTargetZone": st.session_state["ugv_zone"],
                        "zones": summaries,
                    }
                    try:
                        with st.spinner("에이전트 도구 실행 중..."):
                            out = call_gemini_agent(final_cmd, state_payload)
                        for act in out.get("actions", []):
                            at, av = act.get("type", ""), str(act.get("value", "")).strip()
                            if at == "SELECT_ZONE" and av.upper() in "ABCDEF":
                                st.session_state["selected_zone"] = av.upper()
                            elif at == "DISPATCH_UGV" and av.upper() in "ABCDEF":
                                st.session_state["ugv_zone"] = av.upper()
                                st.session_state["selected_zone"] = av.upper()
                            elif at == "SET_DRONE_COUNT" and av.isdigit():
                                st.session_state["drone_count"] = max(1, min(4, int(av)))
                            elif at == "SET_MISSION_MODE" and av in ("coverage", "priority", "spot"):
                                st.session_state["mission_mode"] = av
                            elif at == "SET_ALTITUDE":
                                st.session_state["cruise_alt"] = max(3.0, min(12.0, float(av)))
                            elif at == "HIGHLIGHT_PRIORITY_ZONES":
                                st.session_state["priority_threshold"] = max(25, min(80, int(float(av))))
                            elif at == "START_SIMULATION":
                                st.session_state["is_running"] = True
                            elif at == "PAUSE_SIMULATION":
                                st.session_state["is_running"] = False
                            elif at == "TOGGLE_HEATMAP":
                                st.session_state["show_heatmap"] = av.lower() != "false"
                        st.session_state["agent_messages"].append({
                            "role": "agent",
                            "text": out.get("reply", "완료했습니다."),
                            "timestamp": ts,
                            "latencyMs": out.get("latencyMs"),
                            "trace": out.get("agentTrace", []),
                        })
                    except Exception as exc:
                        st.session_state["agent_messages"].append({"role": "error", "text": str(exc), "timestamp": ts})
                    st.rerun()

        with tbl_col:
            rows_tr = ""
            for z in summaries:
                sel_cls = "sel" if z["id"] == st.session_state["selected_zone"] else ""
                hot_style = "color:#C2410C;font-weight:600;" if z["ripeRatioPct"] >= p_thresh else ""
                ugv_tag = f" · {z['ugvStatus']}" if z["ugvStatus"] != "대기" else ""
                rows_tr += (
                    f'<tr class="{sel_cls}">'
                    f'<td style="font-weight:600;color:#0F172A;">{z["id"]}구역<span style="color:#94A3B8;font-weight:400;">{ugv_tag}</span></td>'
                    f'<td class="num">{z["scannedTrees"]}/{z["treeCount"]}</td>'
                    f'<td class="num">{z["totalFruits"]}</td>'
                    f'<td class="num" style="{hot_style}">{z["ripeRatioPct"]:.1f}%</td>'
                    f'<td class="num">{z["priorityRank"]}위</td></tr>'
                )
            az = next((z for z in summaries if z["id"] == st.session_state["selected_zone"]), summaries[0])
            bar_segs = "".join(
                f'<div style="width:{(az["stageCounts"][i]/az["totalFruits"]*100 if az["totalFruits"] else 0):.1f}%;background:{s["color"]};height:100%;"></div>'
                for i, s in enumerate(preset["stages"])
            )
            leg_txt = " &nbsp;&nbsp; ".join(f"{s['shortKo']} {az['stageCounts'][i]}" for i, s in enumerate(preset["stages"]))
            st.markdown(
                f'''
                <div class="cz-card">
                  <div class="cz-card-head">
                    <div><div class="cz-h2">구역별 성숙도 집계표</div><div class="cz-sub">완숙률 기준 우선순위 자동 정렬</div></div>
                  </div>
                  <table class="cz-table">
                    <thead><tr><th>구역</th><th class="num">스캔</th><th class="num">총 과실</th><th class="num">완숙률</th><th class="num">순위</th></tr></thead>
                    <tbody>{rows_tr}</tbody>
                  </table>
                  <div class="cz-card-foot">
                    <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                      <strong style="color:#0F172A;">{az["label"]} 단계별 분포</strong>
                      <span class="cz-mono">평균 숙도 {az["avgRipeness"]:.2f}</span>
                    </div>
                    <div style="display:flex;height:10px;border-radius:2px;overflow:hidden;background:#E2E8F0;margin-bottom:6px;">{bar_segs}</div>
                    <div class="cz-mono" style="font-size:11px;color:#475569;">{leg_txt}</div>
                  </div>
                </div>
                ''',
                unsafe_allow_html=True,
            )


# ---------------------------------------------------------------------------
# 5. TAB 2 — 성숙도 탐지 (Annotated SVG Bounding Box + Live Gemini Vision)
# ---------------------------------------------------------------------------
def render_vision_tab() -> None:
    fk = st.session_state["active_fruit"]
    preset = FRUIT_PRESETS[fk]
    engine = st.session_state["vision_engine"]
    yk = st.session_state["vision_yolo_weight"]
    nms_free = st.session_state["vision_nms_free"]
    yspec = YOLO26_WEIGHTS[yk]

    h1, h2 = st.columns([8, 4], vertical_alignment="bottom")
    with h1:
        sf_head = preset.get("smartFarm", {})
        st.markdown(
            f'<p class="cz-kicker">대한민국 스마트팜·과수 {len(FRUIT_CATEGORY_LIST)}종 ({len(FRUIT_CATEGORY_LIST)*4}클래스) · '
            f'{html.escape(sf_head.get("cultivationLabelKo", ""))} · {html.escape(preset["paperRef"])}</p>'
            f'<h1 class="cz-h1">CRAZY YOLO 과일·과채 성숙도 실시간 탐지</h1>',
            unsafe_allow_html=True,
        )
    with h2:
        if engine == "yolo26":
            b1, b2 = st.columns(2)
            with b1:
                run_live = st.button("YOLO26 추론 실행", type="primary", use_container_width=True)
            with b2:
                run_bench = st.button("n/s/m 3종 비교", type="secondary", use_container_width=True)
        elif engine == "gemini":
            run_live = st.button("Gemini AI 추론 실행", type="primary", use_container_width=True)
            run_bench = False
        else:
            run_live = False
            run_bench = False

    # 24-Crop Group Filter + Selectbox (clean, zero crowding)
    g_options = ["all"] + list(CROP_GROUP_ORDER)
    cur_group = st.session_state.get("vision_crop_group", "all")
    if cur_group not in g_options:
        cur_group = "all"
    gc1, gc2, gc3 = st.columns([5.2, 4.3, 2.5], vertical_alignment="bottom")
    with gc1:
        new_group = st.radio(
            "작물 그룹",
            g_options,
            index=g_options.index(cur_group),
            format_func=lambda g: (
                f"전체 ({len(FRUIT_CATEGORY_LIST)})"
                if g == "all"
                else f"{CROP_GROUP_META[g]['shortKo']} ({len(get_crops_by_group(g))})"
            ),
            horizontal=True,
            key="vision_crop_group_radio",
        )
        if new_group != cur_group:
            st.session_state["vision_crop_group"] = new_group
            items_in_g = get_crops_by_group(new_group)
            if fk not in items_in_g and items_in_g:
                st.session_state["active_fruit"] = items_in_g[0]
                st.session_state["vision_live_dets"] = None
                st.session_state["vision_source"] = "baseline"
                st.session_state["vision_bench_rows"] = None
                st.session_state["vision_stage_filter"] = "all"
                st.session_state["vision_error"] = None
            st.rerun()
    visible_keys = get_crops_by_group(new_group)
    with gc2:
        sel_crop = st.selectbox(
            "대상 작물 선택",
            visible_keys,
            index=visible_keys.index(fk) if fk in visible_keys else 0,
            format_func=lambda k: (
                f"{FRUIT_PRESETS[k]['nameKo']} ({FRUIT_PRESETS[k]['nameEn']})"
                f"{' · 도감' if str(FRUIT_PRESETS[k].get('imagePath', '')).endswith('.svg') else ''}"
            ),
            key="vision_crop_select",
        )
        if sel_crop != fk:
            st.session_state["active_fruit"] = sel_crop
            st.session_state["vision_live_dets"] = None
            st.session_state["vision_source"] = "baseline"
            st.session_state["vision_bench_rows"] = None
            st.session_state["vision_stage_filter"] = "all"
            st.session_state["vision_error"] = None
            st.rerun()
    with gc3:
        sample_tag = "식물 도감" if str(preset.get("imagePath", "")).endswith(".svg") else "실물 샘플"
        st.markdown(
            f'<div class="cz-mono" style="font-size:11.5px;color:#64748B;text-align:right;padding-bottom:8px;">'
            f'mAP50 {preset["benchmarkMap50"]:.1f}% · {sample_tag}</div>',
            unsafe_allow_html=True,
        )

    # Inference Engine + YOLO26 n/s/m Weight Control Bar
    custom_pt = None
    with st.container(border=True):
        ec1, ec2, ec3 = st.columns([3.8, 4.2, 2.2], vertical_alignment="center")
        with ec1:
            new_engine = st.radio(
                "추론 엔진",
                ["yolo26", "gemini", "baseline"],
                index=["yolo26", "gemini", "baseline"].index(engine),
                format_func=lambda v: {"yolo26": "YOLO26 실제 가중치 (.pt)", "gemini": "Gemini Vision", "baseline": "Baseline"}[v],
                horizontal=True,
                key="vision_engine_radio",
            )
            if new_engine != engine:
                st.session_state["vision_engine"] = new_engine
                if new_engine == "baseline":
                    st.session_state["vision_source"] = "baseline"
                st.rerun()
        with ec2:
            if engine == "yolo26":
                new_yk = st.radio(
                    "YOLO26 가중치",
                    ["yolo26n", "yolo26s", "yolo26m"],
                    index=["yolo26n", "yolo26s", "yolo26m"].index(yk),
                    format_func=lambda k: f"{YOLO26_WEIGHTS[k]['weightFile']} ({YOLO26_WEIGHTS[k]['paramsM']}M)",
                    horizontal=True,
                    key="vision_weight_radio",
                )
                if new_yk != yk:
                    st.session_state["vision_yolo_weight"] = new_yk
                    st.rerun()
            else:
                st.caption(f"현재 모드: {'Gemini Vision (gemini-4-hydrogen)' if engine == 'gemini' else '사전 검수 Baseline 라벨'}")
        with ec3:
            if engine == "yolo26":
                new_nms = st.checkbox("NMS-Free (nms=False)", value=nms_free, key="vision_nms_chk")
                if new_nms != nms_free:
                    st.session_state["vision_nms_free"] = new_nms
                    st.rerun()
        if engine == "yolo26":
            st.markdown(
                f'<div class="cz-mono" style="font-size:11px;color:#475569;margin-top:2px;">'
                f'{yspec["weightFile"]} · {yspec["paramsM"]}M params · {yspec["gflops"]}B FLOPs · '
                f'COCO {yspec["cocoMap5095"]} · T4 TRT {yspec["t4TrtMs"]} ms · CPU ONNX {yspec["cpuOnnxMs"]} ms'
                f'</div>',
                unsafe_allow_html=True,
            )
            with st.expander("커스텀 파인튜닝 가중치 (.pt) 업로드 (선택)", expanded=False):
                custom_pt = st.file_uploader("Ultralytics YOLO26 파인튜닝 .pt 파일", type=["pt"], key="custom_pt_uploader")
                st.caption("파인튜닝 .pt 미업로드 시 공식 COCO 가중치(yolo26n/s/m.pt) + HSV 4단계 성숙도 추정기가 자동 적용됩니다.")

    uploaded = st.file_uploader("커스텀 과수원 이미지 업로드 (JPG / PNG / WEBP)", type=["jpg", "jpeg", "png", "webp"], label_visibility="collapsed")

    v_left, v_right = st.columns([7, 5], gap="medium")

    with v_left:
        c1, c2, c3, c4 = st.columns([2.5, 2.5, 1.2, 1.3], vertical_alignment="center")
        with c1:
            conf_th = st.slider("Confidence 임계값", 0.15, 0.95, 0.35 if engine == "yolo26" else 0.45, 0.05)
        with c2:
            iou_disabled = (engine == "yolo26" and nms_free)
            iou_th = st.slider(
                "Shape-IoU NMS (e2e 비활성)" if iou_disabled else "Shape-IoU NMS 임계값",
                0.20, 0.90, 0.60, 0.05,
                disabled=iou_disabled,
            )
        with c3:
            show_labels = st.checkbox("라벨", value=True)
        with c4:
            show_score = st.checkbox("숙도점수", value=True)

    def _read_active_image_bytes() -> tuple[bytes, str]:
        if uploaded is not None:
            return uploaded.getvalue(), (uploaded.type or "image/jpeg")
        if not preset.get("hasSamplePhoto", True) or not preset.get("imagePath"):
            raise RuntimeError(
                f"{preset['nameKo']} 작물은 확장 RDA 스키마입니다. 상단 업로더에서 현장 온실·과수원 사진(JPG/PNG/WEBP)을 먼저 올려주세요."
            )
        img_path = Path(preset["imagePath"])
        if not img_path.exists():
            raise RuntimeError(f"샘플 이미지({img_path})가 없습니다. 3번 셀을 먼저 실행하거나 이미지를 업로드하세요.")
        if img_path.suffix.lower() == ".svg":
            raise RuntimeError(
                f"{preset['nameKo']} 기본 화면은 정밀 식물 도감(SVG) + 검수된 4단계 탐지 박스입니다. "
                "실시간 YOLO26/Gemini 픽셀 추론을 실행하려면 상단 업로더에 현장 사진(JPG/PNG/WEBP)을 올려주세요."
            )
        return img_path.read_bytes(), "image/jpeg"

    if run_live:
        try:
            raw_bytes, mime = _read_active_image_bytes()
            if engine == "yolo26":
                weight_ref = yspec["weightFile"]
                disp_name = yspec["weightFile"]
                if custom_pt is not None:
                    tmp_dir = Path("weights/uploaded")
                    tmp_dir.mkdir(parents=True, exist_ok=True)
                    saved_pt = tmp_dir / custom_pt.name
                    saved_pt.write_bytes(custom_pt.getvalue())
                    weight_ref = str(saved_pt)
                    disp_name = custom_pt.name
                with st.spinner(f"Ultralytics {disp_name} 가중치 로드 및 추론 실행 중..."):
                    res = run_yolo26_inference(raw_bytes, weight_ref, fk, conf_th, iou_th, nms_free, display_name=disp_name)
                st.session_state["vision_live_dets"] = res["detections"]
                st.session_state["vision_live_summary"] = res["summary"]
                st.session_state["vision_live_action"] = res["recommendedDroneAction"]
                st.session_state["vision_live_latency"] = res["latencyMs"]
                st.session_state["vision_source_label"] = f"{res['weightLabel']} · {res['modeText']} ({res['latencyMs']:.1f} ms · {res['fps']:.1f} FPS)"
                st.session_state["vision_source"] = "live"
                st.session_state["vision_error"] = None
                st.toast(f"{disp_name} 추론 완료: {len(res['detections'])}개 탐지 ({res['latencyMs']:.1f} ms)")
            else:
                with st.spinner("Gemini Vision 비전 헤드로 성숙도 및 Bounding Box 분석 중..."):
                    res = call_gemini_vision(raw_bytes, mime, fk, conf_th)
                st.session_state["vision_live_dets"] = res["detections"]
                st.session_state["vision_live_summary"] = res["summary"]
                st.session_state["vision_live_action"] = res["recommendedDroneAction"]
                st.session_state["vision_live_latency"] = res["latencyMs"]
                st.session_state["vision_source_label"] = f"Gemini Vision ({res['latencyMs']} ms)"
                st.session_state["vision_source"] = "live"
                st.session_state["vision_error"] = None
                st.toast(f"실시간 추론 완료: {len(res['detections'])}개 객체 탐지")
        except Exception as exc:
            st.session_state["vision_error"] = str(exc)

    if run_bench:
        try:
            raw_bytes, _ = _read_active_image_bytes()
            rows = []
            selected_res = None
            with st.spinner("yolo26n.pt / yolo26s.pt / yolo26m.pt 3종 가중치 순차 벤치마크 실행 중..."):
                for wk in ["yolo26n", "yolo26s", "yolo26m"]:
                    ws = YOLO26_WEIGHTS[wk]
                    r_item = run_yolo26_inference(raw_bytes, ws["weightFile"], fk, conf_th, iou_th, nms_free)
                    rows.append({
                        "weight": ws["weightFile"],
                        "paramsM": ws["paramsM"],
                        "gflops": ws["gflops"],
                        "latencyMs": r_item["latencyMs"],
                        "fps": r_item["fps"],
                        "detCount": len(r_item["detections"]),
                        "device": r_item["device"],
                        "mode": r_item["modeText"],
                    })
                    if wk == yk:
                        selected_res = r_item
            st.session_state["vision_bench_rows"] = rows
            if selected_res is not None:
                st.session_state["vision_live_dets"] = selected_res["detections"]
                st.session_state["vision_live_summary"] = selected_res["summary"]
                st.session_state["vision_live_action"] = selected_res["recommendedDroneAction"]
                st.session_state["vision_live_latency"] = selected_res["latencyMs"]
                st.session_state["vision_source_label"] = f"{selected_res['weightLabel']} · {selected_res['modeText']} ({selected_res['latencyMs']:.1f} ms · {selected_res['fps']:.1f} FPS)"
                st.session_state["vision_source"] = "live"
            st.session_state["vision_error"] = None
            st.toast("YOLO26 n/s/m 3종 비교 벤치마크 완료")
        except Exception as exc:
            st.session_state["vision_error"] = str(exc)

    if st.session_state["vision_error"]:
        st.error(st.session_state["vision_error"])

    if st.session_state.get("vision_bench_rows"):
        b_trs = "".join(
            f'<tr>'
            f'<td class="cz-mono" style="font-weight:600;color:#0F172A;">{html.escape(r["weight"])}</td>'
            f'<td class="num">{r["paramsM"]:.1f}M</td>'
            f'<td class="num">{r["gflops"]:.1f}B</td>'
            f'<td class="num" style="color:#0F766E;font-weight:600;">{r["latencyMs"]:.1f} ms</td>'
            f'<td class="num">{r["fps"]:.1f}</td>'
            f'<td class="num">{r["detCount"]}개</td>'
            f'<td class="cz-mono" style="font-size:11px;color:#475569;">{html.escape(r["mode"])}</td>'
            f'<td style="font-size:11px;color:#64748B;">{html.escape(r["device"])}</td>'
            f'</tr>'
            for r in st.session_state["vision_bench_rows"]
        )
        st.markdown(
            f'<div class="cz-table-wrap" style="margin-bottom:14px;">'
            f'<div class="cz-card-head"><div class="cz-h2">YOLO26 n / s / m 실측 추론 비교 (현재 프레임)</div></div>'
            f'<table class="cz-table">'
            f'<thead><tr><th>가중치</th><th class="num">파라미터</th><th class="num">FLOPs</th><th class="num">지연시간</th><th class="num">FPS</th><th class="num">탐지 수</th><th>모드</th><th>디바이스</th></tr></thead>'
            f'<tbody>{b_trs}</tbody></table></div>',
            unsafe_allow_html=True,
        )

    if st.session_state["vision_source"] == "live" and st.session_state["vision_live_dets"] is not None:
        raw_dets = st.session_state["vision_live_dets"]
        src_label = st.session_state.get("vision_source_label") or f"실시간 추론 ({st.session_state['vision_live_latency']} ms)"
        summary_txt = st.session_state["vision_live_summary"] or ""
        action_txt = st.session_state["vision_live_action"] or ""
    else:
        raw_dets = [] if uploaded is not None else preset["baselineDetections"]
        src_label = f"사전 검수 라벨 (Baseline) · 선택 {yspec['weightFile']}"
        summary_txt = preset["baselineSummary"]
        action_txt = preset["baselineAction"]

    conf_filtered = [d for d in raw_dets if d["confidence"] >= conf_th]
    base_dets = conf_filtered if (engine == "yolo26" and nms_free) else apply_nms(conf_filtered, iou_th)
    stage_counts = [0, 0, 0, 0]
    for d in base_dets:
        stage_counts[max(0, min(3, d["stageIndex"]))] += 1

    sf = st.session_state["vision_stage_filter"]
    filtered = base_dets if sf == "all" else [d for d in base_dets if d["stageIndex"] == sf]

    with v_left:
        sf_env = preset.get("smartFarm", {})
        has_photo = bool(preset.get("hasSamplePhoto", True) and preset.get("imagePath"))
        if uploaded is not None:
            data_uri = f"data:{uploaded.type or 'image/jpeg'};base64,{base64.b64encode(uploaded.getvalue()).decode('ascii')}"
            img_title = uploaded.name
            cam_meta = "사용자 업로드 이미지"
        elif has_photo:
            data_uri = img_to_data_uri(preset["imagePath"])
            img_title = f"{preset['nameKo']} 스마트팜·드론 샘플 프레임"
            cam_meta = preset["cameraMeta"]
        else:
            data_uri = None
            img_title = f"{preset['nameKo']} RDA 4단계 착색 판정 스키마"
            cam_meta = preset["cameraMeta"]

        svg_rects = ""
        lbl_divs = ""
        for d in filtered:
            st_def = preset["stages"][d["stageIndex"]]
            ymin, xmin, ymax, xmax = d["box_2d"]
            w, h = max(8, xmax - xmin), max(8, ymax - ymin)
            svg_rects += (
                f'<rect x="{xmin}" y="{ymin}" width="{w}" height="{h}" fill="transparent" stroke="{st_def["color"]}" stroke-width="3.2"/>'
                f'<path d="M{xmin} {ymin+18} L{xmin} {ymin} L{xmin+18} {ymin} '
                f'M{xmax-18} {ymin} L{xmax} {ymin} L{xmax} {ymin+18} '
                f'M{xmin} {ymax-18} L{xmin} {ymax} L{xmin+18} {ymax} '
                f'M{xmax-18} {ymax} L{xmax} {ymax} L{xmax} {ymax-18}" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>'
            )
            if show_labels:
                top_pct = min(92.0, ymax / 10.0 + 0.5) if ymin < 60 else max(0.5, ymin / 10.0 - 3.6)
                left_pct = min(78.0, max(0.5, xmin / 10.0))
                r_txt = f" · R:{d['ripenessScore']:.2f}" if show_score else ""
                lbl_divs += (
                    f'<div style="position:absolute;top:{top_pct:.1f}%;left:{left_pct:.1f}%;background:{st_def["color"]};'
                    f'color:#FFFFFF;font-family:IBM Plex Mono,monospace;font-size:10.5px;font-weight:500;'
                    f'padding:2px 6px;border-radius:2px;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,0.2);">'
                    f'#{d["trackId"]} {st_def["shortKo"]} {int(d["confidence"]*100)}%{r_txt}</div>'
                )

        if data_uri:
            viewport_inner = (
                f'<img src="{data_uri}" style="width:100%;height:100%;object-fit:cover;display:block;"/>'
                f'<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">{svg_rects}</svg>'
                f'{lbl_divs}'
            )
        elif not has_photo:
            bands_html = "".join(f'<div style="background:{s["color"]};height:16px;"></div>' for s in preset["stages"])
            cols_html = "".join(
                f'<div>'
                f'<div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#0F172A;">'
                f'<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:{s["color"]};"></span>'
                f'{s["id"]}. {html.escape(s["shortKo"])}</div>'
                f'<div class="cz-mono" style="font-size:10.5px;color:#64748B;margin-top:2px;">{html.escape(fk)}_{html.escape(s["key"])}</div>'
                f'<div class="cz-mono" style="font-size:10.5px;color:#475569;margin-top:2px;">{html.escape(s.get("hueGuide", ""))}</div>'
                f'<div style="font-size:11px;color:#64748B;margin-top:3px;line-height:1.35;">{html.escape(s["harvestNote"])}</div>'
                f'</div>'
                for s in preset["stages"]
            )
            viewport_inner = (
                f'<div style="width:100%;height:100%;background:#FFFFFF;padding:24px;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;">'
                f'<div>'
                f'<div class="cz-mono" style="font-size:11px;color:#64748B;">{html.escape(preset["nameEn"])} · {html.escape(sf_env.get("cultivationLabelKo",""))} · {html.escape(sf_env.get("regionsKo",""))}</div>'
                f'<div style="font-size:18px;font-weight:700;color:#0F172A;margin-top:4px;">{html.escape(preset["nameKo"])} 농촌진흥청(RDA) 4단계 착색 스펙트럼</div>'
                f'<div style="font-size:12px;color:#475569;margin-top:4px;">{html.escape(sf_env.get("rdaStandardKo",""))} · 목표 당도 <span class="cz-mono" style="color:#0F172A;">{html.escape(sf_env.get("targetBrix",""))}</span></div>'
                f'</div>'
                f'<div>'
                f'<div style="display:grid;grid-template-columns:repeat(4,1fr);border-radius:2px;overflow:hidden;margin-bottom:12px;">{bands_html}</div>'
                f'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">{cols_html}</div>'
                f'</div>'
                f'<div style="border-top:1px solid #E2E8F0;padding-top:12px;font-size:11.5px;color:#64748B;">'
                f'상단 파일 업로더에서 <strong style="color:#0F172A;">{html.escape(preset["nameKo"])}</strong> 현장 사진을 올린 뒤 <strong>YOLO26 추론 실행</strong> 또는 <strong>Gemini AI 추론 실행</strong>을 눌러주세요.'
                f'</div></div>'
            )
        else:
            viewport_inner = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#64748B;font-size:12px;">샘플 이미지가 없습니다. 3번 셀을 실행하거나 이미지를 업로드하세요.</div>'

        env_strip_html = ""
        if sf_env:
            env_strip_html = (
                f'<div style="border-top:1px solid #E2E8F0;background:#FFFFFF;">'
                f'<div style="padding:8px 16px;border-bottom:1px solid #F1F5F9;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:11.5px;">'
                f'<strong style="color:#0F172A;">한국 스마트팜 생육·환경 목표 ({html.escape(preset["nameKo"])})</strong>'
                f'<span style="color:#64748B;">{html.escape(sf_env.get("cultivationLabelKo",""))} · {html.escape(sf_env.get("regionsKo",""))} · 수확기 {html.escape(sf_env.get("harvestSeasonKo",""))}</span>'
                f'</div>'
                f'<div style="display:grid;grid-template-columns:repeat(6,1fr);font-size:11.5px;">'
                f'<div style="padding:8px 10px;border-right:1px solid #F1F5F9;"><div style="font-size:10px;color:#64748B;">주/야간 온도</div><div class="cz-mono" style="color:#0F172A;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("tempDayC",""))} / {html.escape(sf_env.get("tempNightC",""))}</div></div>'
                f'<div style="padding:8px 10px;border-right:1px solid #F1F5F9;"><div style="font-size:10px;color:#64748B;">상대습도</div><div class="cz-mono" style="color:#0F172A;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("humidityPct",""))}</div></div>'
                f'<div style="padding:8px 10px;border-right:1px solid #F1F5F9;"><div style="font-size:10px;color:#64748B;">CO₂ 농도</div><div class="cz-mono" style="color:#0F172A;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("co2Ppm",""))}</div></div>'
                f'<div style="padding:8px 10px;border-right:1px solid #F1F5F9;"><div style="font-size:10px;color:#64748B;">양액 EC</div><div class="cz-mono" style="color:#0F172A;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("ecMsCm",""))}</div></div>'
                f'<div style="padding:8px 10px;border-right:1px solid #F1F5F9;"><div style="font-size:10px;color:#64748B;">pH 범위</div><div class="cz-mono" style="color:#0F172A;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("phRange",""))}</div></div>'
                f'<div style="padding:8px 10px;"><div style="font-size:10px;color:#64748B;">목표 당도</div><div class="cz-mono" style="color:#0F766E;font-weight:600;margin-top:2px;">{html.escape(sf_env.get("targetBrix",""))}</div></div>'
                f'</div>'
                f'<div style="padding:7px 16px;border-top:1px solid #F1F5F9;background:#F8FAFC;font-size:11px;color:#475569;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">'
                f'<span>투입 로봇: {html.escape(sf_env.get("robotPlatformKo",""))}</span>'
                f'<span>RDA 기준: {html.escape(sf_env.get("rdaStandardKo",""))}</span>'
                f'</div></div>'
            )

        st.markdown(
            f'''
            <div class="cz-card">
              <div class="cz-card-head">
                <div style="font-size:12px;color:#475569;"><strong style="color:#0F172A;">{html.escape(img_title)}</strong> &nbsp;·&nbsp; {src_label}</div>
                <div class="cz-mono" style="font-size:11.5px;color:#64748B;">표시 객체 {len(filtered)}개</div>
              </div>
              <div style="position:relative;width:100%;aspect-ratio:4/3;background:#F1F5F9;overflow:hidden;">
                {viewport_inner}
              </div>
              <div class="cz-card-foot" style="display:flex;justify-content:space-between;">
                <span>{html.escape(cam_meta)}</span>
                <span class="cz-mono">{html.escape(preset["recommendedModel"])}</span>
              </div>
              {env_strip_html}
            </div>
            ''',
            unsafe_allow_html=True,
        )

    with v_right:
        total_cnt = sum(stage_counts)
        harvest_cnt = sum(stage_counts[i] for i, s in enumerate(preset["stages"]) if s["isHarvestTarget"])
        avg_r = (sum(d["ripenessScore"] for d in filtered) / len(filtered)) if filtered else 0.0

        st.markdown(
            f'''
            <div class="cz-kpi-grid-3">
              <div class="cz-kpi-cell"><div class="cz-kpi-label">탐지 과실</div><div class="cz-kpi-val" style="font-size:20px;">{total_cnt}<span class="cz-kpi-unit">개</span></div></div>
              <div class="cz-kpi-cell"><div class="cz-kpi-label">즉시 수확 대상</div><div class="cz-kpi-val orange" style="font-size:20px;">{harvest_cnt}<span class="cz-kpi-unit">개</span></div></div>
              <div class="cz-kpi-cell"><div class="cz-kpi-label">평균 숙도 점수</div><div class="cz-kpi-val teal" style="font-size:20px;">{avg_r:.2f}</div></div>
            </div>
            ''',
            unsafe_allow_html=True,
        )

        # Stage distribution bars
        dist_html = ""
        for i, s in enumerate(preset["stages"]):
            cnt = stage_counts[i]
            pct = (cnt / total_cnt * 100.0) if total_cnt else 0.0
            tag = " · 수확" if s["isHarvestTarget"] else ""
            dist_html += (
                f'<div style="margin-bottom:8px;">'
                f'<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">'
                f'<span style="color:#1E293B;font-weight:500;">{s["labelKo"]}{tag}</span>'
                f'<span class="cz-mono" style="color:#475569;">{cnt}개 ({pct:.0f}%)</span></div>'
                f'<div style="height:6px;background:#F1F5F9;border-radius:2px;overflow:hidden;">'
                f'<div style="width:{pct:.1f}%;background:{s["color"]};height:100%;"></div></div></div>'
            )

        det_rows = ""
        for d in filtered:
            sd = preset["stages"][d["stageIndex"]]
            det_rows += (
                f'<tr><td class="num" style="text-align:left;color:#64748B;">#{d["trackId"]}</td>'
                f'<td style="color:{sd["color"]};font-weight:600;white-space:nowrap;">{sd["shortKo"]}</td>'
                f'<td class="num">{int(d["confidence"]*100)}%</td>'
                f'<td class="num" style="color:#0F172A;">{d["ripenessScore"]:.2f}</td>'
                f'<td class="num">{d["occlusionPct"]}%</td>'
                f'<td style="text-align:right;white-space:nowrap;color:#475569;">{html.escape(d["harvestAction"])}</td></tr>'
            )
        if not det_rows:
            det_rows = '<tr><td colspan="6" style="text-align:center;color:#64748B;padding:20px;">표시할 탐지 결과가 없습니다.</td></tr>'

        st.markdown(
            f'''
            <div class="cz-card" style="margin-bottom:12px;">
              <div style="padding:14px 16px;border-bottom:1px solid #E2E8F0;">
                <div style="font-size:12px;font-weight:600;margin-bottom:10px;">성숙 단계별 분포</div>
                {dist_html}
              </div>
              <div style="padding:14px 16px;border-bottom:1px solid #E2E8F0;font-size:12px;">
                <div style="font-weight:600;color:#0F172A;margin-bottom:4px;">판독 요약 및 에이전트 권고</div>
                <div style="color:#475569;line-height:1.55;margin-bottom:8px;">{html.escape(summary_txt)}</div>
                <div style="background:#F0FDFA;color:#115E59;padding:8px 10px;border-radius:6px;line-height:1.5;">권고 조치: {html.escape(action_txt)}</div>
              </div>
              <div style="max-height:220px;overflow-y:auto;">
                <table class="cz-table">
                  <thead><tr><th>ID</th><th>단계</th><th class="num">신뢰도</th><th class="num">숙도</th><th class="num">가림</th><th class="num">판정</th></tr></thead>
                  <tbody>{det_rows}</tbody>
                </table>
              </div>
            </div>
            ''',
            unsafe_allow_html=True,
        )

        # Stage filter + YOLO txt export
        sf_opts = ["all", 0, 1, 2, 3]
        new_sf = st.selectbox(
            "단계별 필터",
            sf_opts,
            index=sf_opts.index(sf),
            format_func=lambda v: "전체 단계" if v == "all" else preset["stages"][v]["labelKo"],
        )
        if new_sf != sf:
            st.session_state["vision_stage_filter"] = new_sf
            st.rerun()

        yolo_txt = format_detections_yolo_txt(filtered)
        with st.expander("YOLO 라벨 포맷 (.txt) 미리보기"):
            st.code(yolo_txt or "# 탐지된 객체가 없습니다.", language="text")
        st.download_button(
            "YOLO .txt 라벨 다운로드",
            data=yolo_txt,
            file_name=f"{fk}_frame_labels.txt",
            mime="text/plain",
            use_container_width=True,
        )


# ---------------------------------------------------------------------------
# 6. TAB 3 — ROS2·코드 (Interactive 6-Node Graph + YAML Builder + Code Pack)
# ---------------------------------------------------------------------------
def render_ros2_tab() -> None:
    st.markdown(
        '<p class="cz-kicker">ROS2 Humble/Jazzy · Micro XRCE-DDS · PX4 v1.15+ · Colab 학습 스크립트</p>'
        '<h1 class="cz-h1">ROS2 + PX4 + YOLO 노드 아키텍처 및 코드</h1>',
        unsafe_allow_html=True,
    )
    st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)

    # Interactive 6-node pipeline buttons
    st.markdown('<div class="cz-h2" style="margin-bottom:8px;">실시간 데이터 파이프라인 (노드를 클릭해 토픽·QoS 및 코드 확인)</div>', unsafe_allow_html=True)
    ncols = st.columns(6, gap="small")
    for i, node in enumerate(ROS2_NODES):
        with ncols[i]:
            active = node["id"] == st.session_state["selected_ros_node"]
            if st.button(
                f"0{node['stageOrder']}. {node['roleKo']}\n({node['rateHz']})",
                key=f"rn_{node['id']}",
                type="primary" if active else "secondary",
                use_container_width=True,
            ):
                st.session_state["selected_ros_node"] = node["id"]
                st.session_state["active_code_file"] = node["codeFileId"]
                st.rerun()

    sel = next((n for n in ROS2_NODES if n["id"] == st.session_state["selected_ros_node"]), ROS2_NODES[1])
    sub_li = "".join(f"<div>{html.escape(t)}</div>" for t in sel["subscribes"])
    pub_li = "".join(f"<div style='color:#115E59;'>{html.escape(t)}</div>" for t in sel["publishes"])
    st.markdown(
        f'''
        <div class="cz-card" style="margin:12px 0 18px 0;padding:14px 16px;background:#F8FAFC;display:grid;grid-template-columns:5fr 3fr 4fr;gap:16px;font-size:12px;">
          <div>
            <div style="font-weight:600;color:#0F172A;">{sel["roleKo"]} <span class="cz-mono" style="font-weight:400;color:#64748B;">({sel["packageName"]})</span></div>
            <div style="color:#475569;margin-top:4px;line-height:1.5;">{sel["descriptionKo"]}</div>
            <div class="cz-mono" style="font-size:11px;color:#64748B;margin-top:6px;">QoS: {sel["qos"]} · {sel["computeTarget"]}</div>
          </div>
          <div><div style="font-weight:600;color:#334155;margin-bottom:4px;">구독 토픽 (Sub)</div><div class="cz-mono" style="font-size:11px;color:#475569;">{sub_li}</div></div>
          <div><div style="font-weight:600;color:#334155;margin-bottom:4px;">발행 토픽 (Pub)</div><div class="cz-mono" style="font-size:11px;">{pub_li}</div></div>
        </div>
        ''',
        unsafe_allow_html=True,
    )

    # Dynamic data.yaml configurator (24 Korean smart-farm crops · up to 96 classes)
    with st.container(border=True):
        pb = st.columns(5)
        with pb[0]:
            if st.button("전체 24종 (96cls)", key="yp_all", use_container_width=True):
                st.session_state["yaml_fruits"] = list(FRUIT_CATEGORY_LIST)
                st.rerun()
        with pb[1]:
            if st.button("실물 17종 (68cls)", key="yp_photo", use_container_width=True):
                st.session_state["yaml_fruits"] = list(PHOTO_VERIFIED_CROPS)
                st.rerun()
        with pb[2]:
            if st.button("과채류 2종", key="yp_veg", use_container_width=True):
                st.session_state["yaml_fruits"] = get_crops_by_group("greenhouse_veg")
                st.rerun()
        with pb[3]:
            if st.button("노지 과수 12종", key="yp_orch", use_container_width=True):
                st.session_state["yaml_fruits"] = get_crops_by_group("orchard_fruit")
                st.rerun()
        with pb[4]:
            if st.button("시설·아열대 10종", key="yp_fac", use_container_width=True):
                st.session_state["yaml_fruits"] = get_crops_by_group("facility_fruit")
                st.rerun()

        yc1, yc2 = st.columns([7, 5], vertical_alignment="center")
        with yc1:
            valid_default = [k for k in st.session_state["yaml_fruits"] if k in FRUIT_PRESETS] or ["tomato"]
            chosen_yaml_fruits = st.multiselect(
                f"CRAZY YOLO 대한민국 스마트팜 클래스 설계 ({len(valid_default)}종 · nc={4 if st.session_state['yaml_mode']=='per_fruit_router' else len(valid_default)*4})",
                FRUIT_CATEGORY_LIST,
                default=valid_default,
                format_func=lambda k: f"[{CROP_GROUP_META[FRUIT_PRESETS[k]['group']]['shortKo']}] {FRUIT_PRESETS[k]['nameKo']}",
            )
            st.session_state["yaml_fruits"] = chosen_yaml_fruits or ["tomato"]
        with yc2:
            ym = st.radio(
                "모델 구성 전략",
                ["single_multiclass", "per_fruit_router"],
                index=0 if st.session_state["yaml_mode"] == "single_multiclass" else 1,
                format_func=lambda v: "단일 멀티클래스" if v == "single_multiclass" else "작물별 모델 + 라우터",
                horizontal=True,
            )
            st.session_state["yaml_mode"] = ym

    dynamic_yaml = generate_data_yaml(st.session_state["yaml_fruits"], st.session_state["yaml_mode"])
    all_files = CODE_TEMPLATES + [{
        "id": "fruit_ripeness_yaml",
        "filename": "fruit_ripeness.yaml",
        "path": "colab/fruit_ripeness.yaml",
        "language": "yaml",
        "categoryKo": "동적 데이터셋 설정",
        "summaryKo": "선택된 과일 클래스와 단일/라우터 전략에 맞춰 자동 생성된 YOLO YAML",
        "content": dynamic_yaml,
    }]

    fl_col, fv_col = st.columns([3, 9], gap="medium")
    with fl_col:
        for f in all_files:
            act = f["id"] == st.session_state["active_code_file"]
            if st.button(f"{f['filename']}\n{f['categoryKo']}", key=f"cf_{f['id']}", type="primary" if act else "secondary", use_container_width=True):
                st.session_state["active_code_file"] = f["id"]
                st.rerun()

    af = next((f for f in all_files if f["id"] == st.session_state["active_code_file"]), all_files[0])
    with fv_col:
        ch1, ch2 = st.columns([9, 3], vertical_alignment="center")
        with ch1:
            st.markdown(f'<div class="cz-mono" style="font-size:12px;font-weight:600;color:#0F172A;">{af["path"]}</div><div class="cz-sub">{af["summaryKo"]}</div>', unsafe_allow_html=True)
        with ch2:
            st.download_button("파일 다운로드", data=af["content"], file_name=af["filename"], mime="text/plain", use_container_width=True)
        st.code(af["content"], language=af["language"])

    st.markdown(
        '''
        <div class="cz-table-wrap" style="margin-top:16px;">
          <div class="cz-card-head"><div class="cz-h2">CRAZY YOLO 커스텀 모듈 설계 요약</div></div>
          <table class="cz-table">
            <thead><tr><th>구성 영역</th><th>추천 모듈</th><th>현장 문제 해결</th><th>참고 연구 (2025~2026)</th></tr></thead>
            <tbody>
              <tr><td><strong>Backbone / Neck</strong></td><td class="cz-mono">C3k2 + Ghost + BiFPN</td><td>파라미터 35% 절감 및 소형 과실 다중 스케일 융합</td><td>Edge-YOLOv11, BGWL-YOLO</td></tr>
              <tr><td><strong>Attention</strong></td><td class="cz-mono">SE / Collaborative Attn</td><td>녹색 잎 속 미숙 과실 및 부분 가림 분리 강화</td><td>DC-YOLO (감귤 5단계)</td></tr>
              <tr><td><strong>Detection Head</strong></td><td class="cz-mono">Decoupled + Reg Head</td><td>이산 클래스 분류와 연속 성숙도 점수(0.0~1.0) 동시 예측</td><td>YOLO11s-TSFL (용과)</td></tr>
              <tr><td><strong>Loss Function</strong></td><td class="cz-mono">Shape-IoU + SmoothL1</td><td>구형/타원형 과실 종횡비 정합 및 가림률 가중치 반영</td><td>CR-YOLOv9, Inner-IoU</td></tr>
              <tr><td><strong>데이터 증강</strong></td><td class="cz-mono">hsv_h≤0.01 + Erasing</td><td>성숙도 색상 왜곡 방지 및 잎 가림·조명 변화 내성 확보</td><td>Sim-to-Real Orchard Aug</td></tr>
            </tbody>
          </table>
        </div>
        ''',
        unsafe_allow_html=True,
    )


# ---------------------------------------------------------------------------
# 7. TAB 4 — TensorRT (Pareto SVG Scatter + Latency + X500 Flight Calculator)
# ---------------------------------------------------------------------------
def render_tensorrt_tab() -> None:
    st.markdown(
        '<p class="cz-kicker">경량화 · TensorRT FP16/INT8 양자화 · Pruning + Knowledge Distillation</p>'
        '<h1 class="cz-h1">Jetson 배포용 TensorRT 최적화 및 비행시간 분석</h1>',
        unsafe_allow_html=True,
    )
    st.markdown("<div style='height:12px'></div>", unsafe_allow_html=True)

    with st.container(border=True):
        p1, p2, p3, p4 = st.columns(4)
        with p1:
            dev_k = st.selectbox("타깃 엣지 디바이스", list(EDGE_DEVICES.keys()), index=list(EDGE_DEVICES.keys()).index(st.session_state["trt_device"]), format_func=lambda k: f"{EDGE_DEVICES[k]['shortName']} ({EDGE_DEVICES[k]['tops']})")
            st.session_state["trt_device"] = dev_k
            st.caption(EDGE_DEVICES[dev_k]["notes"])
        with p2:
            mod_k = st.selectbox("모델 아키텍처", list(MODEL_VARIANTS.keys()), index=list(MODEL_VARIANTS.keys()).index(st.session_state["trt_model"]), format_func=lambda k: f"{MODEL_VARIANTS[k]['name']} ({MODEL_VARIANTS[k]['paramsM']}M)")
            st.session_state["trt_model"] = mod_k
            st.caption(MODEL_VARIANTS[mod_k]["note"])
        with p3:
            valid_precs = ["int8_qat", "pruned_int8"] if dev_k == "rpi5_hailo" else list(PRECISIONS.keys())
            cur_p = st.session_state["trt_precision"] if st.session_state["trt_precision"] in valid_precs else valid_precs[0]
            prec_k = st.selectbox("양자화 / 경량화 정밀도", valid_precs, index=valid_precs.index(cur_p), format_func=lambda k: PRECISIONS[k]["label"])
            st.session_state["trt_precision"] = prec_k
            st.caption(PRECISIONS[prec_k]["flag"])
        with p4:
            imgsz = st.radio("입력 해상도 (imgsz)", [416, 640, 960], index=[416, 640, 960].index(st.session_state["trt_imgsz"]), format_func=lambda s: f"{s}px", horizontal=True)
            st.session_state["trt_imgsz"] = imgsz

    m = compute_benchmark(dev_k, mod_k, prec_k, imgsz)
    dev_s, mod_s = EDGE_DEVICES[dev_k], MODEL_VARIANTS[mod_k]

    c_left, c_right = st.columns([7, 5], gap="medium")
    with c_right:
        with st.container(border=True):
            st.markdown('<div class="cz-h2">배터리·비행시간 시뮬레이터 (X500 6S 기준)</div>', unsafe_allow_html=True)
            batt_mah = st.slider("6S LiPo 배터리 용량 (mAh)", 4000, 12000, 6000, 500)
            speed_ms = st.slider("평균 스캔 비행속도 (m/s)", 2.0, 8.0, 4.5, 0.5)

            batt_wh = (batt_mah / 1000.0) * 22.2
            usable_wh = batt_wh * 0.78
            base_hover_w = 285.0 + max(-25.0, (dev_s["weightG"] - 176) / 1000.0 * 145.0)
            total_w = base_hover_w + m["computePowerW"] + 14.5
            flight_min = (usable_wh / total_w) * 60.0
            area_ha = (speed_ms * flight_min * 60.0 * 8.5) / 10000.0
            share_pct = (m["computePowerW"] / total_w) * 100.0

            segs = [
                ("전처리", m["preprocessMs"], "#64748B"),
                ("TensorRT 추론", m["inferMs"], "#0F766E"),
                ("NMS", m["nmsMs"], "#D97706"),
                ("ByteTrack·지리참조", m["trackGeoMs"], "#1D4ED8"),
            ]
            bar_html = "".join(f'<div style="width:{s[1]/m["totalLatencyMs"]*100:.1f}%;background:{s[2]};height:100%;"></div>' for s in segs)
            seg_rows = "".join(
                f'<div style="display:flex;justify-content:space-between;font-size:12px;">'
                f'<span><i style="display:inline-block;width:8px;height:8px;background:{s[2]};margin-right:6px;"></i>{s[0]}</span>'
                f'<span class="cz-mono">{s[1]} ms</span></div>'
                for s in segs
            )
            st.markdown(
                f'''
                <div style="margin-top:12px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:12px;">
                  <div style="display:flex;justify-content:space-between;font-weight:600;margin-bottom:6px;">
                    <span>단계별 지연시간 분해</span><span class="cz-mono">{m["totalLatencyMs"]:.1f} ms</span>
                  </div>
                  <div style="display:flex;height:14px;border-radius:2px;overflow:hidden;margin-bottom:8px;">{bar_html}</div>
                  {seg_rows}
                  <div style="margin-top:12px;padding-top:10px;border-top:1px solid #F1F5F9;display:flex;flex-direction:column;gap:4px;">
                    <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">총 소비전력</span><span class="cz-mono">{total_w:.1f} W</span></div>
                    <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">연산기 전력 비중</span><span class="cz-mono" style="color:#0F766E;">{m["computePowerW"]} W ({share_pct:.1f}%)</span></div>
                    <div style="display:flex;justify-content:space-between;font-weight:600;"><span>1회 출격 커버리지</span><span class="cz-mono" style="color:#115E59;">{area_ha:.2f} ha</span></div>
                  </div>
                </div>
                ''',
                unsafe_allow_html=True,
            )

    # KPI strip
    fps_cls = "teal" if m["meetsRealtime"] else "amber"
    rt_txt = "● 실시간 충족 (≥25 FPS)" if m["meetsRealtime"] else "▲ 경량화/INT8 권장"
    st.markdown(
        f'''
        <div class="cz-kpi-grid-4">
          <div class="cz-kpi-cell"><div class="cz-kpi-label">예상 파이프라인 처리량</div><div class="cz-kpi-val {fps_cls}">{m["fps"]:.1f}<span class="cz-kpi-unit">FPS</span></div><div class="cz-kpi-meta">{rt_txt}</div></div>
          <div class="cz-kpi-cell"><div class="cz-kpi-label">프레임당 총 지연시간</div><div class="cz-kpi-val">{m["totalLatencyMs"]:.1f}<span class="cz-kpi-unit">ms</span></div><div class="cz-kpi-meta">추론 {m["inferMs"]}ms · VRAM {m["vramMb"]} MB</div></div>
          <div class="cz-kpi-cell"><div class="cz-kpi-label">추정 정확도 (mAP50)</div><div class="cz-kpi-val">{m["map50"]:.1f}<span class="cz-kpi-unit">%</span></div><div class="cz-kpi-meta">{mod_s["paramsM"]}M params · {mod_s["gflops"]} GFLOPs</div></div>
          <div class="cz-kpi-cell"><div class="cz-kpi-label">예상 비행시간 (RTL 여유)</div><div class="cz-kpi-val">{flight_min:.1f}<span class="cz-kpi-unit">분</span></div><div class="cz-kpi-meta">1회 비행 {area_ha:.2f} ha · 연산 {m["computePowerW"]}W</div></div>
        </div>
        ''',
        unsafe_allow_html=True,
    )

    with c_left:
        # Crisp SVG Pareto Scatter Plot
        pts = []
        for mk in MODEL_VARIANTS:
            for pk in PRECISIONS:
                if dev_k == "rpi5_hailo" and pk in ("fp32", "fp16"):
                    continue
                bm = compute_benchmark(dev_k, mk, pk, imgsz)
                pts.append({"mk": mk, "pk": pk, "fps": bm["fps"], "map": bm["map50"], "color": PRECISIONS[pk]["color"], "sel": mk == mod_k and pk == prec_k, "label": f"{MODEL_VARIANTS[mk]['name']} · {pk.upper()}"})
        max_fps = max(80, int(((max(p["fps"] for p in pts) // 20) + 1) * 20))
        W, H, pl, pr, pt_, pb = 560, 290, 46, 20, 18, 34
        px = lambda v: pl + (min(max_fps, v) / max_fps) * (W - pl - pr)
        py = lambda v: H - pb - ((max(91.0, min(99.5, v)) - 91.0) / 8.5) * (H - pt_ - pb)
        grid = "".join(
            f'<line x1="{pl}" y1="{py(gv):.1f}" x2="{W-pr}" y2="{py(gv):.1f}" stroke="#E2E8F0"/>'
            f'<text x="{pl-8}" y="{py(gv)+3:.1f}" text-anchor="end" fill="#64748B" font-family="IBM Plex Mono" font-size="10">{gv}%</text>'
            for gv in (92, 94, 96, 98)
        )
        xgrid = "".join(
            f'<line x1="{px(int(max_fps*t)):.1f}" y1="{pt_}" x2="{px(int(max_fps*t)):.1f}" y2="{H-pb}" stroke="#E2E8F0"/>'
            f'<text x="{px(int(max_fps*t)):.1f}" y="{H-pb+15}" text-anchor="middle" fill="#64748B" font-family="IBM Plex Mono" font-size="10">{int(max_fps*t)}</text>'
            for t in (0, 0.25, 0.5, 0.75, 1.0)
        )
        circles = ""
        for p in pts:
            cx, cy = px(p["fps"]), py(p["map"])
            ring = f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="10" fill="none" stroke="#0F172A" stroke-width="1.5"/>' if p["sel"] else ""
            circles += f'<g><title>{html.escape(p["label"])}: {p["fps"]} FPS / mAP50 {p["map"]}%</title>{ring}<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{6 if p["sel"] else 4.5}" fill="{p["color"]}" stroke="#FFFFFF" stroke-width="1.2"/></g>'
        st.markdown(
            f'''
            <div class="cz-card" style="padding:16px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                <div><div class="cz-h2">정확도(mAP50) vs 속도(FPS) 파레토 분포</div><div class="cz-sub">{dev_s["shortName"]} · {imgsz}px 기준 (선택 지점 흑색 링 표시)</div></div>
                <span class="cz-mono" style="font-size:11px;color:#0F766E;">점선: 30 FPS</span>
              </div>
              <svg viewBox="0 0 {W} {H}" style="width:100%;height:auto;display:block;">
                {grid}{xgrid}
                <line x1="{px(30):.1f}" y1="{pt_}" x2="{px(30):.1f}" y2="{H-pb}" stroke="#0F766E" stroke-width="1.3" stroke-dasharray="4 3"/>
                <text x="{px(30)+4:.1f}" y="{pt_+11}" fill="#0F766E" font-family="IBM Plex Mono" font-size="9.5">30 FPS</text>
                {circles}
                <text x="{(pl+W-pr)/2:.1f}" y="{H-4}" text-anchor="middle" fill="#64748B" font-size="10">End-to-End Throughput (FPS)</text>
              </svg>
              <div style="margin-top:8px;padding-top:8px;border-top:1px solid #F1F5F9;display:flex;gap:16px;font-size:11px;color:#475569;">
                <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#94A3B8;margin-right:4px;"></i>FP32</span>
                <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#0F766E;margin-right:4px;"></i>FP16</span>
                <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#D97706;margin-right:4px;"></i>INT8 QAT</span>
                <span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#1D4ED8;margin-right:4px;"></i>Pruned + INT8</span>
              </div>
            </div>
            ''',
            unsafe_allow_html=True,
        )

    trt_sh = generate_trt_commands(dev_k, mod_k, prec_k, imgsz)
    tc1, tc2 = st.columns([9, 3], vertical_alignment="center")
    with tc1:
        st.markdown(f'<div class="cz-h2" style="margin-top:10px;">자동 생성 변환·벤치마크 명령어 ({dev_s["shortName"]} · {prec_k.upper()})</div>', unsafe_allow_html=True)
    with tc2:
        st.download_button("변환 스크립트 (.sh)", data=trt_sh, file_name=f"build_trt_{dev_k}_{mod_k}_{prec_k}.sh", mime="text/x-shellscript", use_container_width=True)
    st.code(trt_sh, language="bash")


# ---------------------------------------------------------------------------
# 8. TAB 5 — SITL·구축 (Hardware Rig Hero + Checklist + Swarm + SDF + BOM)
# ---------------------------------------------------------------------------
def render_sitl_tab() -> None:
    checked = set(st.session_state["sitl_checked"])
    pct = round(len(checked) / len(SITL_STEPS) * 100)
    tot_w = sum(i["weightG"] for i in HARDWARE_BOM)
    tot_usd = sum(i["unitUsd"] for i in HARDWARE_BOM)

    st.markdown(
        f'<div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;">'
        f'<div><p class="cz-kicker">Sim-to-Real 검증 · Gazebo Harmonic + PX4 SITL · 멀티 드론 스웜 확장</p>'
        f'<h1 class="cz-h1">시뮬레이션 구축, 스웜 확장 및 하드웨어 구성</h1></div>'
        f'<div class="cz-mono" style="font-size:12px;color:#475569;">구축 체크리스트 {len(checked)} / {len(SITL_STEPS)} ({pct}%)</div></div>',
        unsafe_allow_html=True,
    )
    st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)

    rig_uri = img_to_data_uri(DRONE_HARDWARE_IMAGE)
    rig_img = f'<img src="{rig_uri}" style="width:100%;height:100%;object-fit:cover;display:block;min-height:240px;"/>' if rig_uri else '<div style="padding:60px;text-align:center;color:#64748B;">Holybro X500 + Jetson Orin Nano</div>'
    st.markdown(
        f'''
        <div class="cz-card" style="display:grid;grid-template-columns:7fr 5fr;margin-bottom:20px;">
          <div style="background:#F1F5F9;">{rig_img}</div>
          <div style="padding:24px;display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
            <div>
              <div style="font-size:12px;font-weight:600;color:#0F766E;">권장 실기 레퍼런스 플랫폼</div>
              <div style="font-size:20px;font-weight:700;color:#0F172A;margin-top:6px;">Holybro X500 + Jetson Orin Nano</div>
              <p style="font-size:13px;color:#475569;line-height:1.6;margin-top:8px;">Gazebo SITL의 <span class="cz-mono">gz_x500_depth</span> 모델과 기체 동역학·센서 토픽 구조가 일치해 시뮬레이션에서 검증한 ROS2 노드를 최소 수정으로 실기에 이식할 수 있습니다.</p>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding-top:14px;border-top:1px solid #E2E8F0;font-size:12px;">
              <div><div style="color:#64748B;">총 이륙중량</div><div class="cz-mono" style="font-size:16px;font-weight:600;">{tot_w/1000:.2f} kg</div></div>
              <div><div style="color:#64748B;">대당 예상 BOM</div><div class="cz-mono" style="font-size:16px;font-weight:600;">${tot_usd:,}</div></div>
              <div><div style="color:#64748B;">온보드 추론</div><div class="cz-mono" style="font-size:16px;font-weight:600;color:#0F766E;">38–62 FPS</div></div>
            </div>
          </div>
        </div>
        ''',
        unsafe_allow_html=True,
    )

    with st.container(border=True):
        st.markdown('<div class="cz-h2">PX4 SITL + Gazebo Harmonic 단계별 구축 가이드</div>', unsafe_allow_html=True)
        st.progress(pct / 100.0)
        new_checked = []
        for s in SITL_STEPS:
            is_done = st.checkbox(f"{s['phase']} · {s['title']} (예상 {s['durationMin']}분)", value=(s["id"] in checked), key=f"sc_{s['id']}")
            if is_done:
                new_checked.append(s["id"])
            st.caption(f"{s['summary']} | 검증: {s['verifyHint']}")
            st.code(s["command"], language="bash")
        if set(new_checked) != checked:
            st.session_state["sitl_checked"] = new_checked
            st.rerun()

    st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)
    sc1, sc2 = st.columns([5, 7], gap="medium")
    with sc1:
        with st.container(border=True):
            st.markdown('<div class="cz-h2">멀티 드론 스웜 확장 설계</div>', unsafe_allow_html=True)
            cnt = st.radio("스웜 규모", [1, 2, 4, 8], index=[1, 2, 4, 8].index(st.session_state["swarm_topology_cnt"]), format_func=lambda n: f"{n}대", horizontal=True)
            st.session_state["swarm_topology_cnt"] = cnt
            topo = SWARM_TOPOLOGIES[cnt]
            st.markdown(
                f'''
                <div style="font-size:15px;font-weight:600;color:#0F172A;margin:6px 0 10px 0;">{topo["title"]}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px 0;border-top:1px solid #F1F5F9;border-bottom:1px solid #F1F5F9;font-size:12px;">
                  <div><div style="color:#64748B;">시간당 매핑 면적</div><div class="cz-mono" style="font-size:18px;font-weight:600;color:#0F766E;">{topo["areaPerHourHa"]:.1f} ha/h</div></div>
                  <div><div style="color:#64748B;">대역폭 (메타 / 원본)</div><div class="cz-mono" style="font-weight:600;margin-top:4px;">{topo["metaKbps"]} KB/s <span style="color:#94A3B8;">/ {topo["rawMbps"]} MB/s</span></div></div>
                </div>
                <div style="font-size:12px;color:#475569;line-height:1.55;margin-top:10px;">
                  <div><strong style="color:#0F172A;">고도 레이어:</strong> <span class="cz-mono">{topo["altLayersM"]}</span></div>
                  <div style="margin-top:6px;"><strong style="color:#0F172A;">구역 분할:</strong> {topo["partition"]}</div>
                  <div style="margin-top:6px;"><strong style="color:#0F172A;">RTL / 장애 인수:</strong> {topo["failover"]}</div>
                  <div style="margin-top:6px;"><strong style="color:#0F172A;">ROS2 DDS:</strong> {topo["dds"]}</div>
                </div>
                ''',
                unsafe_allow_html=True,
            )

    with sc2:
        with st.container(border=True):
            st.markdown('<div class="cz-h2">Gazebo 과수원 월드 (SDF) · Domain Randomization 생성기</div>', unsafe_allow_html=True)
            g1, g2, g3 = st.columns(3)
            with g1:
                rows = st.slider("과수 열 수", 2, 8, 4)
                occ = st.slider("잎 가림 비율 (%)", 5, 60, 25, 5)
            with g2:
                tpr = st.slider("열당 나무 수", 4, 12, 6)
                haze = st.slider("안개 / 연무", 0.0, 0.8, 0.15, 0.05)
            with g3:
                sun = st.slider("태양 고도각 (°)", 15, 80, 48)
                ripe = st.slider("완숙 과실 비율 (%)", 10, 90, 55, 5)
            sdf_xml = generate_orchard_sdf(rows, tpr, sun, occ, haze, ripe)
            st.download_button("orchard_world.sdf 저장", data=sdf_xml, file_name="orchard_world.sdf", mime="application/xml")
            st.code(sdf_xml, language="xml")

    bom_rows = "".join(
        f'<tr><td style="font-weight:600;color:#0F172A;">{i["subsystem"]}</td>'
        f'<td class="cz-mono">{i["model"]}</td><td>{i["spec"]}</td><td>{i["role"]}</td>'
        f'<td class="num">{i["weightG"]} g</td><td class="num">${i["unitUsd"]}</td></tr>'
        for i in HARDWARE_BOM
    )
    sw_cnt = st.session_state["swarm_topology_cnt"]
    st.markdown(
        f'''
        <div class="cz-table-wrap" style="margin-top:16px;">
          <div class="cz-card-head"><div class="cz-h2">권장 하드웨어 구성표 (BOM · 1기체 기준)</div><span class="cz-mono" style="font-size:12px;color:#64748B;">합계 {tot_w:,} g · ${tot_usd:,}</span></div>
          <table class="cz-table">
            <thead><tr><th>구성 요소</th><th>추천 모델</th><th>핵심 사양</th><th>역할</th><th class="num">중량</th><th class="num">예상가</th></tr></thead>
            <tbody>{bom_rows}</tbody>
            <tfoot><tr><td colspan="4">합계 ({sw_cnt}대 스웜 구축 시 예상 BOM: ${tot_usd*sw_cnt:,})</td><td class="num">{tot_w:,} g</td><td class="num">${tot_usd:,}</td></tr></tfoot>
          </table>
        </div>
        ''',
        unsafe_allow_html=True,
    )


# ---------------------------------------------------------------------------
# 8b. TAB — 관수·시듦 드론 (Wilting YOLO + Water-Spray Mission + Hardware)
# ---------------------------------------------------------------------------
def _run_gemini_wilting(image_bytes: bytes, mime: str, preset_key: str, conf_thresh: float) -> dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY가 Colab Secrets에 설정되지 않았습니다.")
    from google import genai
    from google.genai import types

    preset = WILTING_PRESETS[preset_key]
    env = preset["environment"]
    client = genai.Client(api_key=api_key)
    prompt = (
        f"Analyze this {preset['nameKo']} inspection photo for 4-stage agricultural water stress (CWSI):\n"
        "0: healthy (turgid green, 0 L)\n"
        "1: mild_wilt (slight curl/droop, low mist)\n"
        "2: moderate_wilt (clear droop/yellowing, precision spray)\n"
        "3: severe_wilt (brown dehydrated collapsed foliage, urgent spray)\n"
        "Return strict JSON with keys: detections (list of {classId, label, confidence, wiltingScore, "
        "leafDroopDeg, canopyTempDeltaC, box_2d:[ymin,xmin,ymax,xmax] 0..1000, sprayAction, notes}), "
        "summary (Korean 1-2 sentences), recommendedSprayAction (Korean)."
    )
    resp = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=[types.Part.from_bytes(data=image_bytes, mime_type=mime), prompt],
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    parsed = json.loads((resp.text or "{}").strip())
    sanitized = []
    for idx, d in enumerate(parsed.get("detections", [])):
        box = d.get("box_2d")
        if not isinstance(box, list) or len(box) != 4:
            continue
        cid = max(0, min(3, int(d.get("classId", 0))))
        st_def = WILTING_STAGES[cid]
        conf = max(0.1, min(0.99, float(d.get("confidence", 0.85))))
        if conf < conf_thresh:
            continue
        rec_l = st_def["sprayLitersGreenhouse"] if env == "smart_greenhouse" else st_def["sprayLitersOrchard"]
        y1, x1, y2, x2 = [max(0, min(1000, int(v))) for v in box]
        sanitized.append({
            "id": f"wl-{idx+1}",
            "trackId": 501 + idx,
            "classId": cid,
            "stageIndex": cid,
            "label": st_def["key"],
            "labelKo": st_def["shortKo"],
            "confidence": conf,
            "wiltingScore": round(max(0.0, min(1.0, float(d.get("wiltingScore", 0.4)))), 2),
            "leafDroopDeg": max(0, min(85, int(d.get("leafDroopDeg", 18)))),
            "canopyTempDeltaC": round(max(-1.0, min(7.5, float(d.get("canopyTempDeltaC", 1.8)))), 1),
            "recommendedSprayLiters": rec_l,
            "nozzlePressureBar": st_def["pressureBar"],
            "box_2d": [min(y1, y2), min(x1, x2), max(y1, y2), max(x1, x2)],
            "sprayAction": d.get("sprayAction") or st_def["actionKo"],
            "notes": d.get("notes", ""),
        })
    return {
        "detections": sanitized,
        "summary": parsed.get("summary") or f"총 {len(sanitized)}개체의 수분스트레스를 식별했습니다.",
        "recommendedSprayAction": parsed.get("recommendedSprayAction") or "시듦 개체에 정밀 물 분사 드론을 출격시키세요.",
    }


def render_irrigation_tab() -> None:
    st.markdown(
        '''
        <div style="margin-bottom:14px;border-bottom:1px solid #E2E8F0;padding-bottom:12px;">
          <p class="cz-kicker">CRAZY-HYDRO 정밀 관수 · 수분스트레스(CWSI) YOLO26 · 물 분사 드론 시스템</p>
          <div style="font-size:24px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">시듦 과수목·채소 탐지 및 물 분사 드론 관수</div>
          <div style="font-size:13px;color:#475569;margin-top:4px;">YOLO26 4단계 분류로 잎 처짐·말림·황변·갈변을 식별하고, 물이 부족한 과실수와 온실 채소에만 정량 스프레이를 분사합니다.</div>
        </div>
        ''',
        unsafe_allow_html=True,
    )

    tc1, tc2 = st.columns([6, 4], vertical_alignment="center")
    with tc1:
        pk = st.radio(
            "현장 시나리오",
            WILTING_PRESET_LIST,
            index=WILTING_PRESET_LIST.index(st.session_state["wilt_preset"]),
            format_func=lambda k: WILTING_PRESETS[k]["nameKo"],
            horizontal=True,
            key="wilt_preset_radio",
        )
        if pk != st.session_state["wilt_preset"]:
            st.session_state["wilt_preset"] = pk
            st.session_state["wilt_drone_model"] = WILTING_PRESETS[pk]["defaultDroneModel"]
            st.session_state["wilt_live_dets"] = None
            st.session_state["wilt_live_summary"] = None
            st.session_state["wilt_live_action"] = None
            st.rerun()
    with tc2:
        sub = st.radio(
            "하위 메뉴",
            ["detect", "mission", "hardware"],
            index=["detect", "mission", "hardware"].index(st.session_state["wilt_subtab"]),
            format_func=lambda x: {"detect": "시듦 YOLO 탐지", "mission": "스프레이 드론 미션", "hardware": "드론 설계 · ROS2"}[x],
            horizontal=True,
            key="wilt_sub_radio",
        )
        st.session_state["wilt_subtab"] = sub

    preset = WILTING_PRESETS[st.session_state["wilt_preset"]]
    env = preset["environment"]

    if sub == "detect":
        col_img, col_ctrl = st.columns([8, 4], gap="medium")
        uploaded = None
        with col_ctrl:
            with st.container(border=True):
                st.markdown('<div class="cz-h2">시듦 식별 추론 제어</div>', unsafe_allow_html=True)
                conf_t = st.slider("신뢰도 임계값 (conf)", 0.2, 0.95, 0.45, 0.05, key="wilt_conf")
                show_lbl = st.checkbox("라벨 · 분사량(L) 표시", value=True, key="wilt_show_lbl")
                uploaded = st.file_uploader("현장 과수목·채소 사진 업로드", type=["jpg", "jpeg", "png", "webp"], key="wilt_upload")
                if st.button("실시간 AI 시듦 탐지 (Gemini Vision)", type="primary", use_container_width=True, key="wilt_run_btn"):
                    try:
                        if uploaded is not None:
                            img_b = uploaded.getvalue()
                            mime = uploaded.type or "image/jpeg"
                        else:
                            img_b = Path(preset["imagePath"]).read_bytes()
                            mime = "image/jpeg"
                        with st.spinner("시듦 및 수분스트레스 분석 중..."):
                            res = _run_gemini_wilting(img_b, mime, preset["key"], conf_t)
                        st.session_state["wilt_live_dets"] = res["detections"]
                        st.session_state["wilt_live_summary"] = res["summary"]
                        st.session_state["wilt_live_action"] = res["recommendedSprayAction"]
                        st.rerun()
                    except Exception as exc:
                        st.error(str(exc))
                if st.session_state["wilt_live_dets"] is not None:
                    if st.button("기준 시나리오 박스로 복원", use_container_width=True, key="wilt_reset_btn"):
                        st.session_state["wilt_live_dets"] = None
                        st.session_state["wilt_live_summary"] = None
                        st.session_state["wilt_live_action"] = None
                        st.rerun()

                dets = [
                    d for d in (st.session_state["wilt_live_dets"] if st.session_state["wilt_live_dets"] is not None else preset["baselineDetections"])
                    if d["confidence"] >= conf_t
                ]
                tot_l = sum(d["recommendedSprayLiters"] for d in dets)
                need_cnt = sum(1 for d in dets if d["stageIndex"] >= 1)
                st.markdown(
                    f'''
                    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;border-top:1px solid #E2E8F0;padding-top:10px;margin-top:8px;">
                      <div><div style="font-size:11px;color:#64748B;">전체 식별</div><div class="cz-mono" style="font-size:18px;font-weight:700;">{len(dets)}</div></div>
                      <div><div style="font-size:11px;color:#64748B;">관수 필요</div><div class="cz-mono" style="font-size:18px;font-weight:700;color:#C2410C;">{need_cnt}</div></div>
                      <div><div style="font-size:11px;color:#64748B;">권장 분사량</div><div class="cz-mono" style="font-size:18px;font-weight:700;color:#0369A1;">{tot_l:.1f} L</div></div>
                    </div>
                    ''',
                    unsafe_allow_html=True,
                )
                if st.button("탐지 개체 관수 드론 미션으로 이동", use_container_width=True, key="wilt_goto_mission"):
                    st.session_state["wilt_subtab"] = "mission"
                    st.rerun()

            with st.container(border=True):
                st.markdown('<div class="cz-h2">진단 요약 및 드론 처방</div>', unsafe_allow_html=True)
                st.write(st.session_state["wilt_live_summary"] or preset["baselineSummary"])
                st.caption(st.session_state["wilt_live_action"] or preset["baselineAction"])

        with col_img:
            if uploaded is not None:
                uri = f"data:{uploaded.type or 'image/jpeg'};base64,{base64.b64encode(uploaded.getvalue()).decode('ascii')}"
            else:
                uri = img_to_data_uri(preset["imagePath"])
            svg_boxes = []
            lbl_divs = []
            for d in dets:
                y1, x1, y2, x2 = d["box_2d"]
                col = WILTING_STAGES[d["stageIndex"]]["color"]
                svg_boxes.append(f'<rect x="{x1}" y="{y1}" width="{max(4,x2-x1)}" height="{max(4,y2-y1)}" fill="none" stroke="{col}" stroke-width="4" />')
                if show_lbl:
                    top_pct = (y1 / 10.0 + 1.0) if y1 < 60 else max(0.8, y1 / 10.0 - 4.2)
                    sp_txt = f" | {d['recommendedSprayLiters']:.1f}L" if d["recommendedSprayLiters"] > 0 else ""
                    lbl_divs.append(
                        f'<div style="position:absolute;left:{min(82,max(0.5,x1/10.0)):.2f}%;top:{top_pct:.2f}%;background:{col};color:#fff;font-size:11px;font-weight:600;padding:2px 6px;border-radius:2px;white-space:nowrap;">'
                        f'#W-{d["trackId"]} {html.escape(d["labelKo"])} {int(d["confidence"]*100)}%{sp_txt}</div>'
                    )
            if uri:
                st.markdown(
                    f'''
                    <div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
                      <div style="padding:10px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;color:#0F172A;">
                        {html.escape(preset["nameKo"])} — 수분스트레스 4단계 탐지
                        <span style="float:right;font-weight:400;font-size:11px;color:#64748B;">{html.escape(preset["cameraMeta"])}</span>
                      </div>
                      <div style="position:relative;aspect-ratio:4/3;width:100%;background:#F1F5F9;">
                        <img src="{uri}" style="width:100%;height:100%;object-fit:cover;display:block;" />
                        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">{"".join(svg_boxes)}</svg>
                        {"".join(lbl_divs)}
                      </div>
                    </div>
                    ''',
                    unsafe_allow_html=True,
                )
            rows_html = "".join(
                f'<tr><td class="cz-mono" style="font-weight:600;">#W-{d["trackId"]}</td>'
                f'<td style="font-weight:600;color:{WILTING_STAGES[d["stageIndex"]]["color"]};">{html.escape(d["labelKo"])}</td>'
                f'<td class="num">{d["confidence"]*100:.1f}%</td>'
                f'<td class="num">{d["wiltingScore"]:.2f}</td>'
                f'<td class="num">{d["leafDroopDeg"]}°</td>'
                f'<td class="num">+{d["canopyTempDeltaC"]:.1f}°C</td>'
                f'<td class="num" style="color:#0369A1;font-weight:600;">{d["recommendedSprayLiters"]:.2f} L</td>'
                f'<td>{html.escape(d["sprayAction"])}</td></tr>'
                for d in dets
            )
            st.markdown(
                f'''
                <div class="cz-table-wrap" style="margin-top:12px;">
                  <table class="cz-table">
                    <thead><tr><th>ID</th><th>단계</th><th class="num">신뢰도</th><th class="num">CWSI</th><th class="num">엽처짐</th><th class="num">ΔT</th><th class="num">분사량</th><th>처방</th></tr></thead>
                    <tbody>{rows_html}</tbody>
                  </table>
                </div>
                ''',
                unsafe_allow_html=True,
            )
            st.download_button(
                "YOLO .txt 라벨 저장",
                data=format_wilting_yolo_txt(dets),
                file_name=f"{preset['key']}_wilting_labels.txt",
                mime="text/plain",
            )

    elif sub == "mission":
        mc1, mc2 = st.columns([8, 4], gap="medium")
        with mc2:
            with st.container(border=True):
                st.markdown('<div class="cz-h2">관수 드론 미션 설정</div>', unsafe_allow_html=True)
                dm = st.radio(
                    "기종 선택",
                    ["hydro_x16", "mist_g6"],
                    index=0 if st.session_state["wilt_drone_model"] == "hydro_x16" else 1,
                    format_func=lambda k: f"{SPRAY_DRONE_SPECS[k]['name']} ({SPRAY_DRONE_SPECS[k]['tankCapacityL']}L)",
                    key="wilt_dm_radio",
                )
                st.session_state["wilt_drone_model"] = dm
                dc = st.radio("투입 대수", [1, 2, 3], index=st.session_state["wilt_drone_cnt"] - 1, format_func=lambda n: f"{n}대", horizontal=True, key="wilt_dc_radio")
                st.session_state["wilt_drone_cnt"] = dc
                ms = st.radio("분사 개시 기준", [1, 2, 3], index=st.session_state["wilt_min_stage"] - 1, format_func=lambda v: {1: "초기 이상", 2: "중등 이상", 3: "심각만"}[v], horizontal=True, key="wilt_ms_radio")
                st.session_state["wilt_min_stage"] = ms
                ws = st.slider("현장 풍속 (m/s)", 0.0, 7.5, float(st.session_state["wilt_wind_ms"]), 0.1, key="wilt_ws_slider")
                st.session_state["wilt_wind_ms"] = ws
                sp = SPRAY_DRONE_SPECS[dm]
                if ws >= sp["maxWindMs"]:
                    st.warning(f"강풍 인터락 작동 중: {ws:.1f} m/s ≥ {sp['maxWindMs']} m/s (분사 밸브 자동 차단)")
                else:
                    st.info(f"탱크 {sp['tankCapacityL']}L · 최대 유량 {sp['maxFlowLpm']} L/min · 잔량 12% 미만 시 자동 보급소 복귀")
        with mc1:
            sp = SPRAY_DRONE_SPECS[st.session_state["wilt_drone_model"]]
            canvas_html = f'''
            <div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:10px;font-family:sans-serif;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
                <strong>{html.escape(preset["nameKo"])} 정밀 물 분사 드론 맵 (120×80 m · 클릭 시 시듦 유발)</strong>
                <span id="wstat" style="font-family:monospace;color:#0369A1;">준비 중...</span>
              </div>
              <canvas id="wc" style="width:100%;height:430px;display:block;border:1px solid #CBD5E1;border-radius:4px;cursor:crosshair;"></canvas>
            </div>
            <script>
            const env = {json.dumps(env)};
            const dc = {int(st.session_state["wilt_drone_cnt"])};
            const minStage = {int(st.session_state["wilt_min_stage"])};
            const wind = {float(st.session_state["wilt_wind_ms"])};
            const maxWind = {float(sp["maxWindMs"])};
            const tankCap = {float(sp["tankCapacityL"])};
            const flow = {float(sp["maxFlowLpm"])};
            const COLORS = ['#15803D','#CA8A04','#EA580C','#BE123C'];
            const zones = {json.dumps(IRRIGATION_ZONES)};
            const nodes = [];
            let seq = 1;
            zones.forEach((z, zi) => {{
              for (let r=0; r<3; r++) for (let c=0; c<4; c++) {{
                const rnd = Math.abs(Math.sin((seq*127.1+zi*31.7))*43758.54)%1;
                let cwsi = rnd < z.droughtBias*0.7 ? Math.min(0.94, 0.32 + z.droughtBias*0.6 + (rnd-0.2)*0.3) : 0.14 + rnd*0.18;
                if (z.id==='E' && r===1 && (c===1||c===2)) cwsi = 0.88;
                const st = cwsi>=0.76?3:cwsi>=0.51?2:cwsi>=0.26?1:0;
                const req = st===0?0:(env==='smart_greenhouse'?[0,0.35,0.85,1.45][st]:[0,0.8,2.0,3.6][st]);
                nodes.push({{id:z.id+'-'+seq, x:z.x0+6.5+c*9, y:z.y0+8+r*12, cwsi, st, req, sprayed:0}});
                seq++;
              }}
            }});
            const drones = Array.from({{length:dc}}, (_,i)=>({{id:'H-0'+(i+1), x:7+i*4, y:73, tank:tankCap, target:null, status:'IDLE', done:0, used:0}}));
            const cv = document.getElementById('wc');
            const stEl = document.getElementById('wstat');
            cv.addEventListener('click', e => {{
              const rc = cv.getBoundingClientRect();
              const wx = ((e.clientX-rc.left-18)/(rc.width-36))*120;
              const wy = ((e.clientY-rc.top-18)/(rc.height-36))*80;
              const hit = nodes.find(n => Math.hypot(n.x-wx, n.y-wy) < 5);
              if (hit) {{ hit.cwsi=0.9; hit.st=3; hit.req=env==='smart_greenhouse'?1.45:3.6; }}
            }});
            let last = performance.now();
            function loop(now) {{
              const dt = Math.min(0.05, (now-last)/1000)*2.2; last=now;
              const claimed = new Set(drones.map(d=>d.target).filter(Boolean));
              drones.forEach((d,i)=>{{
                if (d.status==='REFILL') {{ d.tank=Math.min(tankCap, d.tank+dt*tankCap*0.4); if (d.tank>=tankCap*0.99) d.status='IDLE'; return; }}
                if (d.tank<=tankCap*0.12 || d.status==='RTL') {{
                  d.target=null; d.status='RTL';
                  const dx=7+i*4-d.x, dy=73-d.y, ds=Math.hypot(dx,dy);
                  if (ds<1) d.status='REFILL'; else {{ d.x+=dx/ds*10*dt; d.y+=dy/ds*10*dt; }}
                  return;
                }}
                if (!d.target) {{
                  const cand = nodes.filter(n=>n.req>0.05 && n.st>=minStage && !claimed.has(n.id))
                    .sort((a,b)=>b.st-a.st || Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y));
                  if (cand.length) {{ d.target=cand[0].id; claimed.add(d.target); }}
                }}
                const t = nodes.find(n=>n.id===d.target);
                if (!t) {{ d.status='IDLE'; return; }}
                const dx=t.x-d.x, dy=t.y-d.y, ds=Math.hypot(dx,dy);
                if (ds>0.9) {{ d.status='MOVE'; d.x+=dx/ds*11*dt; d.y+=dy/ds*11*dt; }}
                else if (wind < maxWind) {{
                  d.status='SPRAY';
                  const amt = Math.min(t.req, d.tank, (flow/60)*16*dt);
                  t.req-=amt; d.tank-=amt; d.used+=amt;
                  if (t.req<=0.03) {{ t.req=0; t.cwsi=0.16; t.st=0; t.sprayed++; d.done++; d.target=null; d.status='IDLE'; }}
                }} else {{ d.status='HOLD'; }}
              }});
              const dpr = window.devicePixelRatio||1;
              const rc = cv.getBoundingClientRect();
              if (cv.width!==Math.round(rc.width*dpr)) {{ cv.width=Math.round(rc.width*dpr); cv.height=Math.round(rc.height*dpr); }}
              const ctx = cv.getContext('2d');
              ctx.save(); ctx.scale(dpr,dpr);
              const w=rc.width, h=rc.height, p=18, sx=(w-p*2)/120, sy=(h-p*2)/80;
              ctx.fillStyle='#F8FAFC'; ctx.fillRect(0,0,w,h);
              zones.forEach(z=>{{
                ctx.strokeStyle='#CBD5E1'; ctx.strokeRect(p+z.x0*sx, p+z.y0*sy, 40*sx, 40*sy);
                ctx.fillStyle='#475569'; ctx.font='600 10px sans-serif'; ctx.fillText(z.label, p+z.x0*sx+6, p+z.y0*sy+14);
              }});
              ctx.fillStyle='#E0F2FE'; ctx.fillRect(p+2*sx, p+69*sy, 16*sx, 8*sy);
              ctx.strokeStyle='#0284C7'; ctx.strokeRect(p+2*sx, p+69*sy, 16*sx, 8*sy);
              nodes.forEach(n=>{{
                const x=p+n.x*sx, y=p+n.y*sy;
                if (n.sprayed>0 && n.st===0) {{ ctx.beginPath(); ctx.arc(x,y,10,0,6.28); ctx.fillStyle='rgba(14,165,233,0.18)'; ctx.fill(); }}
                ctx.beginPath(); ctx.arc(x,y,6.5,0,6.28); ctx.fillStyle=COLORS[n.st]; ctx.fill();
                ctx.strokeStyle='#fff'; ctx.lineWidth=1.2; ctx.stroke();
              }});
              drones.forEach(d=>{{
                const x=p+d.x*sx, y=p+d.y*sy;
                if (d.status==='SPRAY') {{ ctx.beginPath(); ctx.arc(x,y,22,0,6.28); ctx.fillStyle='rgba(14,165,233,0.34)'; ctx.fill(); }}
                ctx.beginPath(); ctx.arc(x,y,6,0,6.28); ctx.fillStyle='#0369A1'; ctx.fill();
                ctx.strokeStyle='#fff'; ctx.stroke();
                ctx.fillStyle='#0F172A'; ctx.font='600 9px monospace'; ctx.fillText(d.id+' '+d.tank.toFixed(1)+'L', x-18, y-9);
              }});
              ctx.restore();
              const rem = nodes.filter(n=>n.req>0.05 && n.st>=minStage).length;
              const totU = drones.reduce((a,d)=>a+d.used,0);
              const totD = drones.reduce((a,d)=>a+d.done,0);
              stEl.textContent = `대기 ${{rem}}주 · 분사 ${{totU.toFixed(1)}}L · 회복 ${{totD}}주`;
              requestAnimationFrame(loop);
            }}
            requestAnimationFrame(loop);
            </script>
            '''
            components.html(canvas_html, height=490)

    else:
        hc1, hc2 = st.columns([7, 5], gap="medium")
        dm = st.session_state["wilt_drone_model"]
        sp = SPRAY_DRONE_SPECS[dm]
        with hc1:
            d_uri = img_to_data_uri(HYDRO_DRONE_IMAGE)
            if d_uri:
                st.markdown(f'<img src="{d_uri}" style="width:100%;border-radius:8px;border:1px solid #E2E8F0;" />', unsafe_allow_html=True)
        with hc2:
            with st.container(border=True):
                pick = st.radio("기체 사양 비교", ["hydro_x16", "mist_g6"], index=0 if dm == "hydro_x16" else 1, format_func=lambda k: SPRAY_DRONE_SPECS[k]["name"], horizontal=True, key="wilt_hw_pick")
                if pick != dm:
                    st.session_state["wilt_drone_model"] = pick
                    st.rerun()
                st.markdown(f"**{sp['subtitleKo']}**")
                st.caption(f"탱크 {sp['tankCapacityL']}L · 최대유량 {sp['maxFlowLpm']} L/min · 압력 {sp['pressureRangeBar']} · 노즐 {sp['nozzleCount']}ch ({sp['dropletMicron']}) · 체공 {sp['enduranceMin']}분 · 안전풍속 {sp['maxWindMs']} m/s")
                st.caption(f"센서: {sp['sensorsKo']}")
                st.caption(f"펌프 제어: {sp['pumpControlKo']}")

        with st.container(border=True):
            st.markdown('<div class="cz-h2">정밀 관수 절수 · 출격 횟수 계산기</div>', unsafe_allow_html=True)
            cc1, cc2, cc3 = st.columns(3)
            with cc1:
                nt = st.slider("전체 나무/베드 수", 40, 1000, 240, 20, key="wc_nt")
            with cc2:
                wr = st.slider("시듦 발생률 (%)", 5, 80, 28, 1, key="wc_wr")
            with cc3:
                al = st.slider("개체당 평균 분사량 (L)", 0.3, 4.0, 1.8, 0.1, key="wc_al")
            aff = max(1, round(nt * wr / 100.0))
            prec_l = aff * al
            blk_l = nt * al
            sorties = max(1, int(-(-prec_l // (sp["tankCapacityL"] * 0.88))))
            k1, k2, k3, k4 = st.columns(4)
            k1.metric("전면 살수량", f"{blk_l:.1f} L")
            k2.metric("YOLO 정밀 분사량", f"{prec_l:.1f} L")
            k3.metric("절수율", f"{100 - wr}% ({blk_l - prec_l:.1f} L 절감)")
            k4.metric("필요 출격 횟수", f"{sorties}회")

        bom_rows = "".join(
            f'<tr><td style="font-weight:600;">{b["subsystem"]}</td><td class="cz-mono">{b["model"]}</td>'
            f'<td>{b["spec"]}</td><td class="num">{b["weightG"]:,} g</td><td class="num">${b["unitUsd"]:,}</td></tr>'
            for b in sp["bom"]
        )
        st.markdown(
            f'''
            <div class="cz-table-wrap" style="margin:12px 0;">
              <div class="cz-card-head"><div class="cz-h2">{sp["name"]} 하드웨어 BOM</div></div>
              <table class="cz-table">
                <thead><tr><th>서브시스템</th><th>추천 모델</th><th>사양</th><th class="num">중량</th><th class="num">단가</th></tr></thead>
                <tbody>{bom_rows}</tbody>
              </table>
            </div>
            ''',
            unsafe_allow_html=True,
        )
        cd1, cd2 = st.columns(2)
        with cd1:
            st.download_button("wilting_spray_node.py 저장", data=ROS2_WILTING_SPRAY_NODE_PY, file_name="wilting_spray_node.py", mime="text/x-python")
            st.code(ROS2_WILTING_SPRAY_NODE_PY, language="python")
        with cd2:
            wy = generate_wilting_data_yaml("per_crop_16cls")
            st.download_button("wilting_irrigation.yaml 저장", data=wy, file_name="wilting_irrigation.yaml", mime="text/yaml")
            st.code(wy, language="yaml")


# ---------------------------------------------------------------------------
# 9. View Router & Minimal Footer
# ---------------------------------------------------------------------------
tab = st.session_state["active_tab"]
if tab == "swarm":
    render_swarm_tab()
elif tab == "vision":
    render_vision_tab()
elif tab == "irrigation":
    render_irrigation_tab()
elif tab == "ros2":
    render_ros2_tab()
elif tab == "tensorrt":
    render_tensorrt_tab()
elif tab == "sitl":
    render_sitl_tab()

st.markdown(
    '''
    <div class="cz-footer">
      <span>CRAZY YOLO 과수원 성숙도 분류 및 PX4·ROS2 드론 통합 워크벤치 · Google Colab + Streamlit + Cloudflare Tunnel</span>
      <span class="cz-mono">Port 8501 · PX4 / ROS2 Humble·Jazzy</span>
    </div>
    ''',
    unsafe_allow_html=True,
)
