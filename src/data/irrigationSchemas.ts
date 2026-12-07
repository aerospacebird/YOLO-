import type {
  IrrigationTreeNode,
  NozzleModeKey,
  SprayDroneModelKey,
  SprayDroneSpec,
  WiltingDetection,
  WiltingPresetKey,
  WiltingScenarioPreset,
  WiltingStageDefinition,
  ZoneId,
} from '../types/crazyYolo';

export const HYDRO_DRONE_IMAGE_URL =
  '/src/assets/images/hydro_spray_drone_x16_1796633265452.jpg';

export const WILTING_STAGES: [
  WiltingStageDefinition,
  WiltingStageDefinition,
  WiltingStageDefinition,
  WiltingStageDefinition,
] = [
  {
    id: 0,
    key: 'healthy',
    labelKo: '정상 (healthy)',
    shortKo: '정상',
    color: '#15803D',
    bgTint: 'rgba(21,128,61,0.14)',
    cwsiRange: '0.00 – 0.25',
    leafTempDeltaC: 'ΔT ≤ +1.2°C',
    leafDroopRange: '0° – 12°',
    needsSpray: false,
    sprayLitersOrchard: 0,
    sprayLitersGreenhouse: 0,
    pressureBar: 0,
    actionKo: '분사 생략 (정상 통과)',
    visualCueKo: '잎 직립, 짙은 녹색 광택, 팽압 양호',
  },
  {
    id: 1,
    key: 'mild_wilt',
    labelKo: '초기 시듦 (mild_wilt)',
    shortKo: '초기 시듦',
    color: '#CA8A04',
    bgTint: 'rgba(202,138,4,0.15)',
    cwsiRange: '0.26 – 0.50',
    leafTempDeltaC: '+1.3 – +2.8°C',
    leafDroopRange: '13° – 28°',
    needsSpray: true,
    sprayLitersOrchard: 0.8,
    sprayLitersGreenhouse: 0.35,
    pressureBar: 2.6,
    actionKo: '예방 미스트 분사',
    visualCueKo: '잎 끝 미세 처짐, 안쪽 말림 시작, 광택 감소',
  },
  {
    id: 2,
    key: 'moderate_wilt',
    labelKo: '중등도 시듦 (moderate_wilt)',
    shortKo: '중등도 시듦',
    color: '#EA580C',
    bgTint: 'rgba(234,88,12,0.16)',
    cwsiRange: '0.51 – 0.75',
    leafTempDeltaC: '+2.9 – +4.6°C',
    leafDroopRange: '29° – 52°',
    needsSpray: true,
    sprayLitersOrchard: 2.0,
    sprayLitersGreenhouse: 0.85,
    pressureBar: 3.4,
    actionKo: '정밀 관수 집중 분사',
    visualCueKo: '뚜렷한 엽처짐, 하엽 황변, 표토·배지 건조',
  },
  {
    id: 3,
    key: 'severe_wilt',
    labelKo: '심각 위조 (severe_wilt)',
    shortKo: '심각 위조',
    color: '#BE123C',
    bgTint: 'rgba(190,18,60,0.16)',
    cwsiRange: '0.76 – 1.00',
    leafTempDeltaC: 'ΔT ≥ +4.7°C',
    leafDroopRange: '53° – 82°',
    needsSpray: true,
    sprayLitersOrchard: 3.6,
    sprayLitersGreenhouse: 1.45,
    pressureBar: 4.2,
    actionKo: '긴급 집중 분사 + 점적 점검',
    visualCueKo: '줄기·가지 늘어짐, 잎 갈변·바스라짐, 고사 위험',
  },
];

export const WILTING_PRESET_LIST: WiltingPresetKey[] = [
  'apple_tree',
  'citrus_tree',
  'tomato_bed',
  'paprika_bed',
];

