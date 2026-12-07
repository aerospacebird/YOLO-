import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  Send,
  Upload,
  Wind,
} from 'lucide-react';
import {
  HYDRO_DRONE_IMAGE_URL,
  IRRIGATION_ZONES,
  NOZZLE_MODES,
  ROS2_WILTING_SPRAY_NODE_PY,
  SPRAY_DRONE_SPECS,
  WILTING_PRESETS,
  WILTING_PRESET_LIST,
  WILTING_STAGES,
  cwsiToStage,
  formatWiltingDetectionsToYoloTxt,
  generateIrrigationField,
  generateWiltingDataYaml,
  requiredLitersForCwsi,
} from '../data/irrigationSchemas';
import { MODEL_VARIANTS } from '../data/tensorrtBenchmarks';
import { downloadTextFile } from '../utils/exportBundle';
import type {
  IrrigationTreeNode,
  NozzleModeKey,
  SprayDroneModelKey,
  SprayDroneUnit,
  SprayLogEntry,
  WiltingDetection,
  WiltingPresetKey,
  Yolo26WeightKey,
} from '../types/crazyYolo';

interface IrrigationDroneViewProps {
  onNotify: (msg: string) => void;
}

type SubViewKey = 'detect' | 'mission' | 'hardware';
type ClickToolMode = 'priority' | 'drought';

const YOLO26_KEYS: Yolo26WeightKey[] = ['yolo26n', 'yolo26s', 'yolo26m'];
const DRONE_COLORS = ['#0369A1', '#0F766E', '#4338CA'];
const WORLD_W = 120;
const WORLD_H = 80;
const REFILL_X = 7;
const REFILL_Y = 73;

function computeIoU(
  a: [number, number, number, number],
  b: [number, number, number, number]
): number {
  const [ay1, ax1, ay2, ax2] = a;
  const [by1, bx1, by2, bx2] = b;
  const iw = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const ih = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  const inter = iw * ih;
  const areaA = Math.max(1, (ax2 - ax1) * (ay2 - ay1));
  const areaB = Math.max(1, (bx2 - bx1) * (by2 - by1));
  return inter / (areaA + areaB - inter);
}

function applyNms(dets: WiltingDetection[], iouThreshold: number): WiltingDetection[] {
  const sorted = [...dets].sort((a, b) => b.confidence - a.confidence);
  const kept: WiltingDetection[] = [];
  for (const cand of sorted) {
    if (!kept.some((k) => computeIoU(k.box_2d, cand.box_2d) > iouThreshold)) {
      kept.push(cand);
    }
  }
  return kept;
}

