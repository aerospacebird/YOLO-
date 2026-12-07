import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Send,
  Truck,
  Crosshair,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import {
  CROP_GROUP_META,
  CROP_GROUP_ORDER,
  FRUIT_CATEGORY_LIST,
  FRUIT_PRESETS,
  getCropsByGroup,
} from '../data/fruitSchemas';
import { downloadTextFile } from '../utils/exportBundle';
import type {
  AgentAction,
  AgentMessage,
  DroneUnit,
  FruitCategoryKey,
  MissionMode,
  OrchardTree,
  UgvUnit,
  Waypoint,
  ZoneId,
  ZoneSummary,
} from '../types/crazyYolo';

interface SwarmMissionViewProps {
  activeFruit: FruitCategoryKey;
  onChangeFruit: (key: FruitCategoryKey) => void;
  onZoneSummariesChange: (summaries: ZoneSummary[]) => void;
  onNotify: (msg: string) => void;
  onOpenVision: () => void;
}

const WORLD_W = 120; // meters East
const WORLD_H = 80; // meters North
const ORIGIN_LAT = 33.2541;
const ORIGIN_LON = 126.5601;

const ZONE_DEFS: Array<{
  id: ZoneId;
  label: string;
  bounds: { x0: number; y0: number; x1: number; y1: number };
  bias: number; // ripeness bias 0..1
}> = [
  { id: 'A', label: 'A구역 (북서)', bounds: { x0: 0, y0: 0, x1: 40, y1: 40 }, bias: 0.72 },
  { id: 'B', label: 'B구역 (북중)', bounds: { x0: 40, y0: 0, x1: 80, y1: 40 }, bias: 0.44 },
  { id: 'C', label: 'C구역 (북동)', bounds: { x0: 80, y0: 0, x1: 120, y1: 40 }, bias: 0.63 },
  { id: 'D', label: 'D구역 (남서)', bounds: { x0: 0, y0: 40, x1: 40, y1: 80 }, bias: 0.31 },
  { id: 'E', label: 'E구역 (남중)', bounds: { x0: 40, y0: 40, x1: 80, y1: 80 }, bias: 0.79 },
  { id: 'F', label: 'F구역 (남동)', bounds: { x0: 80, y0: 40, x1: 120, y1: 80 }, bias: 0.52 },
];

const DRONE_COLORS = ['#0F766E', '#1D4ED8', '#B45309', '#6D28D9'];

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function generateInitialTrees(fruitKey: FruitCategoryKey): OrchardTree[] {
  const fruitSeedOffset = FRUIT_CATEGORY_LIST.indexOf(fruitKey) * 197 + 11;
  const trees: OrchardTree[] = [];

  ZONE_DEFS.forEach((zone, zIdx) => {
    // 4 columns x 3 rows = 12 trees per zone (72 trees total)
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const s = fruitSeedOffset + zIdx * 41 + row * 13 + col * 5;
        const x = zone.bounds.x0 + 6.5 + col * 9.0;
        const y = zone.bounds.y0 + 8.0 + row * 12.0;
        const localBias = Math.min(0.95, Math.max(0.12, zone.bias + (seededRandom(s) - 0.5) * 0.24));
        const total = 18 + Math.floor(seededRandom(s + 1) * 16);

        // Allocate across 4 stages depending on localBias and whether stage 2 or 3 is peak ripe
        const preset = FRUIT_PRESETS[fruitKey];
        const peakIsLast = preset.stages[3].isHarvestTarget && !preset.stages[2].isHarvestTarget;

        let c0 = 0;
        let c1 = 0;
        let c2 = 0;
        let c3 = 0;
        for (let i = 0; i < total; i++) {
          const r = seededRandom(s + 10 + i * 3);
          const v = Math.min(0.99, Math.max(0.01, localBias * 0.72 + r * 0.45 - 0.14));
          if (peakIsLast) {
            if (v < 0.28) c0++;
            else if (v < 0.50) c1++;
            else if (v < 0.68) c2++;
            else c3++;
          } else {
            if (v < 0.26) c0++;
            else if (v < 0.48) c1++;
            else if (v < 0.86) c2++;
            else c3++;
          }
        }
        const avgRipeness =
          total > 0 ? (c0 * 0.14 + c1 * 0.44 + c2 * 0.78 + c3 * 0.94) / total : 0;

        // Pre-mark ~65% of trees as scanned from initial baseline sweep so heatmap & zone ratios are immediately meaningful
        const preScanned = seededRandom(s + 99) < 0.68;
        trees.push({
          id: `${zone.id}-${row + 1}${col + 1}`,
          zoneId: zone.id,
          x,
          y,
          counts: [c0, c1, c2, c3],
          avgRipeness,
          scanned: preScanned,
          scanProgress: preScanned ? 1 : 0,
          lastUpdatedSec: preScanned ? 0 : -1,
        });
      }
    }
  });
  return trees;
}

function buildZoneWaypoints(
  zoneIds: ZoneId[],
  alt: number,
  mode: MissionMode,
  trees: OrchardTree[],
  customWaypoints: Waypoint[],
  droneIndex: number
): Waypoint[] {
  const wps: Waypoint[] = [];

  if (mode === 'spot') {
    const candidates = trees
      .filter((t) => zoneIds.includes(t.zoneId))
      .sort((a, b) => b.avgRipeness - a.avgRipeness)
      .slice(0, 5);
    candidates.forEach((t, i) => {
      wps.push({
        id: `spot-${droneIndex}-${i}`,
        x: t.x,
        y: t.y,
        alt: Math.max(3, alt - 1.0),
        zoneId: t.zoneId,
        action: 'hover_inspect',
      });
    });
  } else {
    zoneIds.forEach((zId) => {
      const def = ZONE_DEFS.find((z) => z.id === zId);
      if (!def) return;
      const rows = [def.bounds.y0 + 8, def.bounds.y0 + 20, def.bounds.y0 + 32];
      rows.forEach((ry, rIdx) => {
        const leftX = def.bounds.x0 + 6.5;
        const rightX = def.bounds.x1 - 6.5;
        const startX = rIdx % 2 === 0 ? leftX : rightX;
        const endX = rIdx % 2 === 0 ? rightX : leftX;
        wps.push({
          id: `wp-${zId}-${rIdx}-a`,
          x: startX,
          y: ry,
          alt,
          zoneId: zId,
          action: 'scan',
        });
        wps.push({
          id: `wp-${zId}-${rIdx}-b`,
          x: endX,
          y: ry,
          alt,
          zoneId: zId,
          action: 'scan',
        });
      });
    });
  }

  // Assign any custom user waypoints matching this drone's zones (or drone 0 fallback)
  customWaypoints.forEach((cw) => {
    if (zoneIds.includes(cw.zoneId) || (droneIndex === 0 && zoneIds.length === 0)) {
      wps.unshift({ ...cw, alt });
    }
  });

  return wps;
}