export const WILTING_PRESETS: Record<WiltingPresetKey, WiltingScenarioPreset> = {
  apple_tree: {
    key: 'apple_tree',
    environment: 'open_orchard',
    environmentLabelKo: '노지 과수원',
    nameKo: '사과나무 (과수목)',
    nameEn: 'Apple Orchard Trees',
    defaultDroneModel: 'hydro_x16',
    recommendedYolo: 'YOLO26s-ThermalFusion (RGB+LWIR)',
    benchmarkMap50: 96.4,
    imageUrl: '/src/assets/images/wilting_orchard_apple_1796633257879.jpg',
    imageAlt: '좌측 정상 사과나무부터 초기, 중등도, 우측 심각 위조 사과나무가 나란히 있는 드론 촬영 이미지',
    cameraMeta: 'RGB 1280×960 · 고도 3.4m · 거리 4.2m',
    thermalMeta: 'FLIR Boson 640×512 · 외기 32.4°C · RH 42%',
    regionsKo: '경북 청송·안동·영주, 충북 충주',
    optimalSoilMoisturePct: '30 ~ 42%',
    cwsiAlertThreshold: 0.45,
    baselineSummary:
      '총 4그루 사과나무 식별: 정상 1그루, 초기 시듦 1그루, 중등도 시듦 1그루, 심각 위조 1그루. 우측 2그루의 점적 호스 말단 수압 저하가 의심되며 즉시 총 6.4 L 정밀 분사가 권장됩니다.',
    baselineAction:
      'CRAZY-HYDRO X16을 우측 심각 위조(#W-104, 3.6 L) → 중등도(#W-103, 2.0 L) → 초기(#W-102, 0.8 L) 순으로 출격시키고, 정상(#W-101)은 밸브 차단 상태로 통과하세요.',
    baselineDetections: [
      {
        id: 'wa-1',
        trackId: 101,
        classId: 0,
        stageIndex: 0,
        label: 'healthy',
        labelKo: '정상',
        confidence: 0.98,
        wiltingScore: 0.14,
        leafDroopDeg: 7,
        canopyTempDeltaC: 0.6,
        recommendedSprayLiters: 0,
        nozzlePressureBar: 0,
        box_2d: [102, 10, 838, 304],
        sprayAction: '분사 생략',
        notes: '짙은 녹색 잎 직립, 하단 표토 습윤 확인',
      },
      {
        id: 'wa-2',
        trackId: 102,
        classId: 1,
        stageIndex: 1,
        label: 'mild_wilt',
        labelKo: '초기 시듦',
        confidence: 0.93,
        wiltingScore: 0.39,
        leafDroopDeg: 21,
        canopyTempDeltaC: 2.1,
        recommendedSprayLiters: 0.8,
        nozzlePressureBar: 2.6,
        box_2d: [148, 294, 830, 514],
        sprayAction: '예방 미스트 0.8L',
        notes: '상단 신초 잎 말림 및 광택 저하 시작',
      },
      {
        id: 'wa-3',
        trackId: 103,
        classId: 2,
        stageIndex: 2,
        label: 'moderate_wilt',
        labelKo: '중등도 시듦',
        confidence: 0.95,
        wiltingScore: 0.68,
        leafDroopDeg: 43,
        canopyTempDeltaC: 3.9,
        recommendedSprayLiters: 2.0,
        nozzlePressureBar: 3.4,
        box_2d: [192, 514, 836, 738],
        sprayAction: '정밀 관수 2.0L',
        notes: '전체 황록변 및 엽처짐 뚜렷, 근권 토양 균열',
      },
      {
        id: 'wa-4',
        trackId: 104,
        classId: 3,
        stageIndex: 3,
        label: 'severe_wilt',
        labelKo: '심각 위조',
        confidence: 0.97,
        wiltingScore: 0.92,
        leafDroopDeg: 68,
        canopyTempDeltaC: 5.8,
        recommendedSprayLiters: 3.6,
        nozzlePressureBar: 4.2,
        box_2d: [186, 740, 842, 990],
        sprayAction: '긴급 집중 3.6L',
        notes: '광범위 갈변·낙엽 징후, 점적 라인 막힘 점검 필요',
      },
    ],
  },
  citrus_tree: {
    key: 'citrus_tree',
    environment: 'open_orchard',
    environmentLabelKo: '노지·하우스 과수원',
    nameKo: '감귤·만감류 (과수목)',
    nameEn: 'Jeju Citrus Canopy',
    defaultDroneModel: 'hydro_x16',
    recommendedYolo: 'YOLO26s-LeafCurl-SE',
    benchmarkMap50: 95.8,
    imageUrl: '/src/assets/images/wilting_orchard_citrus_1796633261891.jpg',
    imageAlt: '제주 화산회토 감귤밭에서 정상, 초기 잎말림, 중등도 황변, 심각 위조 감귤나무 수관이 연속된 사진',
    cameraMeta: 'RGB 1280×960 · 고도 2.8m · 거리 3.1m',
    thermalMeta: 'FLIR Boson 640×512 · 외기 31.0°C · RH 51%',
    regionsKo: '제주 서귀포·제주시',
    optimalSoilMoisturePct: '26 ~ 36%',
    cwsiAlertThreshold: 0.48,
    baselineSummary:
      '총 4개 감귤 수관 식별: 정상 1, 초기 잎말림 1, 중등도 황변·처짐 1, 심각 탈수 1. 화산회토 배수가 빨라 우측 돌담 인접 구역에 총 6.4 L 분할 미스트 관수가 필요합니다.',
    baselineAction:
      '감귤 당도 저하를 막기 위해 심각(#W-204, 3.6 L)은 근권 집중 분사, 중등도(#W-203, 2.0 L)와 초기(#W-202, 0.8 L)는 수관 엽면 냉각 미스트로 분사하세요.',
    baselineDetections: [
      {
        id: 'wc-1',
        trackId: 201,
        classId: 0,
        stageIndex: 0,
        label: 'healthy',
        labelKo: '정상',
        confidence: 0.97,
        wiltingScore: 0.16,
        leafDroopDeg: 6,
        canopyTempDeltaC: 0.8,
        recommendedSprayLiters: 0,
        nozzlePressureBar: 0,
        box_2d: [62, 26, 898, 344],
        sprayAction: '분사 생략',
        notes: '광택 있는 진녹색 잎, 과실 비대 정상',
      },
      {
        id: 'wc-2',
        trackId: 202,
        classId: 1,
        stageIndex: 1,
        label: 'mild_wilt',
        labelKo: '초기 시듦',
        confidence: 0.91,
        wiltingScore: 0.42,
        leafDroopDeg: 24,
        canopyTempDeltaC: 2.4,
        recommendedSprayLiters: 0.8,
        nozzlePressureBar: 2.6,
        box_2d: [88, 316, 818, 512],
        sprayAction: '예방 미스트 0.8L',
        notes: '감귤 특유의 잎 안쪽 말림(롤링) 초기 징후',
      },
      {
        id: 'wc-3',
        trackId: 203,
        classId: 2,
        stageIndex: 2,
        label: 'moderate_wilt',
        labelKo: '중등도 시듦',
        confidence: 0.94,
        wiltingScore: 0.69,
        leafDroopDeg: 46,
        canopyTempDeltaC: 4.1,
        recommendedSprayLiters: 2.0,
        nozzlePressureBar: 3.4,
        box_2d: [212, 488, 916, 712],
        sprayAction: '정밀 관수 2.0L',
        notes: '하부 가지 황변 및 뚜렷한 수관 처짐',
      },
      {
        id: 'wc-4',
        trackId: 204,
        classId: 3,
        stageIndex: 3,
        label: 'severe_wilt',
        labelKo: '심각 위조',
        confidence: 0.96,
        wiltingScore: 0.91,
        leafDroopDeg: 71,
        canopyTempDeltaC: 5.5,
        recommendedSprayLiters: 3.6,
        nozzlePressureBar: 4.2,
        box_2d: [166, 650, 850, 962],
        sprayAction: '긴급 집중 3.6L',
        notes: '심한 잎 뒤틀림·황갈변, 즉시 관수 및 튜브 복구',
      },
    ],
  },
  tomato_bed: {
    key: 'tomato_bed',
    environment: 'smart_greenhouse',
    environmentLabelKo: '스마트팜 유리온실 (채소)',
    nameKo: '토마토 (수경 베드)',
    nameEn: 'Smart-Farm Tomato Rows',
    defaultDroneModel: 'mist_g6',
    recommendedYolo: 'YOLO26n-IndoorMist (NMS-Free)',
    benchmarkMap50: 97.9,
    imageUrl: '/src/assets/images/wilting_greenhouse_tomato_1796633262902.jpg',
    imageAlt: '유리온실 암면 수경재배 베드에 정상, 초기, 중등도, 심각 시듦 토마토 열이 비교 배치된 사진',
    cameraMeta: 'Indoor Micro-RGB-D · 통로 고도 1.6m · 거리 1.9m',
    thermalMeta: 'Lepton 3.5 LWIR · 온실 29.8°C · VPD 1.9 kPa',
    regionsKo: '충남 부여·논산, 전북 김제, 강원 춘천',
    optimalSoilMoisturePct: '55 ~ 68% (암면 WC)',
    cwsiAlertThreshold: 0.38,
    baselineSummary:
      '유리온실 토마토 4열 탐지: 정상 1열, 초기 시듦 1열, 중등도 시듦 1열, 심각 위조 1열. 우측 유리벽 일사 과다 구간(VPD 상승)에 초미립 안개 냉각·보습 분사 총 2.65 L가 필요합니다.',
    baselineAction:
      'CRAZY-MIST G6 실내 드론으로 우측 4열(#W-304, 1.45 L) · 3열(#W-303, 0.85 L) · 2열(#W-302, 0.35 L)에 80µm 초미립 미스트를 분사하고, 양액 드리퍼 유량을 동시에 점검하세요.',
    baselineDetections: [
      {
        id: 'wt-1',
        trackId: 301,
        classId: 0,
        stageIndex: 0,
        label: 'healthy',
        labelKo: '정상',
        confidence: 0.99,
        wiltingScore: 0.11,
        leafDroopDeg: 5,
        canopyTempDeltaC: 0.4,
        recommendedSprayLiters: 0,
        nozzlePressureBar: 0,
        box_2d: [82, 56, 774, 348],
        sprayAction: '분사 생략',
        notes: '복엽 직립, 화방 결실·팽압 최상',
      },
      {
        id: 'wt-2',
        trackId: 302,
        classId: 1,
        stageIndex: 1,
        label: 'mild_wilt',
        labelKo: '초기 시듦',
        confidence: 0.94,
        wiltingScore: 0.36,
        leafDroopDeg: 19,
        canopyTempDeltaC: 1.9,
        recommendedSprayLiters: 0.35,
        nozzlePressureBar: 2.6,
        box_2d: [274, 326, 766, 512],
        sprayAction: '예방 미스트 0.35L',
        notes: '생장점 부근 소엽 미세 하향 처짐',
      },
      {
        id: 'wt-3',
        trackId: 303,
        classId: 2,
        stageIndex: 2,
        label: 'moderate_wilt',
        labelKo: '중등도 시듦',
        confidence: 0.96,
        wiltingScore: 0.65,
        leafDroopDeg: 44,
        canopyTempDeltaC: 3.4,
        recommendedSprayLiters: 0.85,
        nozzlePressureBar: 3.4,
        box_2d: [302, 514, 768, 690],
        sprayAction: '정밀 미스트 0.85L',
        notes: '중·하엽 황화 및 전체 엽병 늘어짐',
      },
      {
        id: 'wt-4',
        trackId: 304,
        classId: 3,
        stageIndex: 3,
        label: 'severe_wilt',
        labelKo: '심각 위조',
        confidence: 0.97,
        wiltingScore: 0.9,
        leafDroopDeg: 74,
        canopyTempDeltaC: 5.1,
        recommendedSprayLiters: 1.45,
        nozzlePressureBar: 4.2,
        box_2d: [302, 672, 810, 926],
        sprayAction: '긴급 분사 1.45L',
        notes: '드리퍼 단선 의심, 줄기 탈수·위조 급진전',
      },
    ],
  },
  paprika_bed: {
    key: 'paprika_bed',
    environment: 'smart_greenhouse',
    environmentLabelKo: '스마트팜 유리온실 (채소)',
    nameKo: '파프리카 (코코피트)',
    nameEn: 'Smart-Farm Paprika Plants',
    defaultDroneModel: 'mist_g6',
    recommendedYolo: 'YOLO26s-GreenhouseWilt',
    benchmarkMap50: 98.2,
    imageUrl: '/src/assets/images/wilting_greenhouse_paprika_1796633265434.jpg',
    imageAlt: '스마트팜 코코피트 배지 위에 정상, 초기, 중등도, 심각 시듦 파프리카 4주가 나란히 배치된 사진',
    cameraMeta: 'Indoor Micro-RGB-D · 통로 고도 1.4m · 거리 1.5m',
    thermalMeta: 'Lepton 3.5 LWIR · 온실 28.9°C · RH 54%',
    regionsKo: '강원 철원·평창, 경남 진주·함안, 전북 김제',
    optimalSoilMoisturePct: '58 ~ 70% (코코피트 WC)',
    cwsiAlertThreshold: 0.4,
    baselineSummary:
      '코코피트 배지 파프리카 4주 탐지: 정상 1주, 초기 시듦 1주, 중등도 황화 1주, 심각 위조 1주. 우측 2주의 배지 건조에 대응해 총 2.65 L 정밀 보습·근권 분사를 권장합니다.',
    baselineAction:
      'CRAZY-MIST G6를 파프리카 행잉 거터 상단 0.9m 고도로 투입해 심각(#W-404, 1.45 L) · 중등도(#W-403, 0.85 L) · 초기(#W-402, 0.35 L)에 순차 분사하세요.',
    baselineDetections: [
      {
        id: 'wp-1',
        trackId: 401,
        classId: 0,
        stageIndex: 0,
        label: 'healthy',
        labelKo: '정상',
        confidence: 0.99,
        wiltingScore: 0.09,
        leafDroopDeg: 4,
        canopyTempDeltaC: 0.3,
        recommendedSprayLiters: 0,
        nozzlePressureBar: 0,
        box_2d: [238, 60, 774, 356],
        sprayAction: '분사 생략',
        notes: '적·황색 과실 광택 우수, 잎 팽압 정상',
      },
      {
        id: 'wp-2',
        trackId: 402,
        classId: 1,
        stageIndex: 1,
        label: 'mild_wilt',
        labelKo: '초기 시듦',
        confidence: 0.95,
        wiltingScore: 0.41,
        leafDroopDeg: 25,
        canopyTempDeltaC: 2.0,
        recommendedSprayLiters: 0.35,
        nozzlePressureBar: 2.6,
        box_2d: [326, 336, 792, 514],
        sprayAction: '예방 미스트 0.35L',
        notes: '녹색은 유지되나 잎 전체 연화·처짐 시작',
      },
      {
        id: 'wp-3',
        trackId: 403,
        classId: 2,
        stageIndex: 2,
        label: 'moderate_wilt',
        labelKo: '중등도 시듦',
        confidence: 0.96,
        wiltingScore: 0.71,
        leafDroopDeg: 49,
        canopyTempDeltaC: 3.8,
        recommendedSprayLiters: 0.85,
        nozzlePressureBar: 3.4,
        box_2d: [338, 526, 796, 712],
        sprayAction: '정밀 미스트 0.85L',
        notes: '뚜렷한 황화 및 잎 말림, 배꼽썩음과 예방 필요',
      },
      {
        id: 'wp-4',
        trackId: 404,
        classId: 3,
        stageIndex: 3,
        label: 'severe_wilt',
        labelKo: '심각 위조',
        confidence: 0.98,
        wiltingScore: 0.94,
        leafDroopDeg: 78,
        canopyTempDeltaC: 5.7,
        recommendedSprayLiters: 1.45,
        nozzlePressureBar: 4.2,
        box_2d: [360, 750, 788, 914],
        sprayAction: '긴급 분사 1.45L',
        notes: '갈변·완전 탈수 진행, 배지 집중 관수 + 핀 교체',
      },
    ],
  },
};

