import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __builderDir = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__builderDir, 'templates');

export function getStreamlitDataPy(): string {
  return fs.readFileSync(path.join(TEMPLATES_DIR, 'crazy_yolo_data.py'), 'utf-8');
}

export function getStreamlitAppPy(): string {
  return fs.readFileSync(path.join(TEMPLATES_DIR, 'app.py'), 'utf-8');
}

interface AssetMapping {
  srcFilename: string;
  targetName: string;
  labelKo: string;
  fruitKey?: string;
}

const IMAGE_ASSETS: AssetMapping[] = [
  { srcFilename: 'smartfarm_tomato_1796631805078.jpg', targetName: 'smartfarm_tomato.jpg', labelKo: '토마토 (유리온실)', fruitKey: 'tomato' },
  { srcFilename: 'smartfarm_paprika_1796631807974.jpg', targetName: 'smartfarm_paprika.jpg', labelKo: '파프리카 (적·황·주)', fruitKey: 'paprika' },
  { srcFilename: 'orchard_apples_1796466356509.jpg', targetName: 'orchard_apples.jpg', labelKo: '사과 샘플', fruitKey: 'apple' },
  { srcFilename: 'orchard_korean_pear_1796631810295.jpg', targetName: 'orchard_korean_pear.jpg', labelKo: '배 (신고) 샘플', fruitKey: 'pear' },
  { srcFilename: 'orchard_citrus_1796466356839.jpg', targetName: 'orchard_citrus.jpg', labelKo: '감귤·만감류 샘플', fruitKey: 'citrus' },
  { srcFilename: 'orchard_grape_shine_1796631811188.jpg', targetName: 'orchard_grape_shine.jpg', labelKo: '포도·샤인머스캣 샘플', fruitKey: 'grape' },
  { srcFilename: 'orchard_peach_1796631813692.jpg', targetName: 'orchard_peach.jpg', labelKo: '복숭아 샘플', fruitKey: 'peach' },
  { srcFilename: 'orchard_persimmon_1796631813700.jpg', targetName: 'orchard_persimmon.jpg', labelKo: '단감·감 샘플', fruitKey: 'persimmon' },
  { srcFilename: 'orchard_strawberries_1796466359682.jpg', targetName: 'orchard_strawberries.jpg', labelKo: '딸기 샘플', fruitKey: 'strawberry' },
  { srcFilename: 'orchard_mangoes_1796466362071.jpg', targetName: 'orchard_mangoes.jpg', labelKo: '제주 애플망고 샘플', fruitKey: 'mango' },
  { srcFilename: 'orchard_bananas_1796466360568.jpg', targetName: 'orchard_bananas.jpg', labelKo: '국산 바나나 샘플', fruitKey: 'banana' },
  { srcFilename: 'orchard_chamoe_1796638123655.jpg', targetName: 'orchard_chamoe.jpg', labelKo: '성주 참외 샘플', fruitKey: 'chamoe' },
  { srcFilename: 'orchard_melon_1796638125793.jpg', targetName: 'orchard_melon.jpg', labelKo: '네트 멜론 샘플', fruitKey: 'melon' },
  { srcFilename: 'orchard_watermelon_1796638127692.jpg', targetName: 'orchard_watermelon.jpg', labelKo: '수박 샘플', fruitKey: 'watermelon' },
  { srcFilename: 'orchard_plum_1796638130081.jpg', targetName: 'orchard_plum.jpg', labelKo: '자두 샘플', fruitKey: 'plum' },
  { srcFilename: 'orchard_kiwi_1796638130603.jpg', targetName: 'orchard_kiwi.jpg', labelKo: '키위·참다래 샘플', fruitKey: 'kiwi' },
  { srcFilename: 'orchard_blueberry_1796638132299.jpg', targetName: 'orchard_blueberry.jpg', labelKo: '블루베리 샘플', fruitKey: 'blueberry' },
  { srcFilename: 'orchard_maesil.svg', targetName: 'orchard_maesil.svg', labelKo: '매실 4단계 도감' },
  { srcFilename: 'orchard_fig.svg', targetName: 'orchard_fig.svg', labelKo: '무화과 4단계 도감' },
  { srcFilename: 'orchard_cherry.svg', targetName: 'orchard_cherry.svg', labelKo: '국산 체리 4단계 도감' },
  { srcFilename: 'orchard_yuja.svg', targetName: 'orchard_yuja.svg', labelKo: '유자 4단계 도감' },
  { srcFilename: 'orchard_jujube.svg', targetName: 'orchard_jujube.svg', labelKo: '대추 4단계 도감' },
  { srcFilename: 'orchard_apricot.svg', targetName: 'orchard_apricot.svg', labelKo: '살구 4단계 도감' },
  { srcFilename: 'orchard_omija.svg', targetName: 'orchard_omija.svg', labelKo: '오미자 4단계 도감' },
  { srcFilename: 'drone_hardware_rig_1796466362394.jpg', targetName: 'drone_hardware_rig.jpg', labelKo: 'X500 드론 하드웨어' },
  { srcFilename: 'wilting_orchard_apple_1796633257879.jpg', targetName: 'wilting_orchard_apple.jpg', labelKo: '사과나무 시듦 샘플' },
  { srcFilename: 'wilting_orchard_citrus_1796633261891.jpg', targetName: 'wilting_orchard_citrus.jpg', labelKo: '감귤나무 시듦 샘플' },
  { srcFilename: 'wilting_greenhouse_tomato_1796633262902.jpg', targetName: 'wilting_greenhouse_tomato.jpg', labelKo: '토마토 온실 시듦 샘플' },
  { srcFilename: 'wilting_greenhouse_paprika_1796633265434.jpg', targetName: 'wilting_greenhouse_paprika.jpg', labelKo: '파프리카 온실 시듦 샘플' },
  { srcFilename: 'hydro_spray_drone_x16_1796633265452.jpg', targetName: 'hydro_spray_drone_x16.jpg', labelKo: 'HYDRO X16 관수 드론' },
];

const ORCHARD_IMAGE_ASSETS = IMAGE_ASSETS.filter((a) => Boolean(a.fruitKey));

const VALID_YOLO26_WEIGHTS = ['yolo26n', 'yolo26s', 'yolo26m'] as const;
export type Yolo26WeightId = (typeof VALID_YOLO26_WEIGHTS)[number];

const VALID_FRUITS = [
  'tomato', 'paprika', 'apple', 'pear', 'citrus', 'grape', 'peach', 'persimmon',
  'strawberry', 'mango', 'banana', 'chamoe', 'melon', 'watermelon', 'plum', 'kiwi',
  'blueberry', 'maesil', 'fig', 'cherry', 'yuja', 'jujube', 'apricot', 'omija',
] as const;

export interface Yolo26NotebookOptions {
  weights?: string[];
  fruit?: string;
  nmsFree?: boolean;
  includeImages?: boolean;
}

export interface NotebookCellPreview {
  index: number;
  cellType: 'markdown' | 'code';
  title: string;
  summary: string;
  source: string;
  lineCount: number;
}

interface CellSpec {
  id: string;
  cellType: 'markdown' | 'code';
  title: string;
  summary: string;
  source: string;
}

interface NbCell {
  cell_type: 'markdown' | 'code';
  id: string;
  metadata: Record<string, unknown>;
  source: string[];
  execution_count?: null;
  outputs?: unknown[];
}

function splitToNbLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

function resolveImagePath(rootDir: string, filename: string): string | null {
  const devPath = path.resolve(rootDir, 'src/assets/images', filename);
  if (fs.existsSync(devPath)) return devPath;
  const prodPath = path.resolve(rootDir, 'dist/src/assets/images', filename);
  if (fs.existsSync(prodPath)) return prodPath;
  return null;
}

function serializeNotebook(colabName: string, specs: CellSpec[]): string {
  const cells: NbCell[] = specs.map((spec) => {
    if (spec.cellType === 'markdown') {
      return {
        cell_type: 'markdown',
        id: spec.id,
        metadata: { id: spec.id },
        source: splitToNbLines(spec.source),
      };
    }
    return {
      cell_type: 'code',
      id: spec.id,
      metadata: { id: spec.id },
      execution_count: null,
      outputs: [],
      source: splitToNbLines(spec.source),
    };
  });

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        name: colabName,
        provenance: [],
        toc_visible: true,
      },
      kernelspec: {
        display_name: 'Python 3',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.11',
      },
    },
    cells,
  };

  return JSON.stringify(notebook, null, 2);
}

