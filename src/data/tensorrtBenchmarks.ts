import type {
  EdgeDeviceKey,
  InputSizeKey,
  ModelVariantKey,
  PrecisionKey,
} from '../types/crazyYolo';

export interface EdgeDeviceSpec {
  key: EdgeDeviceKey;
  name: string;
  shortName: string;
  tops: string;
  memory: string;
  tdpW: number;
  weightG: number;
  priceUsd: number;
  throughputFactor: number; // relative to Orin Nano 8GB FP16
  notes: string;
}

export interface ModelVariantSpec {
  key: ModelVariantKey;
  name: string;
  weightFile?: string;
  paramsM: number;
  gflops: number;
  baseMap50: number; // fruit ripeness mAP50 at 640 FP32
  cocoMap5095?: string;
  t4TrtMs?: number;
  cpuOnnxMs?: number;
  nmsFree?: boolean;
  baseFpsOrinNanoFp16: number; // at 640 FP16 on Orin Nano 8GB
  architectureNote: string;
}

export interface PrecisionSpec {
  key: PrecisionKey;
  label: string;
  speedMultiplier: number;
  mapDelta: number;
  vramMultiplier: number;
  powerFactor: number;
  flagHint: string;
}

export const EDGE_DEVICES: Record<EdgeDeviceKey, EdgeDeviceSpec> = {
  orin_nano_8: {
    key: 'orin_nano_8',
    name: 'NVIDIA Jetson Orin Nano 8GB (Super)',
    shortName: 'Orin Nano 8GB',
    tops: '67 INT8 TOPS',
    memory: '8 GB LPDDR5',
    tdpW: 15,
    weightG: 176,
    priceUsd: 249,
    throughputFactor: 1.0,
    notes: '소형·중형 과수원 드론(X500)의 표준 가성비·전력 밸런스 구성',
  },
  orin_nx_16: {
    key: 'orin_nx_16',
    name: 'NVIDIA Jetson Orin NX 16GB',
    shortName: 'Orin NX 16GB',
    tops: '100 INT8 TOPS',
    memory: '16 GB LPDDR5',
    tdpW: 25,
    weightG: 195,
    priceUsd: 599,
    throughputFactor: 1.62,
    notes: '고해상도(960px) 소형 과일(딸기·감귤) 및 듀얼 카메라 DeepStream에 적합',
  },
  agx_orin_32: {
    key: 'agx_orin_32',
    name: 'NVIDIA Jetson AGX Orin 32GB',
    shortName: 'AGX Orin 32GB',
    tops: '200 INT8 TOPS',
    memory: '32 GB LPDDR5',
    tdpW: 40,
    weightG: 460,
    priceUsd: 899,
    throughputFactor: 2.55,
    notes: '대형 헥사콥터 또는 지상 수확 로봇(UGV) 멀티에이전트 허브용',
  },
  rpi5_hailo: {
    key: 'rpi5_hailo',
    name: 'Raspberry Pi 5 + Hailo-8L NPU',
    shortName: 'RPi 5 + Hailo-8L',
    tops: '13 INT8 TOPS',
    memory: '8 GB LPDDR4X',
    tdpW: 9,
    weightG: 120,
    priceUsd: 155,
    throughputFactor: 0.62,
    notes: '초경량 온실 드론용 (INT8 컴파일 필수, FP32/FP16 미지원)',
  },
};