export const NOZZLE_MODES: Record<
  NozzleModeKey,
  {
    key: NozzleModeKey;
    labelKo: string;
    dropletUm: string;
    flowMultiplier: number;
    driftFactor: number;
    recoveryBonus: number;
    noteKo: string;
  }
> = {
  fine_mist: {
    key: 'fine_mist',
    labelKo: '초미립 미스트',
    dropletUm: '80 – 120 µm',
    flowMultiplier: 0.78,
    driftFactor: 1.35,
    recoveryBonus: 1.05,
    noteKo: '온실 채소·엽면 온도 급속 냉각 최적 (강풍 주의)',
  },
  standard_cone: {
    key: 'standard_cone',
    labelKo: '표준 원뿔 분사',
    dropletUm: '180 – 260 µm',
    flowMultiplier: 1.0,
    driftFactor: 1.0,
    recoveryBonus: 1.0,
    noteKo: '과수 수관 전체 균일 피복 (표준 권장)',
  },
  root_jet: {
    key: 'root_jet',
    labelKo: '근권 집중 분사',
    dropletUm: '320 – 450 µm',
    flowMultiplier: 1.32,
    driftFactor: 0.62,
    recoveryBonus: 1.18,
    noteKo: '심각 위조 과수목 뿌리·지표 직접 급수 (비산 최소)',
  },
};