function createInitialDrones(
  modelKey: SprayDroneModelKey,
  count: number
): SprayDroneUnit[] {
  const spec = SPRAY_DRONE_SPECS[modelKey];
  const prefix = modelKey === 'hydro_x16' ? 'HYDRO' : 'MIST';
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-0${i + 1}`,
    x: REFILL_X + i * 3.8,
    y: REFILL_Y - (i % 2) * 2.2,
    alt: spec.sprayAltM,
    headingRad: -Math.PI / 2,
    tankL: spec.tankCapacityL,
    tankCapacityL: spec.tankCapacityL,
    batteryPct: 100 - i * 2,
    status: 'IDLE',
    targetNodeId: null,
    totalSprayedL: 0,
    treesTreated: 0,
    refillTrips: 0,
    color: DRONE_COLORS[i % DRONE_COLORS.length],
    currentFlowLpm: 0,
  }));
}

function formatNowTime(): string {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export const IrrigationDroneView: React.FC<IrrigationDroneViewProps> = ({ onNotify }) => {
  const [subView, setSubView] = useState<SubViewKey>('detect');

  // --- Shared scenario preset ---
  const [presetKey, setPresetKey] = useState<WiltingPresetKey>('apple_tree');
  const preset = WILTING_PRESETS[presetKey];

  // --- Sub-view 1: Wilting YOLO Detection State ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [yoloWeight, setYoloWeight] = useState<Yolo26WeightKey>('yolo26s');
  const [nmsFree, setNmsFree] = useState<boolean>(true);
  const [confThreshold, setConfThreshold] = useState<number>(0.45);
  const [iouThreshold, setIouThreshold] = useState<number>(0.55);
  const [stageFilter, setStageFilter] = useState<number | 'all'>('all');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showSprayBadge, setShowSprayBadge] = useState<boolean>(true);
  const [hoveredDetId, setHoveredDetId] = useState<string | null>(null);
  const [imgError, setImgError] = useState<boolean>(false);
  const [droneImgError, setDroneImgError] = useState<boolean>(false);
  const [showYoloTxt, setShowYoloTxt] = useState<boolean>(false);

  const [uploadedImage, setUploadedImage] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [sourceMode, setSourceMode] = useState<'baseline' | 'live'>('baseline');
  const [liveDetections, setLiveDetections] = useState<WiltingDetection[] | null>(null);
  const [liveSummary, setLiveSummary] = useState<string | null>(null);
  const [liveAction, setLiveAction] = useState<string | null>(null);
  const [liveLatencyMs, setLiveLatencyMs] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // --- Sub-view 2: Interactive Spray Drone Mission State ---
  const [droneModel, setDroneModel] = useState<SprayDroneModelKey>('hydro_x16');
  const [droneCount, setDroneCount] = useState<number>(2);
  const [minSprayStage, setMinSprayStage] = useState<1 | 2 | 3>(1);
  const [nozzleMode, setNozzleMode] = useState<NozzleModeKey>('standard_cone');
  const [windSpeedMs, setWindSpeedMs] = useState<number>(1.8);
  const [simSpeed, setSimSpeed] = useState<1 | 2 | 4>(2);
  const [isSimRunning, setIsSimRunning] = useState<boolean>(false);
  const [clickTool, setClickTool] = useState<ClickToolMode>('priority');
  const [hoveredNode, setHoveredNode] = useState<IrrigationTreeNode | null>(null);
  const [dispatchedBanner, setDispatchedBanner] = useState<string | null>(null);

  const [nodesUi, setNodesUi] = useState<IrrigationTreeNode[]>(() =>
    generateIrrigationField('apple_tree')
  );
  const [dronesUi, setDronesUi] = useState<SprayDroneUnit[]>(() =>
    createInitialDrones('hydro_x16', 2)
  );
  const [sprayLogs, setSprayLogs] = useState<SprayLogEntry[]>([]);

  const nodesRef = useRef<IrrigationTreeNode[]>(nodesUi);
  const dronesRef = useRef<SprayDroneUnit[]>(dronesUi);
  const particlesRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number }>
  >([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  // --- Sub-view 3: Hardware & Calculator & Code State ---
  const [calcTreeCount, setCalcTreeCount] = useState<number>(240);
  const [calcWiltRatioPct, setCalcWiltRatioPct] = useState<number>(28);
  const [calcAvgLiters, setCalcAvgLiters] = useState<number>(1.8);
  const [yamlMode, setYamlMode] = useState<'unified_4cls' | 'per_crop_16cls'>('per_crop_16cls');
  const [codeTab, setCodeTab] = useState<'ros2' | 'yaml'>('ros2');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const droneSpec = SPRAY_DRONE_SPECS[droneModel];
  const activeWeightFile = MODEL_VARIANTS[yoloWeight].weightFile ?? `${yoloWeight}.pt`;
  const windBlocked = windSpeedMs >= droneSpec.maxWindMs;

  const resetMissionField = useCallback(
    (targetPreset: WiltingPresetKey, targetModel: SprayDroneModelKey, targetCount: number) => {
      const freshNodes = generateIrrigationField(targetPreset);
      const freshDrones = createInitialDrones(targetModel, targetCount);
      nodesRef.current = freshNodes;
      dronesRef.current = freshDrones;
      particlesRef.current = [];
      setNodesUi(freshNodes);
      setDronesUi(freshDrones);
      setSprayLogs([]);
      setIsSimRunning(false);
      setDispatchedBanner(null);
    },
    []
  );

  const handleSelectPreset = (key: WiltingPresetKey) => {
    const nextPreset = WILTING_PRESETS[key];
    setPresetKey(key);
    setUploadedImage(null);
    setLiveDetections(null);
    setLiveSummary(null);
    setLiveAction(null);
    setLiveLatencyMs(null);
    setSourceMode('baseline');
    setStageFilter('all');
    setErrorMsg(null);
    setImgError(false);

    setDroneModel(nextPreset.defaultDroneModel);
    setNozzleMode(nextPreset.environment === 'smart_greenhouse' ? 'fine_mist' : 'standard_cone');
    setWindSpeedMs(nextPreset.environment === 'smart_greenhouse' ? 0.3 : 1.8);
    setCalcAvgLiters(nextPreset.environment === 'smart_greenhouse' ? 0.75 : 1.8);
    resetMissionField(key, nextPreset.defaultDroneModel, droneCount);
  };

  const handleChangeDroneModel = (nextModel: SprayDroneModelKey) => {
    setDroneModel(nextModel);
    const freshDrones = createInitialDrones(nextModel, droneCount);
    dronesRef.current = freshDrones;
    setDronesUi(freshDrones);
    setIsSimRunning(false);
  };

  const handleChangeDroneCount = (cnt: number) => {
    setDroneCount(cnt);
    const freshDrones = createInitialDrones(droneModel, cnt);
    dronesRef.current = freshDrones;
    setDronesUi(freshDrones);
  };

  const runLiveWiltingAnalysis = async (customUpload?: { dataUrl: string; mimeType: string }) => {
    const targetUpload = customUpload ?? uploadedImage;
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const body = targetUpload
        ? {
            imageBase64: targetUpload.dataUrl,
            mimeType: targetUpload.mimeType,
            presetKey,
            confThreshold,
            modelWeight: activeWeightFile,
            nmsFree,
          }
        : {
            presetKey,
            confThreshold,
            modelWeight: activeWeightFile,
            nmsFree,
          };

      const res = await fetch('/api/analyze-wilting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '시듦·수분스트레스 비전 분석에 실패했습니다.');
      }

      setLiveDetections(data.detections ?? []);
      setLiveSummary(data.summary ?? '');
      setLiveAction(data.recommendedSprayAction ?? '');
      setLiveLatencyMs(data.latencyMs ?? null);
      setSourceMode('live');
      const needSpray = (data.detections ?? []).filter(
        (d: WiltingDetection) => d.stageIndex >= 1
      ).length;
      onNotify(
        `시듦 탐지 완료 (${activeWeightFile}): 총 ${(data.detections ?? []).length}개체 중 관수 필요 ${needSpray}개체 식별`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '추론 요청 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('JPG, PNG, WEBP 형식의 이미지만 업로드할 수 있습니다.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('이미지 크기는 12MB 이하로 선택해주세요.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setUploadedImage({ dataUrl, mimeType: file.type, name: file.name });
      setLiveDetections([]);
      setLiveSummary(null);
      setLiveAction(null);
      setSourceMode('live');
      setErrorMsg(null);
      setImgError(false);
      void runLiveWiltingAnalysis({ dataUrl, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const rawDetections = useMemo(() => {
    if (sourceMode === 'live' && liveDetections !== null) {
      return liveDetections;
    }
    return uploadedImage ? [] : preset.baselineDetections;
  }, [sourceMode, liveDetections, uploadedImage, preset.baselineDetections]);

  const baseDetections = useMemo(() => {
    const byConf = rawDetections.filter((d) => d.confidence >= confThreshold);
    return nmsFree ? byConf : applyNms(byConf, iouThreshold);
  }, [rawDetections, confThreshold, iouThreshold, nmsFree]);

  const filteredDetections = useMemo(() => {
    if (stageFilter === 'all') return baseDetections;
    return baseDetections.filter((d) => d.stageIndex === stageFilter);
  }, [baseDetections, stageFilter]);

  const stageCounts = useMemo(() => {
    const counts = [0, 0, 0, 0];
    baseDetections.forEach((d) => {
      counts[Math.max(0, Math.min(3, d.stageIndex))] += 1;
    });
    return counts;
  }, [baseDetections]);

  const totalRecommendedLiters = useMemo(
    () =>
      Number(
        baseDetections.reduce((acc, d) => acc + Math.max(0, d.recommendedSprayLiters), 0).toFixed(2)
      ),
    [baseDetections]
  );

  const sprayTargetCount = useMemo(
    () => baseDetections.filter((d) => d.stageIndex >= 1).length,
    [baseDetections]
  );

  // Dispatch detected wilted objects from Vision view directly into Mission Map
  const handleDispatchDetectedToMission = () => {
    const stressed = baseDetections.filter((d) => d.stageIndex >= 1);
    if (!stressed.length) {
      onNotify('분사가 필요한 시듦 개체가 탐지되지 않았습니다.');
      return;
    }

    const updated = nodesRef.current.map((n) => ({ ...n }));
    // Assign the detected objects to prominent E/F/C row nodes as urgent manual priority
    const slotIndices = [53, 54, 58, 34, 65, 50, 29, 62];
    stressed.slice(0, slotIndices.length).forEach((det, idx) => {
      const target = updated[slotIndices[idx]];
      if (!target) return;
      target.cwsi = Number(Math.max(det.wiltingScore, 0.34).toFixed(2));
      target.initialCwsi = Math.max(target.initialCwsi, target.cwsi);
      target.stageIndex = det.stageIndex;
      target.requiredLiters = Math.max(
        0.35,
        Number(det.recommendedSprayLiters.toFixed(2))
      );
      target.appliedLiters = 0;
      target.priorityManual = true;
      target.labelHint = `#W-${det.trackId}`;
      const maxMoist = preset.environment === 'smart_greenhouse' ? 66 : 42;
      const minMoist = preset.environment === 'smart_greenhouse' ? 22 : 11;
      target.soilMoisturePct = Number(
        (maxMoist - target.cwsi * (maxMoist - minMoist)).toFixed(1)
      );
    });

    nodesRef.current = updated;
    setNodesUi(updated);
    setMinSprayStage(1);
    setSubView('mission');
    setIsSimRunning(true);
    const totalL = stressed.reduce((a, d) => a + d.recommendedSprayLiters, 0).toFixed(2);
    setDispatchedBanner(
      `비전 탐지 연계: ${preset.nameKo} 시듦 개체 ${stressed.length}건(총 ${totalL} L)을 우선 관수 좌표로 등록하고 자동 분사를 시작했습니다.`
    );
    onNotify(`관수 드론 출격 시작: 시듦 ${stressed.length}개체 · 권장 분사량 ${totalL} L`);
  };

  // --- Mission Simulation Loop & Canvas Renderer ---
  useEffect(() => {
    if (subView !== 'mission') return;
    let rafId = 0;
    let lastTime = performance.now();

    const stepAndRender = (now: number) => {
      const rawDt = Math.min(0.06, (now - lastTime) / 1000);
      lastTime = now;
      const dt = isSimRunning ? rawDt * simSpeed : 0;

      const nodes = nodesRef.current;
      const drones = dronesRef.current;
      const particles = particlesRef.current;
      const spec = SPRAY_DRONE_SPECS[droneModel];
      const noz = NOZZLE_MODES[nozzleMode];
      const isWindSafe = windSpeedMs < spec.maxWindMs;
      const newLogs: SprayLogEntry[] = [];

      if (dt > 0) {
        // Track currently claimed targets to prevent two drones duplicating the same tree
        const claimed = new Set<string>();
        drones.forEach((d) => {
          if (d.targetNodeId && (d.status === 'EN_ROUTE' || d.status === 'SPRAYING')) {
            const target = nodes.find((n) => n.id === d.targetNodeId);
            if (target && target.stageIndex >= minSprayStage && target.requiredLiters > 0.05) {
              claimed.add(d.targetNodeId);
            } else {
              d.targetNodeId = null;
            }
          }
        });

        drones.forEach((d, di) => {
          d.currentFlowLpm = 0;
          const homeX = REFILL_X + di * 3.8;
          const homeY = REFILL_Y - (di % 2) * 2.2;
          const lowTank = d.tankL <= d.tankCapacityL * 0.12;
          const lowBatt = d.batteryPct <= 18;

          if (d.status === 'REFILLING') {
            const fillRateLps = d.tankCapacityL / Math.max(4, spec.refillTimeSec * 0.14);
            d.tankL = Math.min(d.tankCapacityL, d.tankL + fillRateLps * dt);
            d.batteryPct = Math.min(100, d.batteryPct + 16 * dt);
            if (d.tankL >= d.tankCapacityL * 0.99 && d.batteryPct >= 95) {
              d.tankL = d.tankCapacityL;
              d.batteryPct = 100;
              d.status = 'IDLE';
            }
            return;
          }

          if (lowTank || lowBatt || d.status === 'REFILL_RTL') {
            d.targetNodeId = null;
            d.status = 'REFILL_RTL';
            const dx = homeX - d.x;
            const dy = homeY - d.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1.1) {
              d.x = homeX;
              d.y = homeY;
              d.status = 'REFILLING';
              d.refillTrips += 1;
              newLogs.push({
                id: `${now}-${d.id}-refill`,
                timeStr: formatNowTime(),
                droneId: d.id,
                nodeId: '보급소',
                zoneId: 'D',
                eventKo: '자동 급수·배터리 보충 시작',
                liters: 0,
                cwsiBefore: 0,
                cwsiAfter: 0,
              });
            } else {
              const step = Math.min(dist, spec.cruiseSpeedMs * 1.9 * dt);
              d.x += (dx / dist) * step;
              d.y += (dy / dist) * step;
              d.headingRad = Math.atan2(dy, dx);
              d.batteryPct = Math.max(10, d.batteryPct - 0.14 * dt);
            }
            return;
          }

          // Pick target if unassigned (manual priority first, then highest stage, then nearest)
          if (!d.targetNodeId) {
            const candidates = nodes.filter(
              (n) =>
                !claimed.has(n.id) &&
                n.requiredLiters > 0.05 &&
                (n.priorityManual || n.stageIndex >= minSprayStage)
            );
            if (candidates.length > 0) {
              candidates.sort((a, b) => {
                if (a.priorityManual !== b.priorityManual) return a.priorityManual ? -1 : 1;
                if (b.stageIndex !== a.stageIndex) return b.stageIndex - a.stageIndex;
                const da = Math.hypot(a.x - d.x, a.y - d.y);
                const db = Math.hypot(b.x - d.x, b.y - d.y);
                return da - db;
              });
              d.targetNodeId = candidates[0].id;
              claimed.add(candidates[0].id);
              d.status = 'EN_ROUTE';
            } else {
              // Return home gracefully when all targets are treated
              const dx = homeX - d.x;
              const dy = homeY - d.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 1.2) {
                const step = Math.min(dist, spec.cruiseSpeedMs * 1.6 * dt);
                d.x += (dx / dist) * step;
                d.y += (dy / dist) * step;
                d.headingRad = Math.atan2(dy, dx);
                d.status = 'EN_ROUTE';
              } else {
                d.status = 'IDLE';
              }
              return;
            }
          }

          const target = nodes.find((n) => n.id === d.targetNodeId);
          if (!target) {
            d.targetNodeId = null;
            d.status = 'IDLE';
            return;
          }

          const dx = target.x - d.x;
          const dy = target.y - d.y;
          const dist = Math.hypot(dx, dy);

          if (dist > 0.9) {
            d.status = 'EN_ROUTE';
            const step = Math.min(dist, spec.cruiseSpeedMs * 2.1 * dt);
            d.x += (dx / dist) * step;
            d.y += (dy / dist) * step;
            d.headingRad = Math.atan2(dy, dx);
            d.batteryPct = Math.max(12, d.batteryPct - 0.18 * dt);
          } else {
            d.x = target.x;
            d.y = target.y;
            if (!isWindSafe) {
              // Hover hold during wind safety interlock
              d.status = 'IDLE';
              d.currentFlowLpm = 0;
              return;
            }
            d.status = 'SPRAYING';
            // Accelerated visual flow so user clearly watches spraying & recovery in real time
            const flowLpm = spec.maxFlowLpm * noz.flowMultiplier;
            d.currentFlowLpm = Number(flowLpm.toFixed(2));
            const visualSprayL = Math.min(
              target.requiredLiters,
              d.tankL,
              (flowLpm / 60) * 14 * dt
            );

            const prevCwsi = target.cwsi;
            d.tankL = Math.max(0, d.tankL - visualSprayL);
            d.totalSprayedL += visualSprayL;
            d.batteryPct = Math.max(12, d.batteryPct - 0.24 * dt);

            target.appliedLiters += visualSprayL;
            target.requiredLiters = Math.max(0, target.requiredLiters - visualSprayL);

            const recovery =
              (visualSprayL / Math.max(0.35, target.appliedLiters + target.requiredLiters)) *
              (prevCwsi - 0.16) *
              noz.recoveryBonus *
              1.65;
            target.cwsi = Number(Math.max(0.14, target.cwsi - recovery).toFixed(3));
            target.stageIndex = cwsiToStage(target.cwsi);
            const maxMoist = preset.environment === 'smart_greenhouse' ? 66 : 42;
            const minMoist = preset.environment === 'smart_greenhouse' ? 22 : 11;
            target.soilMoisturePct = Number(
              (maxMoist - target.cwsi * (maxMoist - minMoist)).toFixed(1)
            );

            // Spawn animated water mist particles with subtle wind drift
            const driftX = windSpeedMs * 0.45 * noz.driftFactor;
            for (let p = 0; p < 3; p += 1) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.4 + Math.random() * 2.8;
              particles.push({
                x: d.x + (Math.random() - 0.5) * 1.4,
                y: d.y + (Math.random() - 0.5) * 1.4,
                vx: Math.cos(ang) * spd + driftX,
                vy: Math.sin(ang) * spd + 0.35,
                life: 0,
                maxLife: 0.42 + Math.random() * 0.28,
              });
            }

            if (target.requiredLiters <= 0.03) {
              target.requiredLiters = 0;
              target.cwsi = Number(Math.min(0.21, Math.max(0.13, target.cwsi)).toFixed(2));
              target.stageIndex = 0;
              target.soilMoisturePct = preset.environment === 'smart_greenhouse' ? 61.5 : 37.8;
              target.sprayedCount += 1;
              target.priorityManual = false;
              d.treesTreated += 1;
              newLogs.push({
                id: `${now}-${d.id}-${target.id}`,
                timeStr: formatNowTime(),
                droneId: d.id,
                nodeId: target.labelHint ? `${target.id} (${target.labelHint})` : target.id,
                zoneId: target.zoneId,
                eventKo: '정밀 물 분사 완료 · 정상 회복',
                liters: Number(target.appliedLiters.toFixed(2)),
                cwsiBefore: Number(target.initialCwsi.toFixed(2)),
                cwsiAfter: target.cwsi,
              });
              d.targetNodeId = null;
              d.status = 'IDLE';
            }
          }
        });
      }

      // Update water mist particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.life += rawDt;
        pt.x += pt.vx * rawDt;
        pt.y += pt.vy * rawDt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
        }
      }

      // --- Render Canvas ---
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(320, Math.round(rect.width * dpr));
        const h = Math.max(220, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const cw = rect.width;
          const ch = rect.height;
          const pad = 22;
          const sx = (cw - pad * 2) / WORLD_W;
          const sy = (ch - pad * 2) / WORLD_H;
          const toX = (wx: number) => pad + wx * sx;
          const toY = (wy: number) => pad + wy * sy;

          // Clean light neutral field canvas
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(0, 0, cw, ch);

          // Draw 6 zones with subtle drought tint
          IRRIGATION_ZONES.forEach((z) => {
            const zNodes = nodes.filter((n) => n.zoneId === z.id);
            const avgCwsi =
              zNodes.reduce((acc, n) => acc + n.cwsi, 0) / Math.max(1, zNodes.length);
            const rx = toX(z.x0);
            const ry = toY(z.y0);
            const rw = (z.x1 - z.x0) * sx;
            const rh = (z.y1 - z.y0) * sy;

            if (avgCwsi >= 0.55) ctx.fillStyle = 'rgba(234, 88, 12, 0.08)';
            else if (avgCwsi >= 0.36) ctx.fillStyle = 'rgba(202, 138, 4, 0.07)';
            else ctx.fillStyle = 'rgba(21, 128, 61, 0.05)';
            ctx.fillRect(rx, ry, rw, rh);

            ctx.strokeStyle = '#CBD5E1';
            ctx.lineWidth = 1;
            ctx.strokeRect(rx, ry, rw, rh);

            // Subtle cultivation row lines
            ctx.strokeStyle =
              preset.environment === 'smart_greenhouse'
                ? 'rgba(148, 163, 184, 0.35)'
                : 'rgba(148, 163, 184, 0.22)';
            ctx.lineWidth = 1;
            [8, 20, 32].forEach((ryOff) => {
              ctx.beginPath();
              ctx.moveTo(toX(z.x0 + 3.5), toY(z.y0 + ryOff));
              ctx.lineTo(toX(z.x1 - 3.5), toY(z.y0 + ryOff));
              ctx.stroke();
            });

            // Zone label
            const stressedInZone = zNodes.filter((n) => n.stageIndex >= minSprayStage).length;
            ctx.fillStyle = '#334155';
            ctx.font = '600 11px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
            ctx.fillText(z.label, rx + 8, ry + 16);
            ctx.fillStyle = stressedInZone > 0 ? '#C2410C' : '#15803D';
            ctx.font = '500 10px "IBM Plex Mono", monospace';
            ctx.fillText(
              `CWSI ${avgCwsi.toFixed(2)} · 대기 ${stressedInZone}`,
              rx + 8,
              ry + 29
            );
          });

          // Water Refill & Battery Station (bottom-left)
          const stX = toX(REFILL_X + 3.5);
          const stY = toY(REFILL_Y - 0.8);
          ctx.fillStyle = '#E0F2FE';
          ctx.strokeStyle = '#0284C7';
          ctx.lineWidth = 1.5;
          ctx.fillRect(stX - 38, stY - 14, 76, 28);
          ctx.strokeRect(stX - 38, stY - 14, 76, 28);
          ctx.fillStyle = '#0369A1';
          ctx.font = '600 10px "Noto Sans KR", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('급수 보급소', stX, stY + 4);
          ctx.textAlign = 'left';

          // Draw trees / hydroponic beds
          nodes.forEach((n) => {
            const px = toX(n.x);
            const py = toY(n.y);
            const st = WILTING_STAGES[n.stageIndex];
            const isTarget = n.requiredLiters > 0.05 && (n.priorityManual || n.stageIndex >= minSprayStage);
            const r = Math.max(5.5, Math.min(9.5, sx * 1.15));

            // Halo for recently watered healthy trees
            if (n.sprayedCount > 0 && n.stageIndex === 0) {
              ctx.beginPath();
              ctx.arc(px, py, r + 3.5, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
              ctx.fill();
            }

            // Priority ring for vision-dispatched or clicked trees
            if (n.priorityManual) {
              ctx.beginPath();
              ctx.arc(px, py, r + 4.5, 0, Math.PI * 2);
              ctx.strokeStyle = '#0284C7';
              ctx.lineWidth = 1.8;
              ctx.setLineDash([3, 2]);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            if (preset.environment === 'smart_greenhouse') {
              ctx.fillStyle = st.color;
              ctx.globalAlpha = isTarget ? 0.96 : 0.72;
              ctx.fillRect(px - r * 1.15, py - r * 0.75, r * 2.3, r * 1.5);
              ctx.globalAlpha = 1;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 1;
              ctx.strokeRect(px - r * 1.15, py - r * 0.75, r * 2.3, r * 1.5);
            } else {
              ctx.beginPath();
              ctx.arc(px, py, r, 0, Math.PI * 2);
              ctx.fillStyle = st.color;
              ctx.globalAlpha = isTarget ? 0.96 : 0.72;
              ctx.fill();
              ctx.globalAlpha = 1;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }

            if (n.labelHint && n.stageIndex >= 1) {
              ctx.fillStyle = '#0F172A';
              ctx.font = '600 9px "IBM Plex Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(n.labelHint, px, py - r - 5);
              ctx.textAlign = 'left';
            }
          });

          // Draw drone flight paths
          drones.forEach((d, di) => {
            if (d.status === 'EN_ROUTE' && d.targetNodeId) {
              const t = nodes.find((n) => n.id === d.targetNodeId);
              if (t) {
                ctx.beginPath();
                ctx.moveTo(toX(d.x), toY(d.y));
                ctx.lineTo(toX(t.x), toY(t.y));
                ctx.strokeStyle = d.color;
                ctx.lineWidth = 1.5;
                ctx.setLineDash([5, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            } else if (d.status === 'REFILL_RTL') {
              ctx.beginPath();
              ctx.moveTo(toX(d.x), toY(d.y));
              ctx.lineTo(toX(REFILL_X + di * 3.8), toY(REFILL_Y - (di % 2) * 2.2));
              ctx.strokeStyle = '#0284C7';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([3, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          });

          // Draw animated water mist cones and droplets
          drones.forEach((d) => {
            if (d.status === 'SPRAYING') {
              const dx = toX(d.x);
              const dy = toY(d.y);
              const sprayRad = (spec.sprayWidthM * sx) * 0.95;
              const grad = ctx.createRadialGradient(dx, dy, 2, dx, dy, sprayRad);
              grad.addColorStop(0, 'rgba(14, 165, 233, 0.45)');
              grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.22)');
              grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
              ctx.beginPath();
              ctx.arc(dx, dy, sprayRad, 0, Math.PI * 2);
              ctx.fillStyle = grad;
              ctx.fill();

              ctx.beginPath();
              ctx.arc(dx, dy, sprayRad * 0.72, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(2, 132, 199, 0.55)';
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          });

          particles.forEach((pt) => {
            const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
            ctx.beginPath();
            ctx.arc(toX(pt.x), toY(pt.y), 2.0, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(2, 132, 199, ${(alpha * 0.75).toFixed(2)})`;
            ctx.fill();
          });

          // Draw spray drones
          drones.forEach((d) => {
            const px = toX(d.x);
            const py = toY(d.y);
            const arm = droneModel === 'hydro_x16' ? 11 : 8.5;

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(d.headingRad);

            // Rotor arms (6 for X16 hexacopter, 4 for G6 quad)
            const arms = droneModel === 'hydro_x16' ? 6 : 4;
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 2;
            for (let a = 0; a < arms; a += 1) {
              const th = (a * Math.PI * 2) / arms + Math.PI / arms;
              const rx = Math.cos(th) * arm;
              const ry = Math.sin(th) * arm;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(rx, ry);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
              ctx.fillStyle = d.status === 'SPRAYING' ? '#0284C7' : '#FFFFFF';
              ctx.fill();
              ctx.strokeStyle = d.color;
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }

            // Center tank body
            ctx.beginPath();
            ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
            ctx.fillStyle = d.color;
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();

            // Drone mini label & tank gauge bar
            const tankPct = Math.max(0, Math.min(1, d.tankL / d.tankCapacityL));
            const bw = 34;
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.fillRect(px - bw / 2, py + arm + 3, bw, 4.5);
            ctx.fillStyle = tankPct <= 0.2 ? '#DC2626' : '#0284C7';
            ctx.fillRect(px - bw / 2, py + arm + 3, bw * tankPct, 4.5);
            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(px - bw / 2, py + arm + 3, bw, 4.5);

            ctx.fillStyle = '#0F172A';
            ctx.font = '600 9.5px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            const stText =
              d.status === 'SPRAYING'
                ? '분사중'
                : d.status === 'REFILL_RTL'
                  ? '급수복귀'
                  : d.status === 'REFILLING'
                    ? '보충중'
                    : d.status === 'EN_ROUTE'
                      ? '이동'
                      : '대기';
            ctx.fillText(`${d.id} ${stText}`, px, py - arm - 4);
            ctx.textAlign = 'left';
          });

          // Wind direction vector indicator (top-right inside canvas)
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.strokeStyle = isWindSafe ? '#CBD5E1' : '#DC2626';
          ctx.lineWidth = 1;
          ctx.fillRect(cw - 148, 8, 140, 22);
          ctx.strokeRect(cw - 148, 8, 140, 22);
          ctx.fillStyle = isWindSafe ? '#334155' : '#B91C1C';
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.fillText(
            `풍속 ${windSpeedMs.toFixed(1)} m/s ${isWindSafe ? '→ 정상' : '· 분사중지'}`,
            cw - 140,
            23
          );

          ctx.restore();
        }
      }

      if (newLogs.length > 0) {
        setSprayLogs((prev) => [...newLogs.reverse(), ...prev].slice(0, 14));
      }

      if (now - lastUiSyncRef.current > 180) {
        lastUiSyncRef.current = now;
        setNodesUi(nodes.map((n) => ({ ...n })));
        setDronesUi(drones.map((d) => ({ ...d })));
      }

      rafId = requestAnimationFrame(stepAndRender);
    };

    rafId = requestAnimationFrame(stepAndRender);
    return () => cancelAnimationFrame(rafId);
  }, [
    subView,
    isSimRunning,
    simSpeed,
    droneModel,
    nozzleMode,
    windSpeedMs,
    minSprayStage,
    preset.environment,
  ]);

  const findNearestNode = (ev: React.MouseEvent<HTMLCanvasElement>): IrrigationTreeNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const pad = 22;
    const wx = ((ev.clientX - rect.left - pad) / (rect.width - pad * 2)) * WORLD_W;
    const wy = ((ev.clientY - rect.top - pad) / (rect.height - pad * 2)) * WORLD_H;
    let best: IrrigationTreeNode | null = null;
    let bestDist = 5.2;
    for (const n of nodesRef.current) {
      const dist = Math.hypot(n.x - wx, n.y - wy);
      if (dist < bestDist) {
        bestDist = dist;
        best = n;
      }
    }
    return best;
  };

  const handleCanvasClick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findNearestNode(ev);
    if (!hit) return;
    const updated = nodesRef.current.map((n) => {
      if (n.id !== hit.id) return n;
      if (clickTool === 'drought') {
        const nextCwsi = 0.88;
        return {
          ...n,
          cwsi: nextCwsi,
          initialCwsi: nextCwsi,
          stageIndex: 3 as const,
          soilMoisturePct: preset.environment === 'smart_greenhouse' ? 24.0 : 12.5,
          requiredLiters: requiredLitersForCwsi(nextCwsi, preset.environment),
          appliedLiters: 0,
          priorityManual: true,
        };
      }
      // Priority immediate spray designation
      const minCwsi = Math.max(n.cwsi, 0.58);
      const nextStage = cwsiToStage(minCwsi);
      return {
        ...n,
        cwsi: minCwsi,
        initialCwsi: Math.max(n.initialCwsi, minCwsi),
        stageIndex: nextStage,
        requiredLiters:
          n.requiredLiters > 0.05
            ? n.requiredLiters
            : requiredLitersForCwsi(minCwsi, preset.environment),
        priorityManual: true,
      };
    });
    nodesRef.current = updated;
    setNodesUi(updated);
    onNotify(
      clickTool === 'drought'
        ? `${hit.id} 개체에 심각 시듦(CWSI 0.88) 상태를 설정했습니다.`
        : `${hit.id} 개체를 긴급 우선 물 분사 대상으로 지정했습니다.`
    );
  };

  // Live mission KPI metrics
  const missionStats = useMemo(() => {
    const pending = nodesUi.filter(
      (n) => n.requiredLiters > 0.05 && (n.priorityManual || n.stageIndex >= minSprayStage)
    );
    const pendingLiters = pending.reduce((a, n) => a + n.requiredLiters, 0);
    const totalSprayedL = dronesUi.reduce((a, d) => a + d.totalSprayedL, 0);
    const treatedCount = nodesUi.filter((n) => n.sprayedCount > 0 && n.stageIndex === 0).length;
    const totalNeededNow = totalSprayedL + pendingLiters;
    const blanketUnit = preset.environment === 'smart_greenhouse' ? 1.15 : 2.8;
    const blanketTotal = nodesUi.length * blanketUnit;
    const waterSavedPct = Math.max(
      0,
      Math.min(92, Math.round(((blanketTotal - totalNeededNow) / blanketTotal) * 100))
    );
    return {
      pendingCount: pending.length,
      pendingLiters: Number(pendingLiters.toFixed(1)),
      totalSprayedL: Number(totalSprayedL.toFixed(1)),
      treatedCount,
      waterSavedPct,
      avgCwsi: (
        nodesUi.reduce((a, n) => a + n.cwsi, 0) / Math.max(1, nodesUi.length)
      ).toFixed(2),
    };
  }, [nodesUi, dronesUi, minSprayStage, preset.environment]);

  // Endurance / Water-savings Calculator
  const calcStats = useMemo(() => {
    const affectedTrees = Math.max(1, Math.round((calcTreeCount * calcWiltRatioPct) / 100));
    const precisionL = affectedTrees * calcAvgLiters;
    const blanketL = calcTreeCount * calcAvgLiters;
    const savedL = Math.max(0, blanketL - precisionL);
    const savedPct = blanketL > 0 ? Math.round((savedL / blanketL) * 100) : 0;
    const usableTank = droneSpec.tankCapacityL * 0.88; // keep 12% reserve
    const sorties = Math.max(1, Math.ceil(precisionL / usableTank));
    const sprayMin = precisionL / droneSpec.maxFlowLpm;
    const transitAndRefillMin = sorties * (droneSpec.refillTimeSec / 60 + 2.4);
    const estTotalMin = Math.round(sprayMin + transitAndRefillMin);
    return {
      affectedTrees,
      precisionL: Number(precisionL.toFixed(1)),
      blanketL: Number(blanketL.toFixed(1)),
      savedL: Number(savedL.toFixed(1)),
      savedPct,
      sorties,
      estTotalMin,
    };
  }, [calcTreeCount, calcWiltRatioPct, calcAvgLiters, droneSpec]);

  const bomTotals = useMemo(() => {
    return droneSpec.bom.reduce(
      (acc, item) => ({
        weightG: acc.weightG + item.weightG,
        powerW: acc.powerW + item.powerW,
        unitUsd: acc.unitUsd + item.unitUsd,
      }),
      { weightG: 0, powerW: 0, unitUsd: 0 }
    );
  }, [droneSpec]);

  const handleCopy = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify(`${label}을(를) 클립보드에 복사했습니다.`);
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      onNotify('클립보드 복사에 실패했습니다.');
    }
  };

  const activeYaml = useMemo(() => generateWiltingDataYaml(yamlMode), [yamlMode]);
  const yoloTxtPreview = useMemo(
    () => formatWiltingDetectionsToYoloTxt(filteredDetections),
    [filteredDetections]
  );

  return (
    <div className="space-y-6">
      {/* Page Header + Segmented Sub-View Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            CRAZY-HYDRO 정밀 관수 · 수분스트레스(CWSI) YOLO26 · 물 분사 드론 시스템
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            시듦 과수목·채소 탐지 및 물 분사 드론 관수
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            성숙도 분류와 동일한 YOLO26 4단계 파이프라인으로 잎 처짐·말림·황변·갈변을 식별하고, 물이 부족한 과실수와 온실 채소에만 정량 스프레이를 분사합니다.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="관수 드론 하위 메뉴"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start lg:self-auto shrink-0"
        >
          {(
            [
              { id: 'detect', label: '시듦 YOLO 탐지' },
              { id: 'mission', label: '스프레이 드론 미션' },
              { id: 'hardware', label: '드론 설계 · ROS2' },
            ] as const
          ).map((t) => {
            const active = subView === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSubView(t.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Shared Scenario Preset Strip (clean interactive buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
            현장 시나리오
          </span>
          {WILTING_PRESET_LIST.map((key) => {
            const p = WILTING_PRESETS[key];
            const active = presetKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPreset(key)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-700 text-white font-semibold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p.nameKo}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <span>{preset.environmentLabelKo}</span>
          <span aria-hidden="true">·</span>
          <span>적정 수분 {preset.optimalSoilMoisturePct}</span>
          <span aria-hidden="true">·</span>
          <span>mAP50 {preset.benchmarkMap50}%</span>
        </div>
      </div>

      {/* =================================================================== */}
      {/* SUB-VIEW 1: WILTING YOLO VISION INSPECTOR                           */}
      {/* =================================================================== */}
      {subView === 'detect' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: 4:3 Annotated Image Viewport */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {uploadedImage ? uploadedImage.name : `${preset.nameKo} — 수분스트레스 4단계 탐지`}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {preset.cameraMeta} · {preset.thermalMeta}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
                  <span>{activeWeightFile}</span>
                  <span aria-hidden="true">·</span>
                  <span>{nmsFree ? 'NMS-Free' : `NMS IoU ${iouThreshold.toFixed(2)}`}</span>
                  {liveLatencyMs !== null && sourceMode === 'live' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-700 font-semibold">{liveLatencyMs} ms</span>
                    </>
                  )}
                </div>
              </div>

              <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                {!imgError ? (
                  <img
                    src={uploadedImage ? uploadedImage.dataUrl : preset.imageUrl}
                    alt={uploadedImage ? '업로드된 작물 시듦 점검 이미지' : preset.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover block"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 p-6 text-center">
                    <Droplets className="w-10 h-10 text-sky-700 mb-2" />
                    <p className="text-sm font-semibold text-slate-800">{preset.nameKo}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      이미지를 불러올 수 없습니다. 현장 사진을 업로드해 추론하세요.
                    </p>
                  </div>
                )}

                {/* Calibrated YOLO SVG Bounding Box Overlay */}
                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-label="시듦 탐지 바운딩 박스 오버레이"
                >
                  {filteredDetections.map((det) => {
                    const [ymin, xmin, ymax, xmax] = det.box_2d;
                    const st = WILTING_STAGES[det.stageIndex];
                    const w = Math.max(4, xmax - xmin);
                    const h = Math.max(4, ymax - ymin);
                    const isHovered = hoveredDetId === det.id;
                    return (
                      <g key={det.id}>
                        <rect
                          x={xmin}
                          y={ymin}
                          width={w}
                          height={h}
                          fill={isHovered ? st.bgTint : 'rgba(15,23,42,0.03)'}
                          stroke={st.color}
                          strokeWidth={isHovered ? 6 : 3.5}
                          strokeDasharray={det.stageIndex === 0 ? 'none' : undefined}
                        />
                        {/* Subtle spray target corner ticks for wilted objects */}
                        {det.stageIndex >= 1 && (
                          <path
                            d={`M ${xmin} ${ymin + 22} L ${xmin} ${ymin} L ${xmin + 22} ${ymin} M ${xmax - 22} ${ymin} L ${xmax} ${ymin} L ${xmax} ${ymin + 22} M ${xmin} ${ymax - 22} L ${xmin} ${ymax} L ${xmin + 22} ${ymax} M ${xmax - 22} ${ymax} L ${xmax} ${ymax} L ${xmax} ${ymax - 22}`}
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="2.5"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Crisp HTML labels anchored to boxes (never stretched by SVG aspect) */}
                {showLabels &&
                  filteredDetections.map((det) => {
                    const [ymin, xmin, ymax, xmax] = det.box_2d;
                    const st = WILTING_STAGES[det.stageIndex];
                    const isHovered = hoveredDetId === det.id;
                    const placeInside = ymin < 65;
                    return (
                      <div
                        key={`lbl-${det.id}`}
                        onMouseEnter={() => setHoveredDetId(det.id)}
                        onMouseLeave={() => setHoveredDetId(null)}
                        style={{
                          left: `${Math.min(82, Math.max(0.5, xmin / 10))}%`,
                          top: `${placeInside ? ymin / 10 + 1.2 : Math.max(0.8, ymin / 10 - 4.4)}%`,
                          backgroundColor: st.color,
                        }}
                        className={`absolute px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-white rounded-sm shadow-sm whitespace-nowrap transition-transform cursor-default ${
                          isHovered ? 'scale-105 z-20' : 'z-10'
                        }`}
                      >
                        <span>
                          #W-{det.trackId} {det.labelKo}
                        </span>{' '}
                        <span className="font-mono tabular-nums opacity-95">
                          {(det.confidence * 100).toFixed(0)}%
                        </span>
                        {showSprayBadge && det.recommendedSprayLiters > 0 && (
                          <span className="ml-1 pl-1 border-l border-white/40 font-mono tabular-nums">
                            {det.recommendedSprayLiters.toFixed(1)}L
                          </span>
                        )}
                        {/* Hover subtle anchor hitbox check */}
                        <span className="sr-only">
                          ({Math.round((xmax - xmin) / 10)}x{Math.round((ymax - ymin) / 10)}%)
                        </span>
                      </div>
                    );
                  })}

                {/* Analyzing Loading Scrim */}
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center text-white gap-2 z-30">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <p className="text-sm font-semibold">
                      YOLO26 · AI 시듦 및 수분스트레스 분석 중...
                    </p>
                    <p className="text-xs text-slate-200">
                      잎 처짐각 · 황변·갈변 · 권장 물 분사량 계산 중
                    </p>
                  </div>
                )}
              </div>

              {/* 4-Stage CWSI Interactive Filter Bar (single flat hairline row) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200">
                {WILTING_STAGES.map((st) => {
                  const active = stageFilter === st.id;
                  const count = stageCounts[st.id];
                  const liters =
                    preset.environment === 'open_orchard'
                      ? st.sprayLitersOrchard
                      : st.sprayLitersGreenhouse;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStageFilter(active ? 'all' : st.id)}
                      className={`p-3 text-left transition-colors ${
                        active ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-semibold"
                          style={{ color: st.color }}
                        >
                          {st.id}. {st.shortKo}
                        </span>
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {count}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-1">
                        CWSI {st.cwsiRange} · {liters > 0 ? `${liters} L` : '0 L'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {st.actionKo}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Controls & Spray Prescription Panel */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    시듦 식별 추론 및 관수 연계
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    샘플 또는 직접 촬영한 과수목·채소 사진에서 물 부족 개체를 즉시 탐지합니다.
                  </p>
                </div>

                {/* Primary & Upload buttons */}
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void runLiveWiltingAnalysis()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ScanSearch className="w-4 h-4" />
                    )}
                    실시간 AI 시듦 탐지 실행
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      사진 업로드
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceMode(sourceMode === 'live' ? 'baseline' : 'live');
                        if (sourceMode === 'baseline' && liveDetections === null) {
                          void runLiveWiltingAnalysis();
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      {sourceMode === 'live' ? '기준 박스로 보기' : '실시간 결과 보기'}
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleFileUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* YOLO26 Weight & NMS-Free Selector */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">YOLO26 가중치</span>
                    <button
                      type="button"
                      onClick={() => setNmsFree((v) => !v)}
                      className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                        nmsFree
                          ? 'bg-teal-50 text-teal-800 border-teal-200 font-semibold'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {nmsFree ? 'nms=False' : 'nms=True'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                    {YOLO26_KEYS.map((wk) => (
                      <button
                        key={wk}
                        type="button"
                        onClick={() => setYoloWeight(wk)}
                        className={`py-1.5 text-xs font-mono rounded transition-colors ${
                          yoloWeight === wk
                            ? 'bg-white text-slate-900 font-semibold shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {wk}.pt
                      </button>
                    ))}
                  </div>

                  {/* Confidence & IoU Sliders */}
                  <div className="space-y-2.5 text-xs">
                    <label className="block">
                      <div className="flex justify-between text-slate-600 mb-1">
                        <span>신뢰도 임계값 (conf)</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {confThreshold.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={0.95}
                        step={0.05}
                        value={confThreshold}
                        onChange={(e) => setConfThreshold(Number(e.target.value))}
                        className="w-full accent-teal-700"
                      />
                    </label>
                    {!nmsFree && (
                      <label className="block">
                        <div className="flex justify-between text-slate-600 mb-1">
                          <span>NMS IoU 임계값</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {iouThreshold.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.3}
                          max={0.85}
                          step={0.05}
                          value={iouThreshold}
                          onChange={(e) => setIouThreshold(Number(e.target.value))}
                          className="w-full accent-teal-700"
                        />
                      </label>
                    )}
                  </div>

                  {/* Overlay Visibility Toggles */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLabels((v) => !v)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md"
                    >
                      {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      라벨 {showLabels ? '표시' : '숨김'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSprayBadge((v) => !v)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md"
                    >
                      <Droplets className="w-3.5 h-3.5 text-sky-700" />
                      분사량(L) {showSprayBadge ? '표시' : '숨김'}
                    </button>
                  </div>
                </div>

                {/* Prescription Summary KPIs */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">전체 식별</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                      {baseDetections.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">관수 필요</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-orange-700">
                      {sprayTargetCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">권장 분사량</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-sky-700">
                      {totalRecommendedLiters.toFixed(1)} L
                    </div>
                  </div>
                </div>

                {/* Direct Dispatch to Spray Drone Mission */}
                <button
                  type="button"
                  onClick={handleDispatchDetectedToMission}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  탐지된 시듦 개체 관수 드론 즉시 출격
                </button>
              </div>

              {/* Diagnostic Prose */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <h3 className="text-xs font-semibold text-slate-900">
                  {sourceMode === 'live' && liveSummary ? '실시간 AI 진단 및 관수 처방' : '기준 시나리오 진단 및 관수 처방'}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {sourceMode === 'live' && liveSummary ? liveSummary : preset.baselineSummary}
                </p>
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-medium text-sky-800 mb-1">
                    권장 드론 분사 지령 ({SPRAY_DRONE_SPECS[preset.defaultDroneModel].name})
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {sourceMode === 'live' && liveAction ? liveAction : preset.baselineAction}
                  </p>
                </div>
                <div className="text-[11px] text-slate-500 pt-1">
                  주산지: {preset.regionsKo} · 경보 임계 CWSI {preset.cwsiAlertThreshold.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Detection Prescription Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  식별된 과수목·채소별 물 분사 처방표
                </h3>
                {stageFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setStageFilter('all')}
                    className="text-xs text-teal-700 hover:underline font-medium"
                  >
                    필터 해제 (전체 보기)
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowYoloTxt((v) => !v)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  {showYoloTxt ? 'YOLO .txt 닫기' : 'YOLO .txt 보기'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(`${presetKey}_wilting_labels.txt`, yoloTxtPreview);
                    onNotify(`${presetKey}_wilting_labels.txt 라벨 파일을 저장했습니다.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md"
                >
                  <Download className="w-3.5 h-3.5" />
                  라벨 저장
                </button>
              </div>
            </div>

            {showYoloTxt && (
              <div className="px-5 py-3 bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto border-b border-slate-200">
                <pre>{yoloTxtPreview}</pre>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">추적 ID</th>
                    <th className="text-left font-medium px-4 py-2.5">시듦 단계</th>
                    <th className="text-right font-medium px-4 py-2.5">신뢰도</th>
                    <th className="text-right font-medium px-4 py-2.5">CWSI 지수</th>
                    <th className="text-right font-medium px-4 py-2.5">엽처짐각</th>
                    <th className="text-right font-medium px-4 py-2.5">엽온차 ΔT</th>
                    <th className="text-right font-medium px-4 py-2.5">권장 물 분사량</th>
                    <th className="text-right font-medium px-4 py-2.5">노즐 압력</th>
                    <th className="text-left font-medium px-4 py-2.5">드론 처방 · 소견</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDetections.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                        조건에 일치하는 탐지 객체가 없습니다. 신뢰도 임계값을 낮추거나 필터를 해제해보세요.
                      </td>
                    </tr>
                  ) : (
                    filteredDetections.map((det) => {
                      const st = WILTING_STAGES[det.stageIndex];
                      return (
                        <tr
                          key={det.id}
                          onMouseEnter={() => setHoveredDetId(det.id)}
                          onMouseLeave={() => setHoveredDetId(null)}
                          className={`transition-colors ${
                            hoveredDetId === det.id ? 'bg-slate-50' : 'bg-white'
                          }`}
                        >
                          <td className="px-4 py-2.5 font-mono tabular-nums font-semibold text-slate-900">
                            #W-{det.trackId}
                          </td>
                          <td className="px-4 py-2.5 font-semibold" style={{ color: st.color }}>
                            {det.labelKo}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {(det.confidence * 100).toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900 font-semibold">
                            {det.wiltingScore.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {det.leafDroopDeg}°
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            +{det.canopyTempDeltaC.toFixed(1)}°C
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-sky-700">
                            {det.recommendedSprayLiters > 0
                              ? `${det.recommendedSprayLiters.toFixed(2)} L`
                              : '0.00 L'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                            {det.nozzlePressureBar > 0
                              ? `${det.nozzlePressureBar.toFixed(1)} bar`
                              : '차단'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            <span className="font-medium text-slate-900">{det.sprayAction}</span>
                            {det.notes ? ` · ${det.notes}` : ''}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW 2: LIVE SPRAY DRONE MISSION SIMULATOR                      */}
      {/* =================================================================== */}
      {subView === 'mission' && (
        <div className="space-y-5">
          {dispatchedBanner && (
            <div className="bg-sky-50 border border-sky-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-xs text-sky-900">
              <span>{dispatchedBanner}</span>
              <button
                type="button"
                onClick={() => setDispatchedBanner(null)}
                className="text-sky-700 font-semibold hover:underline shrink-0"
              >
                닫기
              </button>
            </div>
          )}

          {/* 4-Column Flat KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs text-slate-500">분사 대기 나무·베드</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-orange-700 mt-1">
                {missionStats.pendingCount}
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  / 72 ({missionStats.pendingLiters} L 잔여)
                </span>
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">누적 정밀 물 분사량</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-sky-700 mt-1">
                {missionStats.totalSprayedL.toFixed(1)} L
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  평균 CWSI {missionStats.avgCwsi}
                </span>
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">정상 회복 완료 개체</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {missionStats.treatedCount}
                <span className="text-xs font-normal text-slate-500 ml-1.5">개체</span>
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">전면 살수 대비 절수율</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
                {missionStats.waterSavedPct}%
                <span className="text-xs font-normal text-slate-500 ml-1.5">시듦 표적 집중</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Interactive 120x80m Water-Spray Field Canvas */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {preset.environment === 'smart_greenhouse'
                      ? '스마트팜 유리온실 수분스트레스 · 미스트 관수 맵 (120×80 m)'
                      : '과수원 6구역 수분스트레스(CWSI) · 물 분사 드론 맵 (120×80 m)'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    맵의 나무·베드를 클릭해 우선 분사를 지정하거나 건조(시듦) 상태를 테스트할 수 있습니다.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setClickTool('priority')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                      clickTool === 'priority'
                        ? 'bg-white text-sky-800 font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    클릭: 우선 분사
                  </button>
                  <button
                    type="button"
                    onClick={() => setClickTool('drought')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
                      clickTool === 'drought'
                        ? 'bg-white text-rose-700 font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    클릭: 시듦 유발
                  </button>
                </div>
              </div>

              <div className="relative w-full aspect-[3/2]">
                <canvas
                  ref={canvasRef}
                  onMouseMove={(e) => setHoveredNode(findNearestNode(e))}
                  onMouseLeave={() => setHoveredNode(null)}
                  onClick={handleCanvasClick}
                  className="w-full h-full block cursor-crosshair"
                />
                {hoveredNode && (
                  <div className="pointer-events-none absolute left-3 bottom-3 bg-slate-900/92 text-white px-3 py-2 rounded-md text-[11px] font-mono tabular-nums shadow-md">
                    <div className="font-semibold">
                      {hoveredNode.id} ({hoveredNode.zoneId}구역) ·{' '}
                      {WILTING_STAGES[hoveredNode.stageIndex].shortKo}
                    </div>
                    <div className="text-slate-200 mt-0.5">
                      CWSI {hoveredNode.cwsi.toFixed(2)} · 수분 {hoveredNode.soilMoisturePct}% · 잔여{' '}
                      {hoveredNode.requiredLiters.toFixed(2)} L · 누적{' '}
                      {hoveredNode.appliedLiters.toFixed(2)} L
                    </div>
                  </div>
                )}
              </div>

              {/* Clean unboxed legend */}
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-4">
                  {WILTING_STAGES.map((st) => (
                    <span key={st.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm inline-block"
                        style={{ backgroundColor: st.color }}
                      />
                      <span>{st.shortKo}</span>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-sky-500/50 border border-sky-700" />
                    <span>물 분사·회복</span>
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  탱크 잔량 12% 미만 시 보급소 자동 복귀 후 재충전
                </span>
              </div>
            </div>

            {/* Right: Mission & Spray Controls + Fleet Status */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSimRunning((v) => !v)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap ${
                      isSimRunning
                        ? 'bg-slate-800 hover:bg-slate-900'
                        : 'bg-sky-700 hover:bg-sky-800'
                    }`}
                  >
                    {isSimRunning ? (
                      <>
                        <Pause className="w-4 h-4" />
                        관수 일시정지
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        자율 물 분사 시작
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetMissionField(presetKey, droneModel, droneCount)}
                    aria-label="시뮬레이션 초기화"
                    className="p-2.5 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                {/* Speed Selector */}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">시뮬레이션 배속</span>
                  <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-md">
                    {([1, 2, 4] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setSimSpeed(sp)}
                        className={`px-2.5 py-1 rounded font-mono ${
                          simSpeed === sp
                            ? 'bg-white text-slate-900 font-semibold shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>

                {/* Drone Platform & Count */}
                <div className="pt-3 border-t border-slate-100 space-y-3 text-xs">
                  <div>
                    <div className="text-slate-600 font-medium mb-1.5">관수 드론 기종</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['hydro_x16', 'mist_g6'] as const).map((mk) => {
                        const sp = SPRAY_DRONE_SPECS[mk];
                        return (
                          <button
                            key={mk}
                            type="button"
                            onClick={() => handleChangeDroneModel(mk)}
                            className={`px-2.5 py-2 text-left rounded-md border transition-colors ${
                              droneModel === mk
                                ? 'bg-sky-50 border-sky-600 text-sky-950 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="font-mono text-[11px]">{sp.name}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {sp.tankCapacityL}L · {sp.maxFlowLpm} L/min
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-medium">투입 드론 대수</span>
                    <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-md">
                      {[1, 2, 3].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => handleChangeDroneCount(cnt)}
                          className={`px-3 py-1 rounded font-mono ${
                            droneCount === cnt
                              ? 'bg-white text-slate-900 font-semibold shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          {cnt}대
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-600 font-medium mb-1.5">자동 분사 개시 기준</div>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-md">
                      {(
                        [
                          { v: 1, label: '초기 이상' },
                          { v: 2, label: '중등 이상' },
                          { v: 3, label: '심각만' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.v}
                          type="button"
                          onClick={() => setMinSprayStage(opt.v)}
                          className={`py-1.5 rounded text-[11px] whitespace-nowrap ${
                            minSprayStage === opt.v
                              ? 'bg-white text-slate-900 font-semibold shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-600 font-medium mb-1.5">스프레이 노즐 모드</div>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-md">
                      {(['fine_mist', 'standard_cone', 'root_jet'] as const).map((nk) => (
                        <button
                          key={nk}
                          type="button"
                          onClick={() => setNozzleMode(nk)}
                          className={`py-1.5 rounded text-[11px] whitespace-nowrap ${
                            nozzleMode === nk
                              ? 'bg-white text-slate-900 font-semibold shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          {NOZZLE_MODES[nk].labelKo.replace(' 분사', '')}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {NOZZLE_MODES[nozzleMode].dropletUm} · {NOZZLE_MODES[nozzleMode].noteKo}
                    </p>
                  </div>

                  {/* Wind Speed Safety Interlock */}
                  <label className="block pt-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                        <Wind className="w-3.5 h-3.5" />
                        현장 풍속 (안전 한계 {droneSpec.maxWindMs} m/s)
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          windBlocked ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {windSpeedMs.toFixed(1)} m/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={7.5}
                      step={0.1}
                      value={windSpeedMs}
                      onChange={(e) => setWindSpeedMs(Number(e.target.value))}
                      className="w-full accent-sky-700"
                    />
                  </label>
                  {windBlocked && (
                    <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        강풍 비산 방지 인터락 작동 중: 풍속이 {droneSpec.maxWindMs} m/s 이상이므로 분사 밸브를 자동 차단했습니다.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Fleet Tank & Battery Telemetry */}
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
                <div className="px-4 py-3 text-xs font-semibold text-slate-900">
                  기체별 물탱크 · 배터리 상태
                </div>
                {dronesUi.map((d) => {
                  const tankPct = Math.round((d.tankL / d.tankCapacityL) * 100);
                  const stLabel =
                    d.status === 'SPRAYING'
                      ? `분사 중 (${d.currentFlowLpm.toFixed(1)} L/m)`
                      : d.status === 'REFILL_RTL'
                        ? '보급소 복귀'
                        : d.status === 'REFILLING'
                          ? '급수 보충 중'
                          : d.status === 'EN_ROUTE'
                            ? `${d.targetNodeId ?? '기지'} 이동`
                            : '대기';
                  return (
                    <div key={d.id} className="px-4 py-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-slate-900">{d.id}</span>
                        <span className="text-slate-600 font-medium">{stLabel}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-600">
                          <span>물탱크</span>
                          <span>
                            {d.tankL.toFixed(1)} / {d.tankCapacityL.toFixed(1)} L ({tankPct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              tankPct <= 20 ? 'bg-rose-600' : 'bg-sky-600'
                            }`}
                            style={{ width: `${tankPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                        <span>배터리 {Math.round(d.batteryPct)}%</span>
                        <span>완료 {d.treesTreated}주 · 보충 {d.refillTrips}회</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Spray Execution Log */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">정밀 물 분사 완료 이력</h3>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                최근 {sprayLogs.length}건
              </span>
            </div>
            {sprayLogs.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                &lsquo;자율 물 분사 시작&rsquo;을 누르면 드론이 시듦 개체를 방문해 분사한 기록이 순서대로 표시됩니다.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="text-left font-medium px-4 py-2">시각</th>
                      <th className="text-left font-medium px-4 py-2">기체</th>
                      <th className="text-left font-medium px-4 py-2">대상 개체</th>
                      <th className="text-left font-medium px-4 py-2">작업 내용</th>
                      <th className="text-right font-medium px-4 py-2">분사량</th>
                      <th className="text-right font-medium px-4 py-2">CWSI 변화</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sprayLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2 font-mono tabular-nums text-slate-500">
                          {log.timeStr}
                        </td>
                        <td className="px-4 py-2 font-mono font-semibold text-slate-900">
                          {log.droneId}
                        </td>
                        <td className="px-4 py-2 font-mono text-slate-700">{log.nodeId}</td>
                        <td className="px-4 py-2 text-slate-700">{log.eventKo}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-sky-700 font-semibold">
                          {log.liters > 0 ? `${log.liters.toFixed(2)} L` : '—'}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-emerald-700">
                          {log.cwsiBefore > 0
                            ? `${log.cwsiBefore.toFixed(2)} → ${log.cwsiAfter.toFixed(2)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW 3: SPRAY DRONE HARDWARE DESIGN, HYDRAULICS & ROS2 CODE     */}
      {/* =================================================================== */}
      {subView === 'hardware' && (
        <div className="space-y-6">
          {/* Balanced 2-Column Hero Split: Drone Photo + Spec Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="relative flex-1 min-h-[280px] bg-slate-900">
                {!droneImgError ? (
                  <img
                    src={HYDRO_DRONE_IMAGE_URL}
                    alt="CRAZY-HYDRO X16 물 분사 정밀 관수 헥사콥터 드론이 시든 사과나무 위에 미세 물안개를 분사하는 모습"
                    referrerPolicy="no-referrer"
                    onError={() => setDroneImgError(true)}
                    className="w-full h-full object-cover lg:h-full block"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-200 p-8">
                    <Droplets className="w-12 h-12 text-sky-400 mb-3" />
                    <div className="text-base font-semibold">CRAZY-HYDRO X16 관수 드론</div>
                    <div className="text-xs text-slate-400 mt-1">
                      16L 배플 탱크 · 4ch PWM 노즐 · RGB + 열화상 짐벌
                    </div>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-5 text-white">
                  <div className="text-xs text-sky-200 font-mono">
                    {droneSpec.name} · {droneSpec.airframe}
                  </div>
                  <div className="text-base font-semibold mt-0.5">{droneSpec.subtitleKo}</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">기체 플랫폼 사양</h2>
                  <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-md">
                    {(['hydro_x16', 'mist_g6'] as const).map((mk) => (
                      <button
                        key={mk}
                        type="button"
                        onClick={() => handleChangeDroneModel(mk)}
                        className={`px-2.5 py-1 text-[11px] font-mono rounded whitespace-nowrap ${
                          droneModel === mk
                            ? 'bg-white text-slate-900 font-semibold shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {mk === 'hydro_x16' ? 'X16 (노지 16L)' : 'G6 (온실 4.5L)'}
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="divide-y divide-slate-100 text-xs">
                  {[
                    ['적용 환경', droneSpec.targetEnvKo],
                    ['물탱크 / 최대이륙중량', `${droneSpec.tankCapacityL} L / ${droneSpec.mtowKg} kg`],
                    ['최대 유량 / 압력', `${droneSpec.maxFlowLpm} L/min · ${droneSpec.pressureRangeBar}`],
                    ['노즐 구성', `${droneSpec.nozzleCount}개 (${droneSpec.dropletMicron})`],
                    ['유효 살포 폭 / 고도', `${droneSpec.sprayWidthM} m · 고도 ${droneSpec.sprayAltM} m`],
                    ['체공 시간 / 급수 시간', `${droneSpec.enduranceMin}분 / 자동 ${droneSpec.refillTimeSec}초`],
                    ['안전 풍속 한계', `${droneSpec.maxWindMs} m/s (초과 시 자동 차단)`],
                    ['센서 패키지', droneSpec.sensorsKo],
                    ['펌프 제어 루프', droneSpec.pumpControlKo],
                  ].map(([k, v]) => (
                    <div key={k} className="py-2 flex items-start justify-between gap-4">
                      <dt className="text-slate-500 shrink-0">{k}</dt>
                      <dd className="text-slate-900 font-medium text-right font-mono tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>

          {/* Clean Custom Inline SVG Hydraulic & YOLO Closed-Loop Diagram */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  YOLO26 시듦 탐지 → PX4 PWM 물 분사 폐루프 계통도
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  상단 인지·비행제어 계층과 하단 유압·정량 분사 계층이 실시간으로 연동됩니다.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                MAVROS DO_SET_SERVO (Ch.9) · Hall Flow PID
              </span>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 980 230"
                className="w-full min-w-[720px] h-auto"
                role="img"
                aria-label="YOLO 시듦 탐지 및 드론 물 분사 유압 배관 계통도"
              >
                <defs>
                  <marker
                    id="arrow-teal"
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill="#0F766E" />
                  </marker>
                  <marker
                    id="arrow-sky"
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill="#0284C7" />
                  </marker>
                </defs>

                {/* Row 1: Perception & Control */}
                <text x="16" y="20" fill="#64748B" fontSize="11" fontWeight="600">
                  인지 · 제어 계층 (ROS2 + PX4)
                </text>
                {[
                  { x: 16, w: 195, title: 'RGB + 열화상 짐벌', sub: 'D455 + FLIR LWIR (ΔT)' },
                  { x: 245, w: 205, title: 'YOLO26 시듦 추론', sub: 'NMS-Free · 4단계 CWSI' },
                  { x: 484, w: 205, title: 'CRAZY 관수 플래너', sub: '분사량(L)·풍속 인터락' },
                  { x: 723, w: 235, title: 'PX4 Flight Controller', sub: '호버링 + AUX PWM 출력' },
                ].map((b, i) => (
                  <g key={b.title}>
                    <rect
                      x={b.x}
                      y={32}
                      width={b.w}
                      height={60}
                      rx="6"
                      fill="#F8FAFC"
                      stroke="#0F766E"
                      strokeWidth="1.5"
                    />
                    <text x={b.x + 14} y={56} fill="#0F172A" fontSize="12.5" fontWeight="700">
                      {b.title}
                    </text>
                    <text x={b.x + 14} y={76} fill="#475569" fontSize="10.5">
                      {b.sub}
                    </text>
                    {i < 3 && (
                      <line
                        x1={b.x + b.w + 2}
                        y1={62}
                        x2={b.x + b.w + 30}
                        y2={62}
                        stroke="#0F766E"
                        strokeWidth="1.8"
                        markerEnd="url(#arrow-teal)"
                      />
                    )}
                  </g>
                ))}

                {/* Vertical PWM trigger arrow from PX4 down to BLDC Pump */}
                <path
                  d="M 840 92 L 840 116 L 348 116 L 348 144"
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  markerEnd="url(#arrow-teal)"
                />
                <text x="540" y="111" fill="#0F766E" fontSize="10" fontWeight="600">
                  PWM 1000–1950 µs (유량 제어)
                </text>

                {/* Row 2: Hydraulic Water Spray System */}
                <text x="16" y="135" fill="#0369A1" fontSize="11" fontWeight="600">
                  유압 · 정량 물 분사 계층 ({droneSpec.name})
                </text>
                {[
                  { x: 16, w: 195, title: `배플 물탱크 (${droneSpec.tankCapacityL}L)`, sub: '수위계 · ≤12% 자동 RTL' },
                  { x: 245, w: 205, title: 'BLDC 다이어프램 펌프', sub: `가변압 ${droneSpec.pressureRangeBar}` },
                  { x: 484, w: 205, title: '홀 유량계 + 체크밸브', sub: '±2% 적산 · 낙수 방지' },
                  { x: 723, w: 235, title: `${droneSpec.nozzleCount}ch 솔레노이드 노즐`, sub: `${droneSpec.dropletMicron} 미스트` },
                ].map((b, i) => (
                  <g key={b.title}>
                    <rect
                      x={b.x}
                      y={146}
                      width={b.w}
                      height={60}
                      rx="6"
                      fill="#F0F9FF"
                      stroke="#0284C7"
                      strokeWidth="1.5"
                    />
                    <text x={b.x + 14} y={170} fill="#0C4A6E" fontSize="12.5" fontWeight="700">
                      {b.title}
                    </text>
                    <text x={b.x + 14} y={190} fill="#0369A1" fontSize="10.5">
                      {b.sub}
                    </text>
                    {i < 3 && (
                      <line
                        x1={b.x + b.w + 2}
                        y1={176}
                        x2={b.x + b.w + 30}
                        y2={176}
                        stroke="#0284C7"
                        strokeWidth="2.2"
                        markerEnd="url(#arrow-sky)"
                      />
                    )}
                  </g>
                ))}

                {/* Water mist cone accent under nozzles */}
                <path
                  d="M 800 206 L 782 226 L 818 226 Z M 880 206 L 862 226 L 898 226 Z"
                  fill="rgba(14, 165, 233, 0.35)"
                />
              </svg>
            </div>
          </div>

          {/* Interactive Water-Savings & Sortie Endurance Calculator */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              정밀 관수 탱크·출격 횟수 및 절수 효과 계산기 ({droneSpec.name})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-5 border-b border-slate-200 text-xs">
              <label className="block">
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">전체 과수목 / 채소 베드 수</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {calcTreeCount}주
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={1000}
                  step={20}
                  value={calcTreeCount}
                  onChange={(e) => setCalcTreeCount(Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">시듦·수분 부족 발생 비율</span>
                  <span className="font-mono tabular-nums font-semibold text-orange-700">
                    {calcWiltRatioPct}% ({calcStats.affectedTrees}주)
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  step={1}
                  value={calcWiltRatioPct}
                  onChange={(e) => setCalcWiltRatioPct(Number(e.target.value))}
                  className="w-full accent-orange-600"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">개체당 평균 분사량</span>
                  <span className="font-mono tabular-nums font-semibold text-sky-700">
                    {calcAvgLiters.toFixed(2)} L
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={4.0}
                  step={0.05}
                  value={calcAvgLiters}
                  onChange={(e) => setCalcAvgLiters(Number(e.target.value))}
                  className="w-full accent-sky-700"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
              <div>
                <div className="text-xs text-slate-500">기존 전면 살수량</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-700 mt-0.5">
                  {calcStats.blanketL.toLocaleString()} L
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">YOLO 정밀 분사량</div>
                <div className="text-xl font-bold font-mono tabular-nums text-sky-700 mt-0.5">
                  {calcStats.precisionL.toLocaleString()} L
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">절수량 (절수율)</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                  {calcStats.savedL.toLocaleString()} L{' '}
                  <span className="text-sm">({calcStats.savedPct}%)</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">필요 출격 · 예상 시간</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {calcStats.sorties}회{' '}
                  <span className="text-sm font-normal text-slate-500">
                    (약 {calcStats.estTotalMin}분)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Hardware BOM Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {droneSpec.name} 하드웨어 구성표 (BOM · 1기체 기준)
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                자중 {(bomTotals.weightG / 1000).toFixed(2)} kg · 만수 MTOW {droneSpec.mtowKg} kg · $
                {bomTotals.unitUsd.toLocaleString()}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">서브시스템</th>
                    <th className="text-left font-medium px-4 py-2.5">추천 부품 / 모델</th>
                    <th className="text-left font-medium px-4 py-2.5">핵심 사양</th>
                    <th className="text-left font-medium px-4 py-2.5">역할</th>
                    <th className="text-right font-medium px-4 py-2.5">중량</th>
                    <th className="text-right font-medium px-4 py-2.5">소비전력</th>
                    <th className="text-right font-medium px-4 py-2.5">예상 단가</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {droneSpec.bom.map((row) => (
                    <tr key={row.subsystem}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{row.subsystem}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{row.model}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.spec}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.role}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.weightG.toLocaleString()} g
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.powerW > 0 ? `${row.powerW} W` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900 font-semibold">
                        ${row.unitUsd.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <tr>
                    <td colSpan={4} className="px-4 py-2.5">
                      합계 (물 {droneSpec.tankCapacityL}L 적재 시 총 {(bomTotals.weightG / 1000 + droneSpec.tankCapacityL).toFixed(1)} kg)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {bomTotals.weightG.toLocaleString()} g
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {bomTotals.powerW.toLocaleString()} W
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      ${bomTotals.unitUsd.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Downloadable ROS2 Node & YOLO26 Wilting YAML */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setCodeTab('ros2')}
                  className={`px-3 py-1.5 text-xs rounded whitespace-nowrap ${
                    codeTab === 'ros2'
                      ? 'bg-white text-slate-900 font-semibold shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  wilting_spray_node.py (ROS2 + PX4)
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab('yaml')}
                  className={`px-3 py-1.5 text-xs rounded whitespace-nowrap ${
                    codeTab === 'yaml'
                      ? 'bg-white text-slate-900 font-semibold shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  wilting_irrigation.yaml (YOLO26)
                </button>
              </div>

              <div className="flex items-center gap-2">
                {codeTab === 'yaml' && (
                  <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-md text-[11px]">
                    <button
                      type="button"
                      onClick={() => setYamlMode('unified_4cls')}
                      className={`px-2 py-1 rounded ${
                        yamlMode === 'unified_4cls'
                          ? 'bg-white text-slate-900 font-semibold shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      통합 4cls
                    </button>
                    <button
                      type="button"
                      onClick={() => setYamlMode('per_crop_16cls')}
                      className={`px-2 py-1 rounded ${
                        yamlMode === 'per_crop_16cls'
                          ? 'bg-white text-slate-900 font-semibold shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      작물별 16cls
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      codeTab,
                      codeTab === 'ros2' ? ROS2_WILTING_SPRAY_NODE_PY : activeYaml,
                      codeTab === 'ros2' ? 'wilting_spray_node.py' : 'wilting_irrigation.yaml'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  {copiedId === codeTab ? (
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  복사
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fname =
                      codeTab === 'ros2' ? 'wilting_spray_node.py' : 'wilting_irrigation.yaml';
                    const content =
                      codeTab === 'ros2' ? ROS2_WILTING_SPRAY_NODE_PY : activeYaml;
                    downloadTextFile(fname, content);
                    onNotify(`${fname} 파일을 다운로드했습니다.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                >
                  <Download className="w-3.5 h-3.5" />
                  다운로드
                </button>
              </div>
            </div>
            <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[420px]">
              {codeTab === 'ros2' ? ROS2_WILTING_SPRAY_NODE_PY : activeYaml}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