function buildAssetsCellCode(
  rootDir: string,
  assets: AssetMapping[],
  includeImages: boolean,
  forPreview: boolean
): string {
  if (!includeImages) {
    const specLines = assets.map((a) => {
      const size = a.targetName.includes('drone') ? '(1280, 720)' : '(1200, 900)';
      const caption = a.targetName.includes('drone')
        ? 'Holybro X500 + Pixhawk 6C + Jetson Orin Nano'
        : `${a.targetName.replace('.jpg', '')} (Upload real orchard photo)`;
      return `    ("${a.targetName}", ${size}, (236, 242, 236), "${caption}"),`;
    });
    return [
      'from pathlib import Path',
      'from PIL import Image, ImageDraw',
      '',
      'out_dir = Path("assets/images")',
      'out_dir.mkdir(parents=True, exist_ok=True)',
      '',
      '# 경량 모드: 실제 이미지가 없으면 임시 테스트 캔버스를 생성합니다.',
      '# 실제 과수원 이미지는 직접 업로드하거나 assets/images/ 폴더에 배치하세요.',
      'SPECS = [',
      ...specLines,
      ']',
      'for fname, size, bg, caption in SPECS:',
      '    fp = out_dir / fname',
      '    if not fp.exists():',
      '        if fname.endswith(".svg"):',
      '            svg_stub = f\'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size[0]} {size[1]}"><rect width="100%" height="100%" fill="#ecf2ec"/><rect x="40" y="40" width="{size[0]-80}" height="{size[1]-80}" fill="none" stroke="#0f766e" stroke-width="4"/><text x="80" y="{size[1]//2}" font-family="sans-serif" font-size="28" fill="#0f172a">{caption}</text></svg>\'',
      '            fp.write_text(svg_stub, encoding="utf-8")',
      '        else:',
      '            img = Image.new("RGB", size, bg)',
      '            draw = ImageDraw.Draw(img)',
      '            draw.rectangle([40, 40, size[0] - 40, size[1] - 40], outline=(15, 118, 110), width=4)',
      '            draw.text((80, size[1] // 2 - 10), caption, fill=(15, 23, 42))',
      '            img.save(fp, format="JPEG", quality=88)',
      'ready_cnt = len(list(out_dir.glob("*.jpg"))) + len(list(out_dir.glob("*.svg")))',
      'print(f"준비된 시각 에셋: {ready_cnt}개 -> {out_dir.resolve()}")',
    ].join('\n');
  }

  if (forPreview) {
    const manifest = assets
      .map((a) => {
        const fp = resolveImagePath(rootDir, a.srcFilename);
        const kb = fp ? Math.round(fs.statSync(fp).size / 1024) : 0;
        const kind = a.targetName.endsWith('.svg') ? 'SVG' : 'JPEG';
        return `    "${a.targetName}": "<EMBEDDED_BASE64_${kind} · ${kb.toLocaleString()} KB · ${a.labelKo}>",`;
      })
      .join('\n');
    return [
      'import base64',
      'from pathlib import Path',
      '',
      'out_dir = Path("assets/images")',
      'out_dir.mkdir(parents=True, exist_ok=True)',
      '',
      `# 실제 다운로드된 .ipynb 파일에는 아래 ${assets.length}개의 시각 에셋(JPG/SVG) 전체 Base64가 포함됩니다.`,
      'EMBEDDED_ASSETS = {',
      manifest,
      '}',
      '',
      'for name, b64 in EMBEDDED_ASSETS.items():',
      '    (out_dir / name).write_bytes(base64.b64decode(b64))',
      'print(f"고해상도 에셋 {len(EMBEDDED_ASSETS)}개 복원 완료 -> {out_dir.resolve()}")',
    ].join('\n');
  }

  const chunks: string[] = [
    'import base64',
    'from pathlib import Path',
    '',
    'out_dir = Path("assets/images")',
    'out_dir.mkdir(parents=True, exist_ok=True)',
    '',
    'EMBEDDED_ASSETS = {',
  ];

  for (const asset of assets) {
    const fp = resolveImagePath(rootDir, asset.srcFilename);
    if (!fp) continue;
    const b64 = fs.readFileSync(fp).toString('base64');
    chunks.push(`    "${asset.targetName}": "${b64}",`);
  }

  chunks.push(
    '}',
    '',
    'for name, b64 in EMBEDDED_ASSETS.items():',
    '    target = out_dir / name',
    '    target.write_bytes(base64.b64decode(b64))',
    '    print(f"  OK {target} ({target.stat().st_size / 1024:.0f} KB)")',
    'print(f"총 {len(EMBEDDED_ASSETS)}개 시각 에셋 복원 완료.")'
  );
  return chunks.join('\n');
}