export const SPRAY_DRONE_SPECS: Record<SprayDroneModelKey, SprayDroneSpec> = {
  hydro_x16: {
    key: 'hydro_x16',
    name: 'CRAZY-HYDRO X16',
    subtitleKo: '노지 과수원 정밀 물 분사 헥사콥터 (16 L)',
    targetEnvKo: '사과·배·감귤·복숭아·단감 등 노지 과수원',
    airframe: '1,420 mm 접이식 카본 헥사콥터 (IP67 방수)',
    tankCapacityL: 16.0,
    maxFlowLpm: 3.6,
    nozzleCount: 4,
    nozzleTypeKo: '4ch 압력·원심 하이브리드 + 독립 솔레노이드',
    dropletMicron: '130 – 420 µm (가변 PWM)',
    pressureRangeBar: '2.4 – 4.5 bar',
    sprayWidthM: 3.2,
    cruiseSpeedMs: 5.8,
    sprayAltM: 2.2,
    enduranceMin: 18,
    maxWindMs: 5.5,
    mtowKg: 34.5,
    sensorsKo: 'RealSense D455 + FLIR Boson 640 열화상 + 듀얼 RTK-GNSS + 24GHz 지형 레이더',
    pumpControlKo: 'PX4 AUX PWM → BLDC 다이어프램 펌프 + 홀 유량계 폐루프 PID',
    refillTimeSec: 45,
    bom: [
      { subsystem: '기체 프레임', model: 'Carbon Hexa 1420 (IP67)', spec: '접이식 35mm 암, 하향풍 최적화', role: '고하중 내습 기체', weightG: 4850, powerW: 0, unitUsd: 1180 },
      { subsystem: '추진계 (×6)', model: 'Hobbywing X8 Pro 100KV', spec: '30인치 폴딩 프롭, 12S LiPo', role: '최대 추력 91.2 kg', weightG: 5640, powerW: 3200, unitUsd: 1920 },
      { subsystem: '물탱크 (배플형)', model: 'HDPE-16L Anti-Slosh', spec: '내부 4격벽, 퀵커플러 급수구', role: '비행 중 유동 출렁임 억제', weightG: 1420, powerW: 0, unitUsd: 165 },
      { subsystem: '펌프 · 밸브', model: 'BLDC 24V Dual + 4×Solenoid', spec: '최대 4.2 L/min, 4.5 bar', role: '시듦 단계별 가변 유량 제어', weightG: 1180, powerW: 115, unitUsd: 290 },
      { subsystem: '노즐 · 유량계', model: 'TeeJet XR11002 + Hall Flow', spec: '±2% 정밀 적산, 역류방지 체크', role: '목표 리터(L) 정량 분사', weightG: 460, powerW: 8, unitUsd: 175 },
      { subsystem: '온보드 AI · FC', model: 'Orin NX 16GB + CubeOrange+', spec: 'YOLO26s FP16 92 FPS, PX4', role: '시듦 실시간 탐지·경로 제어', weightG: 620, powerW: 25, unitUsd: 1240 },
      { subsystem: 'RGB+열화상 짐벌', model: 'D455 + FLIR Boson 640', spec: 'CWSI 엽온차(±0.5°C) 융합', role: '초기 수분스트레스 조기 식별', weightG: 540, powerW: 12, unitUsd: 2850 },
      { subsystem: '배터리 · RTK', model: '12S 22000mAh + Dual F9P', spec: 'cm급 호버링, 18분 체공', role: '정밀 수관 상공 정지 비행', weightG: 3790, powerW: 10, unitUsd: 1120 },
    ],
  },
  mist_g6: {
    key: 'mist_g6',
    name: 'CRAZY-MIST G6',
    subtitleKo: '스마트팜 온실 초미립 관수 쿼드콥터 (4.5 L)',
    targetEnvKo: '토마토·파프리카·딸기 유리온실 및 비닐하우스',
    airframe: '780 mm 프로펠러 가드 일체형 카본 쿼드 (IP65)',
    tankCapacityL: 4.5,
    maxFlowLpm: 1.4,
    nozzleCount: 2,
    nozzleTypeKo: '2ch 초미립 안개 노즐 (80µm, 저하향풍)',
    dropletMicron: '70 – 150 µm (무적하)',
    pressureRangeBar: '2.0 – 3.8 bar',
    sprayWidthM: 1.1,
    cruiseSpeedMs: 2.6,
    sprayAltM: 1.3,
    enduranceMin: 15,
    maxWindMs: 3.0,
    mtowKg: 10.2,
    sensorsKo: 'RealSense D435i VIO + FLIR Lepton 3.5 + 360° 2D LiDAR (무GPS 실내 비행)',
    pumpControlKo: 'ROS2 micro-XRCE-DDS → 마이크로 다이어프램 펌프 PWM + 정전용량 수위계',
    refillTimeSec: 22,
    bom: [
      { subsystem: '덕트 프레임', model: 'Guarded Quad 780 (IP65)', spec: '360° 탄소섬유 프롭 가드', role: '온실 작물·줄기 접촉 방지', weightG: 1480, powerW: 0, unitUsd: 540 },
      { subsystem: '추진계 (×4)', model: 'T-Motor MN5008 340KV', spec: '15인치 저소음 프롭, 6S', role: '통로 내 저하향풍 비행', weightG: 1320, powerW: 860, unitUsd: 680 },
      { subsystem: '물탱크 (슬림)', model: 'PC-4.5L Clear Graduated', spec: '수위 센서 내장, 자동 도킹 포트', role: '온실 좁은 통로 밸런스 유지', weightG: 520, powerW: 0, unitUsd: 95 },
      { subsystem: '마이크로 펌프', model: 'Kamoer BLDC 12V + 2×Valve', spec: '최대 1.4 L/min, 3.8 bar', role: '무적하 펄스 안개 분사', weightG: 410, powerW: 36, unitUsd: 145 },
      { subsystem: '초미립 노즐', model: '80µm Anti-Drip Ceramic ×2', spec: '낙수 방지 스프링 밸브', role: '잎 손상 없는 엽면 냉각·보습', weightG: 140, powerW: 4, unitUsd: 88 },
      { subsystem: '온보드 AI · FC', model: 'Orin Nano 8GB + Pixhawk 6C', spec: 'YOLO26n FP16 112 FPS', role: '실내 VIO + 시듦 탐지', weightG: 390, powerW: 15, unitUsd: 780 },
      { subsystem: '비전 · 열화상', model: 'D435i + Lepton 3.5 + RPLiDAR', spec: '통로 장애물 회피 + 엽온', role: '무GPS 유리온실 자율 주행', weightG: 380, powerW: 9, unitUsd: 690 },
      { subsystem: '배터리', model: '6S 12000mAh Semi-Solid', spec: '고에너지밀도, 15분 체공', role: '경량 반복 출격 전원', weightG: 1060, powerW: 0, unitUsd: 260 },
    ],
  },
};

