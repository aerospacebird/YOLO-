import type { SitlStep } from '../types/crazyYolo';

export const SITL_STEPS: SitlStep[] = [
  {
    id: 'step-ros2',
    phase: '01. 기반 스택',
    title: 'Ubuntu 22.04/24.04 + ROS2 & Micro XRCE-DDS 설치',
    durationMin: 15,
    summary: 'PX4와 ROS2 토픽을 직접 연결하는 Micro XRCE-DDS Agent 및 필수 영상 패키지를 설치합니다.',
    verifyHint: 'MicroXRCEAgent udp4 -p 8888 실행 시 대기 로그 출력 확인',
    command: `sudo apt update && sudo apt install -y ros-humble-desktop ros-humble-cv-bridge ros-humble-vision-msgs python3-colcon-common-extensions
git clone https://github.com/eProsima/Micro-XRCE-DDS-Agent.git
cd Micro-XRCE-DDS-Agent && mkdir build && cd build
cmake .. && make -j$(nproc) && sudo make install && sudo ldconfig /usr/local/lib/`,
  },
  {
    id: 'step-px4',
    phase: '02. 비행 시뮬레이터',
    title: 'PX4-Autopilot + Gazebo Harmonic SITL 빌드',
    durationMin: 20,
    summary: 'PX4 SITL 펌웨어와 Gazebo Harmonic 물리 시뮬레이터를 빌드하고 x500_depth 기본 기체를 검증합니다.',
    verifyHint: 'Gazebo 창에 X500 쿼드콥터가 스폰되고 PX4 pxh> 프롬프트 응답',
    command: `git clone https://github.com/PX4/PX4-Autopilot.git --recursive
bash ./PX4-Autopilot/Tools/setup/ubuntu.sh
cd PX4-Autopilot
make px4_sitl gz_x500_depth`,
  },
  {
    id: 'step-bridge',
    phase: '03. 센서 브리지',
    title: 'ros_gz_bridge 카메라·깊이 토픽 연동',
    durationMin: 10,
    summary: 'Gazebo RGB/Depth 카메라와 CameraInfo를 ROS2 /camera/* 토픽으로 브리지합니다.',
    verifyHint: 'ros2 topic hz /camera/color/image_raw -> ~30 Hz 확인',
    command: `sudo apt install -y ros-humble-ros-gz-bridge
ros2 run ros_gz_bridge parameter_bridge \\
  /camera@sensor_msgs/msg/Image[gz.msgs.Image \\
  /depth_camera@sensor_msgs/msg/Image[gz.msgs.Image \\
  /camera_info@sensor_msgs/msg/CameraInfo[gz.msgs.CameraInfo \\
  --ros-args -r /camera:=/camera/color/image_raw -r /depth_camera:=/camera/aligned_depth_to_color/image_raw`,
  },
  {
    id: 'step-world',
    phase: '04. 과수원 월드',
    title: '커스텀 과수원 SDF 월드 & Domain Randomization 배치',
    durationMin: 12,
    summary: '아래 생성기로 만든 orchard_world.sdf(나무 열 + 성숙도별 과일 모델 + 태양 고도/안개)를 로드합니다.',
    verifyHint: 'PX4_GZ_WORLD=orchard_world 실행 후 열 사이 비행 시야 확인',
    command: `cp orchard_world.sdf ~/PX4-Autopilot/Tools/simulation/gz/worlds/
PX4_GZ_WORLD=orchard_world make -C ~/PX4-Autopilot px4_sitl gz_x500_depth`,
  },
  {
    id: 'step-yolo',
    phase: '05. CRAZY YOLO',
    title: 'ROS2 워크스페이스 빌드 및 탐지·매핑·미션 노드 실행',
    durationMin: 10,
    summary: 'crazy_yolo_trt_node, georef_mapper_node, mission_offboard_node를 함께 구동해 실시간 성숙도 맵을 생성합니다.',
    verifyHint: 'ros2 topic echo /crazy_yolo/zone_stats 로 A~F 구역 완숙 비율 확인',
    command: `cd ~/crazy_yolo_ws
colcon build --symlink-install
source install/setup.bash
ros2 launch crazy_yolo_mission orchard_pipeline.launch.py`,
  },
  {
    id: 'step-swarm',
    phase: '06. 스웜 확장',
    title: '멀티 드론 스웜(Multi-Instance SITL) 네임스페이스 검증',
    durationMin: 15,
    summary: '인스턴스별 PX4_UXRCE_DDS_NS=/px4_i 와 고도 레이어(4.5m/6.0m/7.5m)를 분리하여 충돌 없이 병렬 스캔합니다.',
    verifyHint: 'ros2 topic list | grep fmu/out 로 각 기체 네임스페이스 분리 확인',
    command: `MicroXRCEAgent udp4 -p 8888 &
# Drone 1 (Zone A, D / Alt 4.5m)
PX4_SYS_AUTOSTART=4001 PX4_GZ_MODEL_POSE="0,0" PX4_GZ_MODEL=x500_depth \\
  ./build/px4_sitl_default/bin/px4 -i 1 &
# Drone 2 (Zone B, E / Alt 6.0m)
PX4_SYS_AUTOSTART=4001 PX4_GZ_MODEL_POSE="0,4" PX4_GZ_MODEL=x500_depth \\
  ./build/px4_sitl_default/bin/px4 -i 2 &
# Drone 3 (Zone C, F / Alt 7.5m)
PX4_SYS_AUTOSTART=4001 PX4_GZ_MODEL_POSE="0,8" PX4_GZ_MODEL=x500_depth \\
  ./build/px4_sitl_default/bin/px4 -i 3 &`,
  },
];

