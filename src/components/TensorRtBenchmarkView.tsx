import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  EDGE_DEVICES,
  MODEL_VARIANTS,
  PRECISIONS,
  computeBenchmark,
  generateTrtCommands,
} from '../data/tensorrtBenchmarks';
import { downloadTextFile } from '../utils/exportBundle';
import type {
  EdgeDeviceKey,
  InputSizeKey,
  ModelVariantKey,
  PrecisionKey,
} from '../types/crazyYolo';

interface TensorRtBenchmarkViewProps {
  onNotify: (msg: string) => void;
}

const DEVICE_KEYS: EdgeDeviceKey[] = ['orin_nano_8', 'orin_nx_16', 'agx_orin_32', 'rpi5_hailo'];
const MODEL_KEYS: ModelVariantKey[] = [
  'yolo26n',
  'yolo26s',
  'yolo26m',
  'yolo11n',
  'yolo11s',
  'edge_yolo11_se',
  'dc_yolo',
  'yolo11s_tsfl',
];
const PRECISION_KEYS: PrecisionKey[] = ['fp32', 'fp16', 'int8_qat', 'pruned_int8'];
const INPUT_SIZES: InputSizeKey[] = [416, 640, 960];

export const TensorRtBenchmarkView: React.FC<TensorRtBenchmarkViewProps> = ({ onNotify }) => {
  const [device, setDevice] = useState<EdgeDeviceKey>('orin_nano_8');
  const [model, setModel] = useState<ModelVariantKey>('yolo26s');
  const [precision, setPrecision] = useState<PrecisionKey>('fp16');
  const [imgsz, setImgsz] = useState<InputSizeKey>(640);
  const [batteryMah, setBatteryMah] = useState<number>(6000);
  const [cruiseSpeedMs, setCruiseSpeedMs] = useState<number>(4.5);
  const [hoveredPoint, setHoveredPoint] = useState<{
    label: string;
    fps: number;
    map50: number;
    powerW: number;
    x: number;
    y: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(
    () => computeBenchmark(device, model, precision, imgsz),
    [device, model, precision, imgsz]
  );

  // Flight-time & power budget physics estimate for Holybro X500 class (6S 22.2V)
  const powerCalc = useMemo(() => {
    const devSpec = EDGE_DEVICES[device];
    const batteryWh = (batteryMah / 1000) * 22.2;
    const usableWh = batteryWh * 0.78; // reserve 22% for RTL safety
    const extraWeightKg = (devSpec.weightG - 176) / 1000;
    const baseHoverW = 285 + Math.max(-25, extraWeightKg * 145);
    const gimbalCamW = 6.5;
    const avionicsW = 8.0;
    const totalPowerW = baseHoverW + metrics.computePowerW + gimbalCamW + avionicsW;
    const flightTimeMin = (usableWh / totalPowerW) * 60;
    // Swath width ~8.5m at 5m altitude
    const swathM = 8.5;
    const areaHa = (cruiseSpeedMs * flightTimeMin * 60 * swathM) / 10000;
    const computeSharePct = (metrics.computePowerW / totalPowerW) * 100;
    return {
      batteryWh: batteryWh.toFixed(0),
      usableWh: usableWh.toFixed(0),
      totalPowerW: totalPowerW.toFixed(1),
      flightTimeMin: flightTimeMin.toFixed(1),
      areaHa: areaHa.toFixed(2),
      computeSharePct: computeSharePct.toFixed(1),
    };
  }, [device, batteryMah, cruiseSpeedMs, metrics.computePowerW]);

  // All model x precision points on current device & imgsz for Pareto scatter
  const scatterPoints = useMemo(() => {
    const pts: Array<{
      id: string;
      modelKey: ModelVariantKey;
      precKey: PrecisionKey;
      label: string;
      fps: number;
      map50: number;
      powerW: number;
      isSelected: boolean;
    }> = [];

    MODEL_KEYS.forEach((mk) => {
      PRECISION_KEYS.forEach((pk) => {
        if (device === 'rpi5_hailo' && (pk === 'fp32' || pk === 'fp16')) return;
        const m = computeBenchmark(device, mk, pk, imgsz);
        pts.push({
          id: `${mk}-${pk}`,
          modelKey: mk,
          precKey: pk,
          label: `${MODEL_VARIANTS[mk].name} · ${pk.toUpperCase()}`,
          fps: m.fps,
          map50: m.map50,
          powerW: m.computePowerW,
          isSelected: mk === model && pk === precision,
        });
      });
    });
    return pts;
  }, [device, imgsz, model, precision]);

  const trtScript = useMemo(
    () => generateTrtCommands(device, model, precision, imgsz),
    [device, model, precision, imgsz]
  );

  // SVG chart bounds
  const svgW = 540;
  const svgH = 260;
  const padL = 46;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const maxFps = Math.max(80, Math.ceil(Math.max(...scatterPoints.map((p) => p.fps), 60) / 20) * 20);
  const minMap = 91;
  const maxMap = 99.5;

  const px = (fps: number) => padL + (Math.min(maxFps, fps) / maxFps) * (svgW - padL - padR);
  const py = (map: number) =>
    svgH - padB - ((Math.max(minMap, Math.min(maxMap, map)) - minMap) / (maxMap - minMap)) * (svgH - padT - padB);

  const latencySegments = [
    { label: '전처리', ms: metrics.preprocessMs, color: '#64748B' },
    { label: 'TensorRT 추론', ms: metrics.inferMs, color: '#0F766E' },
    { label: 'NMS', ms: metrics.nmsMs, color: '#D97706' },
    { label: 'ByteTrack·지리참조', ms: metrics.trackGeoMs, color: '#1D4ED8' },
  ];

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(trtScript);
    setCopied(true);
    onNotify('TensorRT 변환 및 실행 명령을 복사했습니다.');
    setTimeout(() => setCopied(false), 1800);
  };

  const activeDevice = EDGE_DEVICES[device];
  const activeModel = MODEL_VARIANTS[model];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            경량화 · TensorRT FP16/INT8 양자화 · Pruning + Knowledge Distillation
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Jetson 배포용 TensorRT 최적화 및 비행시간 분석
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            downloadTextFile(`build_trt_${device}_${model}_${precision}.sh`, trtScript);
            onNotify('TensorRT 빌드 스크립트(.sh)를 다운로드했습니다.');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          변환 스크립트 (.sh)
        </button>
      </div>

      {/* Parameter Control Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="edge-dev" className="block text-xs font-semibold text-slate-900">
            타깃 엣지 디바이스
          </label>
          <select
            id="edge-dev"
            value={device}
            onChange={(e) => {
              const next = e.target.value as EdgeDeviceKey;
              setDevice(next);
              if (next === 'rpi5_hailo' && (precision === 'fp32' || precision === 'fp16')) {
                setPrecision('int8_qat');
              }
            }}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900"
          >
            {DEVICE_KEYS.map((k) => (
              <option key={k} value={k}>
                {EDGE_DEVICES[k].shortName} ({EDGE_DEVICES[k].tops})
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500">{activeDevice.notes}</div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="yolo-mod" className="block text-xs font-semibold text-slate-900">
            모델 아키텍처
          </label>
          <select
            id="yolo-mod"
            value={model}
            onChange={(e) => setModel(e.target.value as ModelVariantKey)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900"
          >
            {MODEL_KEYS.map((k) => (
              <option key={k} value={k}>
                {MODEL_VARIANTS[k].name} ({MODEL_VARIANTS[k].paramsM}M)
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500">{activeModel.architectureNote}</div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="trt-prec" className="block text-xs font-semibold text-slate-900">
            양자화 / 경량화 정밀도
          </label>
          <select
            id="trt-prec"
            value={precision}
            onChange={(e) => setPrecision(e.target.value as PrecisionKey)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900"
          >
            {PRECISION_KEYS.map((k) => (
              <option
                key={k}
                value={k}
                disabled={device === 'rpi5_hailo' && (k === 'fp32' || k === 'fp16')}
              >
                {PRECISIONS[k].label}
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500 font-mono truncate">
            {PRECISIONS[precision].flagHint}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-900">입력 해상도 (imgsz)</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
            {INPUT_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setImgsz(sz)}
                className={`py-1.5 text-xs font-mono font-medium rounded transition-colors ${
                  imgsz === sz
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sz}px
              </button>
            ))}
          </div>
          <div className="text-[11px] text-slate-500">
            소형 과실(딸기/원거리 감귤)은 640~960px 권장
          </div>
        </div>
      </section>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">예상 파이프라인 처리량</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-mono font-semibold tabular-nums ${
                metrics.meetsRealtime ? 'text-teal-700' : 'text-amber-700'
              }`}
            >
              {metrics.fps.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">FPS</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {metrics.meetsRealtime ? '● 실시간 충족 (≥25 FPS)' : '▲ 경량화/INT8 권장'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">프레임당 총 지연시간</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {metrics.totalLatencyMs.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">ms</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            추론 {metrics.inferMs}ms · VRAM {metrics.vramMb} MB
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">추정 정확도 (mAP50)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {metrics.map50.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">%</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {activeModel.paramsM}M params · {activeModel.gflops} GFLOPs
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">예상 드론 비행시간 (RTL 여유)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {powerCalc.flightTimeMin}
            </span>
            <span className="text-xs font-mono text-slate-500">분</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            1회 비행 {powerCalc.areaHa} ha · 연산 전력 {metrics.computePowerW}W
          </div>
        </div>
      </div>

      {/* Charts Split: Pareto Scatter Plot + Latency & Power Budget */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Pareto FPS vs mAP50 SVG Scatter */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                정확도(mAP50) vs 속도(FPS) 파레토 분포
              </h2>
              <p className="text-xs text-slate-500">
                {activeDevice.shortName} · {imgsz}px 기준 (점을 클릭해 조합 즉시 적용)
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              점선: 30 FPS 실시간 기준
            </span>
          </div>

          <div className="relative flex-1 min-h-[240px]">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-full block"
              onMouseLeave={() => setHoveredPoint(null)}
            >
              {/* Horizontal mAP gridlines */}
              {[92, 94, 96, 98].map((m) => (
                <g key={m}>
                  <line
                    x1={padL}
                    y1={py(m)}
                    x2={svgW - padR}
                    y2={py(m)}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={py(m) + 3}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[10px]"
                  >
                    {m}%
                  </text>
                </g>
              ))}

              {/* Vertical FPS gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const fpsTick = Math.round(maxFps * t);
                return (
                  <g key={t}>
                    <line
                      x1={px(fpsTick)}
                      y1={padT}
                      x2={px(fpsTick)}
                      y2={svgH - padB}
                      stroke="#E2E8F0"
                      strokeWidth={1}
                    />
                    <text
                      x={px(fpsTick)}
                      y={svgH - padB + 15}
                      textAnchor="middle"
                      className="fill-slate-500 font-mono text-[10px]"
                    >
                      {fpsTick}
                    </text>
                  </g>
                );
              })}

              {/* 30 FPS Real-time threshold */}
              <line
                x1={px(30)}
                y1={padT}
                x2={px(30)}
                y2={svgH - padB}
                stroke="#0F766E"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <text
                x={px(30) + 4}
                y={padT + 10}
                className="fill-teal-700 font-mono text-[9px]"
              >
                30 FPS
              </text>

              {/* Axis captions */}
              <text
                x={(padL + svgW - padR) / 2}
                y={svgH - 4}
                textAnchor="middle"
                className="fill-slate-500 text-[10px]"
              >
                End-to-End Throughput (FPS)
              </text>

              {/* Data Points */}
              {scatterPoints.map((pt) => {
                const cx = px(pt.fps);
                const cy = py(pt.map50);
                const colorMap: Record<PrecisionKey, string> = {
                  fp32: '#94A3B8',
                  fp16: '#0F766E',
                  int8_qat: '#D97706',
                  pruned_int8: '#1D4ED8',
                };
                return (
                  <g
                    key={pt.id}
                    className="cursor-pointer"
                    onMouseEnter={() =>
                      setHoveredPoint({
                        label: pt.label,
                        fps: pt.fps,
                        map50: pt.map50,
                        powerW: pt.powerW,
                        x: cx,
                        y: cy,
                      })
                    }
                    onClick={() => {
                      setModel(pt.modelKey);
                      setPrecision(pt.precKey);
                    }}
                  >
                    {pt.isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={pt.isSelected ? 6 : 4.5}
                      fill={colorMap[pt.precKey]}
                      stroke="#FFFFFF"
                      strokeWidth={1.2}
                    />
                  </g>
                );
              })}

              {/* Crosshair tooltip inside SVG */}
              {hoveredPoint && (
                <g className="pointer-events-none">
                  <line
                    x1={hoveredPoint.x}
                    y1={padT}
                    x2={hoveredPoint.x}
                    y2={svgH - padB}
                    stroke="#0F172A"
                    strokeOpacity={0.2}
                    strokeDasharray="2 2"
                  />
                  <line
                    x1={padL}
                    y1={hoveredPoint.y}
                    x2={svgW - padR}
                    y2={hoveredPoint.y}
                    stroke="#0F172A"
                    strokeOpacity={0.2}
                    strokeDasharray="2 2"
                  />
                </g>
              )}
            </svg>

            {hoveredPoint && (
              <div className="pointer-events-none absolute top-2 right-2 bg-slate-900 text-white px-2.5 py-1.5 rounded text-[11px] font-mono tabular-nums">
                <div>{hoveredPoint.label}</div>
                <div className="text-teal-300">
                  {hoveredPoint.fps} FPS · mAP50 {hoveredPoint.map50}% · {hoveredPoint.powerW}W
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> FP32
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-700" /> FP16
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> INT8 QAT
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-700" /> Pruned + INT8
            </span>
          </div>
        </section>

        {/* Right: Latency Breakdown + Flight-Time Calculator */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 flex flex-col">
          {/* Latency Breakdown */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">단계별 지연시간 분해</h2>
              <span className="text-xs font-mono tabular-nums text-slate-700 font-semibold">
                {metrics.totalLatencyMs.toFixed(1)} ms
              </span>
            </div>
            <div className="h-4 w-full flex overflow-hidden rounded-xs bg-slate-100">
              {latencySegments.map((seg) => (
                <div
                  key={seg.label}
                  style={{
                    width: `${(seg.ms / metrics.totalLatencyMs) * 100}%`,
                    backgroundColor: seg.color,
                  }}
                  title={`${seg.label}: ${seg.ms} ms`}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {latencySegments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">{seg.ms} ms</span>
                </div>
              ))}
            </div>
          </div>

          {/* Flight-Time Power Calculator */}
          <div className="p-4 space-y-3 flex-1">
            <h2 className="text-sm font-semibold text-slate-900">
              배터리·비행시간 시뮬레이터 (X500 6S 기준)
            </h2>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">6S LiPo 배터리 용량</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {batteryMah.toLocaleString()} mAh ({powerCalc.batteryWh} Wh)
                  </span>
                </div>
                <input
                  type="range"
                  min={4000}
                  max={12000}
                  step={500}
                  value={batteryMah}
                  onChange={(e) => setBatteryMah(Number(e.target.value))}
                  className="w-full precision-slider"
                  aria-label="배터리 용량"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">평균 스캔 비행속도</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {cruiseSpeedMs.toFixed(1)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={8.0}
                  step={0.5}
                  value={cruiseSpeedMs}
                  onChange={(e) => setCruiseSpeedMs(Number(e.target.value))}
                  className="w-full precision-slider"
                  aria-label="평균 스캔 비행속도"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">총 소비전력 (호버링 + 연산 + 짐벌)</span>
                <span className="font-mono tabular-nums text-slate-900">{powerCalc.totalPowerW} W</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">AI 연산기 전력 비중 ({activeDevice.shortName})</span>
                <span className="font-mono tabular-nums text-teal-700">
                  {metrics.computePowerW} W ({powerCalc.computeSharePct}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">실사용 에너지 (22% RTL 안전여유 제외)</span>
                <span className="font-mono tabular-nums text-slate-900">{powerCalc.usableWh} Wh</span>
              </div>
              <div className="flex justify-between font-semibold pt-1">
                <span className="text-slate-900">1회 출격 커버리지 (스캔폭 8.5m)</span>
                <span className="font-mono tabular-nums text-teal-800">{powerCalc.areaHa} ha</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Generated trtexec / Export Command Box */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              자동 생성 변환·벤치마크 명령어 ({activeDevice.shortName} · {precision.toUpperCase()})
            </h2>
            <p className="text-xs text-slate-500">
              TensorRT .engine 파일은 반드시 실제 배포할 Jetson 기체에서 직접 빌드해야 합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyScript()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '복사됨' : '복사'}
          </button>
        </div>
        <pre className="p-4 bg-slate-950 text-slate-100 text-[12px] font-mono leading-relaxed overflow-x-auto code-scroll">
          <code>{trtScript}</code>
        </pre>
      </section>
    </div>
  );
};