export const IRRIGATION_ZONES: Array<{
  id: ZoneId;
  label: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  droughtBias: number;
  causeNoteKo: string;
}> = [
  { id: 'A', label: 'A구역 (북서)', x0: 0, y0: 0, x1: 40, y1: 40, droughtBias: 0.42, causeNoteKo: '서측 일사 노출' },
  { id: 'B', label: 'B구역 (북중)', x0: 40, y0: 0, x1: 80, y1: 40, droughtBias: 0.24, causeNoteKo: '점적 관수 정상' },
  { id: 'C', label: 'C구역 (북동)', x0: 80, y0: 0, x1: 120, y1: 40, droughtBias: 0.56, causeNoteKo: '경사지 배수 빠름' },
  { id: 'D', label: 'D구역 (남서)', x0: 0, y0: 40, x1: 40, y1: 80, droughtBias: 0.21, causeNoteKo: '보급소 인접·양호' },
  { id: 'E', label: 'E구역 (남중)', x0: 40, y0: 40, x1: 80, y1: 80, droughtBias: 0.68, causeNoteKo: '점적 라인 압력 저하' },
  { id: 'F', label: 'F구역 (남동)', x0: 80, y0: 40, x1: 120, y1: 80, droughtBias: 0.48, causeNoteKo: '고온 건조 포켓' },
];