export interface HardwareBomItem {
  subsystem: string;
  model: string;
  spec: string;
  weightG: number;
  unitUsd: number;
  role: string;
}

export const HARDWARE_BOM: HardwareBomItem[] = [
  {
    subsystem: '기체 프레임',
    model: 'Holybro X500 V2 Kit',
    spec: '카본 500mm 휠베이스 · 2216 920KV · 10인치 프롭',
    weightG: 1280,
    unitUsd: 490,
    role: '과수원 열 간 비행 최적화 중형 쿼드콥터',
  },
  {
    subsystem: '비행 컨트롤러',
    model: 'Pixhawk 6C (또는 6X)',
    spec: 'STM32H743 · 이중 IMU · PX4 v1.15+ · UART DDS',
    weightG: 59,
    unitUsd: 229,
    role: '자세 안정화 및 ROS2 Offboard setpoint 추종',
  },
  {
    subsystem: '컴패니언 컴퓨터',
    model: 'NVIDIA Jetson Orin Nano 8GB',
    spec: '67 INT8 TOPS · TensorRT FP16 38~62 FPS · 15W',
    weightG: 176,
    unitUsd: 249,
    role: 'CRAZY YOLO 추론·ByteTrack·지리참조 온보드 연산',
  },
  {
    subsystem: 'RGB-D 카메라 + 짐벌',
    model: 'Intel RealSense D435i + 2축 짐벌',
    spec: '글로벌 셔터 Depth · 0.3~6m 정밀 · IMU 내장',
    weightG: 215,
    unitUsd: 420,
    role: '과일 색상·성숙도 촬영 및 3D 거리 매핑',
  },
  {
    subsystem: '정밀 측위 (RTK)',
    model: 'Holybro H-RTK F9P Helical',
    spec: 'cm급 RTK-GPS · 다중 대역 · 수관 간섭 저감',
    weightG: 72,
    unitUsd: 285,
    role: '나무/과실 단위 정확한 성숙도 히트맵 태깅',
  },
  {
    subsystem: '통신 링크',
    model: 'Wi-Fi 6 / 5G 동글 + SiK 915MHz',
    spec: '메타데이터 JSON 120 KB/s · 비상 RC 이중화',
    weightG: 48,
    unitUsd: 115,
    role: '경량 탐지 결과 실시간 지상국·에이전트 전송',
  },
  {
    subsystem: '배터리',
    model: '6S 6000mAh LiPo (22.2V, 133Wh)',
    spec: '고방전 25C · 호버링 기준 18~23분 운용',
    weightG: 790,
    unitUsd: 125,
    role: '짧은 구간 분할 미션 + 22% 자동 RTL',
  },
];

export interface SwarmTopologySpec {
  count: 1 | 2 | 4 | 8;
  title: string;
  areaPerHourHa: number;
  altLayersM: string;
  bandwidthMetaKbps: number;
  bandwidthRawMbps: number;
  partitionStrategy: string;
  failoverPolicy: string;
  ddsNote: string;
}

export const SWARM_TOPOLOGIES: SwarmTopologySpec[] = [
  {
    count: 1,
    title: '단일 기체 정밀 점검',
    areaPerHourHa: 1.4,
    altLayersM: '5.0m (단일 고도)',
    bandwidthMetaKbps: 110,
    bandwidthRawMbps: 18,
    partitionStrategy: '전체 6개 구역(A~F) 순차 론모어(Lawnmower) 커버리지',
    failoverPolicy: '배터리 22% 도달 시 마지막 Waypoint 저장 후 RTL → 교체 후 재개',
    ddsNote: '기본 네임스페이스 (/fmu/*), 단일 Micro XRCE-DDS 포트 8888',
  },
  {
    count: 2,
    title: '2대 듀얼 분담 스웜',
    areaPerHourHa: 2.7,
    altLayersM: '4.5m / 6.0m (1.5m 수직 분리)',
    bandwidthMetaKbps: 220,
    bandwidthRawMbps: 36,
    partitionStrategy: '좌/우 3구역 분할 (UAV-1: A·D·B / UAV-2: C·F·E)',
    failoverPolicy: '1대 복귀 시 잔여 기체가 완숙 비율 상위 구역을 자동 인수',
    ddsNote: '/px4_1, /px4_2 격리 · CycloneDDS 멀티캐스트 피어링',
  },
  {
    count: 4,
    title: '4대 표준 과수원 스웜',
    areaPerHourHa: 5.1,
    altLayersM: '4.0m / 5.5m / 7.0m / 8.5m',
    bandwidthMetaKbps: 440,
    bandwidthRawMbps: 72,
    partitionStrategy: '보로노이(Voronoi) 동적 분할 + 1대 고밀도 완숙 구역 정밀 호버링',
    failoverPolicy: 'Mission Agent 경매(CBBA) 알고리즘으로 미스캔 열 즉시 재배분',
    ddsNote: 'ROS_DOMAIN_ID 통일 + 메타데이터 JSON만 지상국 집계 (원본 영상 온보드 저장)',
  },
  {
    count: 8,
    title: '8대 대규모 농장 플릿',
    areaPerHourHa: 9.6,
    altLayersM: '4.0~11.0m (4개 고도 × 2개 섹터)',
    bandwidthMetaKbps: 880,
    bandwidthRawMbps: 144,
    partitionStrategy: '6대 광역 매핑 + 2대 저고도(2.5m) 과숙/병해충 재검증 전담',
    failoverPolicy: '자동 충전 도킹 스테이션 교대 투입 (연속 무중단 매핑)',
    ddsNote: 'Zenoh ROS2 Router로 Wi-Fi/5G 브로드캐스트 폭주 차단 권장',
  },
];

