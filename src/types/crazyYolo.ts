export type AppTab = 'swarm' | 'vision' | 'irrigation' | 'ros2' | 'tensorrt' | 'sitl';

export type CropGroupKey = 'greenhouse_veg' | 'orchard_fruit' | 'facility_fruit';

export type CultivationType = 'open_orchard' | 'rain_shelter' | 'smart_greenhouse';

export type FruitCategoryKey =
  | 'tomato'
  | 'paprika'
  | 'apple'
  | 'pear'
  | 'citrus'
  | 'grape'
  | 'peach'
  | 'persimmon'
  | 'strawberry'
  | 'mango'
  | 'banana'
  | 'chamoe'
  | 'melon'
  | 'watermelon'
  | 'plum'
  | 'kiwi'
  | 'blueberry'
  | 'maesil'
  | 'fig'
  | 'cherry'
  | 'yuja'
  | 'jujube'
  | 'apricot'
  | 'omija';

export type Yolo26WeightKey = 'yolo26n' | 'yolo26s' | 'yolo26m';

export interface SmartFarmEnvSpec {
  cultivationType: CultivationType;
  cultivationLabelKo: string;
  regionsKo: string;
  harvestSeasonKo: string;
  robotPlatformKo: string;
  tempDayC: string;
  tempNightC: string;
  humidityPct: string;
  co2Ppm: string;
  ecMsCm: string;
  phRange: string;
  targetBrix: string;
  rdaStandardKo: string;
}

export interface FruitStageDefinition {
  id: 0 | 1 | 2 | 3;
  key: string;
  labelKo: string;
  shortKo: string;
  color: string;
  bgTint: string;
  textClass: string;
  harvestNote: string;
  isHarvestTarget: boolean;
  hueGuide?: string;
}

export interface FruitDetection {
  id: string;
  trackId: number;
  classId: number;
  stageIndex: 0 | 1 | 2 | 3;
  label: string;
  labelKo: string;
  confidence: number;
  ripenessScore: number; // 0.00 to 1.00 continuous auxiliary head score
  occlusionPct: number; // 0 to 100
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  harvestAction: string;
  notes?: string;
}

export interface FruitSchemaPreset {
  key: FruitCategoryKey;
  group: CropGroupKey;
  hasSamplePhoto: boolean;
  nameKo: string;
  nameEn: string;
  recommendedModel: string;
  paperRef: string;
  benchmarkMap50: number;
  imageUrl: string;
  imageAlt: string;
  cameraMeta: string;
  smartFarm: SmartFarmEnvSpec;
  stages: [
    FruitStageDefinition,
    FruitStageDefinition,
    FruitStageDefinition,
    FruitStageDefinition,
  ];
  baselineSummary: string;
  baselineAction: string;
  baselineDetections: FruitDetection[];
}

export type ZoneId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface OrchardTree {
  id: string;
  zoneId: ZoneId;
  x: number; // ENU meters (0..120)
  y: number; // ENU meters (0..80)
  counts: [number, number, number, number]; // stage 0..3 fruit counts
  avgRipeness: number; // 0..1
  scanned: boolean;
  scanProgress: number; // 0..1
  lastUpdatedSec: number;
}

export interface ZoneSummary {
  id: ZoneId;
  label: string;
  bounds: { x0: number; y0: number; x1: number; y1: number };
  treeCount: number;
  scannedTrees: number;
  totalFruits: number;
  stageCounts: [number, number, number, number];
  ripeRatioPct: number;
  overripeRatioPct: number;
  avgRipeness: number;
  priorityRank: number;
  ugvStatus: '대기' | '이동 중' | '수확 작업' | '완료';
}

export type MissionMode = 'coverage' | 'priority' | 'spot';

export interface Waypoint {
  id: string;
  x: number;
  y: number;
  alt: number;
  zoneId: ZoneId;
  action: 'scan' | 'hover_inspect' | 'custom' | 'rtl';
}

export interface DroneUnit {
  id: string;
  namespace: string;
  x: number;
  y: number;
  alt: number;
  headingRad: number;
  speedMs: number;
  batteryPct: number;
  assignedZones: ZoneId[];
  waypoints: Waypoint[];
  wpIndex: number;
  mode: 'OFFBOARD' | 'HOLD' | 'RTL' | 'IDLE';
  color: string;
  detectedFruits: number;
  fps: number;
}

export interface UgvUnit {
  id: string;
  x: number;
  y: number;
  targetZone: ZoneId | null;
  targetX: number;
  targetY: number;
  status: '대기' | '이동 중' | '수확 작업' | '복귀';
  harvestedCrates: number;
  batteryPct: number;
}

export interface AgentTraceStep {
  agent: string;
  tool: string;
  detail: string;
}

export interface AgentAction {
  type:
    | 'SELECT_ZONE'
    | 'HIGHLIGHT_PRIORITY_ZONES'
    | 'SET_DRONE_COUNT'
    | 'SET_MISSION_MODE'
    | 'SET_ALTITUDE'
    | 'DISPATCH_UGV'
    | 'START_SIMULATION'
    | 'PAUSE_SIMULATION'
    | 'TOGGLE_HEATMAP'
    | string;
  value: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'agent' | 'error';
  text: string;
  timestamp: string;
  latencyMs?: number;
  trace?: AgentTraceStep[];
  actions?: AgentAction[];
}