export function cwsiToStage(cwsi: number): 0 | 1 | 2 | 3 {
  if (cwsi >= 0.76) return 3;
  if (cwsi >= 0.51) return 2;
  if (cwsi >= 0.26) return 1;
  return 0;
}

export function requiredLitersForCwsi(
  cwsi: number,
  env: 'open_orchard' | 'smart_greenhouse'
): number {
  const st = cwsiToStage(cwsi);
  const def = WILTING_STAGES[st];
  if (st === 0) return 0;
  const base = env === 'open_orchard' ? def.sprayLitersOrchard : def.sprayLitersGreenhouse;
  return Number(base.toFixed(2));
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function generateIrrigationField(presetKey: WiltingPresetKey): IrrigationTreeNode[] {
  const preset = WILTING_PRESETS[presetKey];
  const seedBase = WILTING_PRESET_LIST.indexOf(presetKey) * 173 + 29;
  const nodes: IrrigationTreeNode[] = [];
  let seq = 1;

  IRRIGATION_ZONES.forEach((zone, zIdx) => {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const s = seedBase + zIdx * 53 + row * 17 + col * 7;
        const x = zone.x0 + 6.5 + col * 9.0;
        const y = zone.y0 + 8.0 + row * 12.0;

        // Realistic clustered drought pocket simulation (keep ~55% healthy, ~45% stressed)
        const r1 = seededRandom(s);
        const r2 = seededRandom(s + 3);
        let cwsi = 0.14 + r1 * 0.22;
        if (r2 < zone.droughtBias * 0.75) {
          cwsi = Math.min(0.96, 0.28 + zone.droughtBias * 0.62 + (r1 - 0.35) * 0.42);
        }
        // Ensure a few crisp severe targets in E & C for immediate live spraying demo
        if (zone.id === 'E' && row === 1 && (col === 1 || col === 2)) {
          cwsi = 0.84 + r1 * 0.1;
        }
        if (zone.id === 'C' && row === 0 && col === 3) {
          cwsi = 0.82 + r1 * 0.08;
        }

        cwsi = Number(Math.max(0.08, Math.min(0.96, cwsi)).toFixed(2));
        const stageIndex = cwsiToStage(cwsi);
        const maxMoist = preset.environment === 'smart_greenhouse' ? 66 : 42;
        const minMoist = preset.environment === 'smart_greenhouse' ? 22 : 11;
        const soilMoisturePct = Number(
          (maxMoist - cwsi * (maxMoist - minMoist)).toFixed(1)
        );
        const requiredLiters = requiredLitersForCwsi(cwsi, preset.environment);

        nodes.push({
          id: `${zone.id}-${String(seq).padStart(2, '0')}`,
          zoneId: zone.id,
          x,
          y,
          cwsi,
          initialCwsi: cwsi,
          soilMoisturePct,
          stageIndex,
          requiredLiters,
          appliedLiters: 0,
          sprayedCount: 0,
          priorityManual: false,
        });
        seq += 1;
      }
    }
  });

  return nodes;
}