export const MODEL_VARIANTS: Record<ModelVariantKey, ModelVariantSpec> = {
  yolo26n: {
    key: 'yolo26n',
    name: 'YOLO26n (NMS-Free)',
    weightFile: 'yolo26n.pt',
    paramsM: 2.4,
    gflops: 5.4,
    baseMap50: 96.2,
    cocoMap5095: '40.9 / 40.1 e2e',
    t4TrtMs: 1.7,
    cpuOnnxMs: 38.9,
    nmsFree: true,
    baseFpsOrinNanoFp16: 74,
    architectureNote: 'End-to-End NMS 제거 · DFL 제거 · MuSGD (초경량 드론 최적)',
  },
  yolo26s: {
    key: 'yolo26s',
    name: 'YOLO26s (NMS-Free)',
    weightFile: 'yolo26s.pt',
    paramsM: 9.5,
    gflops: 20.7,
    baseMap50: 98.0,
    cocoMap5095: '48.6 / 47.8 e2e',
    t4TrtMs: 2.5,
    cpuOnnxMs: 87.2,
    nmsFree: true,
    baseFpsOrinNanoFp16: 46,
    architectureNote: 'End-to-End NMS 제거 · DFL 제거 · 과수원 정확도-속도 권장',
  },
  yolo26m: {
    key: 'yolo26m',
    name: 'YOLO26m (NMS-Free)',
    weightFile: 'yolo26m.pt',
    paramsM: 20.4,
    gflops: 68.2,
    baseMap50: 98.9,
    cocoMap5095: '53.1 / 52.5 e2e',
    t4TrtMs: 4.7,
    cpuOnnxMs: 220.0,
    nmsFree: true,
    baseFpsOrinNanoFp16: 24,
    architectureNote: 'End-to-End NMS 제거 · 고정밀 소형·가림 과실 분류 (Orin NX 권장)',
  },
  yolo11n: {
    key: 'yolo11n',
    name: 'YOLO11n (Base)',
    paramsM: 2.6,
    gflops: 6.5,
    baseMap50: 94.8,
    baseFpsOrinNanoFp16: 62,
    architectureNote: 'C3k2 경량 백본 · 최고 FPS 확보',
  },
  yolo11s: {
    key: 'yolo11s',
    name: 'YOLO11s (Base)',
    paramsM: 9.4,
    gflops: 21.5,
    baseMap50: 96.7,
    baseFpsOrinNanoFp16: 38,
    architectureNote: '실전 과수원 정확도-속도 균형 기준선',
  },
  edge_yolo11_se: {
    key: 'edge_yolo11_se',
    name: 'Edge-YOLOv11-SE (CRAZY)',
    paramsM: 4.1,
    gflops: 9.8,
    baseMap50: 97.4,
    baseFpsOrinNanoFp16: 49,
    architectureNote: 'Ghost C3k2 + BiFPN + SE Attention + Shape-IoU',
  },
  dc_yolo: {
    key: 'dc_yolo',
    name: 'DC-YOLO (Citrus 5-Stage)',
    paramsM: 6.8,
    gflops: 15.2,
    baseMap50: 98.1,
    baseFpsOrinNanoFp16: 41,
    architectureNote: 'Collaborative Attention · 녹색 잎 속 청귤 분리 특화',
  },
  yolo11s_tsfl: {
    key: 'yolo11s_tsfl',
    name: 'YOLO11s-TSFL (Occlusion)',
    paramsM: 8.2,
    gflops: 18.4,
    baseMap50: 97.9,
    baseFpsOrinNanoFp16: 36,
    architectureNote: '가림 인식 보조 손실 + 연속 성숙도 회귀 헤드',
  },
};

export const PRECISIONS: Record<PrecisionKey, PrecisionSpec> = {
  fp32: {
    key: 'fp32',
    label: 'FP32 (PyTorch/ONNX)',
    speedMultiplier: 0.41,
    mapDelta: 0.0,
    vramMultiplier: 1.9,
    powerFactor: 1.08,
    flagHint: '--best=false',
  },
  fp16: {
    key: 'fp16',
    label: 'FP16 (TensorRT 권장)',
    speedMultiplier: 1.0,
    mapDelta: -0.1,
    vramMultiplier: 1.0,
    powerFactor: 0.92,
    flagHint: '--fp16',
  },
  int8_qat: {
    key: 'int8_qat',
    label: 'INT8 QAT (캘리브레이션)',
    speedMultiplier: 1.48,
    mapDelta: -0.5,
    vramMultiplier: 0.62,
    powerFactor: 0.79,
    flagHint: '--int8 --calib=fruit_calib.cache',
  },
  pruned_int8: {
    key: 'pruned_int8',
    label: 'Pruning 30% + KD + INT8',
    speedMultiplier: 1.82,
    mapDelta: -0.7,
    vramMultiplier: 0.48,
    powerFactor: 0.72,
    flagHint: '--int8 --sparsity=enable --calib=fruit_calib.cache',
  },
};

export interface BenchmarkMetrics {
  fps: number;
  totalLatencyMs: number;
  preprocessMs: number;
  inferMs: number;
  nmsMs: number;
  trackGeoMs: number;
  map50: number;
  vramMb: number;
  computePowerW: number;
  meetsRealtime: boolean;
}