// ---------------------------------------------------------------------------
// 1. Streamlit + Cloudflare Tunnel Replica Notebook (.ipynb, 9 cells)
// ---------------------------------------------------------------------------
function buildCoreCellSpecs(
  rootDir: string,
  includeImages: boolean,
  forPreview: boolean
): CellSpec[] {
  const introMd = [
    '# CRAZY YOLO 과수원 드론 통합 콘솔 — Google Colab + Streamlit + YOLO26 + Cloudflare Tunnel',
    '',
    '웹 콘솔과 동일한 UI/UX(`#F8FAFC` / `#FFFFFF` / `#0F766E`, `Plus Jakarta Sans` + `Noto Sans KR` + `IBM Plex Mono`, 3-Zone 상단 바)로 **5개 전체 모듈**을 Google Colab에서 실행하고 **Cloudflare Tunnel(`trycloudflare.com`)** 공개 HTTPS URL로 즉시 시현합니다.',
    '',
    '### 포함된 기능 (대한민국 스마트팜 24종 · 96클래스 + YOLO26 n/s/m 실제 가중치 추론)',
    '1. **미션·스웜**: 60fps HTML5 Canvas 과수원·유리온실 ENU 좌표 맵(6구역·72그루), 1~4대 멀티 드론 스웜, FOV 스캔, UGV 호출, **CRAZY AI 멀티에이전트 자연어 명령(Tool-Use)**',
    '2. **성숙도 탐지**: **토마토·파프리카(적·황·주) + 국산 과일 22종(총 24종, RDA 4단계 기준 + 스마트팜 온도/습도/CO₂/EC/pH/Brix 목표)**, **Ultralytics YOLO26 (`yolo26n/s/m.pt`) 실제 가중치 추론**, `NMS-Free (nms=False)`, n/s/m 3종 비교, 커스텀 `.pt` 업로드, **Gemini Vision 실시간 추론**',
    '3. **ROS2·코드**: 클릭형 6단계 ROS2+PX4 파이프라인, 동적 `fruit_ripeness.yaml` 빌더(최대 24종 · 96클래스), `yolo26_nsm_inference.py` 및 ROS2 Python 노드 다운로드',
    '4. **TensorRT**: Jetson Orin Nano/NX/AGX · RPi5+Hailo-8L 벤치마크(YOLO26 n/s/m 포함, NMS 0.0 ms), SVG 파레토 차트, X500 비행시간 시뮬레이터, DFL-free `trtexec` 명령 자동 생성',
    '5. **SITL·구축**: Holybro X500 하드웨어 리깅 히어로, 6단계 PX4 SITL + Gazebo Harmonic 체크리스트, 1/2/4/8대 스웜 확장, Domain Randomization SDF 생성기, BOM',
    '',
    '### 실행 순서',
    '- **런타임 → 런타임 유형 변경 → T4 GPU** (권장, CPU에서도 정상 동작)',
    '- **런타임 → 모두 실행 (Ctrl+F9)** 또는 1번 셀부터 순서대로 실행하세요.',
    '- 선택적으로 Gemini Vision / 멀티에이전트를 사용하려면 Colab 좌측 **열쇠 아이콘(Secrets)**에 `GEMINI_API_KEY`를 등록하세요. (**YOLO26 `n/s/m` 실제 가중치 추론은 API 키 없이 즉시 동작합니다.**)',
  ].join('\n');

  const installCode = [
    '%%bash',
    'set -e',
    'echo "[1/2] Python 패키지 설치 중 (ultralytics, streamlit, google-genai, pillow, numpy)..."',
    'pip install -q --upgrade ultralytics streamlit google-genai pillow numpy',
    '',
    'echo "[2/2] Cloudflare Tunnel (cloudflared) 공식 바이너리 설치 중..."',
    'if ! command -v cloudflared >/dev/null 2>&1; then',
    '  curl -fsSL -o /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64',
    '  chmod +x /usr/local/bin/cloudflared',
    'fi',
    'cloudflared --version',
    'streamlit --version',
    'python3 -c "import ultralytics, torch; print(\'ultralytics:\', ultralytics.__version__, \'| CUDA:\', torch.cuda.is_available())"',
  ].join('\n');

  const assetsCode = buildAssetsCellCode(rootDir, IMAGE_ASSETS, includeImages, forPreview);

  const weightsCode = [
    'import shutil',
    'from pathlib import Path',
    'from ultralytics import YOLO',
    '',
    'weights_dir = Path("weights")',
    'weights_dir.mkdir(parents=True, exist_ok=True)',
    '',
    'YOLO26_LIST = ["yolo26n.pt", "yolo26s.pt", "yolo26m.pt"]',
    'for wname in YOLO26_LIST:',
    '    dest = weights_dir / wname',
    '    if not dest.exists():',
    '        print(f"다운로드 중: {wname} ...")',
    '        model = YOLO(wname)',
    '        src = Path(wname)',
    '        if src.exists() and src.resolve() != dest.resolve():',
    '            shutil.move(str(src), str(dest))',
    '    else:',
    '        model = YOLO(str(dest))',
    '    n_params = sum(p.numel() for p in model.model.parameters()) / 1e6',
    '    size_mb = dest.stat().st_size / (1024 * 1024) if dest.exists() else 0.0',
    '    print(f"  OK {wname:11s} | {n_params:5.2f}M params | {size_mb:5.1f} MB -> {dest}")',
    '',
    'print("YOLO26 n/s/m 가중치 사전 준비 완료 (Streamlit 성숙도 탐지 탭에서 즉시 선택 가능).")',
  ].join('\n');

  const dataPyCode = `%%writefile crazy_yolo_data.py\n${getStreamlitDataPy()}`;
  const appPyCode = `%%writefile app.py\n${getStreamlitAppPy()}`;

  const configCode = [
    'import os',
    'from pathlib import Path',
    '',
    '# 1. Colab Secrets에서 GEMINI_API_KEY 자동 로드 (YOLO26 .pt 추론은 키 없이도 동작)',
    'try:',
    '    from google.colab import userdata',
    '    secret_val = userdata.get("GEMINI_API_KEY")',
    '    if secret_val:',
    '        os.environ["GEMINI_API_KEY"] = secret_val.strip()',
    '        print("OK Colab Secrets에서 GEMINI_API_KEY 로드 완료 (Gemini Vision / 에이전트 활성)")',
    'except Exception:',
    '    pass',
    '',
    'if not os.environ.get("GEMINI_API_KEY"):',
    '    print("INFO GEMINI_API_KEY 미설정 — YOLO26 n/s/m 가중치 추론·스웜 시뮬레이터·ROS2/TensorRT/SITL 기능은 즉시 사용 가능합니다.")',
    '',
    '# 2. Streamlit 서버 및 정밀 라이트 테마 설정 (.streamlit/config.toml)',
    'cfg_dir = Path(".streamlit")',
    'cfg_dir.mkdir(exist_ok=True)',
    '(cfg_dir / "config.toml").write_text("""[server]',
    'headless = true',
    'port = 8501',
    'address = "0.0.0.0"',
    'enableCORS = false',
    'enableXsrfProtection = false',
    'maxUploadSize = 200',
    '',
    '[browser]',
    'gatherUsageStats = false',
    '',
    '[theme]',
    'base = "light"',
    'primaryColor = "#0F766E"',
    'backgroundColor = "#F8FAFC"',
    'secondaryBackgroundColor = "#FFFFFF"',
    'textColor = "#0F172A"',
    'font = "sans serif"',
    '""", encoding="utf-8")',
    'print("OK .streamlit/config.toml 생성 완료 (커스텀 .pt 업로드를 위해 maxUploadSize=200MB 설정)")',
  ].join('\n');

  const tunnelCode = [
    'import os, re, subprocess, time, urllib.request',
    'from pathlib import Path',
    'from IPython.display import HTML, display',
    '',
    '# 기존 실행 프로세스 정리',
    'subprocess.run(["pkill", "-f", "streamlit run app.py"], stderr=subprocess.DEVNULL)',
    'subprocess.run(["pkill", "-f", "cloudflared tunnel"], stderr=subprocess.DEVNULL)',
    'time.sleep(1)',
    '',
    'st_log = open("streamlit.log", "w", encoding="utf-8")',
    'cf_log = open("cloudflared.log", "w", encoding="utf-8")',
    '',
    '# 1. Streamlit 백그라운드 실행 (port 8501)',
    'st_proc = subprocess.Popen(',
    '    ["streamlit", "run", "app.py", "--server.port", "8501", "--server.address", "0.0.0.0"],',
    '    stdout=st_log,',
    '    stderr=subprocess.STDOUT,',
    '    env=os.environ.copy(),',
    ')',
    '',
    'ready = False',
    'for _ in range(30):',
    '    try:',
    '        with urllib.request.urlopen("http://127.0.0.1:8501/_stcore/health", timeout=1.5) as r:',
    '            if r.status == 200:',
    '                ready = True',
    '                break',
    '    except Exception:',
    '        time.sleep(0.7)',
    '',
    'if not ready:',
    '    print("WARN Streamlit 시작 지연 — streamlit.log를 확인하세요:")',
    '    print(Path("streamlit.log").read_text(encoding="utf-8")[-1500:])',
    'else:',
    '    print("OK Streamlit 로컬 서버 정상 기동 (http://127.0.0.1:8501)")',
    '',
    '# 2. Cloudflare Quick Tunnel 실행 (계정/토큰 불필요, 자동 HTTPS 발급)',
    'cf_proc = subprocess.Popen(',
    '    ["cloudflared", "tunnel", "--url", "http://127.0.0.1:8501", "--no-autoupdate"],',
    '    stdout=cf_log,',
    '    stderr=subprocess.STDOUT,',
    ')',
    '',
    'public_url = None',
    'pattern = re.compile(r"https://[a-zA-Z0-9-]+\\.trycloudflare\\.com")',
    'for _ in range(45):',
    '    txt = Path("cloudflared.log").read_text(encoding="utf-8", errors="ignore")',
    '    m = pattern.search(txt)',
    '    if m:',
    '        public_url = m.group(0)',
    '        break',
    '    time.sleep(0.8)',
    '',
    'if public_url:',
    '    display(HTML(f"""',
    '    <div style="font-family:sans-serif;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;padding:18px 22px;max-width:720px;margin:12px 0;">',
    '      <div style="font-size:12px;color:#0F766E;font-weight:600;margin-bottom:4px;">Cloudflare Tunnel 연결 완료</div>',
    '      <div style="font-size:18px;font-weight:700;color:#0F172A;margin-bottom:10px;">CRAZY YOLO 과수원 드론 통합 콘솔 (Streamlit · YOLO26 n/s/m)</div>',
    '      <a href="{public_url}" target="_blank" rel="noopener noreferrer"',
    '         style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:6px;">',
    '         공개 웹 화면 열기 →',
    '      </a>',
    '      <div style="margin-top:10px;font-family:monospace;font-size:12px;color:#475569;word-break:break-all;">{public_url}</div>',
    '      <div style="margin-top:6px;font-size:11px;color:#64748B;">Colab 런타임이 활성 상태인 동안 외부 브라우저에서 접속할 수 있습니다. 최초 접속 시 TLS 전파에 2~5초 소요될 수 있습니다.</div>',
    '    </div>',
    '    """))',
    'else:',
    '    print("WARN Cloudflare Tunnel URL을 찾지 못했습니다. cloudflared.log:")',
    '    print(Path("cloudflared.log").read_text(encoding="utf-8", errors="ignore")[-2000:])',
  ].join('\n');

  const teardownCode = [
    '# 필요 시 로그 확인 또는 서버 종료용 셀 (평소에는 실행하지 마세요)',
    'STOP_SERVERS = False  # True로 바꾸고 실행하면 Streamlit + Cloudflare Tunnel을 종료합니다.',
    '',
    'import subprocess',
    'from pathlib import Path',
    '',
    'if STOP_SERVERS:',
    '    subprocess.run(["pkill", "-f", "streamlit run app.py"], stderr=subprocess.DEVNULL)',
    '    subprocess.run(["pkill", "-f", "cloudflared tunnel"], stderr=subprocess.DEVNULL)',
    '    print("OK Streamlit 및 Cloudflare Tunnel 프로세스를 종료했습니다.")',
    'else:',
    '    print("--- Streamlit 최근 로그 ---")',
    '    p1 = Path("streamlit.log")',
    '    print(p1.read_text(encoding="utf-8", errors="ignore")[-1000:] if p1.exists() else "로그 없음")',
    '    print("\\n--- Cloudflared 최근 로그 ---")',
    '    p2 = Path("cloudflared.log")',
    '    print(p2.read_text(encoding="utf-8", errors="ignore")[-1000:] if p2.exists() else "로그 없음")',
  ].join('\n');

  return [
    {
      id: 'cell-intro',
      cellType: 'markdown',
      title: '01. 노트북 안내 및 실행 순서',
      summary: '5개 전체 모듈 + YOLO26 n/s/m 가중치 추론 및 Cloudflare Tunnel 시현 가이드',
      source: introMd,
    },
    {
      id: 'cell-install',
      cellType: 'code',
      title: '02. ultralytics · streamlit & cloudflared 설치',
      summary: 'ultralytics(YOLO26), streamlit, google-genai, pillow, numpy 및 cloudflared 설치',
      source: installCode,
    },
    {
      id: 'cell-assets',
      cellType: 'code',
      title: includeImages
        ? `03. 고해상도 스마트팜·과수·드론 이미지 ${IMAGE_ASSETS.length}장 복원`
        : '03. 경량 테스트 이미지 초기화',
      summary: includeImages
        ? `토마토·파프리카·사과·배·감귤·포도·복숭아·단감·딸기·망고·바나나·X500 드론 실제 JPG ${IMAGE_ASSETS.length}장을 Base64에서 추출`
        : '외부 의존성 없이 실행 가능한 PIL 임시 캔버스 생성 (UI에서 직접 업로드 지원)',
      source: assetsCode,
    },
    {
      id: 'cell-weights',
      cellType: 'code',
      title: '04. YOLO26 n / s / m 가중치 사전 다운로드',
      summary: 'yolo26n.pt (2.4M), yolo26s.pt (9.5M), yolo26m.pt (20.4M) ./weights/ 캐싱 및 검증',
      source: weightsCode,
    },
    {
      id: 'cell-data',
      cellType: 'code',
      title: '05. 24종 한국 스마트팜 데이터·HSV 추정기 (crazy_yolo_data.py)',
      summary: '대한민국 24종 작물(96클래스) RDA·환경 스펙, YOLO26 HSV 성숙도 추정기, ROS2·TensorRT·SITL 작성',
      source: dataPyCode,
    },
    {
      id: 'cell-app',
      cellType: 'code',
      title: '06. Streamlit 웹 앱 전체 구현 (app.py)',
      summary: '100% 동일 UI/UX + 24종 그룹 선택·RDA 스펙트럼 카드 + YOLO26 실제 가중치 추론·n/s/m 3종 비교',
      source: appPyCode,
    },
    {
      id: 'cell-config',
      cellType: 'code',
      title: '07. Colab Secrets & .streamlit/config.toml 설정',
      summary: 'GEMINI_API_KEY 자동 로드 및 정밀 라이트 테마·200MB 업로드·포트 8501 설정',
      source: configCode,
    },
    {
      id: 'cell-tunnel',
      cellType: 'code',
      title: '08. Streamlit + Cloudflare Tunnel 공개 URL 실행',
      summary: '백그라운드 서버 기동 후 trycloudflare.com HTTPS URL 자동 추출 및 클릭 카드 출력',
      source: tunnelCode,
    },
    {
      id: 'cell-teardown',
      cellType: 'code',
      title: '09. 로그 확인 및 프로세스 안전 종료',
      summary: 'streamlit.log / cloudflared.log 점검 및 선택적 종료 헬퍼',
      source: teardownCode,
    },
  ];
}