function assignZonesToDrones(
  count: number,
  mode: MissionMode,
  zoneSummaries: ZoneSummary[]
): ZoneId[][] {
  const ordered: ZoneId[] =
    mode === 'priority' || mode === 'spot'
      ? [...zoneSummaries]
          .sort((a, b) => b.ripeRatioPct - a.ripeRatioPct)
          .map((z) => z.id)
      : ['A', 'D', 'B', 'E', 'C', 'F'];

  const buckets: ZoneId[][] = Array.from({ length: count }, () => []);
  ordered.forEach((zId, idx) => {
    buckets[idx % count].push(zId);
  });
  return buckets;
}

function summarizeZones(
  trees: OrchardTree[],
  fruitKey: FruitCategoryKey,
  ugv: UgvUnit
): ZoneSummary[] {
  const preset = FRUIT_PRESETS[fruitKey];
  const harvestIndices = preset.stages
    .filter((s) => s.isHarvestTarget)
    .map((s) => s.id);
  const hasOverripeLast = !preset.stages[3].isHarvestTarget;

  const raw = ZONE_DEFS.map((def) => {
    const zTrees = trees.filter((t) => t.zoneId === def.id);
    const scannedTrees = zTrees.filter((t) => t.scanned).length;
    const stageCounts: [number, number, number, number] = [0, 0, 0, 0];
    let ripenessSum = 0;

    zTrees.forEach((t) => {
      stageCounts[0] += t.counts[0];
      stageCounts[1] += t.counts[1];
      stageCounts[2] += t.counts[2];
      stageCounts[3] += t.counts[3];
      ripenessSum += t.avgRipeness;
    });

    const totalFruits = stageCounts[0] + stageCounts[1] + stageCounts[2] + stageCounts[3];
    const ripeCount = harvestIndices.reduce<number>((acc, idx) => acc + stageCounts[idx], 0);
    const ripeRatioPct = totalFruits > 0 ? Number(((ripeCount / totalFruits) * 100).toFixed(1)) : 0;
    const overripeRatioPct =
      totalFruits > 0 && hasOverripeLast
        ? Number(((stageCounts[3] / totalFruits) * 100).toFixed(1))
        : 0;

    let ugvStatus: ZoneSummary['ugvStatus'] = '대기';
    if (ugv.targetZone === def.id) {
      ugvStatus = ugv.status === '수확 작업' ? '수확 작업' : '이동 중';
    }

    return {
      id: def.id,
      label: def.label,
      bounds: def.bounds,
      treeCount: zTrees.length,
      scannedTrees,
      totalFruits,
      stageCounts,
      ripeRatioPct,
      overripeRatioPct,
      avgRipeness: zTrees.length > 0 ? Number((ripenessSum / zTrees.length).toFixed(2)) : 0,
      priorityRank: 1,
      ugvStatus,
    };
  });

  const sortedIds = [...raw].sort((a, b) => b.ripeRatioPct - a.ripeRatioPct).map((z) => z.id);
  return raw.map((z) => ({ ...z, priorityRank: sortedIds.indexOf(z.id) + 1 }));
}

function ripenessToHeatmapColor(ratioPct: number, alpha: number): string {
  if (ratioPct >= 52) return `rgba(234, 88, 12, ${alpha})`; // ripe orange
  if (ratioPct >= 38) return `rgba(202, 138, 4, ${alpha})`; // transition amber
  return `rgba(21, 128, 61, ${alpha})`; // unripe green
}

const QUICK_PROMPTS = [
  'A구역 완숙 과일 비율과 수확 우선순위 알려줘',
  '완숙 비율 가장 높은 구역에 수확 로봇 호출해줘',
  '드론 4대로 완숙 우선 수확 경로 전환하고 비행 시작해줘',
  '고도 4m 집중 호버링 점검 모드로 변경해줘',
];