export function computeBenchmark(
  deviceKey: EdgeDeviceKey,
  modelKey: ModelVariantKey,
  precisionKey: PrecisionKey,
  imgsz: InputSizeKey
): BenchmarkMetrics {
  const dev = EDGE_DEVICES[deviceKey];
  const mod = MODEL_VARIANTS[modelKey];
  const prec = PRECISIONS[precisionKey];

  const sizeFactor = imgsz === 416 ? 1.55 : imgsz === 640 ? 1.0 : 0.51;
  const sizeMapDelta = imgsz === 416 ? -1.4 : imgsz === 640 ? 0.0 : 0.8;

  const rawInferFps =
    mod.baseFpsOrinNanoFp16 * dev.throughputFactor * prec.speedMultiplier * sizeFactor;
  const inferMs = Math.max(1.8, 1000 / Math.max(4, rawInferFps));
  const preprocessMs = imgsz === 416 ? 1.4 : imgsz === 640 ? 2.1 : 3.9;
  const nmsMs = mod.nmsFree ? 0.0 : precisionKey === 'fp32' ? 2.4 : 1.5;
  const trackGeoMs = deviceKey === 'rpi5_hailo' ? 4.8 : deviceKey === 'agx_orin_32' ? 1.9 : 2.9;

  const totalLatencyMs = preprocessMs + inferMs + nmsMs + trackGeoMs;
  const fps = 1000 / totalLatencyMs;
  const map50 = Math.min(99.3, Math.max(88.0, mod.baseMap50 + prec.mapDelta + sizeMapDelta));
  const vramMb = Math.round(
    (180 + mod.paramsM * 42 * (imgsz / 640)) * prec.vramMultiplier
  );
  const computePowerW = Number((dev.tdpW * prec.powerFactor).toFixed(1));

  return {
    fps: Number(fps.toFixed(1)),
    totalLatencyMs: Number(totalLatencyMs.toFixed(1)),
    preprocessMs: Number(preprocessMs.toFixed(1)),
    inferMs: Number(inferMs.toFixed(1)),
    nmsMs: Number(nmsMs.toFixed(1)),
    trackGeoMs: Number(trackGeoMs.toFixed(1)),
    map50: Number(map50.toFixed(1)),
    vramMb,
    computePowerW,
    meetsRealtime: fps >= 25.0,
  };
}

export function generateTrtCommands(
  deviceKey: EdgeDeviceKey,
  modelKey: ModelVariantKey,
  precisionKey: PrecisionKey,
  imgsz: InputSizeKey
): string {
  const prec = PRECISIONS[precisionKey];
  const mod = MODEL_VARIANTS[modelKey];
  const ptName = mod.weightFile ?? `${modelKey}_ripeness.pt`;
  const onnxName = ptName.replace(/\.pt$/, '.onnx');
  const engineName = `${modelKey}_${precisionKey}_${imgsz}.engine`;
  const e2eNote = mod.nmsFree ? ' # DFL/NMS 제거 end-to-end 구조로 깔끔한 엣지 변환' : '';

  if (deviceKey === 'rpi5_hailo') {
    return `# 1. ONNX Export (Host GPU)${e2eNote}
yolo export model=${ptName} format=onnx imgsz=${imgsz} opset=17 simplify=True

# 2. Hailo Dataflow Compiler -> HEF (INT8 캘리브레이션 500장 필수)
hailo parser onnx ${onnxName} --hw-arch hailo8l
hailo optimize ${modelKey}.har --calib-set-path ./calib_images_${imgsz}/ --hw-arch hailo8l
hailo compiler ${modelKey}_optimized.har --hw-arch hailo8l

# 3. Raspberry Pi 5 HailoRT 벤치마크
hailortcli benchmark ${modelKey}.hef --time-to-run 15`;
  }

  return `# 1. Jetson 최대 성능 모드 활성화 (${EDGE_DEVICES[deviceKey].shortName})
sudo nvpmodel -m 0 && sudo jetson_clocks

# 2. Ultralytics ONNX 변환 (학습 PC 또는 Jetson)${e2eNote}
yolo export model=${ptName} format=onnx imgsz=${imgsz} opset=17 simplify=True dynamic=False

# 3. TensorRT 엔진 빌드 (타깃 Jetson에서 직접 실행 필수)
/usr/src/tensorrt/bin/trtexec \\
  --onnx=${onnxName} \\
  --saveEngine=/opt/crazy_yolo/engines/${engineName} \\
  ${prec.flagHint} \\
  --memPoolSize=workspace:4096M \\
  --useCudaGraph \\
  --avgRuns=200 \\
  --warmUp=2000

# 4. ROS2 CRAZY YOLO 노드에 엔진 연결 실행
ros2 run crazy_yolo_perception crazy_yolo_trt_node --ros-args \\
  -p engine_path:=/opt/crazy_yolo/engines/${engineName} \\
  -p imgsz:=${imgsz} \\
  -p conf_threshold:=0.45`;
}