export function buildColabNotebookJson(rootDir: string, includeImages: boolean): string {
  const specs = buildCoreCellSpecs(rootDir, includeImages, false);
  return serializeNotebook('crazy_yolo_streamlit_colab.ipynb', specs);
}

export function buildColabPreviewPayload(rootDir: string): {
  cells: NotebookCellPreview[];
  estimatedFullMb: number;
  estimatedLiteKb: number;
  embeddedImageCount: number;
  assetNames: string[];
} {
  const specs = buildCoreCellSpecs(rootDir, true, true);
  let totalRawImgBytes = 0;
  let foundCount = 0;
  for (const a of IMAGE_ASSETS) {
    const fp = resolveImagePath(rootDir, a.srcFilename);
    if (fp) {
      totalRawImgBytes += fs.statSync(fp).size;
      foundCount += 1;
    }
  }
  const liteBytes = Buffer.byteLength(buildColabNotebookJson(rootDir, false), 'utf-8');
  const fullBytes = liteBytes + Math.round(totalRawImgBytes * 1.34);

  return {
    cells: specs.map((s, i) => ({
      index: i + 1,
      cellType: s.cellType,
      title: s.title,
      summary: s.summary,
      source: s.source,
      lineCount: s.source.split('\n').length,
    })),
    estimatedFullMb: Number((fullBytes / (1024 * 1024)).toFixed(1)),
    estimatedLiteKb: Math.round(liteBytes / 1024),
    embeddedImageCount: foundCount,
    assetNames: IMAGE_ASSETS.map((a) => `${a.targetName} (${a.labelKo})`),
  };
}

// ---------------------------------------------------------------------------
// 2. Standalone YOLO26 n / s / m Inference, Benchmark & Fine-Tuning Notebook
// ---------------------------------------------------------------------------
function normalizeWeights(input?: string[]): Yolo26WeightId[] {
  if (!input || input.length === 0) return ['yolo26n', 'yolo26s', 'yolo26m'];
  const set = new Set<Yolo26WeightId>();
  for (const raw of input) {
    const clean = raw.trim().toLowerCase().replace(/\.pt$/, '');
    if ((VALID_YOLO26_WEIGHTS as readonly string[]).includes(clean)) {
      set.add(clean as Yolo26WeightId);
    }
  }
  return set.size > 0 ? VALID_YOLO26_WEIGHTS.filter((w) => set.has(w)) : ['yolo26n', 'yolo26s', 'yolo26m'];
}

function normalizeFruit(input?: string): string {
  const clean = (input || 'tomato').trim().toLowerCase();
  return (VALID_FRUITS as readonly string[]).includes(clean) ? clean : 'tomato';
}