export function formatWiltingDetectionsToYoloTxt(detections: WiltingDetection[]): string {
  if (!detections.length) return '# 탐지된 객체가 없습니다.';
  return detections
    .map((d) => {
      const [ymin, xmin, ymax, xmax] = d.box_2d;
      const xc = ((xmin + xmax) / 2 / 1000).toFixed(6);
      const yc = ((ymin + ymax) / 2 / 1000).toFixed(6);
      const w = ((xmax - xmin) / 1000).toFixed(6);
      const h = ((ymax - ymin) / 1000).toFixed(6);
      return `${d.stageIndex} ${xc} ${yc} ${w} ${h}  # ${d.label} cwsi=${d.wiltingScore.toFixed(2)} spray=${d.recommendedSprayLiters.toFixed(2)}L`;
    })
    .join('\n');
}

export function generateWiltingDataYaml(mode: 'unified_4cls' | 'per_crop_16cls'): string {
  if (mode === 'unified_4cls') {
    return `# CRAZY YOLO Water-Stress & Wilting Irrigation Dataset (Unified 4-Class)
# Compatible with Ultralytics YOLO26 (yolo26n/s/m.pt, NMS-Free nms=False)
path: /content/crazy_yolo_wilting_dataset
train: images/train
val: images/val
test: images/test

# 4-Stage CWSI / RDA Wilting Classes (RGB + Optional Thermal LWIR 4th channel)
nc: 4
names:
  0: healthy          # 정상 (CWSI 0.00-0.25) -> 분사 생략 (0.0 L)
  1: mild_wilt        # 초기 시듦 (CWSI 0.26-0.50) -> 예방 미스트 (0.35~0.8 L)
  2: moderate_wilt    # 중등도 시듦 (CWSI 0.51-0.75) -> 정밀 관수 (0.85~2.0 L)
  3: severe_wilt      # 심각 위조 (CWSI 0.76-1.00) -> 긴급 집중 분사 (1.45~3.6 L)

# Recommended YOLO26 training command:
# yolo detect train model=yolo26s.pt data=wilting_irrigation.yaml imgsz=640 epochs=120 batch=16 hsv_h=0.012 hsv_s=0.35
`;
  }

  const lines = [
    '# CRAZY YOLO Water-Stress & Wilting Irrigation Dataset (16-Class Crop × Stress)',
    '# Compatible with Ultralytics YOLO26 (yolo26n/s/m.pt, NMS-Free nms=False)',
    'path: /content/crazy_yolo_wilting_16cls',
    'train: images/train',
    'val: images/val',
    '',
    'nc: 16',
    'names:',
  ];
  let cid = 0;
  for (const pk of WILTING_PRESET_LIST) {
    const p = WILTING_PRESETS[pk];
    for (const st of WILTING_STAGES) {
      lines.push(`  ${cid}: ${pk}_${st.key}  # ${p.nameKo} - ${st.shortKo}`);
      cid += 1;
    }
  }
  lines.push('');
  lines.push('# Precision Spray Lookup: stage 0=0L, 1=0.35~0.8L, 2=0.85~2.0L, 3=1.45~3.6L');
  return lines.join('\n');
}