export const SwarmMissionView: React.FC<SwarmMissionViewProps> = ({
  activeFruit,
  onChangeFruit,
  onZoneSummariesChange,
  onNotify,
  onOpenVision,
}) => {
  const [droneCount, setDroneCount] = useState<number>(3);
  const [missionMode, setMissionMode] = useState<MissionMode>('priority');
  const [cruiseAlt, setCruiseAlt] = useState<number>(5.0);
  const [speedScale, setSpeedScale] = useState<number>(1.4);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showPaths, setShowPaths] = useState<boolean>(true);
  const [selectedZone, setSelectedZone] = useState<ZoneId>('E');
  const [priorityThreshold, setPriorityThreshold] = useState<number>(50);
  const [customWaypoints, setCustomWaypoints] = useState<Waypoint[]>([]);
  const [hoverCoord, setHoverCoord] = useState<{
    x: number;
    y: number;
    lat: number;
    lon: number;
    zoneId: ZoneId;
  } | null>(null);

  const [trees, setTrees] = useState<OrchardTree[]>(() => generateInitialTrees(activeFruit));
  const [ugv, setUgv] = useState<UgvUnit>({
    id: 'UGV-01',
    x: 6,
    y: 76,
    targetZone: null,
    targetX: 6,
    targetY: 76,
    status: '대기',
    harvestedCrates: 0,
    batteryPct: 94,
  });

  const treesRef = useRef<OrchardTree[]>(trees);
  const ugvRef = useRef<UgvUnit>(ugv);
  const dronesRef = useRef<DroneUnit[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [droneSnapshot, setDroneSnapshot] = useState<DroneUnit[]>([]);
  const elapsedRef = useRef<number>(0);

  // Agent Console State
  const [agentInput, setAgentInput] = useState<string>('');
  const [agentLoading, setAgentLoading] = useState<boolean>(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([
    {
      id: 'init-1',
      role: 'agent',
      text: 'CRAZY AI 멀티에이전트 오케스트레이터가 연결되었습니다. 자연어로 구역별 성숙도를 질의하거나 드론 스웜·지상 수확 로봇(UGV) 미션을 바로 지시할 수 있습니다.',
      timestamp: '준비됨',
      trace: [
        { agent: 'Perception Agent', tool: 'crazy_yolo_trt_node', detail: 'Edge-YOLOv11-SE FP16 (42 FPS) 활성' },
        { agent: 'Mapping Agent', tool: 'georef_mapper_node', detail: 'A~F 6개 구역 · 72그루 초기 맵 로드' },
      ],
    },
  ]);

  const preset = FRUIT_PRESETS[activeFruit];

  // Regenerate orchard when fruit species changes
  useEffect(() => {
    const fresh = generateInitialTrees(activeFruit);
    treesRef.current = fresh;
    setTrees(fresh);
    setCustomWaypoints([]);
    const resetUgv: UgvUnit = {
      id: 'UGV-01',
      x: 6,
      y: 76,
      targetZone: null,
      targetX: 6,
      targetY: 76,
      status: '대기',
      harvestedCrates: 0,
      batteryPct: 94,
    };
    ugvRef.current = resetUgv;
    setUgv(resetUgv);
  }, [activeFruit]);

  const zoneSummaries = useMemo(
    () => summarizeZones(trees, activeFruit, ugv),
    [trees, activeFruit, ugv]
  );

  useEffect(() => {
    onZoneSummariesChange(zoneSummaries);
  }, [zoneSummaries, onZoneSummariesChange]);

  // Rebuild drone swarm routes when count, mode, altitude, or custom waypoints change
  useEffect(() => {
    const assignments = assignZonesToDrones(droneCount, missionMode, zoneSummaries);
    const nextDrones: DroneUnit[] = assignments.map((assignedZones, i) => {
      const prev = dronesRef.current[i];
      const layerAlt = Number((cruiseAlt + i * 1.2).toFixed(1));
      const wps = buildZoneWaypoints(
        assignedZones,
        layerAlt,
        missionMode,
        treesRef.current,
        customWaypoints,
        i
      );
      const startX = prev ? prev.x : 6 + i * 4;
      const startY = prev ? prev.y : 75;
      return {
        id: `PX4-0${i + 1}`,
        namespace: `/px4_${i + 1}`,
        x: startX,
        y: startY,
        alt: layerAlt,
        headingRad: prev ? prev.headingRad : -Math.PI / 2,
        speedMs: 5.5,
        batteryPct: prev ? prev.batteryPct : 98 - i * 2,
        assignedZones,
        waypoints: wps,
        wpIndex: 0,
        mode: isRunning ? 'OFFBOARD' : 'HOLD',
        color: DRONE_COLORS[i % DRONE_COLORS.length],
        detectedFruits: prev ? prev.detectedFruits : 0,
        fps: 42 + (i % 2) * 3,
      };
    });
    dronesRef.current = nextDrones;
    setDroneSnapshot(nextDrones);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [droneCount, missionMode, cruiseAlt, customWaypoints, activeFruit]);

  const dispatchUgvToZone = useCallback(
    (zoneId: ZoneId) => {
      const def = ZONE_DEFS.find((z) => z.id === zoneId);
      if (!def) return;
      const targetX = (def.bounds.x0 + def.bounds.x1) / 2;
      const targetY = (def.bounds.y0 + def.bounds.y1) / 2 + 4;
      const updated: UgvUnit = {
        ...ugvRef.current,
        targetZone: zoneId,
        targetX,
        targetY,
        status: '이동 중',
      };
      ugvRef.current = updated;
      setUgv(updated);
      setSelectedZone(zoneId);
      onNotify(`지상 수확 로봇(UGV-01)을 ${zoneId}구역으로 호출했습니다.`);
    },
    [onNotify]
  );

  const handleResetSimulation = useCallback(() => {
    const fresh = generateInitialTrees(activeFruit).map((t) => ({
      ...t,
      scanned: false,
      scanProgress: 0,
      lastUpdatedSec: -1,
    }));
    treesRef.current = fresh;
    setTrees(fresh);
    setCustomWaypoints([]);
    elapsedRef.current = 0;
    const resetUgv: UgvUnit = {
      id: 'UGV-01',
      x: 6,
      y: 76,
      targetZone: null,
      targetX: 6,
      targetY: 76,
      status: '대기',
      harvestedCrates: 0,
      batteryPct: 96,
    };
    ugvRef.current = resetUgv;
    setUgv(resetUgv);
    dronesRef.current = dronesRef.current.map((d, i) => ({
      ...d,
      x: 6 + i * 4,
      y: 75,
      wpIndex: 0,
      batteryPct: 99 - i,
      detectedFruits: 0,
      mode: 'OFFBOARD',
    }));
    setDroneSnapshot([...dronesRef.current]);
    setIsRunning(true);
    onNotify('전체 과수원 스캔 상태를 초기화하고 처음부터 자율 매핑을 시작했습니다.');
  }, [activeFruit, onNotify]);

  // Physics + High-DPI Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const renderFrame = (now: number) => {
      const rawDt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      const dt = isRunning ? rawDt * speedScale : 0;

      if (dt > 0) {
        elapsedRef.current += dt;
        let treeMutated = false;

        // Update Drones
        dronesRef.current.forEach((drone, dIdx) => {
          if (drone.batteryPct <= 22) {
            drone.mode = 'RTL';
          } else {
            drone.mode = 'OFFBOARD';
          }

          let tx = 6 + dIdx * 4;
          let ty = 75;
          if (drone.mode === 'OFFBOARD' && drone.waypoints.length > 0) {
            const wp = drone.waypoints[drone.wpIndex % drone.waypoints.length];
            tx = wp.x;
            ty = wp.y;
          }

          const dx = tx - drone.x;
          const dy = ty - drone.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 0.8) {
            if (drone.mode === 'RTL') {
              // Fast battery swap at dock
              drone.batteryPct = Math.min(100, drone.batteryPct + dt * 18);
              if (drone.batteryPct >= 96) drone.mode = 'OFFBOARD';
            } else if (drone.waypoints.length > 0) {
              drone.wpIndex = (drone.wpIndex + 1) % drone.waypoints.length;
            }
          } else {
            const step = Math.min(dist, drone.speedMs * dt);
            drone.x += (dx / dist) * step;
            drone.y += (dy / dist) * step;
            drone.headingRad = Math.atan2(dy, dx);
            drone.batteryPct = Math.max(18, drone.batteryPct - dt * 0.24);
          }

          // Camera FOV scanning footprint proportional to altitude
          const fovRadius = 4.2 + drone.alt * 0.65;
          for (const tree of treesRef.current) {
            const td = Math.hypot(tree.x - drone.x, tree.y - drone.y);
            if (td <= fovRadius) {
              if (!tree.scanned) {
                tree.scanProgress = Math.min(1, tree.scanProgress + dt * 2.2);
                if (tree.scanProgress >= 1) {
                  tree.scanned = true;
                  tree.lastUpdatedSec = Math.round(elapsedRef.current);
                  const total =
                    tree.counts[0] + tree.counts[1] + tree.counts[2] + tree.counts[3];
                  drone.detectedFruits += total;
                  treeMutated = true;
                }
              }
            }
          }
        });

        // Update UGV
        const u = ugvRef.current;
        if (u.targetZone) {
          const dx = u.targetX - u.x;
          const dy = u.targetY - u.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.7) {
            const step = Math.min(dist, 3.2 * dt);
            u.x += (dx / dist) * step;
            u.y += (dy / dist) * step;
            u.status = '이동 중';
            u.batteryPct = Math.max(20, u.batteryPct - dt * 0.09);
          } else {
            u.status = '수확 작업';
            u.harvestedCrates = Number((u.harvestedCrates + dt * 0.14).toFixed(1));
          }
        }

        uiSyncAccum += rawDt;
        if (uiSyncAccum >= 0.35 || treeMutated) {
          uiSyncAccum = 0;
          setDroneSnapshot(dronesRef.current.map((d) => ({ ...d })));
          setUgv({ ...ugvRef.current });
          if (treeMutated) {
            setTrees([...treesRef.current]);
          }
        }
      }

      // Draw Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(320, Math.floor(rect.width * dpr));
        const targetH = Math.max(220, Math.floor(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const cw = rect.width;
          const ch = rect.height;
          const pad = 20;
          const plotW = cw - pad * 2;
          const plotH = ch - pad * 2;
          const sx = (wx: number) => pad + (wx / WORLD_W) * plotW;
          const sy = (wy: number) => pad + (wy / WORLD_H) * plotH;

          // Neutral crisp lab background
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(0, 0, cw, ch);

          // Orchard soil base
          ctx.fillStyle = '#F1F5F2';
          ctx.fillRect(pad, pad, plotW, plotH);

          // Fine ENU 10m metric grid
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.13)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= WORLD_W; gx += 10) {
            ctx.beginPath();
            ctx.moveTo(sx(gx), pad);
            ctx.lineTo(sx(gx), pad + plotH);
            ctx.stroke();
          }
          for (let gy = 0; gy <= WORLD_H; gy += 10) {
            ctx.beginPath();
            ctx.moveTo(pad, sy(gy));
            ctx.lineTo(pad + plotW, sy(gy));
            ctx.stroke();
          }

          // Compute live quick zone ratios for heatmap coloring
          const harvestIdx = preset.stages.filter((s) => s.isHarvestTarget).map((s) => s.id);
          ZONE_DEFS.forEach((def) => {
            const x0 = sx(def.bounds.x0);
            const y0 = sy(def.bounds.y0);
            const zw = sx(def.bounds.x1) - x0;
            const zh = sy(def.bounds.y1) - y0;

            const zTrees = treesRef.current.filter((t) => t.zoneId === def.id);
            let total = 0;
            let ripe = 0;
            zTrees.forEach((t) => {
              total += t.counts[0] + t.counts[1] + t.counts[2] + t.counts[3];
              harvestIdx.forEach((idx) => (ripe += t.counts[idx]));
            });
            const ratio = total > 0 ? (ripe / total) * 100 : 0;
            const isPriority = ratio >= priorityThreshold;
            const isSel = selectedZone === def.id;

            if (showHeatmap) {
              ctx.fillStyle = ripenessToHeatmapColor(ratio, isPriority ? 0.14 : 0.06);
              ctx.fillRect(x0 + 1, y0 + 1, zw - 2, zh - 2);
            }

            // Orchard row aisle guidelines
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.08)';
            ctx.lineWidth = 1;
            [8, 20, 32].forEach((ry) => {
              ctx.beginPath();
              ctx.moveTo(sx(def.bounds.x0 + 4), sy(def.bounds.y0 + ry));
              ctx.lineTo(sx(def.bounds.x1 - 4), sy(def.bounds.y0 + ry));
              ctx.stroke();
            });

            // Zone border
            ctx.strokeStyle = isSel
              ? '#0F766E'
              : isPriority
              ? 'rgba(234, 88, 12, 0.55)'
              : '#CBD5E1';
            ctx.lineWidth = isSel ? 2 : 1;
            ctx.strokeRect(x0 + 0.5, y0 + 0.5, zw - 1, zh - 1);

            // Zone header label
            ctx.fillStyle = isSel ? '#0F766E' : '#334155';
            ctx.font = '600 11px "IBM Plex Mono", monospace';
            ctx.fillText(`ZONE ${def.id}`, x0 + 8, y0 + 17);
            ctx.fillStyle = isPriority ? '#C2410C' : '#64748B';
            ctx.font = '500 10px "IBM Plex Mono", monospace';
            ctx.fillText(`완숙 ${ratio.toFixed(0)}%`, x0 + zw - 58, y0 + 17);
          });

          // Draw Trees with ripeness markers
          treesRef.current.forEach((tree) => {
            const tx = sx(tree.x);
            const ty = sy(tree.y);
            const r = Math.max(4.5, Math.min(8.5, plotW / 105));

            if (showHeatmap && tree.scanned) {
              const grad = ctx.createRadialGradient(tx, ty, 1, tx, ty, r * 2.4);
              const baseColor =
                tree.avgRipeness >= 0.68
                  ? 'rgba(234, 88, 12, 0.28)'
                  : tree.avgRipeness >= 0.48
                  ? 'rgba(202, 138, 4, 0.22)'
                  : 'rgba(21, 128, 61, 0.16)';
              grad.addColorStop(0, baseColor);
              grad.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(tx, ty, r * 2.4, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(tx, ty, r, 0, Math.PI * 2);
            if (!tree.scanned) {
              ctx.fillStyle = '#E2E8F0';
              ctx.strokeStyle = '#94A3B8';
              ctx.lineWidth = 1;
            } else if (tree.avgRipeness >= 0.68) {
              ctx.fillStyle = '#EA580C';
              ctx.strokeStyle = '#9A3412';
              ctx.lineWidth = 1.2;
            } else if (tree.avgRipeness >= 0.48) {
              ctx.fillStyle = '#CA8A04';
              ctx.strokeStyle = '#854D0E';
              ctx.lineWidth = 1.2;
            } else {
              ctx.fillStyle = '#15803D';
              ctx.strokeStyle = '#14532D';
              ctx.lineWidth = 1.2;
            }
            ctx.fill();
            ctx.stroke();

            // Inner white center if heavily scanned priority tree
            if (tree.scanned && tree.avgRipeness >= 0.74) {
              ctx.beginPath();
              ctx.arc(tx, ty, r * 0.34, 0, Math.PI * 2);
              ctx.fillStyle = '#FFFFFF';
              ctx.fill();
            }
          });

          // Draw Launch Pad / Base Station
          const bx = sx(5);
          const by = sy(75);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(bx - 7, by - 7, 14, 14);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 9px "IBM Plex Mono", monospace';
          ctx.fillText('H', bx - 3, by + 3);

          // Draw Drone Paths
          if (showPaths) {
            dronesRef.current.forEach((drone) => {
              if (drone.waypoints.length < 2) return;
              ctx.save();
              ctx.strokeStyle = drone.color;
              ctx.globalAlpha = 0.42;
              ctx.lineWidth = 1.5;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              drone.waypoints.forEach((wp, i) => {
                if (i === 0) ctx.moveTo(sx(wp.x), sy(wp.y));
                else ctx.lineTo(sx(wp.x), sy(wp.y));
              });
              ctx.stroke();
              ctx.restore();
            });
          }

          // Draw Custom User Waypoints
          customWaypoints.forEach((cw, idx) => {
            const wx = sx(cw.x);
            const wy = sy(cw.y);
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(wx - 6, wy);
            ctx.lineTo(wx + 6, wy);
            ctx.moveTo(wx, wy - 6);
            ctx.lineTo(wx, wy + 6);
            ctx.stroke();
            ctx.fillStyle = '#0F172A';
            ctx.font = '600 9px "IBM Plex Mono", monospace';
            ctx.fillText(`WP${idx + 1}`, wx + 6, wy - 5);
          });

          // Draw Ground Harvest Robot (UGV)
          const u = ugvRef.current;
          const ux = sx(u.x);
          const uy = sy(u.y);
          if (u.targetZone) {
            ctx.save();
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(ux, uy);
            ctx.lineTo(sx(u.targetX), sy(u.targetY));
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(ux - 8, uy - 5, 16, 10);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(ux - 8, uy - 5, 16, 10);
          ctx.fillStyle = '#0F172A';
          ctx.font = '600 9px "IBM Plex Mono", monospace';
          ctx.fillText('UGV', ux - 9, uy + 15);

          // Draw Drones + Scanning FOV Cones
          dronesRef.current.forEach((drone) => {
            const dx = sx(drone.x);
            const dy = sy(drone.y);
            const fovPx = ((4.2 + drone.alt * 0.65) / WORLD_W) * plotW;

            // Camera scanning footprint circle
            ctx.save();
            ctx.fillStyle = drone.color;
            ctx.globalAlpha = 0.09;
            ctx.beginPath();
            ctx.arc(dx, dy, fovPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 0.35;
            ctx.strokeStyle = drone.color;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();

            // Quadcopter X-frame silhouette
            ctx.save();
            ctx.translate(dx, dy);
            ctx.rotate(drone.headingRad + Math.PI / 4);
            ctx.strokeStyle = drone.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-7, 0);
            ctx.lineTo(7, 0);
            ctx.moveTo(0, -7);
            ctx.lineTo(0, 7);
            ctx.stroke();

            // Rotors
            [
              [-7, 0],
              [7, 0],
              [0, -7],
              [0, 7],
            ].forEach(([rx, ry]) => {
              ctx.beginPath();
              ctx.arc(rx, ry, 2.7, 0, Math.PI * 2);
              ctx.fillStyle = '#FFFFFF';
              ctx.fill();
              ctx.strokeStyle = drone.color;
              ctx.lineWidth = 1.2;
              ctx.stroke();
            });
            // Heading nose triangle
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fillStyle = drone.color;
            ctx.fill();
            ctx.restore();

            // Crisp callout label
            ctx.fillStyle = '#0F172A';
            ctx.font = '600 10px "IBM Plex Mono", monospace';
            ctx.fillText(`${drone.id} · ${drone.alt.toFixed(1)}m`, dx + 10, dy - 8);
          });

          // Axis scale ticks
          ctx.fillStyle = '#64748B';
          ctx.font = '500 9px "IBM Plex Mono", monospace';
          ctx.fillText('0m', pad, ch - 6);
          ctx.fillText('60m E', sx(60) - 14, ch - 6);
          ctx.fillText('120m E', sx(120) - 30, ch - 6);
          ctx.fillText('80m N', pad, pad - 6);

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speedScale, showHeatmap, showPaths, selectedZone, priorityThreshold, customWaypoints, preset]);

  const toWorldCoord = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const pad = 20;
    const plotW = rect.width - pad * 2;
    const plotH = rect.height - pad * 2;
    const wx = Math.max(0, Math.min(WORLD_W, ((e.clientX - rect.left - pad) / plotW) * WORLD_W));
    const wy = Math.max(0, Math.min(WORLD_H, ((e.clientY - rect.top - pad) / plotH) * WORLD_H));
    const col = Math.min(2, Math.floor(wx / 40));
    const row = Math.min(1, Math.floor(wy / 40));
    const zoneId = (['A', 'B', 'C', 'D', 'E', 'F'] as ZoneId[])[row * 3 + col];
    const lat = ORIGIN_LAT + ((WORLD_H - wy) / 111320);
    const lon = ORIGIN_LON + (wx / (111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180)));
    return { x: wx, y: wy, lat, lon, zoneId };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coord = toWorldCoord(e);
    if (!coord) return;
    setSelectedZone(coord.zoneId);
    if (e.shiftKey) {
      const wp: Waypoint = {
        id: `custom-${Date.now()}`,
        x: Number(coord.x.toFixed(1)),
        y: Number(coord.y.toFixed(1)),
        alt: cruiseAlt,
        zoneId: coord.zoneId,
        action: 'custom',
      };
      setCustomWaypoints((prev) => [...prev.slice(-5), wp]);
      onNotify(`${coord.zoneId}구역 (${wp.x}m, ${wp.y}m)에 커스텀 정밀 점검 Waypoint를 추가했습니다.`);
    }
  };

  const executeAgentActions = useCallback(
    (actions: AgentAction[]) => {
      for (const act of actions) {
        const val = String(act.value || '').trim();
        switch (act.type) {
          case 'SELECT_ZONE':
            if (['A', 'B', 'C', 'D', 'E', 'F'].includes(val.toUpperCase())) {
              setSelectedZone(val.toUpperCase() as ZoneId);
            }
            break;
          case 'HIGHLIGHT_PRIORITY_ZONES': {
            const num = Number(val);
            if (!Number.isNaN(num) && num >= 10 && num <= 90) {
              setPriorityThreshold(Math.round(num));
            }
            break;
          }
          case 'SET_DRONE_COUNT': {
            const cnt = Math.max(1, Math.min(4, Math.round(Number(val) || 3)));
            setDroneCount(cnt);
            break;
          }
          case 'SET_MISSION_MODE':
            if (val === 'coverage' || val === 'priority' || val === 'spot') {
              setMissionMode(val);
            }
            break;
          case 'SET_ALTITUDE': {
            const alt = Math.max(3, Math.min(12, Number(val) || 5));
            setCruiseAlt(alt);
            break;
          }
          case 'DISPATCH_UGV':
            if (['A', 'B', 'C', 'D', 'E', 'F'].includes(val.toUpperCase())) {
              dispatchUgvToZone(val.toUpperCase() as ZoneId);
            }
            break;
          case 'START_SIMULATION':
            setIsRunning(true);
            break;
          case 'PAUSE_SIMULATION':
            setIsRunning(false);
            break;
          case 'TOGGLE_HEATMAP':
            setShowHeatmap(val !== 'false');
            break;
          default:
            break;
        }
      }
    },
    [dispatchUgvToZone]
  );

  const handleSendAgentCommand = async (rawText?: string) => {
    const query = (rawText ?? agentInput).trim();
    if (!query || agentLoading) return;
    setAgentInput('');

    const timeStr = new Date().toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    setAgentMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: query, timestamp: timeStr },
    ]);
    setAgentLoading(true);

    try {
      const payload = {
        command: query,
        orchardState: {
          fruitCategory: preset.nameKo,
          droneCount,
          missionMode,
          cruiseAltM: cruiseAlt,
          priorityThresholdPct: priorityThreshold,
          isRunning,
          ugv,
          drones: droneSnapshot.map((d) => ({
            id: d.id,
            batteryPct: Math.round(d.batteryPct),
            altM: d.alt,
            mode: d.mode,
            assignedZones: d.assignedZones,
          })),
          zones: zoneSummaries.map((z) => ({
            zone: z.id,
            scanned: `${z.scannedTrees}/${z.treeCount}`,
            totalFruits: z.totalFruits,
            ripeRatioPct: z.ripeRatioPct,
            overripeRatioPct: z.overripeRatioPct,
            avgRipeness: z.avgRipeness,
            priorityRank: z.priorityRank,
          })),
        },
      };

      const res = await fetch('/api/agent/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '에이전트 요청이 실패했습니다.');
      }

      if (Array.isArray(data.actions) && data.actions.length > 0) {
        executeAgentActions(data.actions);
      }

      setAgentMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'agent',
          text: data.reply,
          timestamp: timeStr,
          latencyMs: data.latencyMs,
          trace: data.agentTrace,
          actions: data.actions,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setAgentMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'error', text: msg, timestamp: timeStr },
      ]);
    } finally {
      setAgentLoading(false);
    }
  };

  const handleExportMissionJson = () => {
    const plan = {
      schema: 'crazy_yolo_px4_mission_v1',
      fruit: activeFruit,
      origin_wgs84: { lat: ORIGIN_LAT, lon: ORIGIN_LON },
      mission_mode: missionMode,
      priority_threshold_pct: priorityThreshold,
      drones: droneSnapshot.map((d) => ({
        id: d.id,
        ros2_namespace: d.namespace,
        cruise_alt_m: d.alt,
        assigned_zones: d.assignedZones,
        waypoints_enu: d.waypoints.map((w) => ({
          e: w.x,
          n: w.y,
          u: w.alt,
          zone: w.zoneId,
          action: w.action,
        })),
      })),
      ugv_dispatch: ugv,
      zone_summaries: zoneSummaries,
    };
    downloadTextFile(
      `crazy_yolo_mission_${activeFruit}.json`,
      JSON.stringify(plan, null, 2),
      'application/json'
    );
    onNotify('PX4 스웜 미션 Waypoint JSON 파일을 다운로드했습니다.');
  };

  const totalScannedTrees = trees.filter((t) => t.scanned).length;
  const totalFruitsAll = zoneSummaries.reduce((acc, z) => acc + z.totalFruits, 0);
  const avgRipePct =
    zoneSummaries.length > 0
      ? Number(
          (
            zoneSummaries.reduce((acc, z) => acc + z.ripeRatioPct, 0) / zoneSummaries.length
          ).toFixed(1)
        )
      : 0;
  const topZone = [...zoneSummaries].sort((a, b) => b.ripeRatioPct - a.ripeRatioPct)[0];
  const activeZoneSummary = zoneSummaries.find((z) => z.id === selectedZone) ?? zoneSummaries[0];

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Context Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Physical AI 관제 · PX4 + ROS2 Offboard · {preset.nameKo} ({preset.recommendedModel})
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            성숙도 기반 미션 플래너 및 멀티 드론 스웜
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? '일시정지' : '시뮬레이션 시작'}
          </button>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            재스캔 초기화
          </button>
          <button
            type="button"
            onClick={handleExportMissionJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Waypoint JSON
          </button>
        </div>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">과수원 매핑 진행률</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {Math.round((totalScannedTrees / trees.length) * 100)}
            </span>
            <span className="text-xs font-mono text-slate-500">%</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {totalScannedTrees} / {trees.length} 그루 · {totalFruitsAll.toLocaleString()}개 과실
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">평균 완숙 비율</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-orange-700">
              {avgRipePct.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">%</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            임계치 {priorityThreshold}% 이상 ·{' '}
            <span className="font-mono tabular-nums">
              {zoneSummaries.filter((z) => z.ripeRatioPct >= priorityThreshold).length}개 구역
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">최우선 수확 구역</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-slate-900">
              {topZone?.id ?? 'E'}구역
            </span>
            <span className="text-xs font-mono tabular-nums text-orange-700">
              완숙 {topZone?.ripeRatioPct.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            UGV-01 상태: {ugv.status}
            {ugv.targetZone ? ` (${ugv.targetZone}구역)` : ''}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">활성 드론 스웜</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-teal-700">
              {droneCount}
            </span>
            <span className="text-xs font-mono text-slate-500">대 · 1.2m 고도분리</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            기준 고도 {cruiseAlt.toFixed(1)}m · {isRunning ? 'OFFBOARD 비행' : 'HOLD 대기'}
          </div>
        </div>
      </div>

      {/* Main Asymmetric Split Console: Left Parameters + Center Orchard Canvas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Control Column (3 cols) */}
        <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          <div className="p-4 space-y-3">
            <label htmlFor="fruit-select" className="block text-xs font-semibold text-slate-900">
              대상 스마트팜·과수 작물 ({FRUIT_CATEGORY_LIST.length}종)
            </label>
            <select
              id="fruit-select"
              value={activeFruit}
              onChange={(e) => onChangeFruit(e.target.value as FruitCategoryKey)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900"
            >
              {CROP_GROUP_ORDER.map((gKey) => {
                const crops = getCropsByGroup(gKey);
                return (
                  <optgroup
                    key={gKey}
                    label={`${CROP_GROUP_META[gKey].labelKo} (${crops.length})`}
                  >
                    {crops.map((key) => (
                      <option key={key} value={key}>
                        {FRUIT_PRESETS[key].nameKo} ({FRUIT_PRESETS[key].benchmarkMap50.toFixed(1)}% mAP50)
                        {FRUIT_PRESETS[key].hasSamplePhoto ? '' : ' · 업로드'}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
              <span className="truncate">권장 모델: {preset.recommendedModel}</span>
              <button
                type="button"
                onClick={onOpenVision}
                className="text-teal-700 font-medium hover:underline whitespace-nowrap shrink-0"
              >
                실물 탐지 →
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
              {preset.smartFarm.cultivationLabelKo} · {preset.smartFarm.regionsKo} · 주간{' '}
              <span className="font-mono tabular-nums text-slate-700">{preset.smartFarm.tempDayC}</span> ·{' '}
              <span className="font-mono tabular-nums text-slate-700">{preset.smartFarm.targetBrix}</span> ·{' '}
              {preset.smartFarm.robotPlatformKo}
            </p>
          </div>

          <div className="p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-900">미션 경로 전략</div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'priority', label: '완숙 우선' },
                  { id: 'coverage', label: '전체 스캔' },
                  { id: 'spot', label: '집중 점검' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMissionMode(item.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    missionMode === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">스웜 드론 대수</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {droneCount} 대
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
                {[1, 2, 3, 4].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setDroneCount(cnt)}
                    className={`py-1.5 text-xs font-mono font-medium rounded transition-colors ${
                      droneCount === cnt
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">기준 순항 고도</span>
                <span className="font-mono tabular-nums text-slate-900">{cruiseAlt.toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={0.5}
                value={cruiseAlt}
                onChange={(e) => setCruiseAlt(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="기준 순항 고도"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">우선 수확 임계 비율</span>
                <span className="font-mono tabular-nums text-orange-700">{priorityThreshold}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={80}
                step={5}
                value={priorityThreshold}
                onChange={(e) => setPriorityThreshold(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="우선 수확 임계 비율"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">시뮬레이션 배속</span>
                <span className="font-mono tabular-nums text-slate-900">{speedScale.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={speedScale}
                onChange={(e) => setSpeedScale(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="시뮬레이션 배속"
              />
            </div>
          </div>

          {/* Active Drone Telemetry List */}
          <div className="p-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">기체별 상태 (PX4 DDS)</div>
            <div className="divide-y divide-slate-100">
              {droneSnapshot.map((d) => (
                <div key={d.id} className="py-2 first:pt-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900 flex items-center gap-1.5">
                      <span
                        className="inline-block w-2 h-2 rounded-xs"
                        style={{ backgroundColor: d.color }}
                        aria-hidden="true"
                      />
                      {d.id}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {d.mode === 'RTL' ? '▲ RTL 복귀' : `${Math.round(d.batteryPct)}%`}
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-500 font-mono tabular-nums flex items-center justify-between">
                    <span>구역 {d.assignedZones.join(',')} · {d.alt.toFixed(1)}m</span>
                    <span>{d.fps} FPS</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ground UGV Dispatch Control */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">지상 수확 로봇 (UGV-01)</span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {ugv.status} · {ugv.harvestedCrates.toFixed(1)} 박스
              </span>
            </div>
            <button
              type="button"
              onClick={() => dispatchUgvToZone(selectedZone)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Truck className="w-3.5 h-3.5" />
              {selectedZone}구역으로 UGV 호출
            </button>
          </div>
        </aside>

        {/* Center Interactive Orchard Canvas (9 cols) */}
        <div className="xl:col-span-9 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Viewport Toolbar */}
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  {preset.smartFarm.cultivationType === 'smart_greenhouse'
                    ? '유리온실·하우스 수경 베드 맵 (120×80 m)'
                    : '과수원 ENU 좌표 맵 (120×80 m)'}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>클릭: 구역 선택 · Shift+클릭: Waypoint 추가</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHeatmap((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                    showHeatmap
                      ? 'bg-teal-50 border-teal-200 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  히트맵
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaths((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                    showPaths
                      ? 'bg-teal-50 border-teal-200 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  비행경로
                </button>
                {customWaypoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomWaypoints([])}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded whitespace-nowrap shrink-0"
                  >
                    WP 삭제 ({customWaypoints.length})
                  </button>
                )}
              </div>
            </div>

            {/* Canvas Container */}
            <div className="relative w-full h-[390px] sm:h-[440px]">
              <canvas
                ref={canvasRef}
                onMouseMove={(e) => setHoverCoord(toWorldCoord(e))}
                onMouseLeave={() => setHoverCoord(null)}
                onClick={handleCanvasClick}
                className="w-full h-full block cursor-crosshair"
              />
              {hoverCoord && (
                <div className="pointer-events-none absolute bottom-3 left-3 bg-white/95 border border-slate-200 px-2.5 py-1.5 rounded text-[11px] font-mono tabular-nums text-slate-700 flex items-center gap-2">
                  <Crosshair className="w-3 h-3 text-teal-700" />
                  <span>{hoverCoord.zoneId}구역</span>
                  <span>E {hoverCoord.x.toFixed(1)}m</span>
                  <span>N {(WORLD_H - hoverCoord.y).toFixed(1)}m</span>
                  <span className="hidden sm:inline text-slate-500">
                    ({hoverCoord.lat.toFixed(5)}, {hoverCoord.lon.toFixed(5)})
                  </span>
                </div>
              )}
            </div>

            {/* Compact Legend & Selected Zone Inspector Row */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-700" /> 미숙 우세
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-600" /> 착색·반숙
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-600" /> 완숙 밀집 (수확)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-400" /> 미스캔
                </span>
              </div>
              {activeZoneSummary && (
                <div className="font-mono tabular-nums text-slate-700">
                  선택: <strong>{activeZoneSummary.label}</strong> · 우선순위 {activeZoneSummary.priorityRank}위 · 완숙 {activeZoneSummary.ripeRatioPct.toFixed(1)}% ({activeZoneSummary.totalFruits}개)
                </div>
              )}
            </div>
          </section>

          {/* Bottom Grid: CRAZY AI Agent Tool-Use Console + Zone Ripeness Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* CRAZY AI Framework Multi-Agent Console */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg flex flex-col">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    CRAZY AI 멀티에이전트 명령 (Tool-Use)
                  </h2>
                  <p className="text-xs text-slate-500">
                    자연어 질의 → Perception / Mapping / Mission 도구 실시간 실행
                  </p>
                </div>
              </div>

              <div className="p-4 flex-1 overflow-y-auto max-h-[290px] space-y-3">
                {agentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-slate-100 text-slate-900 px-3 py-2 rounded-md ml-8'
                        : msg.role === 'error'
                        ? 'bg-rose-50 text-rose-800 border border-rose-200 px-3 py-2 rounded-md'
                        : 'text-slate-700 border-b border-slate-100 pb-3 last:border-b-0'
                    }`}
                  >
                    {msg.role === 'error' && (
                      <div className="flex items-center gap-1.5 font-semibold mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        호출 오류
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.trace && msg.trace.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 space-y-1 font-mono text-[11px] text-slate-500">
                        {msg.trace.map((step, i) => (
                          <div key={i} className="truncate">
                            <span className="text-teal-700 font-medium">{step.agent}</span>
                            <span className="mx-1">·</span>
                            <span className="text-slate-700">{step.tool}</span>
                            <span className="mx-1">—</span>
                            <span>{step.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-1 text-[10px] font-mono text-slate-400">
                      {msg.timestamp}
                      {msg.latencyMs ? ` · ${msg.latencyMs} ms` : ''}
                    </div>
                  </div>
                ))}
                {agentLoading && (
                  <div className="text-xs text-slate-500 font-mono py-2">
                    에이전트 도구 계획 수립 및 실행 중...
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      disabled={agentLoading}
                      onClick={() => handleSendAgentCommand(qp)}
                      className="text-[11px] px-2 py-1 bg-white border border-slate-200 rounded text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors text-left truncate max-w-full"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAgentCommand();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={agentInput}
                    onChange={(e) => setAgentInput(e.target.value)}
                    placeholder="예: A구역 완숙 비율 알려주고 UGV 호출해줘"
                    className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={agentLoading || !agentInput.trim()}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    실행
                  </button>
                </form>
              </div>
            </section>

            {/* Zone Ripeness Priority Matrix Table */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">구역별 성숙도 집계표</h2>
                  <p className="text-xs text-slate-500">행을 클릭해 구역을 선택하거나 UGV를 호출하세요</p>
                </div>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2.5 px-3 font-medium">구역</th>
                      <th className="py-2.5 px-2 font-medium text-right">스캔</th>
                      <th className="py-2.5 px-2 font-medium text-right">총 과실</th>
                      <th className="py-2.5 px-2 font-medium text-right">완숙률</th>
                      <th className="py-2.5 px-2 font-medium text-right">순위</th>
                      <th className="py-2.5 px-3 font-medium text-right">조치</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {zoneSummaries.map((z) => {
                      const isSel = z.id === selectedZone;
                      const isHot = z.ripeRatioPct >= priorityThreshold;
                      return (
                        <tr
                          key={z.id}
                          onClick={() => setSelectedZone(z.id)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {z.id}구역
                            <span className="ml-1.5 font-normal text-slate-400">
                              {z.ugvStatus !== '대기' ? `· ${z.ugvStatus}` : ''}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                            {z.scannedTrees}/{z.treeCount}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                            {z.totalFruits}
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold ${
                              isHot ? 'text-orange-700' : 'text-slate-700'
                            }`}
                          >
                            {z.ripeRatioPct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                            {z.priorityRank}위
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatchUgvToZone(z.id);
                              }}
                              className="text-teal-700 hover:underline font-medium whitespace-nowrap"
                            >
                              UGV 호출
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* Selected Zone Stage Composition Bar */}
              {activeZoneSummary && (
                <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {activeZoneSummary.label} 단계별 분포
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      평균 숙도 {activeZoneSummary.avgRipeness.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full flex overflow-hidden rounded-xs bg-slate-200">
                    {preset.stages.map((st, idx) => {
                      const pct =
                        activeZoneSummary.totalFruits > 0
                          ? (activeZoneSummary.stageCounts[idx] / activeZoneSummary.totalFruits) * 100
                          : 0;
                      return (
                        <div
                          key={st.key}
                          style={{ width: `${pct}%`, backgroundColor: st.color }}
                          title={`${st.shortKo}: ${activeZoneSummary.stageCounts[idx]}개 (${pct.toFixed(1)}%)`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600">
                    {preset.stages.map((st, idx) => (
                      <span key={st.key}>
                        {st.shortKo} {activeZoneSummary.stageCounts[idx]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