function buildYolo26CellSpecs(
  rootDir: string,
  options: Yolo26NotebookOptions,
  forPreview: boolean
): CellSpec[] {
  const weights = normalizeWeights(options.weights);
  const weightFiles = weights.map((w) => `${w}.pt`);
  const fruit = normalizeFruit(options.fruit);
  const nmsFree = options.nmsFree !== false;
  const includeImages = options.includeImages !== false;
  const pyWeightsLiteral = `[${weightFiles.map((w) => `"${w}"`).join(', ')}]`;
  const pyNmsFree = nmsFree ? 'True' : 'False';

  const introMd = [
    '# CRAZY YOLO — 대한민국 스마트팜 24종 (96클래스) · YOLO26 (n / s / m) 추론 · 비교 · 학습',
    '',
    `Ultralytics 공식 **YOLO26** 가중치(${weightFiles.map((w) => `\`${w}\``).join(', ')})를 다운로드·로드하여 대한민국 대표 과일 22종과 스마트팜 과채류 **토마토·파프리카(적·황·주)** 총 **24종(96클래스)** 대상 **End-to-End NMS-Free (\`nms=False\`)** 추론, 3종 속도·탐지 비교 벤치마크, HSV 4단계 성숙도 점수 추정, YOLO \`.txt\` & 96클래스 \`fruit_ripeness.yaml\` 내보내기, **MuSGD** 파인튜닝 및 **DFL-Free** 엣지 변환까지 한 번에 실행합니다.`,
    '',
    '### 공식 YOLO26 640×640 COCO 기준 스펙',
    '| 가중치 | 파라미터 | FLOPs | COCO mAP50-95 (1-to-m / e2e) | CPU ONNX | NVIDIA T4 TRT | 핵심 특징 |',
    '|---|---:|---:|---:|---:|---:|---|',
    '| `yolo26n.pt` | 2.4M | 5.4B | 40.9 / 40.1 | ~38.9 ms | ~1.7 ms | 초경량 드론·온실 레일봇 실시간 (NMS-Free · DFL 제거) |',
    '| `yolo26s.pt` | 9.5M | 20.7B | 48.6 / 47.8 | ~87.2 ms | ~2.5 ms | 스마트팜·과수원 정확도-속도 권장 균형 |',
    '| `yolo26m.pt` | 20.4M | 68.2B | 53.1 / 52.5 | ~220.0 ms | ~4.7 ms | 고정밀 밀집·잎 가림 판독 (Orin NX/AGX) |',
    '',
    `- **기본 선택 작물**: \`${fruit}\` · **기본 추론 모드**: \`${nmsFree ? 'NMS-Free (nms=False)' : 'Standard NMS (nms=True)'}\``,
    `- **내장 샘플 사진 (${ORCHARD_IMAGE_ASSETS.length}종)**: \`tomato\`, \`paprika\`, \`apple\`, \`pear\`, \`citrus\`, \`grape\`, \`peach\`, \`persimmon\`, \`strawberry\`, \`mango\`, \`banana\` (확장 13종은 5번 셀 \`UPLOAD_CUSTOM_IMAGE=True\`로 현장 사진 업로드)`,
    '- **권장 런타임**: Google Colab `런타임 → 런타임 유형 변경 → T4 GPU` (CPU에서도 정상 동작)',
    '- **참고**: COCO 80-class 사전학습 가중치에는 모든 국산 작물이 기본 포함되지 않으므로 1차 객체 탐지 + HSV 4단계 성숙도 추정기를 적용합니다. 실전 스마트팜 정밀도를 위해 4번 셀에서 파인튜닝 `.pt`를 업로드하거나 8번 셀(`MuSGD`, 96클래스 `fruit_ripeness.yaml`)로 학습하세요.',
  ].join('\n');

  const installCode = [
    '%%bash',
    'set -e',
    'pip install -q --upgrade ultralytics pillow numpy matplotlib',
    'echo "=== GPU / Runtime Check ==="',
    'if command -v nvidia-smi >/dev/null 2>&1; then',
    '  nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader',
    'else',
    '  echo "CPU runtime (GPU가 필요하면 런타임 유형을 T4 GPU로 변경하세요)"',
    'fi',
    'python3 -c "import torch, ultralytics; print(\'PyTorch:\', torch.__version__, \'| CUDA:\', torch.cuda.is_available(), \'| Ultralytics:\', ultralytics.__version__)"',
  ].join('\n');

  const assetsCode = buildAssetsCellCode(rootDir, ORCHARD_IMAGE_ASSETS, includeImages, forPreview);

  const loadWeightsCode = [
    'import shutil',
    'from pathlib import Path',
    'from ultralytics import YOLO',
    '',
    `SELECTED_WEIGHTS = ${pyWeightsLiteral}`,
    'UPLOAD_CUSTOM_PT = False  # True로 바꾸면 Colab 파일 선택창으로 커스텀 파인튜닝 .pt 업로드',
    '',
    'weights_dir = Path("weights")',
    'weights_dir.mkdir(parents=True, exist_ok=True)',
    '',
    'loaded_models = {}',
    'for wname in SELECTED_WEIGHTS:',
    '    dest = weights_dir / wname',
    '    if not dest.exists():',
    '        print(f"공식 가중치 다운로드 중: {wname} ...")',
    '        m = YOLO(wname)',
    '        src = Path(wname)',
    '        if src.exists() and src.resolve() != dest.resolve():',
    '            shutil.move(str(src), str(dest))',
    '    else:',
    '        m = YOLO(str(dest))',
    '    params_m = sum(p.numel() for p in m.model.parameters()) / 1e6',
    '    mb = dest.stat().st_size / (1024 * 1024) if dest.exists() else 0.0',
    '    loaded_models[wname] = m',
    '    print(f"  OK {wname:11s} | {params_m:5.2f}M params | {mb:5.1f} MB | classes={len(m.names)}")',
    '',
    'if UPLOAD_CUSTOM_PT:',
    '    try:',
    '        from google.colab import files',
    '        uploaded = files.upload()',
    '        for fname, raw in uploaded.items():',
    '            if fname.endswith(".pt"):',
    '                p = weights_dir / fname',
    '                p.write_bytes(raw)',
    '                loaded_models[fname] = YOLO(str(p))',
    '                print(f"  OK 커스텀 가중치 로드 완료: {fname}")',
    '    except Exception as exc:',
    '        print(f"커스텀 업로드 건너뜀: {exc}")',
    '',
    'print(f"총 {len(loaded_models)}개 YOLO26 모델 로드 완료: {list(loaded_models.keys())}")',
  ].join('\n');

  const inferCode = [
    'import time',
    'from pathlib import Path',
    'import numpy as np',
    'from PIL import Image',
    'import matplotlib.pyplot as plt',
    'import matplotlib.patches as patches',
    '',
    `TARGET_FRUIT = "${fruit}"  # 24종 전체 키 지원 (내장 실물 JPG 17종: tomato~blueberry, 도감 7종은 업로드 권장)`,
    'CONF_THRESH = 0.30',
    'IOU_THRESH = 0.60',
    `NMS_FREE = ${pyNmsFree}  # True: End-to-End (nms=False), False: Standard NMS`,
    'UPLOAD_CUSTOM_IMAGE = False  # True로 바꾸면 본인 온실·과수원 사진 업로드 (도감 7종은 업로드 권장)',
    '',
    'FRUIT_IMAGES = {',
    '    "tomato": "assets/images/smartfarm_tomato.jpg",',
    '    "paprika": "assets/images/smartfarm_paprika.jpg",',
    '    "apple": "assets/images/orchard_apples.jpg",',
    '    "pear": "assets/images/orchard_korean_pear.jpg",',
    '    "citrus": "assets/images/orchard_citrus.jpg",',
    '    "grape": "assets/images/orchard_grape_shine.jpg",',
    '    "peach": "assets/images/orchard_peach.jpg",',
    '    "persimmon": "assets/images/orchard_persimmon.jpg",',
    '    "strawberry": "assets/images/orchard_strawberries.jpg",',
    '    "mango": "assets/images/orchard_mangoes.jpg",',
    '    "banana": "assets/images/orchard_bananas.jpg",',
    '    "chamoe": "assets/images/orchard_chamoe.jpg",',
    '    "melon": "assets/images/orchard_melon.jpg",',
    '    "watermelon": "assets/images/orchard_watermelon.jpg",',
    '    "plum": "assets/images/orchard_plum.jpg",',
    '    "kiwi": "assets/images/orchard_kiwi.jpg",',
    '    "blueberry": "assets/images/orchard_blueberry.jpg",',
    '}',
    'STAGE_META = {',
    '    "tomato": [("green", "녹숙", "#15803D"), ("breaker_turning", "변색기", "#CA8A04"), ("pink_light_red", "도색기", "#EA580C"), ("red_ripe", "완숙", "#DC2626")],',
    '    "paprika": [("green", "녹과", "#15803D"), ("breaker_30", "착색30%", "#CA8A04"), ("coloring_70", "착색70%", "#D97706"), ("full_color_ripe", "완숙", "#DC2626")],',
    '    "apple": [("unripe", "미숙", "#15803D"), ("mid_ripe", "반숙", "#CA8A04"), ("ripe", "완숙", "#EA580C"), ("overripe", "과숙", "#BE123C")],',
    '    "pear": [("unripe_green", "청배", "#15803D"), ("color_turn", "변색기", "#CA8A04"), ("golden_ripe", "완숙", "#B45309"), ("overripe", "과숙", "#9F1239")],',
    '    "citrus": [("green", "미숙", "#15803D"), ("color_transition", "착색시작", "#CA8A04"), ("early_ripe", "조기완숙", "#D97706"), ("fully_ripe", "완숙", "#EA580C")],',
    '    "grape": [("hard_green", "미숙", "#15803D"), ("veraison", "변색기", "#CA8A04"), ("sugar_ripe", "완숙", "#0F766E"), ("shatter_overripe", "과숙", "#9F1239")],',
    '    "peach": [("green_firm", "미숙", "#15803D"), ("blush_turn", "착색시작", "#CA8A04"), ("harvest_ripe", "완숙", "#E11D48"), ("soft_overripe", "과숙", "#881337")],',
    '    "persimmon": [("green", "미숙", "#15803D"), ("yellow_turn", "변색기", "#CA8A04"), ("orange_ripe", "단감완숙", "#EA580C"), ("soft_persimmon", "홍시/과숙", "#DC2626")],',
    '    "strawberry": [("green", "녹색", "#15803D"), ("white", "백숙", "#64748B"), ("color_changed", "착색기", "#E11D48"), ("red_ripe", "완숙", "#B91C1C")],',
    '    "mango": [("unripe", "미숙", "#15803D"), ("partially_ripe", "반숙", "#CA8A04"), ("ripe", "완숙", "#EA580C"), ("rotten", "부패", "#BE123C")],',
    '    "banana": [("green", "녹색", "#15803D"), ("yellow", "노랑", "#CA8A04"), ("spotted", "슈가스팟", "#EA580C"), ("overripe", "과숙", "#BE123C")],',
    '    "chamoe": [("green_immature", "미숙", "#15803D"), ("stripe_turn", "착색기", "#CA8A04"), ("golden_ripe", "완숙", "#EAB308"), ("overripe_split", "과숙/발효", "#BE123C")],',
    '    "melon": [("smooth_green", "유과", "#15803D"), ("net_forming", "네트형성", "#65A30D"), ("net_ripe", "완숙", "#0F766E"), ("overripe_soft", "과숙", "#BE123C")],',
    '    "watermelon": [("immature", "미숙", "#15803D"), ("growing", "성숙중", "#65A30D"), ("harvest_ready", "완숙", "#0F766E"), ("overripe", "과숙", "#BE123C")],',
    '    "plum": [("green", "미숙", "#15803D"), ("yellow_blush", "변색기", "#CA8A04"), ("crimson_ripe", "완숙", "#DC2626"), ("overripe_soft", "과숙", "#881337")],',
    '    "kiwi": [("immature_green", "미숙", "#15803D"), ("early_mature", "성숙초기", "#A16207"), ("harvest_mature", "수확적기", "#B45309"), ("overripe_soft", "연화", "#881337")],',
    '    "blueberry": [("green", "녹과", "#15803D"), ("pink_red", "적변기", "#E11D48"), ("blue_ripe", "완숙", "#1D4ED8"), ("overripe_wrinkled", "과숙", "#6D28D9")],',
    '    "maesil": [("immature_small", "유과", "#166534"), ("green_maesil", "청매실", "#15803D"), ("yellow_maesil", "황매실", "#CA8A04"), ("overripe_drop", "과숙", "#BE123C")],',
    '    "fig": [("green", "미숙", "#15803D"), ("purple_turn", "착색기", "#A16207"), ("ripe_purple", "완숙", "#9333EA"), ("split_overripe", "열과/과숙", "#BE123C")],',
    '    "cherry": [("green", "미숙", "#15803D"), ("yellow_pink", "변색기", "#CA8A04"), ("dark_red_ripe", "완숙", "#B91C1C"), ("cracked_overripe", "열과/과숙", "#881337")],',
    '    "yuja": [("green_yuja", "청유자", "#15803D"), ("lime_turn", "착색기", "#65A30D"), ("yellow_ripe", "황유자", "#CA8A04"), ("overripe_puffy", "과숙/동해", "#B45309")],',
    '    "jujube": [("green_white", "녹숙", "#15803D"), ("fresh_blush", "생대추", "#CA8A04"), ("red_brown_ripe", "적숙", "#B45309"), ("wrinkled_overripe", "열과/과숙", "#9F1239")],',
    '    "apricot": [("green", "미숙", "#15803D"), ("yellow_turn", "황변기", "#CA8A04"), ("orange_ripe", "완숙", "#EA580C"), ("overripe_soft", "과숙", "#BE123C")],',
    '    "omija": [("green", "미숙", "#15803D"), ("pink_turn", "착색기", "#DB2777"), ("crimson_ripe", "완숙", "#DC2626"), ("overripe_dark", "과숙", "#881337")],',
    '}',
    'COCO_FILTER = {',
    '    "tomato": {"apple", "orange", "sports ball"},',
    '    "paprika": {"apple", "orange", "broccoli", "carrot"},',
    '    "banana": {"banana"},',
    '    "grape": {"apple", "orange", "broccoli"},',
    '    "mango": {"apple", "orange", "banana"},',
    '    "chamoe": {"orange", "apple", "banana"},',
    '    "melon": {"orange", "apple", "sports ball"},',
    '    "watermelon": {"apple", "orange", "sports ball"},',
    '}',
    '',
    'def estimate_hsv_ripeness(crop_pil: Image.Image, fruit_key: str) -> tuple[int, float]:',
    '    arr = np.asarray(crop_pil.convert("RGB"), dtype=np.float32)',
    '    if arr.ndim != 3 or arr.size < 27:',
    '        return 1, 0.50',
    '    h, w = arr.shape[:2]',
    '    y0, y1 = int(h * 0.17), max(int(h * 0.83), int(h * 0.17) + 1)',
    '    x0, x1 = int(w * 0.17), max(int(w * 0.83), int(w * 0.17) + 1)',
    '    arr = arr[y0:y1, x0:x1, :3] / 255.0',
    '    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]',
    '    mx = np.maximum(np.maximum(r, g), b)',
    '    mn = np.minimum(np.minimum(r, g), b)',
    '    df = mx - mn',
    '    sat = np.where(mx > 1e-6, df / np.maximum(mx, 1e-6), 0.0)',
    '    hue = np.zeros_like(mx)',
    '    rm = (df > 1e-6) & (mx == r)',
    '    gm = (df > 1e-6) & (mx == g)',
    '    bm = (df > 1e-6) & (mx == b)',
    '    hue[rm] = (60.0 * ((g[rm] - b[rm]) / df[rm]) + 360.0) % 360.0',
    '    hue[gm] = (60.0 * ((b[gm] - r[gm]) / df[gm]) + 120.0) % 360.0',
    '    hue[bm] = (60.0 * ((r[bm] - g[bm]) / df[bm]) + 240.0) % 360.0',
    '    tot = float(mx.size)',
    '    mean_v = float(mx.mean())',
    '    dark = float(((mx < 0.30) & (sat > 0.18) & ((hue <= 45) | (hue >= 330))).sum() / tot)',
    '    white = float(((sat < 0.24) & (mx > 0.72)).sum() / tot)',
    '    blue_purple = float(((hue >= 195) & (hue <= 325) & (sat >= 0.18)).sum() / tot)',
    '    valid = (sat > 0.18) & (mx > 0.15)',
    '    vc = float(valid.sum())',
    '    if vc < 6:',
    '        return (2, 0.80) if fruit_key in {"blueberry", "grape", "fig"} and mean_v < 0.28 else (1, 0.50)',
    '    hv, sv, vv = hue[valid], sat[valid], mx[valid]',
    '    red = float((((hv <= 16) | (hv >= 338)) & (sv >= 0.35)).sum() / vc)',
    '    pink = float((((hv <= 18) | (hv >= 320)) & (sv < 0.58) & (vv > 0.58)).sum() / vc)',
    '    orange = float(((hv > 16) & (hv <= 40)).sum() / vc)',
    '    yellow = float(((hv > 40) & (hv <= 70)).sum() / vc)',
    '    green = float(((hv > 70) & (hv <= 165)).sum() / vc)',
    '    if fruit_key == "paprika":',
    '        # 한국 스마트팜 파프리카는 적색·황색·주황색 3품종 모두 완숙(stage 3)',
    '        colored = red + orange + yellow',
    '        if colored >= 0.78 and green < 0.14: return 3, round(min(0.96, 0.80 + colored * 0.16), 2)',
    '        if colored >= 0.48: return 2, round(min(0.79, 0.56 + colored * 0.26), 2)',
    '        if colored >= 0.16: return 1, round(0.32 + colored * 0.45, 2)',
    '        return 0, round(max(0.08, 0.24 - green * 0.14), 2)',
    '    if fruit_key == "tomato":',
    '        if red >= 0.55: return 3, round(min(0.96, 0.80 + red * 0.16), 2)',
    '        if (red + pink + orange * 0.6) >= 0.30: return 2, round(min(0.79, 0.54 + (red + pink) * 0.30), 2)',
    '        if (yellow + orange + red) >= 0.18: return 1, round(0.34 + (yellow + orange + red) * 0.32, 2)',
    '        return 0, round(max(0.08, 0.24 - green * 0.14), 2)',
    '    if fruit_key in {"pear", "kiwi"}:',
    '        if dark >= 0.30: return 3, round(min(0.97, 0.88 + dark * 0.20), 2)',
    '        if (orange + yellow * 0.7) >= 0.48: return 2, round(min(0.89, 0.70 + orange * 0.22), 2)',
    '        if (yellow + orange) >= 0.22: return 1, round(0.42 + (yellow + orange) * 0.28, 2)',
    '        return 0, round(max(0.10, 0.28 - green * 0.15), 2)',
    '    if fruit_key == "grape":',
    '        if dark >= 0.32 and blue_purple < 0.20: return 3, round(min(0.97, 0.88 + dark * 0.20), 2)',
    '        if blue_purple >= 0.45 or ((yellow + green) >= 0.60 and yellow >= 0.24 and mean_v >= 0.48): return 2, 0.84',
    '        if blue_purple >= 0.15 or (yellow >= 0.12 and green >= 0.30): return 1, 0.52',
    '        return 0, round(max(0.10, 0.26 - green * 0.14), 2)',
    '    if fruit_key == "persimmon":',
    '        if red >= 0.45: return 3, round(min(0.97, 0.85 + red * 0.14), 2)',
    '        if orange >= 0.50: return 2, round(min(0.88, 0.72 + orange * 0.18), 2)',
    '        if (yellow + orange) >= 0.22: return 1, round(0.40 + (yellow + orange) * 0.28, 2)',
    '        return 0, round(max(0.08, 0.25 - green * 0.15), 2)',
    '    if fruit_key == "peach":',
    '        if dark >= 0.28: return 3, round(min(0.97, 0.88 + dark * 0.20), 2)',
    '        if (red + pink) >= 0.38: return 2, round(min(0.89, 0.70 + (red + pink) * 0.22), 2)',
    '        if (white + pink + yellow) >= 0.28: return 1, 0.48',
    '        return 0, round(max(0.09, 0.26 - green * 0.14), 2)',
    '    if fruit_key in {"blueberry", "fig"}:',
    '        if dark >= 0.38 and blue_purple < 0.20: return 3, 0.94',
    '        if blue_purple >= 0.42: return 2, round(min(0.92, 0.74 + blue_purple * 0.20), 2)',
    '        if (red + pink + blue_purple) >= 0.20: return 1, 0.49',
    '        return 0, round(max(0.09, 0.24 - green * 0.14), 2)',
    '    if fruit_key in {"chamoe", "yuja", "maesil"}:',
    '        if dark >= 0.28: return 3, 0.94',
    '        if (yellow + orange * 0.6) >= 0.50: return 2, round(min(0.90, 0.72 + yellow * 0.20), 2)',
    '        if (yellow + green) >= 0.45 and (yellow >= 0.14 or fruit_key == "maesil"): return 1, 0.52',
    '        return 0, round(max(0.09, 0.26 - green * 0.14), 2)',
    '    if fruit_key in {"melon", "watermelon"}:',
    '        if dark >= 0.30 or (yellow >= 0.48 and fruit_key == "melon"): return 3, 0.94',
    '        if white >= 0.22 or (green >= 0.45 and mean_v < 0.48): return 2, 0.80',
    '        if green >= 0.35: return 1, 0.50',
    '        return 0, 0.20',
    '    if fruit_key == "banana":',
    '        if dark >= 0.34: return 3, round(min(0.98, 0.88 + dark * 0.22), 2)',
    '        if dark >= 0.12 and (yellow + orange) >= 0.25: return 2, round(min(0.87, 0.72 + dark * 0.4), 2)',
    '        if (yellow + orange) >= 0.42: return 1, round(min(0.74, 0.54 + yellow * 0.25), 2)',
    '        return 0, round(max(0.08, 0.32 - green * 0.2), 2)',
    '    if fruit_key == "citrus":',
    '        if orange >= 0.58 and green < 0.15: return 3, round(min(0.95, 0.78 + orange * 0.18), 2)',
    '        if (orange + yellow) >= 0.45: return 2, round(min(0.77, 0.56 + orange * 0.25), 2)',
    '        if yellow >= 0.18 or orange >= 0.15: return 1, round(0.38 + (yellow + orange) * 0.25, 2)',
    '        return 0, round(max(0.08, 0.26 - green * 0.16), 2)',
    '    if fruit_key == "strawberry":',
    '        if red >= 0.48: return 3, round(min(0.96, 0.78 + red * 0.18), 2)',
    '        if (red + pink) >= 0.22: return 2, round(0.52 + (red + pink) * 0.30, 2)',
    '        if white >= 0.28: return 1, 0.34',
    '        return 0, round(max(0.08, 0.22 - green * 0.12), 2)',
    '    if fruit_key in {"mango", "apricot"}:',
    '        if dark >= 0.30: return 3, round(min(0.98, 0.88 + dark * 0.20), 2)',
    '        if (red + orange + yellow) >= 0.52: return 2, round(min(0.88, 0.68 + (orange + red) * 0.22), 2)',
    '        if (yellow + orange + red) >= 0.22: return 1, round(0.42 + (yellow + orange) * 0.28, 2)',
    '        return 0, round(max(0.10, 0.28 - green * 0.15), 2)',
    '    # apple, plum, cherry, jujube, omija',
    '    if dark >= 0.32: return 3, round(min(0.98, 0.88 + dark * 0.22), 2)',
    '    if (red + orange * 0.5) >= 0.44: return 2, round(min(0.90, 0.70 + red * 0.22), 2)',
    '    if (red + pink + orange + yellow) >= 0.22: return 1, round(0.40 + (red + orange + yellow) * 0.30, 2)',
    '    return 0, round(max(0.09, 0.27 - green * 0.16), 2)',
    '',
    'default_path = FRUIT_IMAGES.get(TARGET_FRUIT, "assets/images/smartfarm_tomato.jpg")',
    'active_img_path = Path(default_path)',
    'if TARGET_FRUIT not in FRUIT_IMAGES and not UPLOAD_CUSTOM_IMAGE:',
    '    print(f"INFO {TARGET_FRUIT}는 확장 RDA 스키마입니다. UPLOAD_CUSTOM_IMAGE=True로 현장 사진을 올리세요. (데모로 토마토 샘플을 로드합니다)")',
    'if UPLOAD_CUSTOM_IMAGE:',
    '    from google.colab import files',
    '    up = files.upload()',
    '    if up:',
    '        fn = next(iter(up.keys()))',
    '        active_img_path = Path(fn)',
    '',
    'img_pil = Image.open(active_img_path).convert("RGB")',
    'img_w, img_h = img_pil.size',
    'stages = STAGE_META.get(TARGET_FRUIT, STAGE_META["tomato"])',
    'inference_outputs = {}',
    '',
    'n_cols = len(loaded_models)',
    'fig, axes = plt.subplots(1, n_cols, figsize=(6.2 * n_cols, 5.0), squeeze=False)',
    'for ax, (wname, model) in zip(axes[0], loaded_models.items()):',
    '    t0 = time.perf_counter()',
    '    try:',
    '        res = model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, nms=not NMS_FREE, verbose=False)[0]',
    '    except TypeError:',
    '        res = model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, verbose=False)[0]',
    '    ms = (time.perf_counter() - t0) * 1000.0',
    '    names = model.names if isinstance(model.names, dict) else {i: n for i, n in enumerate(model.names)}',
    '    raw = []',
    '    if res.boxes is not None and len(res.boxes) > 0:',
    '        for xyxy, cf, cl in zip(res.boxes.xyxy.cpu().tolist(), res.boxes.conf.cpu().tolist(), res.boxes.cls.cpu().tolist()):',
    '            raw.append((xyxy, float(cf), int(cl), str(names.get(int(cl), cl))))',
    '    allowed_coco = COCO_FILTER.get(TARGET_FRUIT, {"apple", "orange"})',
    '    fruit_hits = [r for r in raw if r[3].lower() in allowed_coco]',
    '    chosen = fruit_hits if fruit_hits else raw',
    '    dets = []',
    '    ax.imshow(img_pil)',
    '    for xyxy, cf, cl, cname in chosen:',
    '        x1, y1, x2, y2 = [max(0, int(round(v))) for v in xyxy]',
    '        x2, y2 = min(img_w, max(x1 + 2, x2)), min(img_h, max(y1 + 2, y2))',
    '        st_idx, r_score = estimate_hsv_ripeness(img_pil.crop((x1, y1, x2, y2)), TARGET_FRUIT)',
    '        st_key, st_ko, color = stages[st_idx]',
    '        dets.append({"stage_idx": st_idx, "stage_key": st_key, "stage_ko": st_ko, "conf": cf, "score": r_score, "xyxy": [x1, y1, x2, y2], "raw_cls": cname})',
    '        rect = patches.Rectangle((x1, y1), x2 - x1, y2 - y1, linewidth=2.2, edgecolor=color, facecolor="none")',
    '        ax.add_patch(rect)',
    '        ax.text(x1, max(12, y1 - 4), f"{st_key} {cf*100:.0f}% R:{r_score:.2f}", color="white", fontsize=8, family="monospace", bbox=dict(facecolor=color, edgecolor="none", pad=1.6))',
    '    inference_outputs[wname] = {"ms": ms, "dets": dets}',
    '    mode_lbl = "NMS-Free" if NMS_FREE else f"NMS {IOU_THRESH:.2f}"',
    '    ax.set_title(f"{wname} | {len(dets)} det | {ms:.1f} ms ({1000.0/max(0.5,ms):.1f} FPS) | {mode_lbl}", fontsize=10, fontweight="bold")',
    '    ax.axis("off")',
    '    counts_ko = {stages[i][1]: sum(1 for d in dets if d["stage_idx"] == i) for i in range(4)}',
    '    print(f"[{wname}] {len(dets)}개 탐지 · {ms:.1f} ms · 단계 분포: {counts_ko}")',
    '',
    'Path("outputs").mkdir(exist_ok=True)',
    'plt.tight_layout()',
    'plt.savefig("outputs/yolo26_nsm_comparison.png", dpi=150, bbox_inches="tight")',
    'plt.show()',
  ].join('\n');

  const benchCode = [
    'import time',
    'import torch',
    'import matplotlib.pyplot as plt',
    '',
    'WARMUP = 3',
    'RUNS = 10',
    'device_label = f"CUDA ({torch.cuda.get_device_name(0)})" if torch.cuda.is_available() else "CPU"',
    'print(f"벤치마크 환경: {device_label} | 이미지: {active_img_path.name} ({img_w}x{img_h}) | imgsz=640 | runs={RUNS}\\n")',
    'print(f"{\'Weight\':14s} | {\'Mode\':10s} | {\'Params\':8s} | {\'Avg ms\':8s} | {\'FPS\':7s} | {\'Det\':4s}")',
    'print("-" * 66)',
    '',
    'bench_rows = []',
    'for wname, model in loaded_models.items():',
    '    params_m = sum(p.numel() for p in model.model.parameters()) / 1e6',
    '    for e2e in [True, False]:',
    '        for _ in range(WARMUP):',
    '            try:',
    '                model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, nms=not e2e, verbose=False)',
    '            except TypeError:',
    '                model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, verbose=False)',
    '        if torch.cuda.is_available():',
    '            torch.cuda.synchronize()',
    '        t0 = time.perf_counter()',
    '        last = None',
    '        for _ in range(RUNS):',
    '            try:',
    '                last = model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, nms=not e2e, verbose=False)[0]',
    '            except TypeError:',
    '                last = model.predict(img_pil, imgsz=640, conf=CONF_THRESH, iou=IOU_THRESH, verbose=False)[0]',
    '        if torch.cuda.is_available():',
    '            torch.cuda.synchronize()',
    '        avg_ms = (time.perf_counter() - t0) * 1000.0 / RUNS',
    '        fps = 1000.0 / max(0.2, avg_ms)',
    '        nd = len(last.boxes) if last is not None and last.boxes is not None else 0',
    '        mode_s = "NMS-Free" if e2e else "Std-NMS"',
    '        bench_rows.append((wname, mode_s, params_m, avg_ms, fps, nd))',
    '        print(f"{wname:14s} | {mode_s:10s} | {params_m:6.2f}M  | {avg_ms:7.2f}  | {fps:6.1f}  | {nd:4d}")',
    '',
    'e2e_rows = [r for r in bench_rows if r[1] == "NMS-Free"]',
    'std_rows = [r for r in bench_rows if r[1] == "Std-NMS"]',
    'labels = [r[0] for r in e2e_rows]',
    'y = list(range(len(labels)))',
    'fig, ax = plt.subplots(figsize=(7.5, max(2.6, 1.1 * len(labels))))',
    'ax.barh([i - 0.18 for i in y], [r[3] for r in e2e_rows], height=0.34, color="#0F766E", label="NMS-Free (nms=False)")',
    'ax.barh([i + 0.18 for i in y], [r[3] for r in std_rows], height=0.34, color="#94A3B8", label="Standard NMS (nms=True)")',
    'ax.set_yticks(y)',
    'ax.set_yticklabels(labels, family="monospace")',
    'ax.set_xlabel("Average Latency (ms, lower is faster)")',
    'ax.set_title(f"YOLO26 n/s/m Latency Comparison ({device_label})")',
    'ax.invert_yaxis()',
    'ax.grid(axis="x", linestyle="--", alpha=0.4)',
    'ax.legend(frameon=False)',
    'plt.tight_layout()',
    'plt.savefig("outputs/yolo26_benchmark.png", dpi=140, bbox_inches="tight")',
    'plt.show()',
  ].join('\n');

  const exportLabelsCode = [
    'from pathlib import Path',
    '',
    'out_dir = Path("outputs/labels")',
    'out_dir.mkdir(parents=True, exist_ok=True)',
    '',
    '# 1. 선택된 각 가중치 추론 결과를 YOLO 정규화 포맷(.txt)으로 저장',
    'for wname, payload in inference_outputs.items():',
    '    lines = []',
    '    for d in payload["dets"]:',
    '        x1, y1, x2, y2 = d["xyxy"]',
    '        xc = ((x1 + x2) / 2.0) / img_w',
    '        yc = ((y1 + y2) / 2.0) / img_h',
    '        bw = (x2 - x1) / img_w',
    '        bh = (y2 - y1) / img_h',
    '        lines.append(f"{d[\'stage_idx\']} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}")',
    '    stem = wname.replace(".pt", "")',
    '    txt_path = out_dir / f"{TARGET_FRUIT}_{stem}.txt"',
    '    txt_path.write_text("\\n".join(lines), encoding="utf-8")',
    '    print(f"OK {txt_path} ({len(lines)} lines)")',
    '',
    '# 2. 대한민국 스마트팜 24종 × 4단계 (96 클래스) 학습용 fruit_ripeness.yaml 자동 생성',
    'yaml_lines = [',
    '    "# CRAZY YOLO Korea Smart-Farm Unified Ripeness Dataset (YOLO26 format)",',
    '    f"# Coverage: {len(STAGE_META)} crops x 4 stages = {len(STAGE_META) * 4} classes",',
    '    "path: /content/korea_smartfarm_dataset",',
    '    "train: images/train",',
    '    "val: images/val",',
    '    "test: images/test",',
    '    "",',
    '    f"nc: {len(STAGE_META) * 4}",',
    '    "nms_free_end2end: true",',
    '    "ripeness_regression: true",',
    '    "",',
    '    "names:",',
    ']',
    'cls_idx = 0',
    'for crop_k, st_list in STAGE_META.items():',
    '    for st_key, st_ko, _ in st_list:',
    '        yaml_lines.append(f"  {cls_idx}: {crop_k}_{st_key}  # {st_ko}")',
    '        cls_idx += 1',
    'Path("fruit_ripeness.yaml").write_text("\\n".join(yaml_lines) + "\\n", encoding="utf-8")',
    'print(f"OK fruit_ripeness.yaml 생성 완료 ({len(STAGE_META)}종 · nc={cls_idx})")',
  ].join('\n');

  const finetuneCode = [
    'from pathlib import Path',
    'from ultralytics import YOLO',
    '',
    '# 데이터셋 준비 후 True로 변경하여 실행하세요.',
    'RUN_TRAIN = False',
    'RUN_EXPORT = False',
    `BASE_WEIGHT = "${weightFiles.includes('yolo26s.pt') ? 'yolo26s.pt' : weightFiles[0]}"`,
    'EXPORT_FORMAT = "onnx"  # "onnx" | "engine" (Jetson/T4 FP16) | "openvino" | "litert"',
    '',
    'if RUN_TRAIN:',
    '    model = YOLO(str(Path("weights") / BASE_WEIGHT))',
    '    results = model.train(',
    '        data="fruit_ripeness.yaml",',
    '        epochs=100,',
    '        imgsz=640,',
    '        batch=16,',
    '        optimizer="MuSGD",   # YOLO26 공식 하이브리드 옵티마이저',
    '        hsv_h=0.008,         # 성숙도 색상(Hue) 왜곡 최소화',
    '        hsv_s=0.35,',
    '        hsv_v=0.35,',
    '        erasing=0.25,        # 잎/가지 부분 가림 시뮬레이션',
    '        patience=20,',
    '        project="runs/crazy_yolo26",',
    '        name=f"{BASE_WEIGHT.replace(\'.pt\', \'\')}_ripeness",',
    '    )',
    '    print("학습 완료:", results.save_dir)',
    'else:',
    '    print("INFO RUN_TRAIN=False — /content/fruit_dataset 배치 후 True로 변경해 MuSGD 파인튜닝을 시작하세요.")',
    '',
    'if RUN_EXPORT:',
    '    src_w = Path("weights") / BASE_WEIGHT',
    '    exp_model = YOLO(str(src_w))',
    '    # YOLO26은 DFL이 제거되어 ONNX/TensorRT/OpenVINO/LiteRT 엣지 그래프가 단순합니다.',
    '    exported_path = exp_model.export(',
    '        format=EXPORT_FORMAT,',
    '        imgsz=640,',
    '        half=(EXPORT_FORMAT == "engine"),',
    '        simplify=(EXPORT_FORMAT == "onnx"),',
    '    )',
    '    print("OK 엣지 변환 완료:", exported_path)',
    'else:',
    '    print("INFO RUN_EXPORT=False — ONNX/TensorRT/OpenVINO/LiteRT 변환 시 True로 변경하세요.")',
  ].join('\n');

  return [
    {
      id: 'cell-y26-intro',
      cellType: 'markdown',
      title: '01. YOLO26 n/s/m 스펙 및 실행 안내',
      summary: '공식 640px COCO 벤치마크 표, NMS-Free/DFL-Free 특징, 선택 작물 안내',
      source: introMd,
    },
    {
      id: 'cell-y26-install',
      cellType: 'code',
      title: '02. ultralytics 설치 및 GPU 확인',
      summary: '최신 ultralytics, pillow, numpy, matplotlib 설치 및 CUDA 디바이스 점검',
      source: installCode,
    },
    {
      id: 'cell-y26-assets',
      cellType: 'code',
      title: includeImages
        ? `03. 스마트팜·과수 샘플 이미지 ${ORCHARD_IMAGE_ASSETS.length}장 복원`
        : '03. 경량 테스트 이미지 생성',
      summary: includeImages
        ? `토마토·파프리카·사과·배·감귤·포도·복숭아·단감·딸기·망고·바나나 JPG ${ORCHARD_IMAGE_ASSETS.length}장을 Base64에서 복원`
        : 'PIL 임시 캔버스 생성 (5번 셀에서 본인 사진 업로드 가능)',
      source: assetsCode,
    },
    {
      id: 'cell-y26-weights',
      cellType: 'code',
      title: '04. YOLO26 가중치 다운로드 및 로드',
      summary: `${weightFiles.join(', ')} 자동 로드 + 선택적 커스텀 파인튜닝 .pt 업로드`,
      source: loadWeightsCode,
    },
    {
      id: 'cell-y26-infer',
      cellType: 'code',
      title: '05. NMS-Free 추론 · HSV 성숙도 · 나란히 비교',
      summary: '선택 가중치 전체 추론 + 24종(적·황·주 파프리카 포함) HSV 성숙도 점수 + Matplotlib 비교',
      source: inferCode,
    },
    {
      id: 'cell-y26-bench',
      cellType: 'code',
      title: '06. n/s/m 지연시간·FPS 벤치마크 (NMS-Free vs NMS)',
      summary: 'Warmup 후 10회 반복 실측 타이밍 테이블 및 수평 막대 차트 생성',
      source: benchCode,
    },
    {
      id: 'cell-y26-labels',
      cellType: 'code',
      title: '07. YOLO .txt 라벨 & 96클래스 fruit_ripeness.yaml 내보내기',
      summary: '정규화 바운딩 박스 라벨(.txt) 및 대한민국 스마트팜 24종 96-class YAML 자동 저장',
      source: exportLabelsCode,
    },
    {
      id: 'cell-y26-finetune',
      cellType: 'code',
      title: '08. MuSGD 파인튜닝 & DFL-Free 엣지 변환',
      summary: '색상 보존 증강(hsv_h=0.008) 학습 및 ONNX/TensorRT/OpenVINO/LiteRT 내보내기',
      source: finetuneCode,
    },
  ];
}