export const ROS2_WILTING_SPRAY_NODE_PY = `#!/usr/bin/env python3
"""
CRAZY-HYDRO Precision Wilting Detection & Water-Spray ROS2 Node
- Detects water-stressed trees/vegetables with YOLO26 (NMS-Free TensorRT FP16)
- Fuses RGB droop classification with LWIR thermal CWSI delta-T
- Actuates PX4 AUX PWM BLDC pump + 4ch solenoid nozzles via MAVROS DO_SET_SERVO
- Enforces wind-drift safety interlock (>= 5.5 m/s pause) & auto tank-refill RTL
"""

import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from std_msgs.msg import Float32, String
from mavros_msgs.srv import CommandLong
from cv_bridge import CvBridge
from ultralytics import YOLO
import json

# Stage -> (spray_liters, pwm_us, pressure_bar, label_ko)
SPRAY_POLICY_ORCHARD = {
    0: (0.0, 1000, 0.0, "정상 (분사 생략)"),
    1: (0.8, 1420, 2.6, "초기 시듦 (예방 미스트)"),
    2: (2.0, 1680, 3.4, "중등도 시듦 (정밀 관수)"),
    3: (3.6, 1950, 4.2, "심각 위조 (긴급 집중 분사)"),
}

MAX_WIND_MS = 5.5
MIN_TANK_RESERVE_L = 1.8
PUMP_SERVO_CH = 9
MAV_CMD_DO_SET_SERVO = 183


class WiltingSprayNode(Node):
    def __init__(self):
        super().__init__("crazy_hydro_wilting_spray_node")
        self.declare_parameter("engine_path", "yolo26s_wilting_fp16.engine")
        self.declare_parameter("min_stage_to_spray", 2)  # 1=초기 포함, 2=중등도 이상
        self.declare_parameter("tank_capacity_l", 16.0)

        engine = self.get_parameter("engine_path").value
        self.model = YOLO(engine)
        self.bridge = CvBridge()
        self.tank_l = float(self.get_parameter("tank_capacity_l").value)
        self.wind_ms = 1.8

        self.create_subscription(Image, "/camera/rgb/image_raw", self.on_image, 5)
        self.create_subscription(Float32, "/weather/wind_speed_ms", self.on_wind, 5)
        self.create_subscription(Float32, "/hydro/tank_level_l", self.on_tank, 5)
        self.pub_cmd = self.create_publisher(String, "/crazy_hydro/spray_dispatch", 10)
        self.servo_cli = self.create_client(CommandLong, "/mavros/cmd/command")
        self.get_logger().info(f"CRAZY-HYDRO YOLO26 ready ({engine})")

    def on_wind(self, msg: Float32):
        self.wind_ms = float(msg.data)

    def on_tank(self, msg: Float32):
        self.tank_l = float(msg.data)

    def set_pump_pwm(self, pwm_us: int):
        if not self.servo_cli.service_is_ready():
            return
        req = CommandLong.Request()
        req.command = MAV_CMD_DO_SET_SERVO
        req.param1 = float(PUMP_SERVO_CH)
        req.param2 = float(pwm_us)
        self.servo_cli.call_async(req)

    def on_image(self, msg: Image):
        # Safety interlock 1: low water tank -> automatic RTL to refill station
        if self.tank_l <= MIN_TANK_RESERVE_L:
            self.set_pump_pwm(1000)
            self.pub_cmd.publish(String(data=json.dumps({
                "action": "RTL_REFILL",
                "tank_l": round(self.tank_l, 2),
            }, ensure_ascii=False)))
            return

        # Safety interlock 2: excessive wind -> pause spray to avoid droplet drift
        if self.wind_ms >= MAX_WIND_MS:
            self.set_pump_pwm(1000)
            self.get_logger().warn(f"Wind {self.wind_ms:.1f} m/s >= {MAX_WIND_MS} m/s: spray paused")
            return

        frame = self.bridge.imgmsg_to_cv2(msg, desired_encoding="bgr8")
        # YOLO26 End-to-End NMS-Free inference (nms=False)
        results = self.model.predict(frame, imgsz=640, conf=0.45, nms=False, verbose=False)
        min_stage = int(self.get_parameter("min_stage_to_spray").value)

        worst_stage = 0
        targets = []
        for box in results[0].boxes:
            cls_id = int(box.cls[0]) % 4
            conf = float(box.conf[0])
            liters, pwm, bar, label_ko = SPRAY_POLICY_ORCHARD[cls_id]
            if cls_id >= min_stage:
                worst_stage = max(worst_stage, cls_id)
                targets.append({
                    "stage": cls_id,
                    "label_ko": label_ko,
                    "conf": round(conf, 3),
                    "liters": liters,
                    "pressure_bar": bar,
                    "xyxy": [round(float(v), 1) for v in box.xyxy[0]],
                })

        if targets:
            _, pwm, bar, _ = SPRAY_POLICY_ORCHARD[worst_stage]
            self.set_pump_pwm(pwm)
            self.pub_cmd.publish(String(data=json.dumps({
                "action": "SPRAY_ACTIVE",
                "pwm_us": pwm,
                "pressure_bar": bar,
                "targets": targets,
            }, ensure_ascii=False)))
        else:
            self.set_pump_pwm(1000)


def main():
    rclpy.init()
    node = WiltingSprayNode()
    try:
        rclpy.spin(node)
    finally:
        node.set_pump_pwm(1000)
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
`;
