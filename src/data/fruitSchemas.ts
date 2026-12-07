import type {
  CropGroupKey,
  FruitCategoryKey,
  FruitSchemaPreset,
  FruitStageDefinition,
} from '../types/crazyYolo';

export const DRONE_HARDWARE_IMAGE = '/src/assets/images/drone_hardware_rig_1796466362394.jpg';

export const CROP_GROUP_META: Record<
  CropGroupKey,
  { labelKo: string; shortKo: string; descriptionKo: string }
> = {
  greenhouse_veg: {
    labelKo: '스마트팜 과채류',
    shortKo: '과채류',
    descriptionKo: '유리온실·연동하우스 수경재배 핵심 과채 (토마토·파프리카)',
  },
  orchard_fruit: {
    labelKo: '노지·과수 과일',
    shortKo: '노지 과수',
    descriptionKo: '대한민국 대표 노지 과수원 및 비가림 과목 12종',
  },
  facility_fruit: {
    labelKo: '시설·아열대 과일',
    shortKo: '시설·아열대',
    descriptionKo: '스마트하우스·고설재배·제주/남부 아열대 과일 10종',
  },
};

export const CROP_GROUP_ORDER: CropGroupKey[] = [
  'greenhouse_veg',
  'orchard_fruit',
  'facility_fruit',
];

export const STAGE_PALETTE = [
  { color: '#15803D', bgTint: 'rgba(21, 128, 61, 0.14)', textClass: 'text-green-700' },
  { color: '#B45309', bgTint: 'rgba(180, 83, 9, 0.14)', textClass: 'text-amber-700' },
  { color: '#C2410C', bgTint: 'rgba(194, 65, 12, 0.14)', textClass: 'text-orange-700' },
  { color: '#BE123C', bgTint: 'rgba(190, 18, 60, 0.14)', textClass: 'text-rose-700' },
] as const;

function hexToTint(hex: string, alpha = 0.14): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 15;
  const g = parseInt(clean.slice(2, 4), 16) || 118;
  const b = parseInt(clean.slice(4, 6), 16) || 110;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function st(
  id: 0 | 1 | 2 | 3,
  key: string,
  labelKo: string,
  shortKo: string,
  color: string,
  textClass: string,
  harvestNote: string,
  isHarvestTarget: boolean,
  hueGuide: string
): FruitStageDefinition {
  return {
    id,
    key,
    labelKo,
    shortKo,
    color,
    bgTint: hexToTint(color, isHarvestTarget ? 0.16 : 0.13),
    textClass,
    harvestNote,
    isHarvestTarget,
    hueGuide,
  };
}

