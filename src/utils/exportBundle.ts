import { CODE_TEMPLATES } from '../data/ros2CodeTemplates';
import { generateDataYaml } from '../data/fruitSchemas';
import { generateTrtCommands } from '../data/tensorrtBenchmarks';
import { generateOrchardSdf } from '../data/sitlPlaybook';
import type { FruitCategoryKey, ZoneSummary } from '../types/crazyYolo';

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportFullEngineeringBundle(options: {
  selectedFruits: FruitCategoryKey[];
  yamlMode: 'single_multiclass' | 'per_fruit_router';
  zoneSummaries?: ZoneSummary[];
}): void {
  const yaml = generateDataYaml(options.selectedFruits, options.yamlMode);
  const trtScript = generateTrtCommands('orin_nano_8', 'edge_yolo11_se', 'fp16', 640);
  const sdf = generateOrchardSdf({
    rows: 4,
    treesPerRow: 6,
    sunElevationDeg: 48,
    occlusionPct: 22,
    hazeDensity: 0.15,
    ripeRatioPct: 54,
  });

  const sections: string[] = [
    '#!/usr/bin/env bash',
    '# CRAZY YOLO Fruit Ripeness + PX4/ROS2 Drone Integration Package',
    '# Run: bash crazy_yolo_drone_bundle.sh  (creates ./crazy_yolo_project/)',
    'set -euo pipefail',
    '',
    'ROOT="crazy_yolo_project"',
    'mkdir -p "$ROOT/colab" "$ROOT/gazebo/worlds" "$ROOT/scripts" "$ROOT/mission"',
    'mkdir -p "$ROOT/crazy_yolo_ws/src/crazy_yolo_perception/crazy_yolo_perception"',
    'mkdir -p "$ROOT/crazy_yolo_ws/src/crazy_yolo_mapping/crazy_yolo_mapping"',
    'mkdir -p "$ROOT/crazy_yolo_ws/src/crazy_yolo_mission/crazy_yolo_mission"',
    'mkdir -p "$ROOT/crazy_ai_framework/tools"',
    '',
  ];

  for (const tpl of CODE_TEMPLATES) {
    sections.push(`cat <<'__CRAZY_EOF__' > "$ROOT/${tpl.path}"`);
    sections.push(tpl.content.trimEnd());
    sections.push('__CRAZY_EOF__');
    sections.push('');
  }

  sections.push(`cat <<'__CRAZY_EOF__' > "$ROOT/colab/fruit_ripeness.yaml"`);
  sections.push(yaml.trimEnd());
  sections.push('__CRAZY_EOF__');
  sections.push('');

  sections.push(`cat <<'__CRAZY_EOF__' > "$ROOT/scripts/build_tensorrt.sh"`);
  sections.push(trtScript.trimEnd());
  sections.push('__CRAZY_EOF__');
  sections.push('chmod +x "$ROOT/scripts/build_tensorrt.sh"');
  sections.push('');

  sections.push(`cat <<'__CRAZY_EOF__' > "$ROOT/gazebo/worlds/orchard_world.sdf"`);
  sections.push(sdf.trimEnd());
  sections.push('__CRAZY_EOF__');
  sections.push('');

  if (options.zoneSummaries && options.zoneSummaries.length > 0) {
    sections.push(`cat <<'__CRAZY_EOF__' > "$ROOT/mission/zone_ripeness_snapshot.json"`);
    sections.push(JSON.stringify(options.zoneSummaries, null, 2));
    sections.push('__CRAZY_EOF__');
    sections.push('');
  }

  sections.push('echo "Generated CRAZY YOLO Drone Integration workspace at ./$ROOT"');

  downloadTextFile('crazy_yolo_drone_bundle.sh', sections.join('\n'), 'text/x-shellscript;charset=utf-8');
}