export function buildYolo26ColabNotebookJson(
  rootDir: string,
  options: Yolo26NotebookOptions = {}
): string {
  const specs = buildYolo26CellSpecs(rootDir, options, false);
  return serializeNotebook('crazy_yolo26_nsm_colab.ipynb', specs);
}

export function buildYolo26PreviewPayload(
  rootDir: string,
  options: Yolo26NotebookOptions = {}
): {
  cells: NotebookCellPreview[];
  estimatedFullMb: number;
  estimatedLiteKb: number;
  embeddedImageCount: number;
  assetNames: string[];
  weights: string[];
} {
  const weights = normalizeWeights(options.weights);
  const specs = buildYolo26CellSpecs(rootDir, { ...options, weights, includeImages: true }, true);
  let totalRawImgBytes = 0;
  let foundCount = 0;
  for (const a of ORCHARD_IMAGE_ASSETS) {
    const fp = resolveImagePath(rootDir, a.srcFilename);
    if (fp) {
      totalRawImgBytes += fs.statSync(fp).size;
      foundCount += 1;
    }
  }
  const liteBytes = Buffer.byteLength(
    buildYolo26ColabNotebookJson(rootDir, { ...options, weights, includeImages: false }),
    'utf-8'
  );
  const fullBytes = liteBytes + Math.round(totalRawImgBytes * 1.34);

  return {
    cells: specs.map((s, i) => ({
      index: i + 1,
      cellType: s.cellType,
      title: s.title,
      summary: s.summary,
      source: s.source,
      lineCount: s.source.split('\n').length,
    })),
    estimatedFullMb: Number((fullBytes / (1024 * 1024)).toFixed(1)),
    estimatedLiteKb: Math.round(liteBytes / 1024),
    embeddedImageCount: foundCount,
    assetNames: ORCHARD_IMAGE_ASSETS.map((a) => `${a.targetName} (${a.labelKo})`),
    weights: weights.map((w) => `${w}.pt`),
  };
}