export const FRUIT_PRESETS: Record<FruitCategoryKey, FruitSchemaPreset> = {
  // -------------------------------------------------------------------------
  // A. 스마트팜 대표 과채류 (2종 — 고해상도 유리온실 사진 포함)
  // -------------------------------------------------------------------------
  tomato: {
    key: 'tomato',
    group: 'greenhouse_veg',
    hasSamplePhoto: true,
    nameKo: '토마토',
    nameEn: 'Tomato (Greenhouse)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'RDA·USDA 4-Stage Hydroponic Tomato YOLO26 + Inner-IoU',
    benchmarkMap50: 98.4,
    imageUrl: '/src/assets/images/smartfarm_tomato_1796631805078.jpg',
    imageAlt: '한국 수경재배 유리온실 스마트팜 줄기에 녹색, 변색기, 핑크, 적색 완숙 토마토가 단계별로 달린 사진',
    cameraMeta: 'Greenhouse Rail RGB-D (D435i) · 1280×960 · 거리 0.85m · 베드 높이 1.4m',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '스마트 유리온실 (수경재배)',
      regionsKo: '충남 부여 · 강원 화천 · 경기 광주 · 전북 장수',
      harvestSeasonKo: '연중 (촉성·반촉성·억제)',
      robotPlatformKo: '온실 레일캠 · 수확 AMR 로봇팔 · 실내 미니드론',
      tempDayC: '23~26°C',
      tempNightC: '15~17°C',
      humidityPct: '65~75%',
      co2Ppm: '700~900 ppm',
      ecMsCm: '2.2~2.8 dS/m',
      phRange: '5.5~6.0',
      targetBrix: '5.5~8.5°Bx',
      rdaStandardKo: '과피 착색률: 녹숙(0%) → 변색기(10~30%) → 도색기(30~60%) → 완숙(90%+)',
    },
    stages: [
      st(0, 'green', '녹숙·미숙 (green)', '녹숙', '#15803D', 'text-green-700', '생육·비대 관찰 (10일+ 대기)', false, 'H 75~140°'),
      st(1, 'breaker_turning', '변색기 (breaker_turning)', '변색기', '#CA8A04', 'text-amber-700', '장기 저장·원거리 선별 (5~7일 후)', false, 'H 38~72°'),
      st(2, 'pink_light_red', '도색·담적 (pink_light_red)', '도색기', '#EA580C', 'text-orange-700', '유통 출하 최적 (착색 50~80%)', true, 'H 14~36°'),
      st(3, 'red_ripe', '완숙·적숙 (red_ripe)', '완숙', '#DC2626', 'text-red-700', '즉시 수확 (당도·라이코펜 피크)', true, 'H 0~14° / 342~360°'),
    ],
    baselineSummary:
      '스마트팜 유리온실 화방에서 대표 토마토 10개 탐지: 완숙(적숙) 4개(40%), 도색기 2개(20%), 변색기 2개(20%), 녹숙 2개(20%). 하단 화방 착색이 먼저 완료되어 순차 수확 구간으로 판정됩니다.',
    baselineAction:
      '수확 AMR(베드 레일 #04)에 하단 적숙 4개체 꼭지 절단 좌표를 전달하고, 중앙 도색기 화방은 내수 유통용으로 24~48시간 후 수확 예약하세요.',
    baselineDetections: [
      { id: 'tm-1', trackId: 601, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹숙·미숙', confidence: 0.96, ripenessScore: 0.11, occlusionPct: 6, box_2d: [58, 304, 145, 369], harvestAction: '생육 관찰', notes: '상단 제1화방 녹숙, 경도 높음' },
      { id: 'tm-2', trackId: 602, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹숙·미숙', confidence: 0.95, ripenessScore: 0.14, occlusionPct: 4, box_2d: [238, 215, 326, 280], harvestAction: '생육 관찰', notes: '전면 녹색, 수분 광택 정상' },
      { id: 'tm-3', trackId: 603, classId: 1, stageIndex: 1, label: 'breaker_turning', labelKo: '변색기', confidence: 0.94, ripenessScore: 0.37, occlusionPct: 5, box_2d: [80, 550, 168, 614], harvestAction: '6일 후 재탐지', notes: '황록 전환 25%' },
      { id: 'tm-4', trackId: 604, classId: 1, stageIndex: 1, label: 'breaker_turning', labelKo: '변색기', confidence: 0.95, ripenessScore: 0.46, occlusionPct: 4, box_2d: [245, 428, 343, 496], harvestAction: '4일 후 재탐지', notes: '황주황 브레이커 진행' },
      { id: 'tm-5', trackId: 605, classId: 2, stageIndex: 2, label: 'pink_light_red', labelKo: '도색·담적', confidence: 0.97, ripenessScore: 0.67, occlusionPct: 5, box_2d: [404, 524, 496, 591], harvestAction: '유통 출하 가능', notes: '분홍 착색 65%, 원거리 적합' },
      { id: 'tm-6', trackId: 606, classId: 2, stageIndex: 2, label: 'pink_light_red', labelKo: '도색·담적', confidence: 0.96, ripenessScore: 0.63, occlusionPct: 7, box_2d: [544, 583, 632, 647], harvestAction: '2일 후 수확', notes: '담적색 균일 확산' },
      { id: 'tm-7', trackId: 607, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙·적숙', confidence: 0.99, ripenessScore: 0.93, occlusionPct: 3, box_2d: [532, 250, 617, 315], harvestAction: '즉시 수확', notes: '진적색 95%, 꼭지 신선' },
      { id: 'tm-8', trackId: 608, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙·적숙', confidence: 0.98, ripenessScore: 0.91, occlusionPct: 4, box_2d: [627, 435, 709, 497], harvestAction: '즉시 수확', notes: '중앙 화방 최상단 적숙' },
      { id: 'tm-9', trackId: 609, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙·적숙', confidence: 0.99, ripenessScore: 0.95, occlusionPct: 2, box_2d: [562, 707, 656, 783], harvestAction: '즉시 수확', notes: '우측 화방 고광택 완숙' },
      { id: 'tm-10', trackId: 610, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙·적숙', confidence: 0.98, ripenessScore: 0.92, occlusionPct: 3, box_2d: [741, 738, 834, 808], harvestAction: '즉시 수확', notes: '로봇 그리퍼 접근 용이' },
    ],
  },

  paprika: {
    key: 'paprika',
    group: 'greenhouse_veg',
    hasSamplePhoto: true,
    nameKo: '파프리카',
    nameEn: 'Paprika (Bell Pepper)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Multi-Color Paprika Maturity YOLO26 + HSV Chroma Head',
    benchmarkMap50: 98.7,
    imageUrl: '/src/assets/images/smartfarm_paprika_1796631807974.jpg',
    imageAlt: '한국 유리온실 스마트팜에 녹색, 착색 30%, 착색 70%, 완전 착색 적·황·주황 파프리카가 매달린 사진',
    cameraMeta: 'Greenhouse Rail RGB-D (D455) · 1280×960 · 거리 1.05m · 코코피트 배지',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '스마트 유리온실 (코코피트/암면)',
      regionsKo: '강원 철원 · 경남 함안·진주 · 전북 김제 · 전남 강진',
      harvestSeasonKo: '연중 (여름 고랭지 · 겨울 남부)',
      robotPlatformKo: '온실 레일캠 · 수확 로봇팔 AMR · 양액 제어 연동',
      tempDayC: '22~25°C',
      tempNightC: '17~19°C',
      humidityPct: '70~80%',
      co2Ppm: '600~850 ppm',
      ecMsCm: '2.5~3.2 dS/m',
      phRange: '5.5~6.2',
      targetBrix: '7.5~9.5°Bx',
      rdaStandardKo: '수출용(착색 85%+) / 내수용(착색 90%+) · 적/황/주황 품종 통합 착색률 판정',
    },
    stages: [
      st(0, 'green', '미숙·녹과 (green)', '녹과', '#15803D', 'text-green-700', '비대 진행 (14일+ 대기)', false, 'H 78~148°'),
      st(1, 'breaker_30', '착색초기 30% (breaker_30)', '착색30%', '#CA8A04', 'text-amber-700', '변색 개시 (7~10일 대기)', false, '녹 65%+ / 적황 30%'),
      st(2, 'coloring_70', '착색중기 70% (coloring_70)', '착색70%', '#D97706', 'text-orange-700', '3~4일 후 수출 수확 예정', false, '적황주황 65~80%'),
      st(3, 'full_color_ripe', '완숙·완전착색 (full_color_ripe)', '완숙', '#DC2626', 'text-red-700', '즉시 수확 (착색 85~100%)', true, '적·황·주황 85%+'),
    ],
    baselineSummary:
      '스마트팜 유리온실에서 총 12개 파프리카 탐지: 완전착색 완숙 4개(적 1·황 2·주황 1, 33.3%), 착색 70% 3개(25%), 착색 30% 3개(25%), 녹과 2개(16.7%). 우측 구간의 적·황·주황 4개체는 수출 규격(착색 90%+)을 충족합니다.',
    baselineAction:
      '온실 수확 AMR에 우측 적·황·주황 완숙 4개체(과경 절단) 작업을 지시하고, 중앙 착색 70% 라인은 72시간 후 재스캔하며 야간 온도 18.5°C를 유지해 착색을 촉진하세요.',
    baselineDetections: [
      { id: 'pp-1', trackId: 701, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·녹과', confidence: 0.98, ripenessScore: 0.09, occlusionPct: 4, box_2d: [168, 45, 344, 155], harvestAction: '생육 관찰', notes: '전면 암녹색, 과형 블로키 양호' },
      { id: 'pp-2', trackId: 702, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·녹과', confidence: 0.97, ripenessScore: 0.12, occlusionPct: 5, box_2d: [82, 141, 252, 242], harvestAction: '생육 관찰', notes: '상단 절위 비대 완료' },
      { id: 'pp-3', trackId: 703, classId: 1, stageIndex: 1, label: 'breaker_30', labelKo: '착색 30%', confidence: 0.95, ripenessScore: 0.34, occlusionPct: 6, box_2d: [377, 258, 529, 353], harvestAction: '8일 후 재탐지', notes: '적색 브레이커 30% 출현' },
      { id: 'pp-4', trackId: 704, classId: 1, stageIndex: 1, label: 'breaker_30', labelKo: '착색 30%', confidence: 0.94, ripenessScore: 0.32, occlusionPct: 8, box_2d: [275, 350, 416, 440], harvestAction: '9일 후 재탐지', notes: '주황 초기 착색 진행' },
      { id: 'pp-5', trackId: 705, classId: 1, stageIndex: 1, label: 'breaker_30', labelKo: '착색 30%', confidence: 0.96, ripenessScore: 0.39, occlusionPct: 5, box_2d: [495, 338, 648, 430], harvestAction: '7일 후 재탐지', notes: '적색 줄무늬 확산' },
      { id: 'pp-6', trackId: 706, classId: 2, stageIndex: 2, label: 'coloring_70', labelKo: '착색 70%', confidence: 0.96, ripenessScore: 0.65, occlusionPct: 4, box_2d: [418, 431, 576, 526], harvestAction: '4일 후 수확', notes: '황색 착색 65%, 하단 녹색 잔존' },
      { id: 'pp-7', trackId: 707, classId: 2, stageIndex: 2, label: 'coloring_70', labelKo: '착색 70%', confidence: 0.97, ripenessScore: 0.71, occlusionPct: 3, box_2d: [585, 463, 745, 554], harvestAction: '3일 후 수확', notes: '주황 착색 72%' },
      { id: 'pp-8', trackId: 708, classId: 2, stageIndex: 2, label: 'coloring_70', labelKo: '착색 70%', confidence: 0.96, ripenessScore: 0.76, occlusionPct: 4, box_2d: [482, 521, 628, 612], harvestAction: '2일 후 수확', notes: '주황 착색 78%, 어깨부 미세 녹색' },
      { id: 'pp-9', trackId: 709, classId: 3, stageIndex: 3, label: 'full_color_ripe', labelKo: '완숙(적)', confidence: 0.99, ripenessScore: 0.95, occlusionPct: 2, box_2d: [629, 590, 785, 682], harvestAction: '즉시 수확', notes: '적색 98% 수출 특품' },
      { id: 'pp-10', trackId: 710, classId: 3, stageIndex: 3, label: 'full_color_ripe', labelKo: '완숙(적)', confidence: 0.99, ripenessScore: 0.96, occlusionPct: 2, box_2d: [742, 653, 913, 757], harvestAction: '즉시 수확', notes: '적색 99% 광택 우수' },
      { id: 'pp-11', trackId: 711, classId: 3, stageIndex: 3, label: 'full_color_ripe', labelKo: '완숙(황)', confidence: 0.99, ripenessScore: 0.94, occlusionPct: 3, box_2d: [534, 695, 692, 795], harvestAction: '즉시 수확', notes: '황색 97% 균일 착색' },
      { id: 'pp-12', trackId: 712, classId: 3, stageIndex: 3, label: 'full_color_ripe', labelKo: '완숙(주황)', confidence: 0.98, ripenessScore: 0.93, occlusionPct: 3, box_2d: [579, 858, 728, 958], harvestAction: '즉시 수확', notes: '주황 96% 과피 결점 없음' },
    ],
  },

  // -------------------------------------------------------------------------
  // B. 고해상도 샘플 사진 보유 대한민국 주요 과일 (9종)
  // -------------------------------------------------------------------------
  apple: {
    key: 'apple',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '사과',
    nameEn: 'Apple (Fuji / Hongro)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'YOLO26 + Shape-IoU + Ripeness Regression',
    benchmarkMap50: 97.8,
    imageUrl: '/src/assets/images/orchard_apples_1796466356509.jpg',
    imageAlt: '미숙, 반숙, 완숙, 과숙 사과가 함께 달린 과수원 나뭇가지 드론 촬영 이미지',
    cameraMeta: 'RealSense D435i RGB · 1280×960 · 거리 1.4m · 고도 3.2m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 스마트 과수원 (다축/밀식)',
      regionsKo: '경북 안동 · 청송 · 영주 · 충북 충주 · 전북 장수',
      harvestSeasonKo: '8~11월 (홍로·아리수·부사)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 지상 수확 UGV',
      tempDayC: '20~26°C',
      tempNightC: '10~14°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.2~1.6 dS/m (관비)',
      phRange: '6.0~6.5',
      targetBrix: '14.0~16.0°Bx',
      rdaStandardKo: '과피 적색 착색률 75%+ · 지색 황녹→황색 전환 · 만개 후 180일(부사)',
    },
    stages: [
      st(0, 'unripe', '미숙 (unripe)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 14일+ 대기', false, 'H 75~145°'),
      st(1, 'mid_ripe', '반숙 (mid_ripe)', '반숙', '#CA8A04', 'text-amber-700', '5~7일 후 재스캔 권장', false, 'H 30~70°'),
      st(2, 'ripe', '완숙 (ripe)', '완숙', '#EA580C', 'text-orange-700', '즉시 수확 대상', true, 'H 0~18° / 338~360°'),
      st(3, 'overripe', '과숙 (overripe)', '과숙', '#BE123C', 'text-rose-700', '선별 격리 / 가공용 분류', false, '암적·갈변 (V < 30%)'),
    ],
    baselineSummary:
      '총 8개 사과 탐지: 완숙 3개(37.5%), 반숙 2개(25.0%), 미숙 2개(25.0%), 과숙 1개(12.5%). 하단 우측 과숙 1개체는 격리 수거가 필요합니다.',
    baselineAction:
      '수확 UGV를 해당 열(Row-03)에 배정하여 하단 완숙 3개체 수확 및 과숙 1개체 분리 수거를 실행하세요.',
    baselineDetections: [
      { id: 'ap-1', trackId: 101, classId: 0, stageIndex: 0, label: 'unripe', labelKo: '미숙', confidence: 0.96, ripenessScore: 0.14, occlusionPct: 8, box_2d: [82, 198, 232, 306], harvestAction: '생육 관찰', notes: '전면 녹색, 잎 가림 최소' },
      { id: 'ap-2', trackId: 102, classId: 0, stageIndex: 0, label: 'unripe', labelKo: '미숙', confidence: 0.94, ripenessScore: 0.18, occlusionPct: 12, box_2d: [200, 310, 344, 420], harvestAction: '생육 관찰', notes: '상단 잎 그림자 영향' },
      { id: 'ap-3', trackId: 103, classId: 1, stageIndex: 1, label: 'mid_ripe', labelKo: '반숙', confidence: 0.91, ripenessScore: 0.44, occlusionPct: 15, box_2d: [290, 405, 452, 522], harvestAction: '6일 후 재탐지', notes: '좌측 미세 착색 진행' },
      { id: 'ap-4', trackId: 104, classId: 1, stageIndex: 1, label: 'mid_ripe', labelKo: '반숙', confidence: 0.93, ripenessScore: 0.56, occlusionPct: 10, box_2d: [308, 518, 482, 646], harvestAction: '4일 후 재탐지', notes: '황적색 착색 55% 수준' },
      { id: 'ap-5', trackId: 105, classId: 2, stageIndex: 2, label: 'ripe', labelKo: '완숙', confidence: 0.95, ripenessScore: 0.81, occlusionPct: 14, box_2d: [518, 352, 680, 480], harvestAction: '즉시 수확', notes: '선명한 줄무늬 적색 착색' },
      { id: 'ap-6', trackId: 106, classId: 2, stageIndex: 2, label: 'ripe', labelKo: '완숙', confidence: 0.97, ripenessScore: 0.86, occlusionPct: 6, box_2d: [474, 660, 646, 788], harvestAction: '즉시 수확', notes: '최적 수확기, 외관 양호' },
      { id: 'ap-7', trackId: 107, classId: 2, stageIndex: 2, label: 'ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.88, occlusionPct: 5, box_2d: [624, 554, 804, 690], harvestAction: '즉시 수확', notes: '짙은 적색 균일 착색' },
      { id: 'ap-8', trackId: 108, classId: 3, stageIndex: 3, label: 'overripe', labelKo: '과숙', confidence: 0.92, ripenessScore: 0.97, occlusionPct: 9, box_2d: [768, 676, 932, 804], harvestAction: '폐기/선별 격리', notes: '표피 주름 및 수분 손실' },
    ],
  },

  pear: {
    key: 'pear',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '배',
    nameEn: 'Korean Pear (Shingo)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Asian Pear Russet-Color YOLO26 + Color-Chart Calib',
    benchmarkMap50: 97.2,
    imageUrl: '/src/assets/images/orchard_korean_pear_1796631810295.jpg',
    imageAlt: '한국 나주 배 과수원 덕 가지에 청배, 변색기, 황금빛 완숙 신고배, 과숙 배가 달린 사진',
    cameraMeta: 'RealSense D435i RGB · 1280×960 · 거리 1.35m · 평덕 높이 2.1m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 평덕·Y자형 스마트 과수원',
      regionsKo: '전남 나주 · 충남 천안 · 경기 안성·평택 · 경북 상주',
      harvestSeasonKo: '8~10월 (원황·화산·신고·신화)',
      robotPlatformKo: '평덕 하부 UGV 비전로봇 + 상부 방제·매핑 드론',
      tempDayC: '22~28°C',
      tempNightC: '13~17°C',
      humidityPct: '65~75%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.1~1.5 dS/m (점적관비)',
      phRange: '6.0~6.5',
      targetBrix: '12.5~14.5°Bx',
      rdaStandardKo: '신고 과피 칼라차트 4~5단계(황갈색) · 만개 후 165~175일',
    },
    stages: [
      st(0, 'unripe_green', '미숙·청배 (unripe_green)', '청배', '#15803D', 'text-green-700', '비대기 · 20일+ 대기', false, 'H 72~130°'),
      st(1, 'color_turn', '변색기 (color_turn)', '변색기', '#CA8A04', 'text-amber-700', '황녹 전환 (7~10일 후)', false, 'H 45~70°'),
      st(2, 'golden_ripe', '완숙·황갈 (golden_ripe)', '완숙', '#B45309', 'text-amber-700', '즉시 수확 (신고 황금빛)', true, 'H 24~44°'),
      st(3, 'overripe', '과숙·갈변 (overripe)', '과숙', '#9F1239', 'text-rose-700', '가공용 선별 / 격리', false, '암갈색 (V < 34%)'),
    ],
    baselineSummary:
      '나주 신고배 평덕 프레임에서 총 9개 탐지: 황갈색 완숙 4개(44.4%), 변색기 2개(22.2%), 미숙 청배 2개(22.2%), 과숙 갈변 1개(11.1%). 우측 하단 과숙 1개체는 탄저/압상 의심으로 분리 수거 대상입니다.',
    baselineAction:
      '평덕 하부 UGV를 우측 구간에 투입해 완숙 신고배 4개체를 우선 수확하고, 우측 하단 과숙 개체를 선별 격리하세요.',
    baselineDetections: [
      { id: 'pr-1', trackId: 801, classId: 0, stageIndex: 0, label: 'unripe_green', labelKo: '미숙·청배', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 8, box_2d: [245, 98, 394, 206], harvestAction: '생육 관찰', notes: '전면 녹색, 과점 선명' },
      { id: 'pr-2', trackId: 802, classId: 0, stageIndex: 0, label: 'unripe_green', labelKo: '미숙·청배', confidence: 0.95, ripenessScore: 0.16, occlusionPct: 5, box_2d: [265, 205, 415, 313], harvestAction: '생육 관찰', notes: '미숙 비대 진행' },
      { id: 'pr-3', trackId: 803, classId: 1, stageIndex: 1, label: 'color_turn', labelKo: '변색기', confidence: 0.95, ripenessScore: 0.43, occlusionPct: 4, box_2d: [184, 415, 341, 527], harvestAction: '8일 후 재탐지', notes: '담황녹색, 칼라차트 2~3호' },
      { id: 'pr-4', trackId: 804, classId: 1, stageIndex: 1, label: 'color_turn', labelKo: '변색기', confidence: 0.94, ripenessScore: 0.47, occlusionPct: 6, box_2d: [189, 522, 341, 631], harvestAction: '7일 후 재탐지', notes: '황녹 전환 중' },
      { id: 'pr-5', trackId: 805, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 4, box_2d: [458, 464, 621, 586], harvestAction: '즉시 수확', notes: '균일 황갈색 신고배 특품' },
      { id: 'pr-6', trackId: 806, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙', confidence: 0.92, ripenessScore: 0.81, occlusionPct: 24, box_2d: [513, 542, 657, 644], harvestAction: '즉시 수확', notes: '전면 과실 부분 가림' },
      { id: 'pr-7', trackId: 807, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙', confidence: 0.97, ripenessScore: 0.86, occlusionPct: 10, box_2d: [458, 678, 615, 798], harvestAction: '즉시 수확', notes: '당도 적기 황금빛' },
      { id: 'pr-8', trackId: 808, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.88, occlusionPct: 3, box_2d: [396, 753, 560, 871], harvestAction: '즉시 수확', notes: '과점·과형 최상' },
      { id: 'pr-9', trackId: 809, classId: 3, stageIndex: 3, label: 'overripe', labelKo: '과숙·갈변', confidence: 0.95, ripenessScore: 0.96, occlusionPct: 2, box_2d: [697, 821, 858, 949], harvestAction: '폐기/선별 격리', notes: '과피 암갈변 및 압상 징후' },
    ],
  },

  citrus: {
    key: 'citrus',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '감귤·만감류',
    nameEn: 'Citrus / Hallabong',
    recommendedModel: 'DC-YOLO / YOLO26s',
    paperRef: 'DC-YOLO + Collaborative Attention (2025)',
    benchmarkMap50: 98.1,
    imageUrl: '/src/assets/images/orchard_citrus_1796466356839.jpg',
    imageAlt: '녹색, 착색기, 조기완숙, 완숙 감귤이 함께 맺힌 제주 감귤나무 드론 점검 이미지',
    cameraMeta: 'RealSense D455 RGB · 1280×960 · 거리 1.6m · 고도 2.8m',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '노지·비가림 하우스 (제주)',
      regionsKo: '제주 서귀포 · 제주시 · 전남 고흥',
      harvestSeasonKo: '10~3월 (온주감귤·한라봉·천혜향·레드향)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 경사지 궤도 UGV',
      tempDayC: '20~26°C',
      tempNightC: '10~15°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 / 500 ppm',
      ecMsCm: '1.2~1.8 dS/m',
      phRange: '5.5~6.5',
      targetBrix: '11.5~14.5°Bx',
      rdaStandardKo: '노지 온주 착색 80%+ · 산도 1.0% 이하 · 만감류(레드향/천혜향) 13°Bx+',
    },
    stages: [
      st(0, 'green', '미숙·청귤 (green)', '미숙', '#15803D', 'text-green-700', '청귤 수확 외 대기', false, 'H 78~155°'),
      st(1, 'color_transition', '착색 시작 (color_transition)', '착색시작', '#CA8A04', 'text-amber-700', '10일 후 재탐지', false, 'H 42~75°'),
      st(2, 'early_ripe', '조기 완숙 (early_ripe)', '조기완숙', '#D97706', 'text-orange-700', '장기 저장/선출하 가능', false, 'H 28~42°'),
      st(3, 'fully_ripe', '완숙 (fully_ripe)', '완숙', '#EA580C', 'text-orange-700', '즉시 수확 대상 (당도 피크)', true, 'H 14~28°'),
    ],
    baselineSummary:
      '총 8개 감귤 탐지: 완숙 2개(25.0%), 조기완숙 2개(25.0%), 착색시작 2개(25.0%), 미숙 2개(25.0%). 상단 수관(일조량 우수)의 착색이 빠릅니다.',
    baselineAction:
      '상단 수관 고도(3.0m) 위주 선택 수확 마커를 등록하고, 하단 청귤 구간은 2주 뒤 재비행 스케줄에 배정하세요.',
    baselineDetections: [
      { id: 'ct-1', trackId: 201, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙', confidence: 0.91, ripenessScore: 0.11, occlusionPct: 18, box_2d: [756, 138, 888, 240], harvestAction: '생육 관찰', notes: '잎과 색상 유사, SE 어텐션 분리' },
      { id: 'ct-2', trackId: 202, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙', confidence: 0.93, ripenessScore: 0.14, occlusionPct: 14, box_2d: [716, 236, 844, 334], harvestAction: '생육 관찰', notes: '하단 음지 개체' },
      { id: 'ct-3', trackId: 203, classId: 1, stageIndex: 1, label: 'color_transition', labelKo: '착색 시작', confidence: 0.94, ripenessScore: 0.41, occlusionPct: 9, box_2d: [654, 624, 786, 726], harvestAction: '10일 후 재탐지', notes: '황녹색 전환 진행' },
      { id: 'ct-4', trackId: 204, classId: 1, stageIndex: 1, label: 'color_transition', labelKo: '착색 시작', confidence: 0.95, ripenessScore: 0.45, occlusionPct: 7, box_2d: [642, 722, 774, 826], harvestAction: '10일 후 재탐지', notes: '황녹색 45% 착색' },
      { id: 'ct-5', trackId: 205, classId: 2, stageIndex: 2, label: 'early_ripe', labelKo: '조기 완숙', confidence: 0.96, ripenessScore: 0.68, occlusionPct: 6, box_2d: [494, 302, 608, 398], harvestAction: '3~4일 후 수확', notes: '연주황색, 저장용 수확 가능' },
      { id: 'ct-6', trackId: 206, classId: 2, stageIndex: 2, label: 'early_ripe', labelKo: '조기 완숙', confidence: 0.95, ripenessScore: 0.71, occlusionPct: 8, box_2d: [466, 386, 578, 472], harvestAction: '3~4일 후 수확', notes: '연주황색 균일' },
      { id: 'ct-7', trackId: 207, classId: 3, stageIndex: 3, label: 'fully_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.91, occlusionPct: 4, box_2d: [268, 612, 406, 720], harvestAction: '즉시 수확', notes: '진한 주황, 상단 노출 양호' },
      { id: 'ct-8', trackId: 208, classId: 3, stageIndex: 3, label: 'fully_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.93, occlusionPct: 5, box_2d: [280, 718, 418, 836], harvestAction: '즉시 수확', notes: '과피 광택 및 크기 우수' },
    ],
  },

  grape: {
    key: 'grape',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '포도·샤인머스캣',
    nameEn: 'Grape / Shine Muscat',
    recommendedModel: 'YOLO26m (NMS-Free)',
    paperRef: 'Cluster-Level Grape Veraison & Sugar-Ripe YOLO26',
    benchmarkMap50: 97.6,
    imageUrl: '/src/assets/images/orchard_grape_shine_1796631811188.jpg',
    imageAlt: '한국 비가림 포도 하우스 덕에 미숙 청포도, 변색기, 완숙 샤인머스캣과 캠벨얼리, 과숙 포도 송이가 매달린 사진',
    cameraMeta: 'Under-Trellis Stereo RGB-D · 1280×960 · 거리 1.1m · 덕 높이 1.9m',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '비가림 하우스 · 스마트 가온온실',
      regionsKo: '경북 김천 · 영천 · 상주 · 충북 영동 · 경기 화성·안성',
      harvestSeasonKo: '6~10월 (캠벨얼리·거봉·샤인머스캣)',
      robotPlatformKo: '덕 하부 주행 AMR 비전로봇 + 실내 점검 드론',
      tempDayC: '25~28°C',
      tempNightC: '15~18°C',
      humidityPct: '60~70%',
      co2Ppm: '500~700 ppm',
      ecMsCm: '1.2~1.8 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '18.0~21.0°Bx (샤인)',
      rdaStandardKo: '샤인머스캣 황녹색 칼라차트 3~4호(18°Bx+) · 캠벨/거봉 자흑색 95%+',
    },
    stages: [
      st(0, 'hard_green', '경핵기·미숙 (hard_green)', '미숙', '#15803D', 'text-green-700', '알솎기·생육 관찰 (20일+)', false, '불투명 암녹색'),
      st(1, 'veraison', '변색기·베레종 (veraison)', '변색기', '#CA8A04', 'text-amber-700', '당도 축적 중 (10일 후)', false, '반투명 황녹·연자색'),
      st(2, 'sugar_ripe', '당도 완숙 (sugar_ripe)', '완숙', '#0F766E', 'text-teal-700', '즉시 수확 (18°Bx+)', true, '황금녹색 / 진자흑색'),
      st(3, 'shatter_overripe', '과숙·황화 (shatter_overripe)', '과숙', '#9F1239', 'text-rose-700', '탈립·열과 주의 격리', false, '호박갈색·위축'),
    ],
    baselineSummary:
      '비가림 하우스 덕에서 포도 5송이 탐지: 완숙 2송이(샤인머스캣 1·캠벨얼리 1, 40%), 변색기 1송이(20%), 경핵기 미숙 1송이(20%), 과숙 황화 1송이(20%). 우측 끝 송이는 수분 손실로 즉시 제거가 필요합니다.',
    baselineAction:
      '중앙 완숙 샤인머스캣·캠벨 2송이의 비파괴 NIR 당도계 검증 후 수확 지시를 내리고, 우측 과숙 1송이는 병해 예방을 위해 격리 수거하세요.',
    baselineDetections: [
      { id: 'gp-1', trackId: 901, classId: 0, stageIndex: 0, label: 'hard_green', labelKo: '경핵기·미숙', confidence: 0.97, ripenessScore: 0.15, occlusionPct: 6, box_2d: [104, 70, 377, 210], harvestAction: '생육 관찰', notes: '불투명 암녹색, 소립' },
      { id: 'gp-2', trackId: 902, classId: 1, stageIndex: 1, label: 'veraison', labelKo: '변색기', confidence: 0.95, ripenessScore: 0.48, occlusionPct: 5, box_2d: [441, 282, 703, 408], harvestAction: '10일 후 재탐지', notes: '베레종 착색 전환 진행' },
      { id: 'gp-3', trackId: 903, classId: 2, stageIndex: 2, label: 'sugar_ripe', labelKo: '완숙(샤인)', confidence: 0.98, ripenessScore: 0.87, occlusionPct: 3, box_2d: [439, 500, 691, 634], harvestAction: '즉시 수확', notes: '샤인머스캣 에메랄드-황녹 적기' },
      { id: 'gp-4', trackId: 904, classId: 2, stageIndex: 2, label: 'sugar_ripe', labelKo: '완숙(캠벨)', confidence: 0.99, ripenessScore: 0.91, occlusionPct: 2, box_2d: [471, 649, 740, 776], harvestAction: '즉시 수확', notes: '캠벨얼리 진자흑색 완숙' },
      { id: 'gp-5', trackId: 905, classId: 3, stageIndex: 3, label: 'shatter_overripe', labelKo: '과숙·황화', confidence: 0.96, ripenessScore: 0.97, occlusionPct: 4, box_2d: [461, 821, 707, 949], harvestAction: '폐기/선별 격리', notes: '호박색 과숙 및 과립 주름' },
    ],
  },

  peach: {
    key: 'peach',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '복숭아',
    nameEn: 'Peach (Korean White/Yellow)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Fuzzy-Skin Peach Blush YOLO26 + Soft-Bruise Guard',
    benchmarkMap50: 97.5,
    imageUrl: '/src/assets/images/orchard_peach_1796631813692.jpg',
    imageAlt: '한국 경산 복숭아 과수원 가지에 녹색 미숙, 연홍 변색, 완숙 백도, 과숙 복숭아가 함께 달린 사진',
    cameraMeta: 'RealSense D435i RGB · 1280×960 · 거리 1.2m · 고도 2.4m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 스마트 과수원 (개심자연형)',
      regionsKo: '경북 경산 · 청도 · 영천 · 충북 음성 · 충주 · 경기 이천',
      harvestSeasonKo: '6~9월 (미홍·대옥계·천중도·황도)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 소프트 그리퍼 UGV',
      tempDayC: '24~29°C',
      tempNightC: '15~19°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.0~1.4 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '11.5~14.0°Bx',
      rdaStandardKo: '봉합선·과정부의 엽록소 소실 및 유백·연홍 착색(수확 2~3일 전 출하)',
    },
    stages: [
      st(0, 'green_firm', '미숙·청과 (green_firm)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 14일+ 대기', false, 'H 68~135°'),
      st(1, 'blush_turn', '착색시작 (blush_turn)', '착색시작', '#CA8A04', 'text-amber-700', '유백 전환 · 4~6일 대기', false, '유백+연분홍'),
      st(2, 'harvest_ripe', '수확 완숙 (harvest_ripe)', '완숙', '#E11D48', 'text-rose-700', '즉시 수확 (소프트 핸들링)', true, 'H 330~15° 분홍/홍색'),
      st(3, 'soft_overripe', '과숙·연화 (soft_overripe)', '과숙', '#881337', 'text-rose-800', '잿빛무늬병 예방 즉시 제거', false, '암자·갈변 압상'),
    ],
    baselineSummary:
      '경산 복숭아 가지에서 총 10개 탐지: 수확 완숙 4개(40%), 착색시작 2개(20%), 미숙 3개(30%), 과숙·연화 1개(10%). 우측 하단 연화 개체는 부패·해충 유인 위험이 있어 즉시 제거가 필요합니다.',
    baselineAction:
      '압상 방지를 위해 소프트 실리콘 그리퍼 압력(≤2.5N) 모드로 완숙 4개체를 오전 저온 시간대(06~09시)에 우선 수확하세요.',
    baselineDetections: [
      { id: 'pc-1', trackId: 1001, classId: 0, stageIndex: 0, label: 'green_firm', labelKo: '미숙', confidence: 0.96, ripenessScore: 0.12, occlusionPct: 6, box_2d: [166, 80, 318, 205], harvestAction: '생육 관찰', notes: '전면 녹색 솜털' },
      { id: 'pc-2', trackId: 1002, classId: 0, stageIndex: 0, label: 'green_firm', labelKo: '미숙', confidence: 0.95, ripenessScore: 0.14, occlusionPct: 4, box_2d: [87, 181, 232, 283], harvestAction: '생육 관찰', notes: '상단 미숙과' },
      { id: 'pc-3', trackId: 1003, classId: 0, stageIndex: 0, label: 'green_firm', labelKo: '미숙', confidence: 0.94, ripenessScore: 0.19, occlusionPct: 5, box_2d: [165, 290, 297, 383], harvestAction: '생육 관찰', notes: '미세 황녹 전환' },
      { id: 'pc-4', trackId: 1004, classId: 1, stageIndex: 1, label: 'blush_turn', labelKo: '착색시작', confidence: 0.95, ripenessScore: 0.43, occlusionPct: 7, box_2d: [350, 253, 502, 348], harvestAction: '5일 후 재탐지', notes: '유백색 지색 전환' },
      { id: 'pc-5', trackId: 1005, classId: 1, stageIndex: 1, label: 'blush_turn', labelKo: '착색시작', confidence: 0.96, ripenessScore: 0.49, occlusionPct: 4, box_2d: [352, 327, 528, 452], harvestAction: '4일 후 재탐지', notes: '연분홍 착색 35%' },
      { id: 'pc-6', trackId: 1006, classId: 2, stageIndex: 2, label: 'harvest_ripe', labelKo: '완숙', confidence: 0.94, ripenessScore: 0.82, occlusionPct: 16, box_2d: [329, 520, 503, 661], harvestAction: '즉시 수확', notes: '상단 잎 부분 가림' },
      { id: 'pc-7', trackId: 1007, classId: 2, stageIndex: 2, label: 'harvest_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.87, occlusionPct: 8, box_2d: [494, 441, 717, 599], harvestAction: '즉시 수확', notes: '선명한 홍색, 경도 적정' },
      { id: 'pc-8', trackId: 1008, classId: 2, stageIndex: 2, label: 'harvest_ripe', labelKo: '완숙', confidence: 0.99, ripenessScore: 0.89, occlusionPct: 3, box_2d: [523, 576, 777, 764], harvestAction: '즉시 수확', notes: '전면 노출 특품 백도' },
      { id: 'pc-9', trackId: 1009, classId: 2, stageIndex: 2, label: 'harvest_ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.86, occlusionPct: 2, box_2d: [408, 695, 621, 861], harvestAction: '즉시 수확', notes: '봉합선 균일 착색' },
      { id: 'pc-10', trackId: 1010, classId: 3, stageIndex: 3, label: 'soft_overripe', labelKo: '과숙·연화', confidence: 0.97, ripenessScore: 0.98, occlusionPct: 2, box_2d: [688, 750, 903, 904], harvestAction: '즉시 제거 알림', notes: '표피 갈변·연화·열과 징후' },
    ],
  },

  persimmon: {
    key: 'persimmon',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '단감·감',
    nameEn: 'Persimmon (Fuyu / Daebong)',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Autumn Persimmon Color-Index YOLO26 + Calyx Assist',
    benchmarkMap50: 98.3,
    imageUrl: '/src/assets/images/orchard_persimmon_1796631813700.jpg',
    imageAlt: '한국 창원 단감 과수원 가지에 녹색 미숙, 황녹 변색, 주황 완숙 단감, 홍시 연시가 달린 사진',
    cameraMeta: 'RealSense D455 RGB · 1280×960 · 거리 1.3m · 고도 2.9m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 경사지 스마트 과수원',
      regionsKo: '경남 창원 · 김해 · 진주 · 전남 영암 · 경북 상주(곶감)',
      harvestSeasonKo: '10~11월 (서촌조생·태추·부유·대봉)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 경사지 UGV',
      tempDayC: '18~24°C',
      tempNightC: '8~13°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.0~1.3 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '14.5~16.5°Bx',
      rdaStandardKo: '부유 단감 꼭지부 주황 착색 5.0호 이상(저장용 4.5호) · 서리 전 수확',
    },
    stages: [
      st(0, 'green', '미숙·녹과 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 20일+ 대기', false, 'H 78~148°'),
      st(1, 'yellow_turn', '황녹 변색 (yellow_turn)', '변색기', '#CA8A04', 'text-amber-700', '10일 후 재탐지', false, 'H 40~72°'),
      st(2, 'orange_ripe', '완숙·단감 (orange_ripe)', '단감완숙', '#EA580C', 'text-orange-700', '즉시 수확 (저장/출하 적기)', true, 'H 18~36°'),
      st(3, 'soft_persimmon', '연시·홍시 (soft_persimmon)', '홍시/과숙', '#DC2626', 'text-red-700', '홍시 별도 수거 / 격리', false, 'H 0~16° 반투명 주적색'),
    ],
    baselineSummary:
      '창원 부유 단감 나무에서 총 9개 탐지: 단감 완숙 4개(44.4%), 변색기 2개(22.2%), 미숙 2개(22.2%), 홍시(연시) 1개(11.1%). 주황 단감 4개체는 서리 전 즉시 수확 적기입니다.',
    baselineAction:
      '주황 완숙 단감 4개체를 CA 장기저장용 박스로 배정하고, 우측 하단 홍시 1개체는 낙과·조류 피해 전 별도 바구니로 수거하세요.',
    baselineDetections: [
      { id: 'ps-1', trackId: 1101, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙', confidence: 0.97, ripenessScore: 0.11, occlusionPct: 5, box_2d: [118, 90, 285, 211], harvestAction: '생육 관찰', notes: '꼭지 상단 노출, 암녹색' },
      { id: 'ps-2', trackId: 1102, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 8, box_2d: [163, 205, 316, 319], harvestAction: '생육 관찰', notes: '전면 녹색 미숙과' },
      { id: 'ps-3', trackId: 1103, classId: 1, stageIndex: 1, label: 'yellow_turn', labelKo: '변색기', confidence: 0.95, ripenessScore: 0.42, occlusionPct: 4, box_2d: [187, 348, 357, 478], harvestAction: '10일 후 재탐지', notes: '황녹색 전환 완료' },
      { id: 'ps-4', trackId: 1104, classId: 1, stageIndex: 1, label: 'yellow_turn', labelKo: '변색기', confidence: 0.95, ripenessScore: 0.49, occlusionPct: 6, box_2d: [129, 474, 313, 593], harvestAction: '8일 후 재탐지', notes: '측면 주황 착색 시작' },
      { id: 'ps-5', trackId: 1105, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '단감 완숙', confidence: 0.96, ripenessScore: 0.85, occlusionPct: 18, box_2d: [561, 381, 758, 532], harvestAction: '즉시 수확', notes: '하단 잎 부분 가림' },
      { id: 'ps-6', trackId: 1106, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '단감 완숙', confidence: 0.98, ripenessScore: 0.88, occlusionPct: 5, box_2d: [420, 491, 615, 636], harvestAction: '즉시 수확', notes: '선명한 주황 5호' },
      { id: 'ps-7', trackId: 1107, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '단감 완숙', confidence: 0.99, ripenessScore: 0.90, occlusionPct: 3, box_2d: [312, 625, 523, 783], harvestAction: '즉시 수확', notes: '광택·착색 최상 특품' },
      { id: 'ps-8', trackId: 1108, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '단감 완숙', confidence: 0.97, ripenessScore: 0.87, occlusionPct: 11, box_2d: [402, 761, 619, 944], harvestAction: '즉시 수확', notes: '가지 횡단 가림 인식' },
      { id: 'ps-9', trackId: 1109, classId: 3, stageIndex: 3, label: 'soft_persimmon', labelKo: '홍시/과숙', confidence: 0.98, ripenessScore: 0.97, occlusionPct: 2, box_2d: [652, 670, 888, 848], harvestAction: '홍시 별도 수거', notes: '진적주황 연화 진행' },
    ],
  },

  strawberry: {
    key: 'strawberry',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '딸기',
    nameEn: 'Strawberry (Seolhyang)',
    recommendedModel: 'YOLO26n (NMS-Free)',
    paperRef: 'Small-Object Greenhouse YOLO26 + Inner-IoU',
    benchmarkMap50: 98.6,
    imageUrl: '/src/assets/images/orchard_strawberries_1796466359682.jpg',
    imageAlt: '스마트팜 고설재배 베드에 녹색, 백숙, 착색기, 적색 완숙 딸기가 나란히 매달린 사진',
    cameraMeta: 'Indoor Micro-UAV / Rail RGB-D · 1280×960 · 거리 0.75m',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '스마트 연동하우스 (고설 수경재배)',
      regionsKo: '충남 논산 · 경남 진주 · 산청 · 밀양 · 전남 담양',
      harvestSeasonKo: '11~5월 (설향·금실·킹스베리·죽향)',
      robotPlatformKo: '고설 베드 주행 수확 AMR + 실내 미니드론',
      tempDayC: '18~22°C',
      tempNightC: '6~8°C',
      humidityPct: '60~70%',
      co2Ppm: '600~800 ppm',
      ecMsCm: '0.8~1.2 dS/m',
      phRange: '5.5~6.0',
      targetBrix: '11.0~13.5°Bx',
      rdaStandardKo: '수출용(착색 70~80%) · 내수 생과용(착색 85~95%) · 꼭지 1cm 절단',
    },
    stages: [
      st(0, 'green', '미숙 (green)', '녹색', '#15803D', 'text-green-700', '생육 초기 · 12일+ 대기', false, 'H 78~148°'),
      st(1, 'white', '백숙 (white)', '백숙', '#64748B', 'text-slate-700', '비대기 · 6~8일 대기', false, '저채도 S < 24%'),
      st(2, 'color_changed', '착색기 (color_changed)', '착색기', '#E11D48', 'text-rose-700', '수출/원거리 2일 내 수확', false, '분홍 40~75%'),
      st(3, 'red_ripe', '완숙 (red_ripe)', '완숙', '#B91C1C', 'text-red-700', '즉시 수확 (꼭지 절단)', true, 'H 0~16° / 338~360°'),
    ],
    baselineSummary:
      '고설 베드 전면에서 총 8개 딸기 탐지: 적색 완숙 2개(25.0%), 착색기 2개(25.0%), 백숙 2개(25.0%), 녹색 미숙 2개(25.0%).',
    baselineAction:
      '우측 베드 구간(x=+0.65m) 적색 완숙 2개체 좌표를 수확 매니퓰레이터에 전달하고, 중앙 착색기 2개체는 48시간 후 재점검하세요.',
    baselineDetections: [
      { id: 'st-1', trackId: 301, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹색 미숙', confidence: 0.94, ripenessScore: 0.10, occlusionPct: 4, box_2d: [626, 178, 716, 236], harvestAction: '생육 관찰', notes: '초기 과실 비대' },
      { id: 'st-2', trackId: 302, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹색 미숙', confidence: 0.95, ripenessScore: 0.13, occlusionPct: 3, box_2d: [624, 244, 718, 302], harvestAction: '생육 관찰', notes: '꼭지 노출 선명' },
      { id: 'st-3', trackId: 303, classId: 1, stageIndex: 1, label: 'white', labelKo: '백숙', confidence: 0.96, ripenessScore: 0.34, occlusionPct: 2, box_2d: [612, 342, 716, 406], harvestAction: '7일 후 재탐지', notes: '유백색 전환 완료' },
      { id: 'st-4', trackId: 304, classId: 1, stageIndex: 1, label: 'white', labelKo: '백숙', confidence: 0.97, ripenessScore: 0.38, occlusionPct: 2, box_2d: [610, 406, 722, 474], harvestAction: '6일 후 재탐지', notes: '과실 형태 균일' },
      { id: 'st-5', trackId: 305, classId: 2, stageIndex: 2, label: 'color_changed', labelKo: '착색기', confidence: 0.97, ripenessScore: 0.64, occlusionPct: 3, box_2d: [604, 500, 738, 574], harvestAction: '2일 후 수확', notes: '분홍 착색 60% 이상' },
      { id: 'st-6', trackId: 306, classId: 2, stageIndex: 2, label: 'color_changed', labelKo: '착색기', confidence: 0.98, ripenessScore: 0.67, occlusionPct: 3, box_2d: [598, 574, 736, 656], harvestAction: '2일 후 수확', notes: '선단부 적색 확산' },
      { id: 'st-7', trackId: 307, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙', confidence: 0.99, ripenessScore: 0.92, occlusionPct: 4, box_2d: [600, 696, 766, 798], harvestAction: '즉시 수확', notes: '광택·착색 95% 최적' },
      { id: 'st-8', trackId: 308, classId: 3, stageIndex: 3, label: 'red_ripe', labelKo: '완숙', confidence: 0.99, ripenessScore: 0.94, occlusionPct: 5, box_2d: [584, 794, 746, 898], harvestAction: '즉시 수확', notes: '로봇 그리퍼 접근 용이' },
    ],
  },

  mango: {
    key: 'mango',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '제주 애플망고',
    nameEn: 'Jeju Apple Mango',
    recommendedModel: 'YOLO11s-TSFL / YOLO26s',
    paperRef: 'YOLO26 + Occlusion-Aware Loss (2026)',
    benchmarkMap50: 96.8,
    imageUrl: '/src/assets/images/orchard_mangoes_1796466362071.jpg',
    imageAlt: '미숙, 반숙, 완숙, 과숙 부패 망고가 가지에 매달려 있는 스마트온실 촬영 이미지',
    cameraMeta: 'RealSense D435i RGB · 1280×960 · 거리 1.3m · 가온온실',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '아열대 가온 스마트온실',
      regionsKo: '제주 서귀포 · 전남 영광 · 함평 · 경남 통영',
      harvestSeasonKo: '5~8월 (어윈 애플망고)',
      robotPlatformKo: '온실 자율주행 UGV + 저속 실내 드론',
      tempDayC: '26~30°C',
      tempNightC: '18~20°C',
      humidityPct: '55~65%',
      co2Ppm: '500~700 ppm',
      ecMsCm: '1.2~1.6 dS/m',
      phRange: '5.5~6.5',
      targetBrix: '15.0~18.0°Bx',
      rdaStandardKo: '수상 완숙 자연낙과(그물망 포획) 또는 과피 적색 75%+ · 당도 15°Bx+',
    },
    stages: [
      st(0, 'unripe', '미숙 (unripe)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 대기', false, 'H 78~150°'),
      st(1, 'partially_ripe', '반숙 (partially_ripe)', '반숙', '#CA8A04', 'text-amber-700', '3~5일 후 재탐지', false, '황녹+연적'),
      st(2, 'ripe', '완숙 (ripe)', '완숙', '#EA580C', 'text-orange-700', '즉시 수확 / 낙과망 점검', true, '적·황금색 75%+'),
      st(3, 'rotten', '과숙/부패 (rotten)', '부패', '#BE123C', 'text-rose-700', '탄저병 확산 방지 즉시 제거', false, '암갈·연화'),
    ],
    baselineSummary:
      '총 6개 망고 탐지: 완숙 1개(16.7%), 반숙 2개(33.3%), 미숙 2개(33.3%), 부패 1개(16.7%). 하단 중앙 부패 개체의 즉시 제거 알림이 필요합니다.',
    baselineAction:
      '부패 과실 좌표를 방제·작업자 앱으로 알림 전송하고, 우측 하단 완숙 망고 1개체를 우선 수확 리스트에 추가하세요.',
    baselineDetections: [
      { id: 'mg-1', trackId: 501, classId: 0, stageIndex: 0, label: 'unripe', labelKo: '미숙', confidence: 0.95, ripenessScore: 0.13, occlusionPct: 8, box_2d: [232, 130, 478, 266], harvestAction: '생육 관찰', notes: '짙은 녹색, 경도 높음' },
      { id: 'mg-2', trackId: 502, classId: 0, stageIndex: 0, label: 'unripe', labelKo: '미숙', confidence: 0.94, ripenessScore: 0.17, occlusionPct: 11, box_2d: [236, 266, 468, 406], harvestAction: '생육 관찰', notes: '우측 강한 직사광선' },
      { id: 'mg-3', trackId: 503, classId: 1, stageIndex: 1, label: 'partially_ripe', labelKo: '반숙', confidence: 0.92, ripenessScore: 0.48, occlusionPct: 12, box_2d: [272, 514, 512, 642], harvestAction: '4일 후 재탐지', notes: '상단 미세 황적색' },
      { id: 'mg-4', trackId: 504, classId: 1, stageIndex: 1, label: 'partially_ripe', labelKo: '반숙', confidence: 0.93, ripenessScore: 0.57, occlusionPct: 9, box_2d: [286, 646, 544, 782], harvestAction: '3일 후 재탐지', notes: '황색 착색 60%' },
      { id: 'mg-5', trackId: 505, classId: 2, stageIndex: 2, label: 'ripe', labelKo: '완숙', confidence: 0.98, ripenessScore: 0.87, occlusionPct: 6, box_2d: [538, 558, 808, 718], harvestAction: '즉시 수확', notes: '황금·적색 최적 숙도' },
      { id: 'mg-6', trackId: 506, classId: 3, stageIndex: 3, label: 'rotten', labelKo: '과숙/부패', confidence: 0.95, ripenessScore: 0.99, occlusionPct: 7, box_2d: [642, 344, 912, 486], harvestAction: '즉시 제거 알림', notes: '표피 갈변·연화 및 누액 징후' },
    ],
  },

  banana: {
    key: 'banana',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '국산 바나나',
    nameEn: 'Korean Greenhouse Banana',
    recommendedModel: 'YOLO26n (NMS-Free)',
    paperRef: 'Lightweight YOLO26n + HSV Sorting Calibration',
    benchmarkMap50: 99.1,
    imageUrl: '/src/assets/images/orchard_bananas_1796466360568.jpg',
    imageAlt: '선별 테이블 위에 녹색, 노랑, 슈가스팟, 과숙 국산 바나나 송이가 순서대로 놓인 사진',
    cameraMeta: 'Overhead Sorting Cam · 1280×960 · 거리 1.1m · 선별/후숙실',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '아열대 스마트온실 + APC 선별실',
      regionsKo: '제주 서귀포 · 경남 산청 · 전남 해남 · 경북 경주',
      harvestSeasonKo: '연중 (삼척·제주 친환경 무농약)',
      robotPlatformKo: 'APC 컨베이어 비전 + 온실 이송 AMR',
      tempDayC: '26~30°C',
      tempNightC: '18~20°C',
      humidityPct: '70~80%',
      co2Ppm: '500~700 ppm',
      ecMsCm: '1.5~2.0 dS/m',
      phRange: '5.8~6.5',
      targetBrix: '19.0~22.0°Bx (후숙)',
      rdaStandardKo: '수확 시 녹숙 각도 둥글어질 때 → 에틸렌 후숙 칼라차트 4~6단계 출하',
    },
    stages: [
      st(0, 'green', '미숙·녹숙 (green)', '녹색', '#15803D', 'text-green-700', '후숙실 입고 보관', false, 'H 72~145°'),
      st(1, 'yellow', '완숙·노랑 (yellow)', '노랑', '#CA8A04', 'text-amber-700', '유통 출하 최적', true, 'H 42~66°'),
      st(2, 'spotted', '슈가스팟 (spotted)', '슈가스팟', '#EA580C', 'text-orange-700', '당일 소비/근거리 출하', true, '황색 + 갈색반점 12~34%'),
      st(3, 'overripe', '과숙 (overripe)', '과숙', '#BE123C', 'text-rose-700', '가공용 선별 / 폐기', false, '갈변 34%+'),
    ],
    baselineSummary:
      '선별대 바나나 4송이 탐지: 녹색 1송이(후숙용), 노랑 완숙 1송이(출하 최적), 슈가스팟 1송이(당일 판매), 과숙 1송이(가공 분리).',
    baselineAction:
      '컨베이어/로봇 분류기 채널을 1:후숙실, 2:표준출하, 3:즉시판매, 4:가공라인으로 자동 라우팅하세요.',
    baselineDetections: [
      { id: 'bn-1', trackId: 401, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹색 미숙', confidence: 0.99, ripenessScore: 0.12, occlusionPct: 0, box_2d: [388, 34, 692, 286], harvestAction: '후숙실 이송', notes: '수출용 경도 유지' },
      { id: 'bn-2', trackId: 402, classId: 1, stageIndex: 1, label: 'yellow', labelKo: '완숙(노랑)', confidence: 0.98, ripenessScore: 0.68, occlusionPct: 0, box_2d: [382, 280, 696, 516], harvestAction: '즉시 출하', notes: '균일 황색, 흠집 없음' },
      { id: 'bn-3', trackId: 403, classId: 2, stageIndex: 2, label: 'spotted', labelKo: '슈가스팟', confidence: 0.97, ripenessScore: 0.84, occlusionPct: 2, box_2d: [386, 514, 694, 722], harvestAction: '근거리 출하', notes: '당도 최고점, 갈색 반점 분포' },
      { id: 'bn-4', trackId: 404, classId: 3, stageIndex: 3, label: 'overripe', labelKo: '과숙', confidence: 0.96, ripenessScore: 0.96, occlusionPct: 0, box_2d: [396, 716, 698, 968], harvestAction: '가공/격리', notes: '광범위 갈변 진행' },
    ],
  },

  // -------------------------------------------------------------------------
  // C. 대한민국 생산 주요 과일 추가 실물 샘플 (6종 — 고해상도 4:3 사진 + 검수 박스)
  // -------------------------------------------------------------------------
  chamoe: {
    key: 'chamoe',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '참외',
    nameEn: 'Korean Melon (Chamoe)',
    imageUrl: '/src/assets/images/orchard_chamoe_1796638123655.jpg',
    imageAlt: '성주 스마트하우스 참외 4단계 성숙도(미숙·착색기·황금완숙·과숙) 실물 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'RDA 성주 참외 골·황색도 4단계 분류 스키마',
    benchmarkMap50: 97.9,
    cameraMeta: 'Low-Bed Hauling UGV RGB-D · 거리 0.7m · 단동/연동 하우스',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '시설 스마트하우스 (포복/수직재배)',
      regionsKo: '경북 성주 · 칠곡 · 김천',
      harvestSeasonKo: '2~8월 (성주 꿀참외)',
      robotPlatformKo: '저상 하우스 UGV + APC 비파괴 선별기',
      tempDayC: '26~30°C',
      tempNightC: '15~17°C',
      humidityPct: '55~65%',
      co2Ppm: '600~800 ppm',
      ecMsCm: '1.6~2.0 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '13.5~16.0°Bx',
      rdaStandardKo: '착과 후 30~35일 · 선명한 진황색과 10개 백색 골 대비 뚜렷(물찬과 제외)',
    },
    stages: [
      st(0, 'green_immature', '미숙·녹과 (green_immature)', '미숙', '#15803D', 'text-green-700', '비대기 · 14일+ 대기', false, 'H 75~140°'),
      st(1, 'stripe_turn', '골 착색기 (stripe_turn)', '착색기', '#CA8A04', 'text-amber-700', '황녹 전환 · 5~7일 대기', false, 'H 55~74°'),
      st(2, 'golden_ripe', '완숙·황금 (golden_ripe)', '완숙', '#EAB308', 'text-amber-700', '즉시 수확 (14°Bx+)', true, 'H 42~56° + 백색골'),
      st(3, 'overripe_split', '과숙·물찬과 (overripe_split)', '과숙/발효', '#BE123C', 'text-rose-700', '비파괴 비중 선별 격리', false, '암황·열과·반투명'),
    ],
    baselineSummary:
      '참외 8과 탐지: 미숙 녹과 2과(ch-1,2), 골 착색기 2과(ch-3,4), 황금 완숙 2과(ch-5,6 · 수확 적기), 과숙·물찬과 2과(ch-7,8).',
    baselineAction:
      '완숙 참외 2과(ch-5, ch-6)를 오전 저온기에 우선 수확하고, 과숙·열과 위험 2과(ch-7, ch-8)는 비파괴 비중 선별 라인으로 분리하세요.',
    baselineDetections: [
      { id: 'ch-1', trackId: 501, classId: 0, stageIndex: 0, label: 'green_immature', labelKo: '미숙·녹과', confidence: 0.96, ripenessScore: 0.14, occlusionPct: 4, box_2d: [562, 72, 676, 134], harvestAction: '14일+ 대기', notes: '유과 비대 초기, 전면 짙은 녹색' },
      { id: 'ch-2', trackId: 502, classId: 0, stageIndex: 0, label: 'green_immature', labelKo: '미숙·녹과', confidence: 0.97, ripenessScore: 0.21, occlusionPct: 0, box_2d: [536, 141, 668, 215], harvestAction: '12일 대기', notes: '백색 골 윤곽 약함, 경도 높음' },
      { id: 'ch-3', trackId: 503, classId: 1, stageIndex: 1, label: 'stripe_turn', labelKo: '골 착색기', confidence: 0.95, ripenessScore: 0.44, occlusionPct: 2, box_2d: [538, 272, 678, 364], harvestAction: '6일 후 재탐지', notes: '황녹 전환 40%, 10개 골 선명화' },
      { id: 'ch-4', trackId: 504, classId: 1, stageIndex: 1, label: 'stripe_turn', labelKo: '골 착색기', confidence: 0.96, ripenessScore: 0.56, occlusionPct: 0, box_2d: [514, 362, 676, 458], harvestAction: '4~5일 후 수확', notes: '어깨부 연황색 진행, 12.1°Bx 추정' },
      { id: 'ch-5', trackId: 505, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙·황금', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 0, box_2d: [506, 502, 684, 608], harvestAction: '즉시 수확', notes: '진황색+선명한 백색 골, 14.8°Bx 추정' },
      { id: 'ch-6', trackId: 506, classId: 2, stageIndex: 2, label: 'golden_ripe', labelKo: '완숙·황금', confidence: 0.99, ripenessScore: 0.88, occlusionPct: 0, box_2d: [478, 604, 678, 728], harvestAction: '즉시 수확', notes: '성주 특품 규격, 당도·광택 최상' },
      { id: 'ch-7', trackId: 507, classId: 3, stageIndex: 3, label: 'overripe_split', labelKo: '과숙·물찬과', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 3, box_2d: [516, 750, 686, 858], harvestAction: '선별 격리', notes: '암황색 변색 및 미세 표피 열개' },
      { id: 'ch-8', trackId: 508, classId: 3, stageIndex: 3, label: 'overripe_split', labelKo: '과숙·물찬과', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [508, 852, 690, 974], harvestAction: '가공/폐기', notes: '물찬과 의심(반투명 골), 격리 필요' },
    ],
  },

  melon: {
    key: 'melon',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '멜론',
    nameEn: 'Netted Melon (Muskmelon)',
    imageUrl: '/src/assets/images/orchard_melon_1796638125793.jpg',
    imageAlt: '스마트 온실 수직 유인 네트 멜론 4단계 성숙도(유과·네트형성·완숙·과숙) 실물 샘플',
    recommendedModel: 'YOLO26m (NMS-Free)',
    paperRef: 'RDA 네트 멜론 코르크 형성도·과경 이층 분석',
    benchmarkMap50: 96.4,
    cameraMeta: 'Greenhouse Rail RGB-D · 거리 0.8m · 수직 유인재배',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '스마트 온실 (유인 수경/토경)',
      regionsKo: '전남 곡성 · 나주 · 충남 부여 · 경남 함안 · 경북 성주',
      harvestSeasonKo: '5~11월 (얼스·머스크·칸탈로프)',
      robotPlatformKo: '온실 레일캠 + 저상 운반 AMR',
      tempDayC: '26~30°C',
      tempNightC: '17~20°C',
      humidityPct: '60~70%',
      co2Ppm: '600~850 ppm',
      ecMsCm: '2.0~2.5 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '14.0~16.5°Bx',
      rdaStandardKo: '교배 후 52~58일 · 네트 균일 굵기 및 꼭지 부근 잎 황화(이층 형성)',
    },
    stages: [
      st(0, 'smooth_green', '유과·무네트 (smooth_green)', '유과', '#15803D', 'text-green-700', '비대기 · 25일+ 대기', false, '매끄러운 녹피'),
      st(1, 'net_forming', '네트 형성기 (net_forming)', '네트형성', '#65A30D', 'text-lime-700', '관수 조절 · 10~15일', false, '미세 열개·네트 발생'),
      st(2, 'net_ripe', '완숙·수확기 (net_ripe)', '완숙', '#0F766E', 'text-teal-700', '즉시 수확 (T자 꼭지)', true, '치밀 회백 네트 + 향'),
      st(3, 'overripe_soft', '과숙·연화 (overripe_soft)', '과숙', '#BE123C', 'text-rose-700', '화흔부 연화 격리', false, '황화·화흔부 눌림'),
    ],
    baselineSummary:
      '수직 유인 네트 멜론 4과 탐지: 유과·무네트 1과(ml-1), 네트 형성기 1과(ml-2), 완숙 수확기 1과(ml-3 · T자 꼭지 적기), 과숙 연화 1과(ml-4).',
    baselineAction:
      '완숙 멜론 1과(ml-3)는 T자 과경을 유지해 수확하고, ml-2 구역은 급액량 25% 감량으로 코르크 네트 밀도를 높이세요.',
    baselineDetections: [
      { id: 'ml-1', trackId: 511, classId: 0, stageIndex: 0, label: 'smooth_green', labelKo: '유과·무네트', confidence: 0.97, ripenessScore: 0.16, occlusionPct: 0, box_2d: [506, 124, 704, 254], harvestAction: '28일 대기', notes: '매끄러운 진녹 과피, 코르크 미발생' },
      { id: 'ml-2', trackId: 512, classId: 1, stageIndex: 1, label: 'net_forming', labelKo: '네트 형성기', confidence: 0.96, ripenessScore: 0.48, occlusionPct: 0, box_2d: [480, 308, 732, 476], harvestAction: '12일 후 재탐지', notes: '종방향 1차 네트 전개 중, 습도 관리' },
      { id: 'ml-3', trackId: 513, classId: 2, stageIndex: 2, label: 'net_ripe', labelKo: '완숙·수확기', confidence: 0.98, ripenessScore: 0.85, occlusionPct: 0, box_2d: [464, 520, 738, 706], harvestAction: '즉시 수확 (T자)', notes: '치밀·균일 회백 네트, 15.4°Bx 추정' },
      { id: 'ml-4', trackId: 514, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.95, ripenessScore: 0.96, occlusionPct: 2, box_2d: [476, 736, 740, 916], harvestAction: '즉시 격리', notes: '과피 황화 진행, 화흔부 탄력 저하' },
    ],
  },

  watermelon: {
    key: 'watermelon',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '수박',
    nameEn: 'Watermelon',
    imageUrl: '/src/assets/images/orchard_watermelon_1796638127692.jpg',
    imageAlt: '시설 연동하우스 수박 4단계 성숙도(미숙·성숙중·수확적기·과숙) 실물 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'RDA 수박 호피 무늬·덩굴손 갈변 YOLO26 + 음향 타격 보조',
    benchmarkMap50: 96.9,
    cameraMeta: 'Overhead Greenhouse Gantry Cam · 거리 1.4m',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '시설 연동하우스 (포복/수직형)',
      regionsKo: '충북 음성 · 경남 함안 · 전북 고창 · 충남 부여 · 경북 고령',
      harvestSeasonKo: '4~9월 (촉성 함안·여름 고창/음성)',
      robotPlatformKo: '고중량 수확 보조 AMR + 타음(비파괴) 센서',
      tempDayC: '26~30°C',
      tempNightC: '15~18°C',
      humidityPct: '55~65%',
      co2Ppm: '500~750 ppm',
      ecMsCm: '1.5~2.0 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '11.5~13.5°Bx',
      rdaStandardKo: '적산온도 950~1,050°C · 착과절 덩굴손 갈변 · 바닥 접지면 황색화',
    },
    stages: [
      st(0, 'immature', '유과·미숙 (immature)', '미숙', '#15803D', 'text-green-700', '비대 초기 · 20일+ 대기', false, '흐린 줄무늬·백분'),
      st(1, 'growing', '비대·성숙중 (growing)', '성숙중', '#65A30D', 'text-lime-700', '적산온도 추적 · 7~10일', false, '녹색 덩굴손'),
      st(2, 'harvest_ready', '수확 적기 (harvest_ready)', '완숙', '#0F766E', 'text-teal-700', '즉시 수확 (타음 확인)', true, '선명 호피+갈변 덩굴손'),
      st(3, 'overripe', '과숙·피수박 (overripe)', '과숙', '#BE123C', 'text-rose-700', '공동·과숙 선별 격리', false, '탁음·과피 광택 저하'),
    ],
    baselineSummary:
      '하우스 수박 4과 탐지: 유과·미숙 1과(wm-1), 비대 성숙중 1과(wm-2), 수확 적기 1과(wm-3 · 8.6kg급 선명 호피), 과숙 의심 1과(wm-4).',
    baselineAction:
      '고중량 AMR을 wm-3 위치로 배차해 타음 주파수 검증 후 수확하고, wm-4는 피수박/공동 여부를 비파괴 선별기로 확인하세요.',
    baselineDetections: [
      { id: 'wm-1', trackId: 521, classId: 0, stageIndex: 0, label: 'immature', labelKo: '유과·미숙', confidence: 0.96, ripenessScore: 0.15, occlusionPct: 0, box_2d: [588, 124, 754, 244], harvestAction: '22일 대기', notes: '소과 비대 초기, 호피 경계 흐림' },
      { id: 'wm-2', trackId: 522, classId: 1, stageIndex: 1, label: 'growing', labelKo: '비대·성숙중', confidence: 0.97, ripenessScore: 0.51, occlusionPct: 0, box_2d: [484, 296, 754, 472], harvestAction: '8~10일 대기', notes: '적산온도 780°C, 덩굴손 녹색 유지' },
      { id: 'wm-3', trackId: 523, classId: 2, stageIndex: 2, label: 'harvest_ready', labelKo: '수확 적기', confidence: 0.99, ripenessScore: 0.87, occlusionPct: 0, box_2d: [404, 472, 754, 714], harvestAction: '즉시 수확', notes: '선명 암녹 호피+덩굴손 갈변, 12.8°Bx' },
      { id: 'wm-4', trackId: 524, classId: 3, stageIndex: 3, label: 'overripe', labelKo: '과숙·피수박', confidence: 0.94, ripenessScore: 0.96, occlusionPct: 4, box_2d: [466, 708, 746, 916], harvestAction: '타음 격리', notes: '광택 저하·바닥부 짙은 황갈색' },
    ],
  },

  plum: {
    key: 'plum',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '자두',
    nameEn: 'Korean Plum (Formosa / Chuhi)',
    imageUrl: '/src/assets/images/orchard_plum_1796638130081.jpg',
    imageAlt: '김천·의성 과수원 자두 나뭇가지 4단계 성숙도(청자두·황홍변색·홍자두완숙·과숙) 실물 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'RDA 김천·의성 자두 착색 4단계 분류 스키마',
    benchmarkMap50: 97.1,
    cameraMeta: 'RealSense D435i RGB · 거리 1.1m · 고도 2.6m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지·비가림 과수원',
      regionsKo: '경북 김천 · 의성 · 군위 · 경산',
      harvestSeasonKo: '6~9월 (대석조생·후무사·추희)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 지상 UGV',
      tempDayC: '22~27°C',
      tempNightC: '13~17°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.0~1.4 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '12.0~15.0°Bx',
      rdaStandardKo: '후무사 과피 선단부 홍색 50~70% (원거리 유통) · 추희 80%+',
    },
    stages: [
      st(0, 'green', '미숙·청자두 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 14일+ 대기', false, 'H 78~140°'),
      st(1, 'yellow_blush', '황홍 변색 (yellow_blush)', '변색기', '#CA8A04', 'text-amber-700', '장거리 선출하 3~5일 전', false, '황녹+선단 홍색'),
      st(2, 'crimson_ripe', '완숙·홍자두 (crimson_ripe)', '완숙', '#DC2626', 'text-red-700', '즉시 수확 (당산 균형)', true, '선홍~진홍 + 과분'),
      st(3, 'overripe_soft', '과숙·연화 (overripe_soft)', '과숙', '#881337', 'text-rose-800', '가공/즉시 격리', false, '암자색·무름'),
    ],
    baselineSummary:
      '자두 9과 탐지(가림 객체 1과 포함): 청자두 미숙 3과(pl-1~3, pl-3 잎·과실 가림 38%), 황홍 변색 2과(pl-4,5), 홍자두 완숙 2과(pl-6,7), 과숙 연화 2과(pl-8,9).',
    baselineAction:
      '직거래용 완숙 홍자두 2과(pl-6, pl-7)를 즉시 수확하고, 과숙 2과(pl-8, pl-9)는 낙과·무름 방지를 위해 가공 바구니로 분리하세요.',
    baselineDetections: [
      { id: 'pl-1', trackId: 531, classId: 0, stageIndex: 0, label: 'green', labelKo: '청자두 미숙', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 0, box_2d: [116, 114, 292, 236], harvestAction: '16일 대기', notes: '전면 청녹색, 경도 매우 높음' },
      { id: 'pl-2', trackId: 532, classId: 0, stageIndex: 0, label: 'green', labelKo: '청자두 미숙', confidence: 0.95, ripenessScore: 0.18, occlusionPct: 6, box_2d: [108, 234, 286, 356], harvestAction: '14일 대기', notes: '상단 수관 유과, 과분 얇음' },
      { id: 'pl-3', trackId: 533, classId: 0, stageIndex: 0, label: 'green', labelKo: '청자두 미숙', confidence: 0.87, ripenessScore: 0.19, occlusionPct: 38, box_2d: [216, 206, 340, 306], harvestAction: '가림 재관측', notes: '전면 과실에 38% 가림, SE-Attention 검출' },
      { id: 'pl-4', trackId: 534, classId: 1, stageIndex: 1, label: 'yellow_blush', labelKo: '황홍 변색', confidence: 0.95, ripenessScore: 0.46, occlusionPct: 4, box_2d: [444, 288, 620, 410], harvestAction: '4~5일 후 수확', notes: '선단부 연홍 착색 시작(35%)' },
      { id: 'pl-5', trackId: 535, classId: 1, stageIndex: 1, label: 'yellow_blush', labelKo: '황홍 변색', confidence: 0.94, ripenessScore: 0.55, occlusionPct: 8, box_2d: [416, 394, 574, 502], harvestAction: '3일 후 선출하', notes: '원거리 유통용 조기 수확 후보' },
      { id: 'pl-6', trackId: 536, classId: 2, stageIndex: 2, label: 'crimson_ripe', labelKo: '홍자두 완숙', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 0, box_2d: [442, 492, 628, 622], harvestAction: '즉시 수확', notes: '진홍 착색 85% + 흰 과분 보존' },
      { id: 'pl-7', trackId: 537, classId: 2, stageIndex: 2, label: 'crimson_ripe', labelKo: '홍자두 완숙', confidence: 0.99, ripenessScore: 0.88, occlusionPct: 0, box_2d: [410, 618, 604, 758], harvestAction: '즉시 수확', notes: '후무사 특품, 14.2°Bx 추정' },
      { id: 'pl-8', trackId: 538, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 5, box_2d: [686, 662, 858, 784], harvestAction: '가공 분리', notes: '암자색 전환, 봉합선 연화 시작' },
      { id: 'pl-9', trackId: 539, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [714, 770, 892, 904], harvestAction: '즉시 격리', notes: '과숙 낙과 위험 높음' },
    ],
  },

  kiwi: {
    key: 'kiwi',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '키위·참다래',
    nameEn: 'Kiwi (Gold / Green / Red)',
    imageUrl: '/src/assets/images/orchard_kiwi_1796638130603.jpg',
    imageAlt: '평덕 하부 상향 비전 키위·참다래 4단계 성숙도(미숙·성숙초기·수확적기·연화) 실물 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Under-Canopy Kiwi Cluster YOLO26 + Dry-Matter Guide',
    benchmarkMap50: 96.2,
    cameraMeta: 'Under-Pergola Upward RGB-D · 거리 0.9m',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '비가림 하우스 · 평덕 과수원',
      regionsKo: '전남 보성 · 해남 · 고흥 · 제주 · 경남 사천',
      harvestSeasonKo: '10~11월 (헤이워드·스위트골드·레드키위)',
      robotPlatformKo: '평덕 하부 상향비전 UGV 로봇',
      tempDayC: '20~26°C',
      tempNightC: '12~16°C',
      humidityPct: '65~75%',
      co2Ppm: '외기 / 500 ppm',
      ecMsCm: '1.2~1.6 dS/m',
      phRange: '5.5~6.5',
      targetBrix: '7.5°Bx (수확) → 16°Bx (후숙)',
      rdaStandardKo: '수확 시 가용성고형물 7.0~8.5°Bx · 건물중 16%+(골드키위) · 갈색 과피/융모',
    },
    stages: [
      st(0, 'immature_green', '유과·미숙 (immature_green)', '미숙', '#15803D', 'text-green-700', '비대 진행 (25일+)', false, '녹갈색·긴 털'),
      st(1, 'early_mature', '성숙 초기 (early_mature)', '성숙초기', '#A16207', 'text-amber-700', '건물중 축적 중', false, '연갈색 전환'),
      st(2, 'harvest_mature', '수확 적기 (harvest_mature)', '수확적기', '#B45309', 'text-amber-700', '즉시 수확 (저온저장/후숙)', true, '균일 갈색·과형 충실'),
      st(3, 'overripe_soft', '과숙·연화 (overripe_soft)', '연화', '#881337', 'text-rose-800', '즉시 소비/격리', false, '암갈·과피 주름'),
    ],
    baselineSummary:
      '평덕 키위 8과 탐지: 미숙 녹갈 2과(kw-1,2), 성숙 초기 2과(kw-3,4), 수확 적기 2과(kw-5,6 · 저온저장·후숙 적기), 연화 과숙 2과(kw-7,8).',
    baselineAction:
      '수확 적기 2과(kw-5, kw-6) 구역의 샘플 당도(≥7.5°Bx)·건물중(≥16%) 확인 후 평덕 하부 UGV로 일괄 수확하세요.',
    baselineDetections: [
      { id: 'kw-1', trackId: 541, classId: 0, stageIndex: 0, label: 'immature_green', labelKo: '유과·미숙', confidence: 0.95, ripenessScore: 0.14, occlusionPct: 0, box_2d: [462, 82, 578, 144], harvestAction: '28일 대기', notes: '소형 녹갈 과피, 융모 치밀' },
      { id: 'kw-2', trackId: 542, classId: 0, stageIndex: 0, label: 'immature_green', labelKo: '유과·미숙', confidence: 0.94, ripenessScore: 0.20, occlusionPct: 3, box_2d: [462, 138, 578, 200], harvestAction: '24일 대기', notes: '비대 진행 중, 건물중 11% 추정' },
      { id: 'kw-3', trackId: 543, classId: 1, stageIndex: 1, label: 'early_mature', labelKo: '성숙 초기', confidence: 0.96, ripenessScore: 0.45, occlusionPct: 0, box_2d: [472, 266, 622, 346], harvestAction: '12일 대기', notes: '연갈색 전환, 과경부 충실화' },
      { id: 'kw-4', trackId: 544, classId: 1, stageIndex: 1, label: 'early_mature', labelKo: '성숙 초기', confidence: 0.95, ripenessScore: 0.54, occlusionPct: 2, box_2d: [472, 344, 624, 426], harvestAction: '9일 후 재검', notes: '건물중 14%대, 당도 축적 중' },
      { id: 'kw-5', trackId: 545, classId: 2, stageIndex: 2, label: 'harvest_mature', labelKo: '수확 적기', confidence: 0.98, ripenessScore: 0.82, occlusionPct: 0, box_2d: [468, 486, 650, 586], harvestAction: '즉시 수확', notes: '균일 황갈색·과형 충실(7.8°Bx)' },
      { id: 'kw-6', trackId: 546, classId: 2, stageIndex: 2, label: 'harvest_mature', labelKo: '수확 적기', confidence: 0.99, ripenessScore: 0.86, occlusionPct: 0, box_2d: [460, 584, 650, 690], harvestAction: '즉시 수확', notes: '장기 저온저장 최적 숙도' },
      { id: 'kw-7', trackId: 547, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.93, ripenessScore: 0.94, occlusionPct: 4, box_2d: [464, 748, 642, 834], harvestAction: '즉시 소비', notes: '암갈색 변색, 미세 주름 발생' },
      { id: 'kw-8', trackId: 548, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.94, ripenessScore: 0.97, occlusionPct: 0, box_2d: [454, 834, 638, 924], harvestAction: '가공 격리', notes: '수상 연화 진행, 저장 불가' },
    ],
  },

  blueberry: {
    key: 'blueberry',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '블루베리',
    nameEn: 'Blueberry',
    imageUrl: '/src/assets/images/orchard_blueberry_1796638132299.jpg',
    imageAlt: '근접 고해상도 블루베리 송이 4단계 성숙도(녹과·적변기·완숙청과·과숙위축) 실물 샘플',
    recommendedModel: 'YOLO26m (960px Small-Object)',
    paperRef: 'Micro-Berry Cluster YOLO26 + Inner-IoU (960px)',
    benchmarkMap50: 96.7,
    cameraMeta: 'Close-Range High-Res RGB · 960px 입력 · 거리 0.45m',
    smartFarm: {
      cultivationType: 'smart_greenhouse',
      cultivationLabelKo: '가온 하우스(화분 양액) · 노지',
      regionsKo: '전북 고창 · 경기 안성·평택 · 충남 천안 · 전남 담양',
      harvestSeasonKo: '3~8월 (가온 3~5월 · 노지 6~8월)',
      robotPlatformKo: '근접 협동로봇 AMR (960px 소형객체 모드)',
      tempDayC: '20~25°C',
      tempNightC: '10~13°C',
      humidityPct: '60~70%',
      co2Ppm: '500~700 ppm',
      ecMsCm: '0.7~1.1 dS/m',
      phRange: '4.5~5.2 (산성 피트모스)',
      targetBrix: '12.5~15.0°Bx',
      rdaStandardKo: '꽃받침·과경부까지 완전 남청색 착색 후 3~5일 경과(백분 보존)',
    },
    stages: [
      st(0, 'green', '미숙·녹과 (green)', '녹과', '#15803D', 'text-green-700', '생육 관찰 (14일+)', false, 'H 78~140°'),
      st(1, 'pink_red', '적변기 (pink_red)', '적변기', '#E11D48', 'text-rose-700', '5~7일 후 재탐지', false, '분홍~적자색'),
      st(2, 'blue_ripe', '완숙·청과 (blue_ripe)', '완숙', '#1D4ED8', 'text-blue-700', '즉시 수확 (백분 유지)', true, 'H 215~260° 남청색'),
      st(3, 'overripe_wrinkled', '과숙·위축 (overripe_wrinkled)', '과숙', '#6D28D9', 'text-violet-700', '가공용 분리', false, '암자색 주름·열과'),
    ],
    baselineSummary:
      '블루베리 10립 탐지(960px 소형객체): 녹과 2립(bb-1,2), 적변기 2립(bb-3,4), 남청 완숙 3립(bb-5~7 · 수확 적기), 과숙 위축 3립(bb-8~10).',
    baselineAction:
      '백분이 보존된 완숙 3립(bb-5, bb-6, bb-7)을 소프트 그리퍼로 선택 수확하고, 위축 3립(bb-8~10)은 잼·냉동 가공 라인으로 분리하세요.',
    baselineDetections: [
      { id: 'bb-1', trackId: 551, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹과 미숙', confidence: 0.96, ripenessScore: 0.12, occlusionPct: 0, box_2d: [518, 80, 626, 158], harvestAction: '16일 대기', notes: '전면 연녹색, 단단함' },
      { id: 'bb-2', trackId: 552, classId: 0, stageIndex: 0, label: 'green', labelKo: '녹과 미숙', confidence: 0.95, ripenessScore: 0.19, occlusionPct: 4, box_2d: [432, 126, 534, 204], harvestAction: '14일 대기', notes: '비대 진행 중, 무착색' },
      { id: 'bb-3', trackId: 553, classId: 1, stageIndex: 1, label: 'pink_red', labelKo: '적변기', confidence: 0.95, ripenessScore: 0.45, occlusionPct: 0, box_2d: [382, 304, 500, 384], harvestAction: '6일 후 재탐지', notes: '분홍~연적색 전환(50%)' },
      { id: 'bb-4', trackId: 554, classId: 1, stageIndex: 1, label: 'pink_red', labelKo: '적변기', confidence: 0.96, ripenessScore: 0.56, occlusionPct: 5, box_2d: [404, 376, 528, 474], harvestAction: '4~5일 후 수확', notes: '적자색 확산, 과경부 미착색' },
      { id: 'bb-5', trackId: 555, classId: 2, stageIndex: 2, label: 'blue_ripe', labelKo: '완숙·청과', confidence: 0.98, ripenessScore: 0.85, occlusionPct: 0, box_2d: [374, 542, 534, 660], harvestAction: '즉시 수확', notes: '완전 남청색+흰 백분 선명' },
      { id: 'bb-6', trackId: 556, classId: 2, stageIndex: 2, label: 'blue_ripe', labelKo: '완숙·청과', confidence: 0.97, ripenessScore: 0.83, occlusionPct: 6, box_2d: [506, 502, 654, 612], harvestAction: '즉시 수확', notes: '14.1°Bx 추정, 대립 특품' },
      { id: 'bb-7', trackId: 557, classId: 2, stageIndex: 2, label: 'blue_ripe', labelKo: '완숙·청과', confidence: 0.99, ripenessScore: 0.89, occlusionPct: 0, box_2d: [488, 610, 644, 722], harvestAction: '즉시 수확', notes: '꽃받침부 완전 착색 완료' },
      { id: 'bb-8', trackId: 558, classId: 3, stageIndex: 3, label: 'overripe_wrinkled', labelKo: '과숙·위축', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 3, box_2d: [550, 742, 668, 834], harvestAction: '가공 분리', notes: '암자색 표피 미세 주름' },
      { id: 'bb-9', trackId: 559, classId: 3, stageIndex: 3, label: 'overripe_wrinkled', labelKo: '과숙·위축', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [510, 826, 630, 914], harvestAction: '가공 분리', notes: '수분 손실·과숙 위축' },
      { id: 'bb-10', trackId: 560, classId: 3, stageIndex: 3, label: 'overripe_wrinkled', labelKo: '과숙·위축', confidence: 0.91, ripenessScore: 0.93, occlusionPct: 14, box_2d: [448, 812, 542, 896], harvestAction: '가공 분리', notes: '후방 밀집 과립, 연화 진행' },
    ],
  },

  // -------------------------------------------------------------------------
  // D. 정밀 식물 도감 4단계 샘플 + 검수 박스 (7종 — 업로드 시 실물 즉시 추론)
  // -------------------------------------------------------------------------
  maesil: {
    key: 'maesil',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '매실',
    nameEn: 'Korean Green Plum (Maesil)',
    imageUrl: '/src/assets/images/orchard_maesil.svg',
    imageAlt: '매실 4단계 성숙도(유과·청매실·황매실·과숙) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26n (NMS-Free)',
    paperRef: 'Green-on-Green Maesil SE-Attention YOLO26',
    benchmarkMap50: 95.8,
    cameraMeta: 'RealSense D435i RGB · 거리 1.1m · 고도 2.5m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 산간 과수원',
      regionsKo: '전남 광양 · 순천 · 경남 하동 · 경북 영천',
      harvestSeasonKo: '5월 하순~6월 하순 (청매실·황매실)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 경사지 UGV',
      tempDayC: '20~26°C',
      tempNightC: '12~16°C',
      humidityPct: '65~75%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '0.9~1.2 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '8.5~11.0°Bx (구연산 피크)',
      rdaStandardKo: '망종(6월 초) 이후 핵 경화 완료 청매실 · 향기·황변 황매실 구분 수확',
    },
    stages: [
      st(0, 'immature_small', '유과·미성숙 (immature_small)', '유과', '#166534', 'text-green-800', '씨앗 경화 전 대기', false, '짙은 암녹·소립'),
      st(1, 'green_maesil', '청매실 적기 (green_maesil)', '청매실', '#15803D', 'text-green-700', '청매실 수확 (매실청)', true, '선명 연녹·솜털 감소'),
      st(2, 'yellow_maesil', '황매실 완숙 (yellow_maesil)', '황매실', '#CA8A04', 'text-amber-700', '황매실 수확 (고향기)', true, '황색+홍조 H 38~62°'),
      st(3, 'overripe_drop', '과숙·낙과위험 (overripe_drop)', '과숙', '#BE123C', 'text-rose-700', '즉시 가공/분리', false, '진황갈·연화'),
    ],
    baselineSummary:
      '매실 8과 탐지: 유과 2과(ms-1,2), 청매실 적기 2과(ms-3,4 · 매실청용), 황매실 완숙 2과(ms-5,6 · 고향기), 과숙·낙과위험 2과(ms-7,8).',
    baselineAction:
      '출하 목적별로 청매실(ms-3,4)과 황매실(ms-5,6) 4과를 분리 수확하고, 과숙 2과(ms-7,8)는 낙과 전 가공용으로 회수하세요.',
    baselineDetections: [
      { id: 'ms-1', trackId: 561, classId: 0, stageIndex: 0, label: 'immature_small', labelKo: '유과·미성숙', confidence: 0.94, ripenessScore: 0.14, occlusionPct: 0, box_2d: [269, 85, 393, 168], harvestAction: '망종 후 재탐지', notes: '짙은 암녹 소립, 핵 미경화' },
      { id: 'ms-2', trackId: 562, classId: 0, stageIndex: 0, label: 'immature_small', labelKo: '유과·미성숙', confidence: 0.95, ripenessScore: 0.21, occlusionPct: 2, box_2d: [317, 178, 448, 265], harvestAction: '10일 대기', notes: '잎과 유사색, SE-Attention 분리' },
      { id: 'ms-3', trackId: 563, classId: 1, stageIndex: 1, label: 'green_maesil', labelKo: '청매실 적기', confidence: 0.97, ripenessScore: 0.56, occlusionPct: 0, box_2d: [382, 292, 533, 395], harvestAction: '청매실 수확', notes: '연녹 전환·솜털 감소(매실청)' },
      { id: 'ms-4', trackId: 564, classId: 1, stageIndex: 1, label: 'green_maesil', labelKo: '청매실 적기', confidence: 0.98, ripenessScore: 0.62, occlusionPct: 0, box_2d: [349, 397, 504, 503], harvestAction: '청매실 수확', notes: '핵 경화 완료, 구연산 상승기' },
      { id: 'ms-5', trackId: 565, classId: 2, stageIndex: 2, label: 'yellow_maesil', labelKo: '황매실 완숙', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 0, box_2d: [440, 521, 604, 632], harvestAction: '황매실 수확', notes: '황색+홍조, 고향기 완숙' },
      { id: 'ms-6', trackId: 566, classId: 2, stageIndex: 2, label: 'yellow_maesil', labelKo: '황매실 완숙', confidence: 0.99, ripenessScore: 0.88, occlusionPct: 0, box_2d: [413, 635, 573, 745], harvestAction: '황매실 수확', notes: '광양 특품 규격, 당산 균형' },
      { id: 'ms-7', trackId: 567, classId: 3, stageIndex: 3, label: 'overripe_drop', labelKo: '과숙·낙과위험', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 0, box_2d: [567, 744, 718, 849], harvestAction: '가공 분리', notes: '진황갈 연화, 낙과 임박' },
      { id: 'ms-8', trackId: 568, classId: 3, stageIndex: 3, label: 'overripe_drop', labelKo: '과숙·낙과위험', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [620, 842, 767, 944], harvestAction: '즉시 회수', notes: '과육 무름 진행, 농축액용' },
    ],
  },

  fig: {
    key: 'fig',
    group: 'facility_fruit',
    hasSamplePhoto: true,
    nameKo: '무화과',
    nameEn: 'Korean Fig (Masui Dauphine)',
    imageUrl: '/src/assets/images/orchard_fig.svg',
    imageAlt: '무화과 4단계 성숙도(녹과·착색기·적자완숙·열과과숙) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Greenhouse Fig Ostiole & Purple-Skin YOLO26',
    benchmarkMap50: 97.0,
    cameraMeta: 'Row-Side RGB-D · 거리 0.85m · 연동하우스/노지',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '시설 하우스 · 남부 노지',
      regionsKo: '전남 영암 · 해남 · 신안 · 경남 창원',
      harvestSeasonKo: '7~11월 (도후인·바나네)',
      robotPlatformKo: '통로 주행 UGV + 소프트 수확 로봇',
      tempDayC: '24~28°C',
      tempNightC: '15~18°C',
      humidityPct: '60~70%',
      co2Ppm: '500~650 ppm',
      ecMsCm: '1.4~1.8 dS/m',
      phRange: '6.5~7.0',
      targetBrix: '13.5~16.0°Bx',
      rdaStandardKo: '과피 적자색 80%+ 착색 및 과실 하향 굴곡 · 과정(배꼽) 미세 열개 전 수확',
    },
    stages: [
      st(0, 'green', '미숙·녹과 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 10일+', false, 'H 75~140°'),
      st(1, 'purple_turn', '착색 시작 (purple_turn)', '착색기', '#A16207', 'text-amber-700', '3~4일 후 재탐지', false, '황녹+연자갈'),
      st(2, 'ripe_purple', '완숙·적자 (ripe_purple)', '완숙', '#9333EA', 'text-purple-700', '즉시 수확 (당일 출하)', true, '적자색 80%+'),
      st(3, 'split_overripe', '열과·과숙 (split_overripe)', '열과/과숙', '#BE123C', 'text-rose-700', '부패 전 즉시 격리', false, '배꼽 열개·과즙 누출'),
    ],
    baselineSummary:
      '무화과 8과 탐지: 미숙 녹과 2과(fg-1,2), 착색 시작 2과(fg-3,4), 완숙 적자 2과(fg-5,6 · 당일 출하), 열과·과숙 2과(fg-7,8 · 배꼽 열개).',
    baselineAction:
      '완숙 적자 2과(fg-5, fg-6)를 일출 직후 수확해 2~4°C 예냉하고, 배꼽이 열린 열과 2과(fg-7, fg-8)는 즉시 격리하세요.',
    baselineDetections: [
      { id: 'fg-1', trackId: 571, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·녹과', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 0, box_2d: [400, 81, 557, 166], harvestAction: '12일 대기', notes: '단단한 녹과, 과정 닫힘' },
      { id: 'fg-2', trackId: 572, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·녹과', confidence: 0.96, ripenessScore: 0.20, occlusionPct: 0, box_2d: [413, 178, 579, 266], harvestAction: '10일 대기', notes: '비대 진행 중, 유즙 활성' },
      { id: 'fg-3', trackId: 573, classId: 1, stageIndex: 1, label: 'purple_turn', labelKo: '착색 시작', confidence: 0.95, ripenessScore: 0.45, occlusionPct: 0, box_2d: [427, 294, 610, 392], harvestAction: '4일 후 재탐지', notes: '황녹+연자갈 전환 35%' },
      { id: 'fg-4', trackId: 574, classId: 1, stageIndex: 1, label: 'purple_turn', labelKo: '착색 시작', confidence: 0.96, ripenessScore: 0.56, occlusionPct: 0, box_2d: [416, 400, 603, 500], harvestAction: '3일 후 수확', notes: '과실 하향 굴곡 시작' },
      { id: 'fg-5', trackId: 575, classId: 2, stageIndex: 2, label: 'ripe_purple', labelKo: '완숙·적자', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 0, box_2d: [447, 519, 648, 628], harvestAction: '즉시 수확', notes: '적자색 85%+, 과정 정상' },
      { id: 'fg-6', trackId: 576, classId: 2, stageIndex: 2, label: 'ripe_purple', labelKo: '완숙·적자', confidence: 0.99, ripenessScore: 0.88, occlusionPct: 0, box_2d: [436, 633, 641, 743], harvestAction: '즉시 수확', notes: '영암 도후인 특품(15.2°Bx)' },
      { id: 'fg-7', trackId: 577, classId: 3, stageIndex: 3, label: 'split_overripe', labelKo: '열과·과숙', confidence: 0.95, ripenessScore: 0.95, occlusionPct: 0, box_2d: [473, 748, 670, 856], harvestAction: '즉시 격리', notes: '과정(배꼽) 열개 검출' },
      { id: 'fg-8', trackId: 578, classId: 3, stageIndex: 3, label: 'split_overripe', labelKo: '열과·과숙', confidence: 0.96, ripenessScore: 0.98, occlusionPct: 0, box_2d: [487, 852, 679, 958], harvestAction: '부패방지 제거', notes: '과즙 누출·초파리 유인 위험' },
    ],
  },

  cherry: {
    key: 'cherry',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '국산 체리',
    nameEn: 'Sweet Cherry',
    imageUrl: '/src/assets/images/orchard_cherry.svg',
    imageAlt: '국산 체리 4단계 성숙도(청과·황홍변색·진적완숙·열과과숙) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26m (960px Small-Object)',
    paperRef: 'Small-Object Rain-Shelter Cherry Maturity YOLO26',
    benchmarkMap50: 97.3,
    cameraMeta: 'High-Res RGB-D · 960px 입력 · 거리 0.7m',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '비가림 스마트 과수원 (열과 방지)',
      regionsKo: '경북 경주 · 대구 · 화성 · 평택 · 영천',
      harvestSeasonKo: '5월 하순~7월 초 (좌등금·타이톤·라핀)',
      robotPlatformKo: '저속 비가림 드론 + 근접 비전 UGV',
      tempDayC: '20~25°C',
      tempNightC: '10~14°C',
      humidityPct: '55~65%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.1~1.5 dS/m',
      phRange: '6.2~6.8',
      targetBrix: '16.0~19.0°Bx',
      rdaStandardKo: '과피 선홍→진적·암적색 착색 (칼라차트 4~5호) · 강우 전 비가림 필수',
    },
    stages: [
      st(0, 'green', '미숙·청과 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 14일+', false, 'H 72~140°'),
      st(1, 'yellow_pink', '황홍 변색 (yellow_pink)', '변색기', '#CA8A04', 'text-amber-700', '4~6일 후 재탐지', false, '담황+연홍'),
      st(2, 'dark_red_ripe', '완숙·진적 (dark_red_ripe)', '완숙', '#B91C1C', 'text-red-700', '즉시 수확 (꼭지 부착)', true, '진적~마호가니'),
      st(3, 'cracked_overripe', '과숙·열과 (cracked_overripe)', '열과/과숙', '#881337', 'text-rose-800', '즉시 분리 제거', false, '흑적색·표피 열개'),
    ],
    baselineSummary:
      '국산 체리 8과 탐지(쌍꼭지 4쌍): 청과 미숙 2과(cr-1,2), 황홍 변색 2과(cr-3,4), 진적 완숙 2과(cr-5,6 · 꼭지 부착 수확), 과숙·열과 2과(cr-7,8).',
    baselineAction:
      '완숙 체리 2과(cr-5, cr-6)는 꼭지를 보존해 수확하고, 강우 전 비가림 측창을 닫아 열과(cr-7, cr-8) 확산을 차단하세요.',
    baselineDetections: [
      { id: 'cr-1', trackId: 581, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·청과', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 0, box_2d: [517, 86, 622, 168], harvestAction: '15일 대기', notes: '소형 청녹과, 무광택' },
      { id: 'cr-2', trackId: 582, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·청과', confidence: 0.95, ripenessScore: 0.18, occlusionPct: 0, box_2d: [541, 174, 647, 256], harvestAction: '14일 대기', notes: '쌍꼭지 유과 비대기' },
      { id: 'cr-3', trackId: 583, classId: 1, stageIndex: 1, label: 'yellow_pink', labelKo: '황홍 변색', confidence: 0.96, ripenessScore: 0.46, occlusionPct: 0, box_2d: [520, 298, 637, 389], harvestAction: '5일 후 재탐지', notes: '담황 지색 + 연홍 볼터치' },
      { id: 'cr-4', trackId: 584, classId: 1, stageIndex: 1, label: 'yellow_pink', labelKo: '황홍 변색', confidence: 0.95, ripenessScore: 0.54, occlusionPct: 0, box_2d: [542, 394, 659, 486], harvestAction: '4일 후 수확', notes: '칼라차트 2~3호 진행' },
      { id: 'cr-5', trackId: 585, classId: 2, stageIndex: 2, label: 'dark_red_ripe', labelKo: '완숙·진적', confidence: 0.98, ripenessScore: 0.85, occlusionPct: 0, box_2d: [522, 522, 648, 621], harvestAction: '즉시 수확', notes: '진적색 광택·칼라차트 4호' },
      { id: 'cr-6', trackId: 586, classId: 2, stageIndex: 2, label: 'dark_red_ripe', labelKo: '완숙·진적', confidence: 0.99, ripenessScore: 0.89, occlusionPct: 0, box_2d: [547, 626, 672, 724], harvestAction: '즉시 수확', notes: '18.1°Bx 추정, 꼭지 녹색 양호' },
      { id: 'cr-7', trackId: 587, classId: 3, stageIndex: 3, label: 'cracked_overripe', labelKo: '과숙·열과', confidence: 0.95, ripenessScore: 0.95, occlusionPct: 0, box_2d: [544, 749, 666, 844], harvestAction: '분리 제거', notes: '흑적색 전환·미세 열과선' },
      { id: 'cr-8', trackId: 588, classId: 3, stageIndex: 3, label: 'cracked_overripe', labelKo: '과숙·열과', confidence: 0.96, ripenessScore: 0.98, occlusionPct: 0, box_2d: [568, 848, 687, 942], harvestAction: '즉시 제거', notes: '표피 종렬 열개, 잿빛곰팡이 주의' },
    ],
  },

  yuja: {
    key: 'yuja',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '유자',
    nameEn: 'Korean Yuzu (Yuja)',
    imageUrl: '/src/assets/images/orchard_yuja.svg',
    imageAlt: '고흥·거제 유자 4단계 성숙도(청유자·착색기·황유자완숙·과숙부피과) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Citrus-Family Yuzu Peel Maturity YOLO26',
    benchmarkMap50: 98.0,
    cameraMeta: 'RealSense D455 RGB · 거리 1.5m · 고도 2.8m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '남해안 노지 스마트 과수원',
      regionsKo: '전남 고흥 · 완도 · 진도 · 경남 거제 · 남해',
      harvestSeasonKo: '11~12월 (청유자 9~10월 · 황유자 11월)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 가시 회피 UGV',
      tempDayC: '15~22°C',
      tempNightC: '6~12°C',
      humidityPct: '60~70%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.1~1.5 dS/m',
      phRange: '5.8~6.5',
      targetBrix: '9.0~11.0°Bx (유기산·향기)',
      rdaStandardKo: '황유자 과피 진황색 90%+ · 11월 중하순 첫서리 전 수확 완료',
    },
    stages: [
      st(0, 'green_yuja', '청유자·미숙 (green_yuja)', '청유자', '#15803D', 'text-green-700', '청유자 가공 외 대기', false, 'H 78~148°'),
      st(1, 'lime_turn', '착색 시작 (lime_turn)', '착색기', '#65A30D', 'text-lime-700', '10~14일 후 재탐지', false, 'H 58~76°'),
      st(2, 'yellow_ripe', '황유자 완숙 (yellow_ripe)', '황유자', '#CA8A04', 'text-amber-700', '즉시 수확 (향기 피크)', true, 'H 42~56° 진황색'),
      st(3, 'overripe_puffy', '과숙·부피과 (overripe_puffy)', '과숙/동해', '#B45309', 'text-amber-800', '가공 착즙용 분리', false, '진주황·과피 들뜸'),
    ],
    baselineSummary:
      '유자 8과 탐지: 청유자 2과(yj-1,2), 착색 시작 2과(yj-3,4), 황유자 완숙 2과(yj-5,6 · 향기 피크), 과숙·부피과 2과(yj-7,8).',
    baselineAction:
      '첫서리 전 황유자 완숙 2과(yj-5, yj-6) 밀집 수관부터 가시 회피 경로로 수확하고, 부피과(yj-7, yj-8)는 착즙 가공으로 배정하세요.',
    baselineDetections: [
      { id: 'yj-1', trackId: 591, classId: 0, stageIndex: 0, label: 'green_yuja', labelKo: '청유자·미숙', confidence: 0.96, ripenessScore: 0.16, occlusionPct: 0, box_2d: [450, 68, 583, 178], harvestAction: '청유자 외 대기', notes: '짙은 녹피·유포 요철 선명' },
      { id: 'yj-2', trackId: 592, classId: 0, stageIndex: 0, label: 'green_yuja', labelKo: '청유자·미숙', confidence: 0.95, ripenessScore: 0.22, occlusionPct: 0, box_2d: [492, 177, 630, 290], harvestAction: '청유자 외 대기', notes: '9~10월 청유자청 가공 가능' },
      { id: 'yj-3', trackId: 593, classId: 1, stageIndex: 1, label: 'lime_turn', labelKo: '착색 시작', confidence: 0.96, ripenessScore: 0.45, occlusionPct: 0, box_2d: [438, 303, 580, 420], harvestAction: '12일 후 재탐지', notes: '연두~라임황 전환 40%' },
      { id: 'yj-4', trackId: 594, classId: 1, stageIndex: 1, label: 'lime_turn', labelKo: '착색 시작', confidence: 0.96, ripenessScore: 0.55, occlusionPct: 0, box_2d: [479, 418, 621, 535], harvestAction: '10일 후 재탐지', notes: '과피 정유 향기 축적 중' },
      { id: 'yj-5', trackId: 595, classId: 2, stageIndex: 2, label: 'yellow_ripe', labelKo: '황유자 완숙', confidence: 0.99, ripenessScore: 0.85, occlusionPct: 0, box_2d: [422, 540, 573, 663], harvestAction: '즉시 수확', notes: '진황색 95%, 유자차 특품' },
      { id: 'yj-6', trackId: 596, classId: 2, stageIndex: 2, label: 'yellow_ripe', labelKo: '황유자 완숙', confidence: 0.98, ripenessScore: 0.88, occlusionPct: 0, box_2d: [467, 658, 618, 782], harvestAction: '즉시 수확', notes: '고흥 표준 과경, 껍질 탄탄' },
      { id: 'yj-7', trackId: 597, classId: 3, stageIndex: 3, label: 'overripe_puffy', labelKo: '과숙·부피과', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 0, box_2d: [496, 772, 638, 888], harvestAction: '착즙용 분리', notes: '진주황 변색·과피 들뜸' },
      { id: 'yj-8', trackId: 598, classId: 3, stageIndex: 3, label: 'overripe_puffy', labelKo: '과숙·부피과', confidence: 0.94, ripenessScore: 0.97, occlusionPct: 0, box_2d: [424, 870, 558, 980], harvestAction: '가공 분리', notes: '저온 노출·동해 취약' },
    ],
  },

  jujube: {
    key: 'jujube',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '대추',
    nameEn: 'Korean Jujube (Boeun / Apple Jujube)',
    imageUrl: '/src/assets/images/orchard_jujube.svg',
    imageAlt: '보은·경산 대추 4단계 성숙도(녹백숙·생대추적기·건대추적숙·과숙열과) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26n (960px Small-Object)',
    paperRef: 'Small-Object Jujube Browning-Ratio YOLO26',
    benchmarkMap50: 96.6,
    cameraMeta: 'RealSense D435i RGB · 거리 0.85m · 비가림 하우스',
    smartFarm: {
      cultivationType: 'rain_shelter',
      cultivationLabelKo: '비가림 하우스 · 노지',
      regionsKo: '충북 보은 · 경북 경산 · 군위 · 충남 부여(왕대추)',
      harvestSeasonKo: '9~10월 (복조·황실 사과대추)',
      robotPlatformKo: '하우스 통로 AMR + 실내 점검 드론',
      tempDayC: '22~28°C',
      tempNightC: '12~16°C',
      humidityPct: '55~65%',
      co2Ppm: '외기 / 500 ppm',
      ecMsCm: '1.0~1.4 dS/m',
      phRange: '6.0~6.8',
      targetBrix: '22.0~30.0°Bx (생대추)',
      rdaStandardKo: '생대추(적갈 착색 20~50% 아삭함) · 건대추(전면 80%+ 적갈색)',
    },
    stages: [
      st(0, 'green_white', '녹백숙·미숙 (green_white)', '녹숙', '#15803D', 'text-green-700', '비대기 · 14일+ 대기', false, '연녹~유백색'),
      st(1, 'fresh_blush', '생대추 적기 (fresh_blush)', '생대추', '#CA8A04', 'text-amber-700', '생과 출하 적기 (25~50%)', true, '황백+적갈 반점'),
      st(2, 'red_brown_ripe', '완숙·건대추 (red_brown_ripe)', '적숙', '#B45309', 'text-amber-800', '건대추/고당도 수확', true, '적갈색 80%+'),
      st(3, 'wrinkled_overripe', '과숙·열과 (wrinkled_overripe)', '열과/과숙', '#9F1239', 'text-rose-700', '가공·격리 선별', false, '암갈·위축·열과'),
    ],
    baselineSummary:
      '대추 8과 탐지: 녹백숙 미숙 2과(jj-1,2), 생대추 적기 2과(jj-3,4 · 아삭한 생과), 완숙 건대추 2과(jj-5,6 · 적갈 85%+), 과숙·열과 2과(jj-7,8).',
    baselineAction:
      '생대추(jj-3,4)와 건대추 적숙(jj-5,6) 4과를 용도별 채널로 분리 수확하고, 하우스 토양 수분을 일정하게 유지해 열과를 줄이세요.',
    baselineDetections: [
      { id: 'jj-1', trackId: 601, classId: 0, stageIndex: 0, label: 'green_white', labelKo: '녹백숙·미숙', confidence: 0.96, ripenessScore: 0.14, occlusionPct: 0, box_2d: [453, 85, 587, 162], harvestAction: '14일 대기', notes: '연녹~유백색, 당도 축적 전' },
      { id: 'jj-2', trackId: 602, classId: 0, stageIndex: 0, label: 'green_white', labelKo: '녹백숙·미숙', confidence: 0.95, ripenessScore: 0.22, occlusionPct: 0, box_2d: [478, 178, 616, 256], harvestAction: '10일 대기', notes: '백숙 전환 초기, 단단함' },
      { id: 'jj-3', trackId: 603, classId: 1, stageIndex: 1, label: 'fresh_blush', labelKo: '생대추 적기', confidence: 0.97, ripenessScore: 0.52, occlusionPct: 0, box_2d: [453, 305, 600, 388], harvestAction: '생대추 수확', notes: '적갈 반점 30%, 아삭·24°Bx' },
      { id: 'jj-4', trackId: 604, classId: 1, stageIndex: 1, label: 'fresh_blush', labelKo: '생대추 적기', confidence: 0.98, ripenessScore: 0.61, occlusionPct: 0, box_2d: [480, 405, 627, 488], harvestAction: '생대추 수확', notes: '적갈 착색 45%, 보은 특품' },
      { id: 'jj-5', trackId: 605, classId: 2, stageIndex: 2, label: 'red_brown_ripe', labelKo: '완숙·건대추', confidence: 0.98, ripenessScore: 0.85, occlusionPct: 0, box_2d: [458, 532, 609, 618], harvestAction: '건대추 수확', notes: '전면 마호가니 적갈색 85%+' },
      { id: 'jj-6', trackId: 606, classId: 2, stageIndex: 2, label: 'red_brown_ripe', labelKo: '완숙·건대추', confidence: 0.99, ripenessScore: 0.89, occlusionPct: 0, box_2d: [482, 637, 633, 723], harvestAction: '건대추 수확', notes: '28.5°Bx 고당도 건조 최적' },
      { id: 'jj-7', trackId: 607, classId: 3, stageIndex: 3, label: 'wrinkled_overripe', labelKo: '과숙·열과', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 0, box_2d: [484, 762, 627, 842], harvestAction: '가공 격리', notes: '암갈색 위축·주름 진행' },
      { id: 'jj-8', trackId: 608, classId: 3, stageIndex: 3, label: 'wrinkled_overripe', labelKo: '과숙·열과', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [509, 859, 647, 938], harvestAction: '선별 격리', notes: '과피 열개·건조 손실 주의' },
    ],
  },

  apricot: {
    key: 'apricot',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '살구',
    nameEn: 'Korean Apricot',
    imageUrl: '/src/assets/images/orchard_apricot.svg',
    imageAlt: '살구 4단계 성숙도(청과·황변기·등황완숙·과숙연화) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26s (NMS-Free)',
    paperRef: 'Stone-Fruit Apricot Orange-Blush YOLO26',
    benchmarkMap50: 97.1,
    cameraMeta: 'RealSense D435i RGB · 거리 1.2m · 고도 2.6m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '노지 스마트 과수원',
      regionsKo: '경북 영천 · 경산 · 경기 안산·용인 · 충북 영동',
      harvestSeasonKo: '6~7월 (하코트·초하·산형3호)',
      robotPlatformKo: 'PX4 X500 멀티드론 + 지상 UGV',
      tempDayC: '22~27°C',
      tempNightC: '12~16°C',
      humidityPct: '55~65%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '1.0~1.3 dS/m',
      phRange: '6.0~6.5',
      targetBrix: '12.0~14.5°Bx',
      rdaStandardKo: '과피 지색이 녹색에서 진한 황·등황색으로 80%+ 전환 시 수확',
    },
    stages: [
      st(0, 'green', '미숙·청과 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 12일+', false, 'H 74~138°'),
      st(1, 'yellow_turn', '황변 시작 (yellow_turn)', '황변기', '#CA8A04', 'text-amber-700', '원거리 출하 3일 전', false, '담황색'),
      st(2, 'orange_ripe', '완숙·등황 (orange_ripe)', '완숙', '#EA580C', 'text-orange-700', '즉시 수확 (향·당도 적기)', true, '등황+연홍 H 20~38°'),
      st(3, 'overripe_soft', '과숙·연화 (overripe_soft)', '과숙', '#BE123C', 'text-rose-700', '잼·가공용 분리', false, '암주황·무름'),
    ],
    baselineSummary:
      '살구 8과 탐지: 미숙 청과 2과(ap-1,2), 황변 시작 2과(ap-3,4), 완숙 등황 2과(ap-5,6 · 수확 적기), 과숙 연화 2과(ap-7,8).',
    baselineAction:
      '연화 속도가 빠른 등황 완숙 2과(ap-5, ap-6)를 우선 수확하고, 황변기 2과(ap-3, ap-4)는 2~3일 후 분할 수확 미션에 배정하세요.',
    baselineDetections: [
      { id: 'ap-1', trackId: 611, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·청과', confidence: 0.96, ripenessScore: 0.13, occlusionPct: 0, box_2d: [332, 78, 457, 168], harvestAction: '14일 대기', notes: '전면 청녹·솜털 고운 유과' },
      { id: 'ap-2', trackId: 612, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·청과', confidence: 0.95, ripenessScore: 0.20, occlusionPct: 0, box_2d: [371, 177, 500, 270], harvestAction: '11일 대기', notes: '봉합선 단단함, 무착색' },
      { id: 'ap-3', trackId: 613, classId: 1, stageIndex: 1, label: 'yellow_turn', labelKo: '황변 시작', confidence: 0.96, ripenessScore: 0.45, occlusionPct: 0, box_2d: [422, 295, 564, 398], harvestAction: '3~4일 후 수확', notes: '담황색 전환, 원거리 후보' },
      { id: 'ap-4', trackId: 614, classId: 1, stageIndex: 1, label: 'yellow_turn', labelKo: '황변 시작', confidence: 0.97, ripenessScore: 0.55, occlusionPct: 0, box_2d: [393, 405, 536, 508], harvestAction: '2~3일 후 수확', notes: '지색 황변 60%, 경도 양호' },
      { id: 'ap-5', trackId: 615, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '완숙·등황', confidence: 0.98, ripenessScore: 0.84, occlusionPct: 0, box_2d: [467, 525, 618, 635], harvestAction: '즉시 수확', notes: '등황색+연홍 햇볕 착색' },
      { id: 'ap-6', trackId: 616, classId: 2, stageIndex: 2, label: 'orange_ripe', labelKo: '완숙·등황', confidence: 0.99, ripenessScore: 0.88, occlusionPct: 0, box_2d: [437, 639, 590, 751], harvestAction: '즉시 수확', notes: '하코트 특품, 13.8°Bx 추정' },
      { id: 'ap-7', trackId: 617, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.94, ripenessScore: 0.95, occlusionPct: 0, box_2d: [558, 750, 700, 853], harvestAction: '잼·가공 분리', notes: '암주황 전환, 봉합선 무름' },
      { id: 'ap-8', trackId: 618, classId: 3, stageIndex: 3, label: 'overripe_soft', labelKo: '과숙·연화', confidence: 0.95, ripenessScore: 0.97, occlusionPct: 0, box_2d: [607, 853, 744, 953], harvestAction: '즉시 격리', notes: '과숙 낙과·압상 위험 높음' },
    ],
  },

  omija: {
    key: 'omija',
    group: 'orchard_fruit',
    hasSamplePhoto: true,
    nameKo: '오미자',
    nameEn: 'Omija (Schisandra Berry)',
    imageUrl: '/src/assets/images/orchard_omija.svg',
    imageAlt: '문경 아치덕 오미자 4단계 송이 성숙도(녹송이·착색기·적송이완숙·과숙위축) 정밀 식물 도감 샘플',
    recommendedModel: 'YOLO26m (960px Cluster)',
    paperRef: 'Mungyeong Omija Trellis Cluster Maturity YOLO26',
    benchmarkMap50: 96.5,
    cameraMeta: 'Vertical Arch Trellis RGB · 960px 입력 · 거리 0.75m',
    smartFarm: {
      cultivationType: 'open_orchard',
      cultivationLabelKo: '고랭지 아치덕·울타리 시설재배',
      regionsKo: '경북 문경 · 전북 장수 · 강원 인제 · 충북 제천',
      harvestSeasonKo: '8월 하순~10월 초',
      robotPlatformKo: '아치덕 통로 UGV 비전로봇',
      tempDayC: '20~25°C',
      tempNightC: '10~15°C',
      humidityPct: '65~75%',
      co2Ppm: '외기 (~420 ppm)',
      ecMsCm: '0.9~1.3 dS/m',
      phRange: '5.5~6.5',
      targetBrix: '7.5~9.5°Bx (시잔드린 피크)',
      rdaStandardKo: '송이 끝 과립까지 선홍~진적색 90%+ 균일 착색 시 송이 단위 수확',
    },
    stages: [
      st(0, 'green', '미숙·녹송이 (green)', '미숙', '#15803D', 'text-green-700', '생육 관찰 · 18일+', false, 'H 78~145°'),
      st(1, 'pink_turn', '착색 시작 (pink_turn)', '착색기', '#DB2777', 'text-pink-700', '7~10일 후 재탐지', false, '연분홍 혼합 송이'),
      st(2, 'crimson_ripe', '완숙·적송이 (crimson_ripe)', '완숙', '#DC2626', 'text-red-700', '즉시 수확 (생과/청)', true, '진적색 90%+ 송이'),
      st(3, 'overripe_dark', '과숙·위축 (overripe_dark)', '과숙', '#881337', 'text-rose-800', '건오미자/가공 분리', false, '암자적·탄력 저하'),
    ],
    baselineSummary:
      '아치덕 오미자 4송이 탐지: 녹송이 미숙 1송이(om-1), 착색 시작 1송이(om-2), 완숙 적송이 1송이(om-3 · 94% 균일 착색), 과숙 위축 1송이(om-4).',
    baselineAction:
      '송이 끝 과립까지 진적색으로 익은 om-3을 송이째 즉시 수확하고, 암자적 위축 송이(om-4)는 건오미자 가공 채널로 분리하세요.',
    baselineDetections: [
      { id: 'om-1', trackId: 621, classId: 0, stageIndex: 0, label: 'green', labelKo: '미숙·녹송이', confidence: 0.97, ripenessScore: 0.14, occlusionPct: 0, box_2d: [314, 71, 727, 225], harvestAction: '18일+ 대기', notes: '전면 청녹 송이, 과립 비대기' },
      { id: 'om-2', trackId: 622, classId: 1, stageIndex: 1, label: 'pink_turn', labelKo: '착색 시작', confidence: 0.96, ripenessScore: 0.49, occlusionPct: 0, box_2d: [322, 296, 734, 455], harvestAction: '8일 후 재탐지', notes: '상단 연분홍·하단 연녹 혼재' },
      { id: 'om-3', trackId: 623, classId: 2, stageIndex: 2, label: 'crimson_ripe', labelKo: '완숙·적송이', confidence: 0.99, ripenessScore: 0.87, occlusionPct: 0, box_2d: [333, 537, 739, 688], harvestAction: '즉시 수확', notes: '진적색 94%·시잔드린 피크' },
      { id: 'om-4', trackId: 624, classId: 3, stageIndex: 3, label: 'overripe_dark', labelKo: '과숙·위축', confidence: 0.95, ripenessScore: 0.96, occlusionPct: 0, box_2d: [339, 772, 744, 926], harvestAction: '건오미자 분리', notes: '암자적 변색·하단 과립 위축' },
    ],
  },
};

// All 24 Korean smart-farm & orchard crops ship with calibrated 4:3 sample scenes and YOLO boxes:
// 17 photorealistic JPEGs first, followed by 7 precision 4-stage botanical SVG plates.
export const FRUIT_CATEGORY_LIST: FruitCategoryKey[] = [
  'tomato',
  'paprika',
  'apple',
  'pear',
  'citrus',
  'grape',
  'peach',
  'persimmon',
  'strawberry',
  'mango',
  'banana',
  'chamoe',
  'melon',
  'watermelon',
  'plum',
  'kiwi',
  'blueberry',
  'maesil',
  'fig',
  'cherry',
  'yuja',
  'jujube',
  'apricot',
  'omija',
];

export const PHOTO_VERIFIED_CROPS: FruitCategoryKey[] = FRUIT_CATEGORY_LIST.filter(
  (k) => FRUIT_PRESETS[k].hasSamplePhoto && !FRUIT_PRESETS[k].imageUrl.endsWith('.svg')
);

export function getCropsByGroup(group: CropGroupKey | 'all'): FruitCategoryKey[] {
  if (group === 'all') return FRUIT_CATEGORY_LIST;
  return FRUIT_CATEGORY_LIST.filter((k) => FRUIT_PRESETS[k].group === group);
}

export function generateDataYaml(
  selectedFruits: FruitCategoryKey[],
  mode: 'single_multiclass' | 'per_fruit_router'
): string {
  const active = selectedFruits.length > 0 ? selectedFruits : (['tomato'] as FruitCategoryKey[]);
  if (mode === 'per_fruit_router') {
    const primary = FRUIT_PRESETS[active[0]];
    const lines = primary.stages.map((s) => `  ${s.id}: ${s.key}  # ${s.shortKo}`);
    return `# CRAZY YOLO Korea Smart-Farm Per-Crop Model + Top-Level Router Config
# Active target: ${primary.nameKo} (${primary.key}) · ${primary.smartFarm.cultivationLabelKo}
# Regions: ${primary.smartFarm.regionsKo}
# Router switches TensorRT FP16 engine (YOLO26 DFL-free / NMS-free) per greenhouse/orchard zone.
path: /workspace/datasets/${primary.key}_ripeness
train: images/train
val: images/val
test: images/test

nc: ${primary.stages.length}
ripeness_regression: true
nms_free_end2end: true
shape_iou_scale: 0.85

names:
${lines.join('\n')}

router_engines:
${active.map((k) => `  ${k}: /opt/crazy_yolo/engines/${k}_yolo26s_fp16.engine  # ${FRUIT_PRESETS[k].nameKo}`).join('\n')}
`;
  }

  let idx = 0;
  const entries: string[] = [];
  for (const key of active) {
    const preset = FRUIT_PRESETS[key];
    for (const s of preset.stages) {
      entries.push(`  ${idx}: ${key}_${s.key}  # ${preset.nameKo} - ${s.shortKo}`);
      idx += 1;
    }
  }

  return `# CRAZY YOLO Korea Smart-Farm Unified Multi-Class Dataset Config
# Coverage: ${active.length} crops × 4 stages = ${idx} classes
# Crops: ${active.map((k) => FRUIT_PRESETS[k].nameKo).join(', ')}
path: /content/korea_smartfarm_dataset
train: images/train
val: images/val
test: images/test

nc: ${idx}
ripeness_regression: true
nms_free_end2end: true
occlusion_aware_loss: true

names:
${entries.join('\n')}
`;
}

export function formatDetectionsToYoloTxt(
  detections: FruitSchemaPreset['baselineDetections']
): string {
  return detections
    .map((d) => {
      const [ymin, xmin, ymax, xmax] = d.box_2d;
      const xc = ((xmin + xmax) / 2000).toFixed(6);
      const yc = ((ymin + ymax) / 2000).toFixed(6);
      const w = ((xmax - xmin) / 1000).toFixed(6);
      const h = ((ymax - ymin) / 1000).toFixed(6);
      return `${d.classId} ${xc} ${yc} ${w} ${h}`;
    })
    .join('\n');
}