export interface Ros2NodeSpec {
  id: string;
  name: string;
  packageName: string;
  roleKo: string;
  rateHz: string;
  computeTarget: string;
  subscribes: string[];
  publishes: string[];
  qos: string;
  descriptionKo: string;
  codeFileId: string;
  stageOrder: number;
}

export interface CodeTemplateFile {
  id: string;
  filename: string;
  path: string;
  language: 'python' | 'yaml' | 'bash';
  categoryKo: string;
  summaryKo: string;
  content: string;
}

export type EdgeDeviceKey = 'orin_nano_8' | 'orin_nx_16' | 'agx_orin_32' | 'rpi5_hailo';
export type ModelVariantKey =
  | 'yolo26n'
  | 'yolo26s'
  | 'yolo26m'
  | 'yolo11n'
  | 'yolo11s'
  | 'edge_yolo11_se'
  | 'dc_yolo'
  | 'yolo11s_tsfl';
export type PrecisionKey = 'fp32' | 'fp16' | 'int8_qat' | 'pruned_int8';
export type InputSizeKey = 416 | 640 | 960;

export interface SitlStep {
  id: string;
  phase: string;
  title: string;
  durationMin: number;
  summary: string;
  verifyHint: string;
  command: string;
}

export type WiltingPresetKey = 'apple_tree' | 'citrus_tree' | 'tomato_bed' | 'paprika_bed';

export type SprayDroneModelKey = 'hydro_x16' | 'mist_g6';

export type NozzleModeKey = 'fine_mist' | 'standard_cone' | 'root_jet';

export interface WiltingStageDefinition {
  id: 0 | 1 | 2 | 3;
  key: 'healthy' | 'mild_wilt' | 'moderate_wilt' | 'severe_wilt';
  labelKo: string;
  shortKo: string;
  color: string;
  bgTint: string;
  cwsiRange: string;
  leafTempDeltaC: string;
  leafDroopRange: string;
  needsSpray: boolean;
  sprayLitersOrchard: number;
  sprayLitersGreenhouse: number;
  pressureBar: number;
  actionKo: string;
  visualCueKo: string;
}

export interface WiltingDetection {
  id: string;
  trackId: number;
  classId: number;
  stageIndex: 0 | 1 | 2 | 3;
  label: string;
  labelKo: string;
  confidence: number;
  wiltingScore: number; // 0.00 (healthy) to 1.00 (severe CWSI)
  leafDroopDeg: number; // estimated downward leaf angle deviation (0..85 deg)
  canopyTempDeltaC: number; // estimated canopy - air temp delta (-1..+7 C)
  recommendedSprayLiters: number;
  nozzlePressureBar: number;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  sprayAction: string;
  notes?: string;
}

export interface WiltingScenarioPreset {
  key: WiltingPresetKey;
  environment: 'open_orchard' | 'smart_greenhouse';
  environmentLabelKo: string;
  nameKo: string;
  nameEn: string;
  defaultDroneModel: SprayDroneModelKey;
  recommendedYolo: string;
  benchmarkMap50: number;
  imageUrl: string;
  imageAlt: string;
  cameraMeta: string;
  thermalMeta: string;
  regionsKo: string;
  optimalSoilMoisturePct: string;
  cwsiAlertThreshold: number;
  baselineSummary: string;
  baselineAction: string;
  baselineDetections: WiltingDetection[];
}

export interface DroneBomItem {
  subsystem: string;
  model: string;
  spec: string;
  role: string;
  weightG: number;
  powerW: number;
  unitUsd: number;
}

export interface SprayDroneSpec {
  key: SprayDroneModelKey;
  name: string;
  subtitleKo: string;
  targetEnvKo: string;
  airframe: string;
  tankCapacityL: number;
  maxFlowLpm: number;
  nozzleCount: number;
  nozzleTypeKo: string;
  dropletMicron: string;
  pressureRangeBar: string;
  sprayWidthM: number;
  cruiseSpeedMs: number;
  sprayAltM: number;
  enduranceMin: number;
  maxWindMs: number;
  mtowKg: number;
  sensorsKo: string;
  pumpControlKo: string;
  refillTimeSec: number;
  bom: DroneBomItem[];
}

export interface IrrigationTreeNode {
  id: string;
  zoneId: ZoneId;
  x: number; // 0..120m
  y: number; // 0..80m
  cwsi: number; // 0.00..1.00
  initialCwsi: number;
  soilMoisturePct: number; // 8..65%
  stageIndex: 0 | 1 | 2 | 3;
  requiredLiters: number;
  appliedLiters: number;
  sprayedCount: number;
  priorityManual: boolean;
  labelHint?: string;
}

export interface SprayDroneUnit {
  id: string;
  x: number;
  y: number;
  alt: number;
  headingRad: number;
  tankL: number;
  tankCapacityL: number;
  batteryPct: number;
  status: 'IDLE' | 'EN_ROUTE' | 'SPRAYING' | 'REFILL_RTL' | 'REFILLING';
  targetNodeId: string | null;
  totalSprayedL: number;
  treesTreated: number;
  refillTrips: number;
  color: string;
  currentFlowLpm: number;
}

export interface SprayLogEntry {
  id: string;
  timeStr: string;
  droneId: string;
  nodeId: string;
  zoneId: ZoneId;
  eventKo: string;
  liters: number;
  cwsiBefore: number;
  cwsiAfter: number;
}

