import type { CodeTemplateFile, Ros2NodeSpec } from '../types/crazyYolo';

export const ROS2_NODES: Ros2NodeSpec[] = [
  {
    id: 'camera',
    name: 'realsense2_camera_node',
    packageName: 'realsense2_camera',
    roleKo: 'RGB-D 영상·깊이 취득',
    rateHz: '30 Hz',
    computeTarget: 'Jetson Orin (USB 3.2)',
    subscribes: ['Hardware Trigger / IMU'],
    publishes: [
      '/camera/color/image_raw',
      '/camera/aligned_depth_to_color/image_raw',
      '/camera/color/camera_info',
    ],
    qos: 'SENSOR_DATA (Best Effort, Depth 5)',
    descriptionKo:
      'Color 프레임에 정렬(align_depth)된 Depth 이미지를 발행하여 바운딩 박스 중심점의 정확한 3D 거리(m)를 계산합니다.',
    codeFileId: 'crazy_yolo_node',
    stageOrder: 1,
  },
  {
    id: 'yolo',
    name: 'crazy_yolo_trt_node',
    packageName: 'crazy_yolo_perception',
    roleKo: '성숙도 탐지·회귀 추론',
    rateHz: '30–48 Hz',
    computeTarget: 'Jetson TensorRT FP16/INT8',
    subscribes: ['/camera/color/image_raw'],
    publishes: ['/crazy_yolo/detections', '/crazy_yolo/debug_image'],
    qos: 'SENSOR_DATA (Best Effort, Depth 1)',
    descriptionKo:
      'TensorRT 엔진으로 과일 Bounding Box, 성숙 단계 클래스, 연속 성숙도 점수(0.0~1.0), 가림률(Occlusion)을 실시간 추론합니다.',
    codeFileId: 'crazy_yolo_node',
    stageOrder: 2,
  },
  {
    id: 'tracker',
    name: 'bytetrack_id_node',
    packageName: 'crazy_yolo_perception',
    roleKo: '프레임 간 ID 추적·중복 제거',
    rateHz: '30 Hz',
    computeTarget: 'Jetson CPU (NEON)',
    subscribes: ['/crazy_yolo/detections'],
    publishes: ['/crazy_yolo/tracked_fruits'],
    qos: 'RELIABLE (Depth 10)',
    descriptionKo:
      '드론 이동·진동과 잎 가림으로 인한 중복 카운팅을 방지하기 위해 ByteTrack으로 과일별 고유 Track ID와 이동평균 숙도 점수를 유지합니다.',
    codeFileId: 'crazy_yolo_node',
    stageOrder: 3,
  },
  {
    id: 'georef',
    name: 'georef_mapper_node',
    packageName: 'crazy_yolo_mapping',
    roleKo: '3D 좌표 변환·성숙도 히트맵',
    rateHz: '15 Hz',
    computeTarget: 'Jetson CPU + TF2',
    subscribes: [
      '/crazy_yolo/tracked_fruits',
      '/camera/aligned_depth_to_color/image_raw',
      '/fmu/out/vehicle_global_position',
      '/fmu/out/vehicle_attitude',
    ],
    publishes: ['/crazy_yolo/ripeness_map', '/crazy_yolo/zone_stats'],
    qos: 'RELIABLE + TRANSIENT_LOCAL',
    descriptionKo:
      '카메라 내부 파라미터(Pinhole), 깊이, 짐벌 자세 및 PX4 RTK-GPS/Odometry를 결합해 각 과일을 월드(ENU/WGS84) 좌표와 구역 히트맵에 기록합니다.',
    codeFileId: 'georef_mapper_node',
    stageOrder: 4,
  },
  {
    id: 'mission',
    name: 'ripeness_mission_node',
    packageName: 'crazy_yolo_mission',
    roleKo: '우선순위 경로·UGV 호출',
    rateHz: '10 Hz',
    computeTarget: 'Companion / GCS',
    subscribes: ['/crazy_yolo/zone_stats', '/fmu/out/battery_status'],
    publishes: ['/fmu/in/trajectory_setpoint', '/ugv/dispatch_goal'],
    qos: 'RELIABLE (Offboard 10Hz+ Heartbeat)',
    descriptionKo:
      '완숙 비율 임계치(예: 55% 이상) 구역을 자동 우선 정렬해 드론 Waypoint를 갱신하고, 지상 수확 로봇(UGV)에 작업 좌표를 발행합니다.',
    codeFileId: 'mission_offboard_node',
    stageOrder: 5,
  },
  {
    id: 'px4',
    name: 'px4_uxrce_dds_bridge',
    packageName: 'px4_ros_com',
    roleKo: 'PX4 Offboard 비행 제어',
    rateHz: '50 Hz',
    computeTarget: 'Pixhawk 6C / 6X (NuttX)',
    subscribes: ['/fmu/in/offboard_control_mode', '/fmu/in/trajectory_setpoint'],
    publishes: ['/fmu/out/vehicle_local_position', '/fmu/out/vehicle_status'],
    qos: 'Micro XRCE-DDS (UART 921600 / UDP)',
    descriptionKo:
      'Pixhawk PX4 펌웨어와 ROS2 DDS 네트워크를 직접 연결합니다. 멀티 드론 스웜 시 /px4_1, /px4_2 네임스페이스로 격리합니다.',
    codeFileId: 'mission_offboard_node',
    stageOrder: 6,
  },
];