export function generateOrchardSdf(params: {
  rows: number;
  treesPerRow: number;
  sunElevationDeg: number;
  occlusionPct: number;
  hazeDensity: number;
  ripeRatioPct: number;
}): string {
  const { rows, treesPerRow, sunElevationDeg, occlusionPct, hazeDensity, ripeRatioPct } = params;
  const rad = (sunElevationDeg * Math.PI) / 180;
  const dirZ = (-Math.sin(rad)).toFixed(3);
  const dirX = (-Math.cos(rad) * 0.7).toFixed(3);
  const dirY = (-Math.cos(rad) * 0.7).toFixed(3);

  const treeIncludes: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let t = 0; t < treesPerRow; t++) {
      const x = (t * 4.5 + 4).toFixed(1);
      const y = (r * 6.0 + 4).toFixed(1);
      const yaw = (((r * 7 + t * 13) % 360) * Math.PI / 180).toFixed(2);
      const isRipeDominant = ((r * 17 + t * 31) % 100) < ripeRatioPct;
      const stageTag = isRipeDominant ? 'ripe_cluster' : 'mixed_cluster';
      treeIncludes.push(
        `    <include>
      <uri>model://orchard_tree_${stageTag}</uri>
      <name>tree_r${r + 1}_c${t + 1}</name>
      <pose>${x} ${y} 0 0 0 ${yaw}</pose>
    </include>`
      );
    }
  }

  return `<?xml version="1.0" ?>
<!-- CRAZY YOLO Gazebo Harmonic Orchard World (Domain Randomization) -->
<!-- Rows: ${rows}, Trees/Row: ${treesPerRow}, Occlusion Target: ${occlusionPct}%, Ripe Ratio: ${ripeRatioPct}% -->
<sdf version="1.9">
  <world name="orchard_world">
    <physics name="4ms" type="ignored">
      <max_step_size>0.004</max_step_size>
      <real_time_factor>1.0</real_time_factor>
    </physics>

    <scene>
      <ambient>0.48 0.50 0.48 1</ambient>
      <background>0.74 0.84 0.94 1</background>
      <shadows>true</shadows>
      <fog>
        <color>0.82 0.86 0.88 1</color>
        <type>exp</type>
        <density>${(hazeDensity * 0.015).toFixed(4)}</density>
      </fog>
    </scene>

    <light type="directional" name="orchard_sun">
      <cast_shadows>true</cast_shadows>
      <pose>0 0 40 0 0 0</pose>
      <diffuse>0.96 0.94 0.89 1</diffuse>
      <specular>0.35 0.35 0.30 1</specular>
      <direction>${dirX} ${dirY} ${dirZ}</direction>
    </light>

    <spherical_coordinates>
      <surface_model>EARTH_WGS84</surface_model>
      <latitude_deg>33.254100</latitude_deg>
      <longitude_deg>126.560100</longitude_deg>
      <elevation>142.0</elevation>
    </spherical_coordinates>

    <include>
      <uri>model://orchard_soil_ground</uri>
      <name>ground_plane</name>
    </include>

    <!-- Domain randomization metadata for synthetic YOLO label generator -->
    <plugin filename="libcrazy_domain_rand.so" name="crazy::DomainRandPlugin">
      <leaf_occlusion_ratio>${(occlusionPct / 100).toFixed(2)}</leaf_occlusion_ratio>
      <target_ripe_ratio>${(ripeRatioPct / 100).toFixed(2)}</target_ripe_ratio>
      <hsv_jitter>0.06</hsv_jitter>
    </plugin>

${treeIncludes.slice(0, 12).join('\n')}
    <!-- Total ${rows * treesPerRow} trees generated (${Math.max(0, rows * treesPerRow - 12)} additional entries omitted in preview, included on export) -->
  </world>
</sdf>
`;
}