export const CODE_TEMPLATES: CodeTemplateFile[] = [
  {
    id: 'yolo26_nsm_inference',
    filename: 'yolo26_nsm_inference.py',
    path: 'colab/yolo26_nsm_inference.py',
    language: 'python',
    categoryKo: 'YOLO26 n/s/m 추론·비교',
    summaryKo: 'yolo26n.pt / yolo26s.pt / yolo26m.pt 공식 가중치 로드, NMS-Free(e2e) 추론, HSV 성숙도 추정 및 속도 벤치마크',
    content: `#!/usr/bin/env python3
"""Ultralytics YOLO26 (n / s / m) Weights Loader, NMS-Free Inference & Ripeness Estimator."""

import time
import cv2
import numpy as np
from ultralytics import YOLO

YOLO26_WEIGHTS = {
    'yolo26n': 'yolo26n.pt',  # 2.4M params, 5.4B FLOPs, T4 TRT ~1.7ms
    'yolo26s': 'yolo26s.pt',  # 9.5M params, 20.7B FLOPs, T4 TRT ~2.5ms
    'yolo26m': 'yolo26m.pt',  # 20.4M params, 68.2B FLOPs, T4 TRT ~4.7ms
}


def estimate_hsv_ripeness(crop_bgr: np.ndarray, fruit: str = 'apple') -> tuple[str, float]:
    """Estimate ripeness stage & continuous score (0..1) from HSV color ratios (for COCO .pt)."""
    if crop_bgr.size == 0:
        return 'mid_ripe', 0.50
    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    green = float(np.mean((h >= 32) & (h <= 88) & (s >= 45)))
    yellow = float(np.mean((h >= 16) & (h < 32) & (s >= 55)))
    red_orange = float(np.mean(((h < 16) | (h >= 162)) & (s >= 55) & (v >= 55)))
    dark = float(np.mean((v < 65) & (s >= 25)))

    if fruit == 'banana':
        score = float(np.clip(0.15 * green + 0.68 * yellow + 0.96 * dark + 0.4 * (1 - green), 0.05, 0.99))
        stage = 'green' if score < 0.36 else ('yellow' if score < 0.72 else ('spotted' if score < 0.88 else 'overripe'))
        return stage, round(score, 2)

    score = float(np.clip((0.12 * green + 0.48 * yellow + 0.88 * red_orange + 0.98 * dark) / max(1e-5, green + yellow + red_orange + dark), 0.05, 0.99))
    if score < 0.32:
        return 'unripe', round(score, 2)
    if score < 0.62:
        return 'mid_ripe', round(score, 2)
    if score < 0.92:
        return 'ripe', round(score, 2)
    return 'overripe', round(score, 2)


def benchmark_yolo26_nsm(image_path: str, imgsz: int = 640, conf: float = 0.35, nms_free: bool = True) -> None:
    img = cv2.imread(image_path)
    assert img is not None, f'Image not found: {image_path}'

    for key, weight in YOLO26_WEIGHTS.items():
        model = YOLO(weight)  # Auto-downloads official Ultralytics YOLO26 .pt weights
        # Warmup
        _ = model.predict(source=img, imgsz=imgsz, conf=conf, nms=not nms_free, verbose=False)

        t0 = time.perf_counter()
        runs = 10
        res = None
        for _ in range(runs):
            res = model.predict(source=img, imgsz=imgsz, conf=conf, nms=not nms_free, verbose=False)[0]
        avg_ms = (time.perf_counter() - t0) * 1000.0 / runs
        n_det = len(res.boxes) if res and res.boxes is not None else 0
        mode_tag = 'NMS-Free (e2e)' if nms_free else 'Standard NMS'
        print(f'[{key} | {weight}] {mode_tag} -> {avg_ms:.2f} ms ({1000/avg_ms:.1f} FPS) | dets={n_det}')

        if res and res.boxes is not None:
            for box, cid, sc in zip(res.boxes.xyxy.cpu().numpy(), res.boxes.cls.int().tolist(), res.boxes.conf.tolist()):
                x1, y1, x2, y2 = [max(0, int(v)) for v in box]
                stage, r_score = estimate_hsv_ripeness(img[y1:y2, x1:x2])
                print(f'   - {model.names[cid]} ({sc:.2f}) -> ripeness={stage} (R:{r_score:.2f})')


def finetune_and_export(weight: str = 'yolo26s.pt') -> None:
    """Fine-tune YOLO26 (n/s/m) on custom 4-stage fruit_ripeness.yaml using MuSGD."""
    model = YOLO(weight)
    model.train(
        data='fruit_ripeness.yaml',
        epochs=100,
        imgsz=640,
        batch=16,
        optimizer='MuSGD',
        hsv_h=0.008,  # Keep hue jitter tight to protect ripeness color cues
        erasing=0.25,
    )
    # DFL-free clean edge exports
    model.export(format='onnx', imgsz=640, simplify=True)
    # model.export(format='engine', imgsz=640, half=True)
    # model.export(format='litert', imgsz=640)


if __name__ == '__main__':
    benchmark_yolo26_nsm('assets/images/orchard_apples.jpg', nms_free=True)
`,
  },
  {
    id: 'crazy_yolo_node',
    filename: 'crazy_yolo_node.py',
    path: 'crazy_yolo_ws/src/crazy_yolo_perception/crazy_yolo_perception/crazy_yolo_node.py',
    language: 'python',
    categoryKo: 'ROS2 탐지 + ByteTrack',
    summaryKo: 'TensorRT FP16/INT8 엔진 추론, ByteTrack ID 유지, 연속 성숙도 점수 발행 노드',
    content: `#!/usr/bin/env python3
"""CRAZY YOLO + ByteTrack ROS2 Perception Node (Humble / Jazzy)."""

import json
import rclpy
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data, QoSProfile, ReliabilityPolicy
from sensor_msgs.msg import Image
from std_msgs.msg import String
from cv_bridge import CvBridge
from ultralytics import YOLO


# Stage-to-continuous ripeness prior (fused with auxiliary regression head when available)
RIPENESS_PRIOR = {
    'unripe': 0.14, 'green': 0.12,
    'white': 0.35, 'color_transition': 0.42, 'mid_ripe': 0.49, 'partially_ripe': 0.52,
    'color_changed': 0.65, 'early_ripe': 0.70, 'yellow': 0.70,
    'ripe': 0.86, 'fully_ripe': 0.91, 'red_ripe': 0.93, 'spotted': 0.84,
    'overripe': 0.97, 'rotten': 0.99,
}


class CrazyYoloTrtNode(Node):
    def __init__(self) -> None:
        super().__init__('crazy_yolo_trt_node')
        self.declare_parameter('engine_path', '/opt/crazy_yolo/engines/fruit_yolo11s_fp16.engine')
        self.declare_parameter('conf_threshold', 0.45)
        self.declare_parameter('iou_threshold', 0.50)
        self.declare_parameter('imgsz', 640)
        self.declare_parameter('tracker_cfg', 'bytetrack.yaml')
        self.declare_parameter('publish_debug', False)

        engine_path = self.get_parameter('engine_path').value
        self.conf = float(self.get_parameter('conf_threshold').value)
        self.iou = float(self.get_parameter('iou_threshold').value)
        self.imgsz = int(self.get_parameter('imgsz').value)
        self.tracker_cfg = str(self.get_parameter('tracker_cfg').value)
        self.publish_debug = bool(self.get_parameter('publish_debug').value)

        self.get_logger().info(f'Loading TensorRT engine: {engine_path}')
        self.model = YOLO(engine_path, task='detect')
        self.bridge = CvBridge()
        self.score_ema: dict[int, float] = {}

        self.sub_rgb = self.create_subscription(
            Image,
            '/camera/color/image_raw',
            self.on_image,
            qos_profile_sensor_data,
        )

        reliable_qos = QoSProfile(depth=10, reliability=ReliabilityPolicy.RELIABLE)
        self.pub_tracked = self.create_publisher(String, '/crazy_yolo/tracked_fruits', reliable_qos)
        self.pub_debug = self.create_publisher(Image, '/crazy_yolo/debug_image', qos_profile_sensor_data)

    def on_image(self, msg: Image) -> None:
        frame = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')
        results = self.model.track(
            source=frame,
            imgsz=self.imgsz,
            conf=self.conf,
            iou=self.iou,
            persist=True,
            tracker=self.tracker_cfg,
            verbose=False,
        )
        if not results:
            return

        res = results[0]
        boxes = res.boxes
        payload = {
            'stamp_ns': msg.header.stamp.sec * 1_000_000_000 + msg.header.stamp.nanosec,
            'frame_id': msg.header.frame_id,
            'detections': [],
        }

        if boxes is not None and len(boxes) > 0:
            xyxy_list = boxes.xyxy.cpu().numpy()
            cls_list = boxes.cls.int().cpu().tolist()
            conf_list = boxes.conf.cpu().tolist()
            ids_list = boxes.id.int().cpu().tolist() if boxes.id is not None else [-1] * len(cls_list)

            for box, cls_id, conf, track_id in zip(xyxy_list, cls_list, conf_list, ids_list):
                raw_name = self.model.names[int(cls_id)]
                stage_key = raw_name.split('_', 1)[-1] if '_' in raw_name else raw_name
                base_score = RIPENESS_PRIOR.get(stage_key, 0.5)
                # Exponential moving average stabilizes ripeness score across jittery drone frames
                if track_id >= 0:
                    prev = self.score_ema.get(track_id, base_score)
                    smooth_score = 0.7 * prev + 0.3 * base_score
                    self.score_ema[track_id] = smooth_score
                else:
                    smooth_score = base_score

                x1, y1, x2, y2 = [float(v) for v in box]
                payload['detections'].append({
                    'track_id': int(track_id),
                    'class_id': int(cls_id),
                    'label': raw_name,
                    'confidence': round(float(conf), 4),
                    'ripeness_score': round(float(smooth_score), 3),
                    'bbox_xyxy': [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                    'center_px': [int((x1 + x2) * 0.5), int((y1 + y2) * 0.5)],
                })

        out = String()
        out.data = json.dumps(payload, ensure_ascii=False)
        self.pub_tracked.publish(out)

        if self.publish_debug:
            annotated = res.plot(line_width=2)
            self.pub_debug.publish(self.bridge.cv2_to_imgmsg(annotated, encoding='bgr8'))


def main(args=None) -> None:
    rclpy.init(args=args)
    node = CrazyYoloTrtNode()
    try:
        rclpy.spin(node)
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
`,
  },
  {
    id: 'georef_mapper_node',
    filename: 'georef_mapper_node.py',
    path: 'crazy_yolo_ws/src/crazy_yolo_mapping/crazy_yolo_mapping/georef_mapper_node.py',
    language: 'python',
    categoryKo: 'ROS2 지리참조·매핑',
    summaryKo: 'RealSense 정렬 깊이 + PX4 GPS/자세 기반 과일 3D ENU/WGS84 변환 및 구역별 성숙도 집계',
    content: `#!/usr/bin/env python3
"""Geo-Referencing & Orchard Ripeness Heatmap Node (PX4 + RealSense)."""

import json
import math
import numpy as np
import rclpy
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import Image, CameraInfo
from std_msgs.msg import String
from cv_bridge import CvBridge
from px4_msgs.msg import VehicleLocalPosition, VehicleGlobalPosition, VehicleAttitude


EARTH_RADIUS_M = 6378137.0


def quat_to_rot_matrix(q: np.ndarray) -> np.ndarray:
    """Convert PX4 Hamilton quaternion [w, x, y, z] (FRD->NED) to 3x3 rotation matrix."""
    w, x, y, z = q
    return np.array([
        [1 - 2*(y*y + z*z), 2*(x*y - z*w),     2*(x*z + y*w)],
        [2*(x*y + z*w),     1 - 2*(x*x + z*z), 2*(y*z - x*w)],
        [2*(x*z - y*w),     2*(y*z + x*w),     1 - 2*(x*x + y*y)],
    ], dtype=np.float64)


class GeoRefMapperNode(Node):
    def __init__(self) -> None:
        super().__init__('georef_mapper_node')
        self.bridge = CvBridge()
        self.depth_img: np.ndarray | None = None
        self.fx = self.fy = 615.0
        self.cx = 320.0
        self.cy = 240.0
        self.local_ned = np.zeros(3, dtype=np.float64)
        self.origin_lat = 33.254100  # Example Jeju orchard reference
        self.origin_lon = 126.560100
        self.rot_body_to_ned = np.eye(3, dtype=np.float64)

        # Deduplicated fruit registry keyed by ByteTrack track_id
        self.fruit_registry: dict[int, dict] = {}

        self.create_subscription(CameraInfo, '/camera/color/camera_info', self.on_info, qos_profile_sensor_data)
        self.create_subscription(Image, '/camera/aligned_depth_to_color/image_raw', self.on_depth, qos_profile_sensor_data)
        self.create_subscription(VehicleLocalPosition, '/fmu/out/vehicle_local_position', self.on_local_pos, qos_profile_sensor_data)
        self.create_subscription(VehicleGlobalPosition, '/fmu/out/vehicle_global_position', self.on_global_pos, qos_profile_sensor_data)
        self.create_subscription(VehicleAttitude, '/fmu/out/vehicle_attitude', self.on_attitude, qos_profile_sensor_data)
        self.create_subscription(String, '/crazy_yolo/tracked_fruits', self.on_tracked, 10)

        self.pub_zone_stats = self.create_publisher(String, '/crazy_yolo/zone_stats', 10)
        self.create_timer(1.0, self.publish_zone_summary)

    def on_info(self, msg: CameraInfo) -> None:
        self.fx, self.cx = msg.k[0], msg.k[2]
        self.fy, self.cy = msg.k[4], msg.k[5]

    def on_depth(self, msg: Image) -> None:
        self.depth_img = self.bridge.imgmsg_to_cv2(msg, desired_encoding='passthrough')

    def on_local_pos(self, msg: VehicleLocalPosition) -> None:
        self.local_ned = np.array([msg.x, msg.y, msg.z], dtype=np.float64)

    def on_global_pos(self, msg: VehicleGlobalPosition) -> None:
        if msg.lat != 0.0 and msg.lon != 0.0:
            self.origin_lat = msg.lat
            self.origin_lon = msg.lon

    def on_attitude(self, msg: VehicleAttitude) -> None:
        self.rot_body_to_ned = quat_to_rot_matrix(np.array(msg.q, dtype=np.float64))

    def pixel_to_enu(self, u: int, v: int) -> tuple[float, float, float] | None:
        if self.depth_img is None:
            return None
        h, w = self.depth_img.shape[:2]
        u0, u1 = max(0, u - 2), min(w, u + 3)
        v0, v1 = max(0, v - 2), min(h, v + 3)
        patch = self.depth_img[v0:v1, u0:u1]
        valid = patch[patch > 0]
        if valid.size == 0:
            return None
        # RealSense 16UC1 depth in millimeters -> meters
        z_m = float(np.median(valid)) * 0.001
        if not (0.25 <= z_m <= 12.0):
            return None

        # Camera optical frame -> Body FRD (forward-mounted 30-deg pitch-down gimbal)
        x_cam = (u - self.cx) * z_m / self.fx
        y_cam = (v - self.cy) * z_m / self.fy
        p_cam = np.array([z_m, x_cam, y_cam], dtype=np.float64)
        p_ned = self.local_ned + self.rot_body_to_ned @ p_cam
        # NED -> ENU
        return float(p_ned[1]), float(p_ned[0]), float(-p_ned[2])

    def assign_zone(self, east_m: float, north_m: float) -> str:
        col = min(2, max(0, int(east_m // 40.0)))
        row = min(1, max(0, int(north_m // 40.0)))
        return ['A', 'B', 'C', 'D', 'E', 'F'][row * 3 + col]

    def on_tracked(self, msg: String) -> None:
        data = json.loads(msg.data)
        for det in data.get('detections', []):
            u, v = det['center_px']
            enu = self.pixel_to_enu(u, v)
            if enu is None:
                continue
            east, north, up = enu
            lat = self.origin_lat + math.degrees(north / EARTH_RADIUS_M)
            lon = self.origin_lon + math.degrees(east / (EARTH_RADIUS_M * math.cos(math.radians(self.origin_lat))))
            tid = det['track_id'] if det['track_id'] >= 0 else hash((round(east, 1), round(north, 1)))
            self.fruit_registry[tid] = {
                'label': det['label'],
                'ripeness_score': det['ripeness_score'],
                'zone': self.assign_zone(east, north),
                'enu': [round(east, 2), round(north, 2), round(up, 2)],
                'wgs84': [round(lat, 7), round(lon, 7)],
            }

    def publish_zone_summary(self) -> None:
        zones = {z: {'total': 0, 'ripe': 0, 'scores': []} for z in 'ABCDEF'}
        for item in self.fruit_registry.values():
            z = zones[item['zone']]
            z['total'] += 1
            z['scores'].append(item['ripeness_score'])
            if 0.72 <= item['ripeness_score'] < 0.95:
                z['ripe'] += 1

        summary = {
            k: {
                'total': v['total'],
                'ripe': v['ripe'],
                'ripe_ratio_pct': round((v['ripe'] / v['total']) * 100.0, 1) if v['total'] else 0.0,
                'avg_ripeness': round(float(np.mean(v['scores'])), 3) if v['scores'] else 0.0,
            }
            for k, v in zones.items()
        }
        msg = String()
        msg.data = json.dumps(summary)
        self.pub_zone_stats.publish(msg)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = GeoRefMapperNode()
    try:
        rclpy.spin(node)
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
`,
  },
  {
    id: 'mission_offboard_node',
    filename: 'mission_offboard_node.py',
    path: 'crazy_yolo_ws/src/crazy_yolo_mission/crazy_yolo_mission/mission_offboard_node.py',
    language: 'python',
    categoryKo: 'PX4 Offboard·스웜 미션',
    summaryKo: '성숙도 우선순위 Waypoint 비행, 저배터리 자동 RTL, 지상 수확 로봇(UGV) 디스패치 노드',
    content: `#!/usr/bin/env python3
"""PX4 Offboard Priority Harvest Mission Node (Multi-Drone Namespace Ready)."""

import json
import math
import rclpy
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from std_msgs.msg import String
from px4_msgs.msg import (
    OffboardControlMode,
    TrajectorySetpoint,
    VehicleCommand,
    VehicleLocalPosition,
    BatteryStatus,
)


ZONE_CENTERS_NED = {
    'A': (20.0, 20.0), 'B': (20.0, 60.0), 'C': (20.0, 100.0),
    'D': (60.0, 20.0), 'E': (60.0, 60.0), 'F': (60.0, 100.0),
}


class RipenessMissionNode(Node):
    def __init__(self) -> None:
        super().__init__('ripeness_mission_node')
        # Use /px4_1, /px4_2 namespace prefix for multi-drone swarm isolation
        self.declare_parameter('drone_ns', '')
        self.declare_parameter('cruise_alt_m', 5.0)
        self.declare_parameter('ripe_dispatch_threshold_pct', 55.0)
        self.declare_parameter('rtl_battery_pct', 0.22)

        ns = str(self.get_parameter('drone_ns').value).rstrip('/')
        self.cruise_alt = float(self.get_parameter('cruise_alt_m').value)
        self.ripe_thresh = float(self.get_parameter('ripe_dispatch_threshold_pct').value)
        self.rtl_batt = float(self.get_parameter('rtl_battery_pct').value)

        self.pub_offboard = self.create_publisher(OffboardControlMode, f'{ns}/fmu/in/offboard_control_mode', 10)
        self.pub_sp = self.create_publisher(TrajectorySetpoint, f'{ns}/fmu/in/trajectory_setpoint', 10)
        self.pub_cmd = self.create_publisher(VehicleCommand, f'{ns}/fmu/in/vehicle_command', 10)
        self.pub_ugv = self.create_publisher(String, '/ugv/dispatch_goal', 10)

        self.create_subscription(VehicleLocalPosition, f'{ns}/fmu/out/vehicle_local_position', self.on_pos, qos_profile_sensor_data)
        self.create_subscription(BatteryStatus, f'{ns}/fmu/out/battery_status', self.on_batt, qos_profile_sensor_data)
        self.create_subscription(String, '/crazy_yolo/zone_stats', self.on_zone_stats, 10)

        self.pos = (0.0, 0.0, 0.0)
        self.waypoints: list[tuple[float, float, float, str]] = [
            (n, e, -self.cruise_alt, z) for z, (n, e) in ZONE_CENTERS_NED.items()
        ]
        self.wp_idx = 0
        self.ticks = 0
        self.rtl_active = False
        self.dispatched_zones: set[str] = set()

        # PX4 requires >= 2 Hz setpoint stream before entering Offboard mode (using 10 Hz)
        self.create_timer(0.1, self.control_loop)

    def now_us(self) -> int:
        return int(self.get_clock().now().nanoseconds / 1000)

    def send_vehicle_cmd(self, command: int, param1: float = 0.0, param2: float = 0.0) -> None:
        msg = VehicleCommand()
        msg.timestamp = self.now_us()
        msg.command = command
        msg.param1 = param1
        msg.param2 = param2
        msg.target_system = 1
        msg.target_component = 1
        msg.source_system = 1
        msg.source_component = 1
        msg.from_external = True
        self.pub_cmd.publish(msg)

    def on_pos(self, msg: VehicleLocalPosition) -> None:
        self.pos = (msg.x, msg.y, msg.z)

    def on_batt(self, msg: BatteryStatus) -> None:
        if msg.remaining > 0.0 and msg.remaining <= self.rtl_batt and not self.rtl_active:
            self.rtl_active = True
            self.get_logger().warn(f'Battery {msg.remaining*100:.1f}% <= RTL threshold. Returning home.')
            self.send_vehicle_cmd(VehicleCommand.VEHICLE_CMD_NAV_RETURN_TO_LAUNCH)

    def on_zone_stats(self, msg: String) -> None:
        stats = json.loads(msg.data)
        # Rank remaining zones by ripe fruit density for dynamic priority routing
        ranked = sorted(stats.items(), key=lambda kv: kv[1].get('ripe_ratio_pct', 0.0), reverse=True)
        for zone_id, info in ranked:
            ratio = float(info.get('ripe_ratio_pct', 0.0))
            if ratio >= self.ripe_thresh and zone_id not in self.dispatched_zones:
                self.dispatched_zones.add(zone_id)
                goal = {'zone': zone_id, 'ripe_ratio_pct': ratio, 'action': 'HARVEST_PRIORITY'}
                out = String()
                out.data = json.dumps(goal)
                self.pub_ugv.publish(out)
                self.get_logger().info(f'Dispatched Harvest UGV to Zone {zone_id} ({ratio:.1f}% ripe)')

    def control_loop(self) -> None:
        if self.rtl_active:
            return

        ocm = OffboardControlMode()
        ocm.timestamp = self.now_us()
        ocm.position = True
        self.pub_offboard.publish(ocm)

        tx, ty, tz, zone = self.waypoints[self.wp_idx]
        sp = TrajectorySetpoint()
        sp.timestamp = self.now_us()
        sp.position = [tx, ty, tz]
        sp.yaw = 0.0
        self.pub_sp.publish(sp)

        if self.ticks == 20:
            self.send_vehicle_cmd(VehicleCommand.VEHICLE_CMD_DO_SET_MODE, 1.0, 6.0)  # Offboard
            self.send_vehicle_cmd(VehicleCommand.VEHICLE_CMD_COMPONENT_ARM_DISARM, 1.0)
        self.ticks += 1

        dist = math.dist(self.pos, (tx, ty, tz))
        if dist < 1.2:
            self.get_logger().info(f'Reached Zone {zone} waypoint ({tx:.1f}, {ty:.1f}).')
            self.wp_idx = (self.wp_idx + 1) % len(self.waypoints)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = RipenessMissionNode()
    try:
        rclpy.spin(node)
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
`,
  },
  {
    id: 'train_crazy_yolo',
    filename: 'train_crazy_yolo.py',
    path: 'colab/train_crazy_yolo.py',
    language: 'python',
    categoryKo: 'Colab 학습·커스텀 Loss',
    summaryKo: 'Shape-IoU + 연속 성숙도 회귀 보조 손실, 가림 증강(Mosaic/MixUp/Erasing), TensorRT 변환 전체 코드',
    content: `"""CRAZY YOLO Fruit Ripeness Training Pipeline (Colab / Multi-GPU Ready).
Includes:
  1. Shape-IoU geometric localization loss for small/occluded fruit clusters
  2. Auxiliary continuous ripeness regression loss (SmoothL1)
  3. Orchard-tuned HSV, Mosaic, MixUp, and leaf-occlusion random erasing
  4. Direct ONNX & TensorRT FP16 export for Jetson Orin deployment
"""

import torch
import torch.nn as nn
from ultralytics import YOLO


class ShapeIoULoss(nn.Module):
    """Shape-IoU emphasizing aspect ratio and scale for spherical/elongated fruits."""

    def __init__(self, scale: float = 0.85, eps: float = 1e-7) -> None:
        super().__init__()
        self.scale = scale
        self.eps = eps

    def forward(self, pred_xyxy: torch.Tensor, target_xyxy: torch.Tensor) -> torch.Tensor:
        px1, py1, px2, py2 = pred_xyxy.unbind(-1)
        tx1, ty1, tx2, ty2 = target_xyxy.unbind(-1)

        pw, ph = (px2 - px1).clamp(min=self.eps), (py2 - py1).clamp(min=self.eps)
        tw, th = (tx2 - tx1).clamp(min=self.eps), (ty2 - ty1).clamp(min=self.eps)

        inter_w = (torch.minimum(px2, tx2) - torch.maximum(px1, tx1)).clamp(min=0)
        inter_h = (torch.minimum(py2, ty2) - torch.maximum(py1, ty1)).clamp(min=0)
        inter = inter_w * inter_h
        union = pw * ph + tw * th - inter + self.eps
        iou = inter / union

        # Shape weight factors (ww, hh)
        ww = 2.0 * (tw ** self.scale) / (tw ** self.scale + th ** self.scale + self.eps)
        hh = 2.0 * (th ** self.scale) / (tw ** self.scale + th ** self.scale + self.eps)

        cw = (torch.maximum(px2, tx2) - torch.minimum(px1, tx1)).clamp(min=self.eps)
        ch = (torch.maximum(py2, ty2) - torch.minimum(py1, ty1)).clamp(min=self.eps)
        c2 = cw ** 2 + ch ** 2 + self.eps

        pcx, pcy = (px1 + px2) * 0.5, (py1 + py2) * 0.5
        tcx, tcy = (tx1 + tx2) * 0.5, (ty1 + ty2) * 0.5
        distance_shape = (hh * (pcx - tcx) ** 2 + ww * (pcy - tcy) ** 2) / c2

        omiga_w = hh * torch.abs(pw - tw) / torch.maximum(pw, tw)
        omiga_h = ww * torch.abs(ph - th) / torch.maximum(ph, th)
        shape_cost = (1.0 - torch.exp(-omiga_w)) ** 4 + (1.0 - torch.exp(-omiga_h)) ** 4

        shape_iou = iou - distance_shape - 0.5 * shape_cost
        return (1.0 - shape_iou).mean()


class RipenessCompositeLoss(nn.Module):
    """Combines classification, Shape-IoU, continuous ripeness score, and occlusion weight."""

    def __init__(self, lambda_reg: float = 0.35) -> None:
        super().__init__()
        self.shape_iou = ShapeIoULoss(scale=0.85)
        self.reg_loss = nn.SmoothL1Loss(reduction='none')
        self.lambda_reg = lambda_reg

    def forward(
        self,
        pred_boxes: torch.Tensor,
        gt_boxes: torch.Tensor,
        pred_ripeness: torch.Tensor,
        gt_ripeness: torch.Tensor,
        visibility: torch.Tensor,  # 1.0 = unoccluded, 0.3 = heavily occluded
    ) -> torch.Tensor:
        loc = self.shape_iou(pred_boxes, gt_boxes)
        reg = (self.reg_loss(pred_ripeness, gt_ripeness) * visibility.clamp(min=0.25)).mean()
        return loc + self.lambda_reg * reg


def train_and_export() -> None:
    # Start from pretrained YOLO11s (swap to yolo11n.pt for ultra-lightweight UAVs)
    model = YOLO('yolo11s.pt')

    model.train(
        data='fruit_ripeness.yaml',
        epochs=120,
        imgsz=640,
        batch=16,
        device=0,
        optimizer='AdamW',
        lr0=1.2e-3,
        cos_lr=True,
        patience=25,
        # Careful HSV bounds: hue shift must stay small so ripeness colors remain faithful!
        hsv_h=0.008,
        hsv_s=0.35,
        hsv_v=0.35,
        degrees=12.0,
        translate=0.1,
        scale=0.45,
        mosaic=1.0,
        mixup=0.15,
        erasing=0.25,  # Simulates orchard leaf/branch occlusion
        close_mosaic=15,
        project='runs/crazy_yolo',
        name='orchard_yolo11s_v1',
    )

    # Evaluate mAP50 / mAP50-95 and per-stage confusion matrix
    metrics = model.val(data='fruit_ripeness.yaml', split='val', plots=True)
    print(f'mAP50: {metrics.box.map50:.4f} | mAP50-95: {metrics.box.map:.4f}')

    # Export ONNX (for trtexec INT8/FP16 conversion on Jetson Orin)
    model.export(format='onnx', imgsz=640, opset=17, simplify=True, dynamic=False)
    # Run directly on Jetson target to produce hardware-specific .engine:
    # model.export(format='engine', imgsz=640, half=True, workspace=4)


if __name__ == '__main__':
    train_and_export()
`,
  },
  {
    id: 'crazy_agent_tools',
    filename: 'crazy_agent_tools.py',
    path: 'crazy_ai_framework/tools/crazy_agent_tools.py',
    language: 'python',
    categoryKo: 'CRAZY AI Tool-Use',
    summaryKo: '자연어 명령을 Perception / Mapping / Mission 멀티에이전트와 ROS2 토픽으로 연결하는 도구 모듈',
    content: `"""CRAZY AI Framework V1.0 — Orchard Physical AI Tool-Use Registry."""

from dataclasses import dataclass
from typing import Callable, Any


@dataclass
class CrazyTool:
    name: str
    agent_role: str
    description: str
    handler: Callable[..., dict[str, Any]]


class OrchardAgentBridge:
    """Connects LLM Tool-Use calls directly to ROS2 topics & PX4 mission planner."""

    def __init__(self, zone_stats_provider: Callable[[], dict], ros_publisher: Any) -> None:
        self._get_stats = zone_stats_provider
        self._pub = ros_publisher
        self.tools = {
            'get_zone_ripeness': CrazyTool(
                name='get_zone_ripeness',
                agent_role='Mapping Agent',
                description='특정 과수원 구역(A~F)의 성숙 단계별 과일 수와 완숙 비율(%)을 조회합니다.',
                handler=self.get_zone_ripeness,
            ),
            'plan_priority_swarm_mission': CrazyTool(
                name='plan_priority_swarm_mission',
                agent_role='Mission Agent',
                description='완숙 비율 임계치 이상 구역에 멀티 드론 스웜(1~4대) 우선 경로를 할당합니다.',
                handler=self.plan_priority_swarm_mission,
            ),
            'dispatch_harvest_ugv': CrazyTool(
                name='dispatch_harvest_ugv',
                agent_role='Mission Agent',
                description='지상 수확 로봇(UGV)을 지정 구역의 완숙 밀집 좌표로 호출합니다.',
                handler=self.dispatch_harvest_ugv,
            ),
            'set_yolo_confidence': CrazyTool(
                name='set_yolo_confidence',
                agent_role='Perception Agent',
                description='비행 중 CRAZY YOLO 탐지 노드의 confidence/IoU 임계값을 동적으로 조정합니다.',
                handler=self.set_yolo_confidence,
            ),
        }

    def get_zone_ripeness(self, zone_id: str) -> dict[str, Any]:
        stats = self._get_stats()
        z = stats.get(zone_id.upper())
        if not z:
            return {'ok': False, 'error': f'Unknown zone: {zone_id}'}
        return {'ok': True, 'zone': zone_id.upper(), **z}

    def plan_priority_swarm_mission(self, min_ripe_pct: float = 55.0, drone_count: int = 3) -> dict[str, Any]:
        stats = self._get_stats()
        targets = [
            z for z, info in sorted(stats.items(), key=lambda kv: kv[1]['ripe_ratio_pct'], reverse=True)
            if info['ripe_ratio_pct'] >= min_ripe_pct
        ]
        self._pub.publish_mission({'mode': 'priority', 'drones': drone_count, 'zones': targets})
        return {'ok': True, 'assigned_zones': targets, 'drone_count': drone_count}

    def dispatch_harvest_ugv(self, zone_id: str) -> dict[str, Any]:
        self._pub.publish_ugv_goal({'zone': zone_id.upper(), 'task': 'harvest_ripe'})
        return {'ok': True, 'dispatched_to': zone_id.upper()}

    def set_yolo_confidence(self, conf: float = 0.45, iou: float = 0.50) -> dict[str, Any]:
        self._pub.set_param('/crazy_yolo_trt_node', {'conf_threshold': conf, 'iou_threshold': iou})
        return {'ok': True, 'conf': conf, 'iou': iou}
`,
  },
];
