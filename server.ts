import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  buildColabNotebookJson,
  buildColabPreviewPayload,
  buildYolo26ColabNotebookJson,
  buildYolo26PreviewPayload,
  getStreamlitAppPy,
  getStreamlitDataPy,
} from './server/colabNotebookBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Allowlisted preset orchard/smart-farm images so server-side inference never accesses arbitrary paths
const PRESET_IMAGES: Record<string, string> = {
  tomato: 'smartfarm_tomato_1796631805078.jpg',
  paprika: 'smartfarm_paprika_1796631807974.jpg',
  apple: 'orchard_apples_1796466356509.jpg',
  pear: 'orchard_korean_pear_1796631810295.jpg',
  citrus: 'orchard_citrus_1796466356839.jpg',
  grape: 'orchard_grape_shine_1796631811188.jpg',
  peach: 'orchard_peach_1796631813692.jpg',
  persimmon: 'orchard_persimmon_1796631813700.jpg',
  strawberry: 'orchard_strawberries_1796466359682.jpg',
  mango: 'orchard_mangoes_1796466362071.jpg',
  banana: 'orchard_bananas_1796466360568.jpg',
  chamoe: 'orchard_chamoe_1796638123655.jpg',
  melon: 'orchard_melon_1796638125793.jpg',
  watermelon: 'orchard_watermelon_1796638127692.jpg',
  plum: 'orchard_plum_1796638130081.jpg',
  kiwi: 'orchard_kiwi_1796638130603.jpg',
  blueberry: 'orchard_blueberry_1796638132299.jpg',
};

const WILTING_PRESET_IMAGES: Record<
  string,
  { filename: string; nameKo: string; env: 'open_orchard' | 'smart_greenhouse' }
> = {
  apple_tree: {
    filename: 'wilting_orchard_apple_1796633257879.jpg',
    nameKo: '사과나무 (과수목)',
    env: 'open_orchard',
  },
  citrus_tree: {
    filename: 'wilting_orchard_citrus_1796633261891.jpg',
    nameKo: '감귤·만감류 (과수목)',
    env: 'open_orchard',
  },
  tomato_bed: {
    filename: 'wilting_greenhouse_tomato_1796633262902.jpg',
    nameKo: '토마토 (스마트팜 수경 베드)',
    env: 'smart_greenhouse',
  },
  paprika_bed: {
    filename: 'wilting_greenhouse_paprika_1796633265434.jpg',
    nameKo: '파프리카 (스마트팜 코코피트)',
    env: 'smart_greenhouse',
  },
};

const WILTING_CLASSES = [
  {
    id: 0,
    key: 'healthy',
    labelKo: '정상',
    description: 'Turgid upright deep-green glossy foliage, zero wilting or leaf curl (CWSI 0.00-0.25)',
    litersOrchard: 0,
    litersGreenhouse: 0,
    bar: 0,
  },
  {
    id: 1,
    key: 'mild_wilt',
    labelKo: '초기 시듦',
    description: 'Slightly lowered leaf tips, mild inward curling/rolling, duller green sheen (CWSI 0.26-0.50)',
    litersOrchard: 0.8,
    litersGreenhouse: 0.35,
    bar: 2.6,
  },
  {
    id: 2,
    key: 'moderate_wilt',
    labelKo: '중등도 시듦',
    description: 'Noticeable downward drooping/sagging leaves and petioles, yellowing lower foliage (CWSI 0.51-0.75)',
    litersOrchard: 2.0,
    litersGreenhouse: 0.85,
    bar: 3.4,
  },
  {
    id: 3,
    key: 'severe_wilt',
    labelKo: '심각 위조',
    description: 'Heavily collapsed limp stems/canopy, shriveled brown-edged crispy dehydrated leaves (CWSI 0.76-1.00)',
    litersOrchard: 3.6,
    litersGreenhouse: 1.45,
    bar: 4.2,
  },
] as const;

const FRUIT_CLASS_MAP: Record<
  string,
  {
    nameKo: string;
    classes: Array<{ id: number; key: string; labelKo: string; description: string }>;
  }
> = {
  tomato: {
    nameKo: '토마토',
    classes: [
      { id: 0, key: 'green', labelKo: '녹숙 (미숙)', description: 'Solid green mature/immature fruit, zero pink/red blush' },
      { id: 1, key: 'breaker_turning', labelKo: '변색기 (최색)', description: 'Blossom-end turning yellow/tannish-pink, 10-30% color change' },
      { id: 2, key: 'pink_light_red', labelKo: '도색기 (담적)', description: '30-85% pink to light-red surface coloration, optimal long-distance harvest' },
      { id: 3, key: 'red_ripe', labelKo: '완숙 (적색)', description: '>90% deep uniform red skin, peak Brix for immediate harvest' },
    ],
  },
  paprika: {
    nameKo: '파프리카',
    classes: [
      { id: 0, key: 'green', labelKo: '녹과 (미숙)', description: '100% solid glossy dark green bell pepper' },
      { id: 1, key: 'breaker_30', labelKo: '착색 30%', description: '10-40% red, yellow, or orange streaks appearing over green' },
      { id: 2, key: 'coloring_70', labelKo: '착색 70%', description: '50-80% red, yellow, or orange coloration, minor green near calyx' },
      { id: 3, key: 'full_color_ripe', labelKo: '완숙 (적·황·주)', description: '>85% full vibrant red, yellow, or orange bell pepper ready for harvest (all three colors are valid ripe targets)' },
    ],
  },
  apple: {
    nameKo: '사과',
    classes: [
      { id: 0, key: 'unripe', labelKo: '미숙', description: 'Solid green skin, immature firmness' },
      { id: 1, key: 'mid_ripe', labelKo: '반숙', description: 'Green-yellow with partial red/orange blush' },
      { id: 2, key: 'ripe', labelKo: '완숙', description: 'Rich deep red full mature coloration, smooth skin' },
      { id: 3, key: 'overripe', labelKo: '과숙', description: 'Dark dull red/brown, shriveled, bruised, or decaying' },
    ],
  },
  pear: {
    nameKo: '배 (신고)',
    classes: [
      { id: 0, key: 'unripe_green', labelKo: '청배 (미숙)', description: 'Greenish skin with immature pale lenticels' },
      { id: 1, key: 'color_turn', labelKo: '변색기', description: 'Yellow-green to light tan transitional Korean pear skin' },
      { id: 2, key: 'golden_ripe', labelKo: '완숙 (황갈)', description: 'Rich warm golden-brown russet Korean Shingo pear skin ready for harvest' },
      { id: 3, key: 'overripe', labelKo: '과숙', description: 'Dark brown, bruised, wrinkled, or decayed skin' },
    ],
  },
  citrus: {
    nameKo: '감귤·만감류',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹색)', description: 'Dark green peel' },
      { id: 1, key: 'color_transition', labelKo: '착색 시작', description: 'Yellow-green transitional peel' },
      { id: 2, key: 'early_ripe', labelKo: '조기 완숙', description: 'Pale orange peel' },
      { id: 3, key: 'fully_ripe', labelKo: '완숙', description: 'Vivid deep orange peel ready for harvest' },
    ],
  },
  grape: {
    nameKo: '포도·샤인머스캣',
    classes: [
      { id: 0, key: 'hard_green', labelKo: '미숙 (경핵기)', description: 'Small dull hard dark-green grape cluster' },
      { id: 1, key: 'veraison', labelKo: '변색기 (연화)', description: 'Semi-translucent softening green or uneven green/purple cluster' },
      { id: 2, key: 'sugar_ripe', labelKo: '완숙', description: 'Plump golden-emerald Shine Muscat or uniform deep purple-black Campbell cluster ready for harvest' },
      { id: 3, key: 'shatter_overripe', labelKo: '과숙 (탈립)', description: 'Browned amber berries, shriveled, cracked, or shattering cluster' },
    ],
  },
  peach: {
    nameKo: '복숭아',
    classes: [
      { id: 0, key: 'green_firm', labelKo: '미숙 (경과)', description: 'Hard green immature fuzzy peach' },
      { id: 1, key: 'blush_turn', labelKo: '착색 시작', description: 'Creamy white/yellow ground color with faint pink blush' },
      { id: 2, key: 'harvest_ripe', labelKo: '완숙', description: 'Full creamy-pink/rosy-red blush peach ready for harvest' },
      { id: 3, key: 'soft_overripe', labelKo: '과숙 (연화)', description: 'Dark bruised, brown spots, sunken or split peach' },
    ],
  },
  persimmon: {
    nameKo: '단감·감',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (청감)', description: 'Solid green hard persimmon' },
      { id: 1, key: 'yellow_turn', labelKo: '변색기 (황변)', description: 'Yellow-green to light yellow persimmon' },
      { id: 2, key: 'orange_ripe', labelKo: '단감 완숙', description: 'Uniform bright deep orange firm persimmon (RDA crisp harvest stage)' },
      { id: 3, key: 'soft_persimmon', labelKo: '홍시/과숙', description: 'Deep crimson-red translucent softened persimmon (hongsi) or bruised' },
    ],
  },
  strawberry: {
    nameKo: '딸기',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹색)', description: 'Small firm green berry' },
      { id: 1, key: 'white', labelKo: '백숙 (흰색)', description: 'Pale creamy white berry' },
      { id: 2, key: 'color_changed', labelKo: '착색기 (분홍)', description: 'Half pink / transitioning white-to-red berry' },
      { id: 3, key: 'red_ripe', labelKo: '완숙 (적색)', description: 'Glossy full deep red berry ready for harvest' },
    ],
  },
  mango: {
    nameKo: '제주 애플망고',
    classes: [
      { id: 0, key: 'unripe', labelKo: '미숙', description: 'Deep green firm skin' },
      { id: 1, key: 'partially_ripe', labelKo: '반숙', description: 'Yellow-green blush, partial coloring' },
      { id: 2, key: 'ripe', labelKo: '완숙', description: 'Vibrant golden-yellow / red blush ready for harvest' },
      { id: 3, key: 'rotten', labelKo: '과숙/부패', description: 'Dark bruised, soft, cracked, or rotten fruit' },
    ],
  },
  banana: {
    nameKo: '국산 바나나',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹색)', description: 'Firm dark green peel' },
      { id: 1, key: 'yellow', labelKo: '완숙 (노랑)', description: 'Clean bright yellow peel' },
      { id: 2, key: 'spotted', labelKo: '슈가스팟', description: 'Golden yellow peel with brown sugar spots' },
      { id: 3, key: 'overripe', labelKo: '과숙', description: 'Heavy dark brown bruising/freckling' },
    ],
  },
  chamoe: {
    nameKo: '참외',
    classes: [
      { id: 0, key: 'green_immature', labelKo: '미숙 (녹과)', description: 'Dark/pale green immature Korean melon without bright yellow' },
      { id: 1, key: 'stripe_turn', labelKo: '착색기', description: 'Yellow-green skin with faint pale white ribs forming' },
      { id: 2, key: 'golden_ripe', labelKo: '완숙 (황금)', description: 'Vivid golden yellow Korean chamoe with crisp white longitudinal furrows' },
      { id: 3, key: 'overripe_split', labelKo: '과숙/발효', description: 'Dull amber/brownish, cracked, or water-soaked skin' },
    ],
  },
  melon: {
    nameKo: '멜론',
    classes: [
      { id: 0, key: 'smooth_green', labelKo: '유과 (무네트)', description: 'Smooth green young melon before netting' },
      { id: 1, key: 'net_forming', labelKo: '네트 형성기', description: 'Sparse or uneven corky cracks forming on rind' },
      { id: 2, key: 'net_ripe', labelKo: '완숙 (네트 완성)', description: 'Dense uniform raised netting with subtle creamy-green ground color' },
      { id: 3, key: 'overripe_soft', labelKo: '과숙 (연화)', description: 'Yellowed rind, soft blossom end, or brown stem rot' },
    ],
  },
  watermelon: {
    nameKo: '수박',
    classes: [
      { id: 0, key: 'immature', labelKo: '미숙 (유과)', description: 'Small pale green fruit with fuzzy stem and blurred stripes' },
      { id: 1, key: 'growing', labelKo: '성숙 중', description: 'Expanding fruit with green tendril and glossy rind' },
      { id: 2, key: 'harvest_ready', labelKo: '완숙 (수확적기)', description: 'Bold dark contrasting stripes, waxy matte sheen, dried tendril near peduncle' },
      { id: 3, key: 'overripe', labelKo: '과숙 (열과)', description: 'Dull yellowed patches, splits, or soft hollow rind' },
    ],
  },
  plum: {
    nameKo: '자두',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (청과)', description: 'Solid firm green plum' },
      { id: 1, key: 'yellow_blush', labelKo: '변색기 (황적)', description: 'Yellow-green with 20-50% pink/red blush' },
      { id: 2, key: 'crimson_ripe', labelKo: '완숙 (홍적)', description: 'Vibrant crimson-red plum with waxy bloom ready for harvest' },
      { id: 3, key: 'overripe_soft', labelKo: '과숙 (연화)', description: 'Very dark purple-brown, bruised, or leaking plum' },
    ],
  },
  kiwi: {
    nameKo: '키위·참다래',
    classes: [
      { id: 0, key: 'immature_green', labelKo: '미숙', description: 'Small greenish-tan firm fuzzy kiwi' },
      { id: 1, key: 'early_mature', labelKo: '성숙 초기', description: 'Light olive-brown expanding kiwi' },
      { id: 2, key: 'harvest_mature', labelKo: '수확 적기', description: 'Full warm brown skin meeting physiological maturity for harvest' },
      { id: 3, key: 'overripe_soft', labelKo: '연화/과숙', description: 'Dark wrinkled, shriveled, or bruised skin' },
    ],
  },
  blueberry: {
    nameKo: '블루베리',
    classes: [
      { id: 0, key: 'green', labelKo: '녹과 (미숙)', description: 'Hard green berry' },
      { id: 1, key: 'pink_red', labelKo: '적변기 (분홍/적)', description: 'Pink, reddish, or reddish-purple transitioning berry' },
      { id: 2, key: 'blue_ripe', labelKo: '완숙 (청남)', description: 'Full deep indigo-blue berry with silvery waxy bloom up to stem scar' },
      { id: 3, key: 'overripe_wrinkled', labelKo: '과숙 (위조)', description: 'Shriveled, cracked, dull black-purple berry without bloom' },
    ],
  },
  maesil: {
    nameKo: '매실',
    classes: [
      { id: 0, key: 'immature_small', labelKo: '유과', description: 'Small dark immature fuzzy apricot/maesil before stone hardening' },
      { id: 1, key: 'green_maesil', labelKo: '청매실 (수확)', description: 'Plump fresh bright-green Korean maesil at optimal green harvest' },
      { id: 2, key: 'yellow_maesil', labelKo: '황매실 (수확)', description: 'Fragrant golden-yellow with faint rosy blush ripe maesil' },
      { id: 3, key: 'overripe_drop', labelKo: '과숙/낙과', description: 'Bruised brown soft or splitting overripe fruit' },
    ],
  },
  fig: {
    nameKo: '무화과',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹과)', description: 'Firm small upright green fig' },
      { id: 1, key: 'purple_turn', labelKo: '착색기', description: 'Light green-brown with reddish-purple streaks beginning' },
      { id: 2, key: 'ripe_purple', labelKo: '완숙 (적자)', description: 'Drooping plump deep reddish-purple fig ready for harvest' },
      { id: 3, key: 'split_overripe', labelKo: '열과/과숙', description: 'Widely split ostiole, bruised dark brown, or fermented fig' },
    ],
  },
  cherry: {
    nameKo: '국산 체리',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹과)', description: 'Small hard green cherry' },
      { id: 1, key: 'yellow_pink', labelKo: '변색기 (황적)', description: 'Yellow to light pink/orange-red cherry' },
      { id: 2, key: 'dark_red_ripe', labelKo: '완숙 (암적)', description: 'Glossy uniform deep mahogany/dark-red cherry ready for harvest' },
      { id: 3, key: 'cracked_overripe', labelKo: '열과/과숙', description: 'Rain-cracked, dark shriveled, or decaying cherry' },
    ],
  },
  yuja: {
    nameKo: '유자',
    classes: [
      { id: 0, key: 'green_yuja', labelKo: '청유자', description: 'Bumpy dark-green immature yuja' },
      { id: 1, key: 'lime_turn', labelKo: '착색기 (연녹)', description: 'Yellow-green transitioning peel' },
      { id: 2, key: 'yellow_ripe', labelKo: '황유자 (완숙)', description: 'Vibrant golden-yellow aromatic bumpy yuja peel ready for harvest' },
      { id: 3, key: 'overripe_puffy', labelKo: '과숙/동해', description: 'Puffy dull amber or frost-damaged brownish peel' },
    ],
  },
  jujube: {
    nameKo: '대추',
    classes: [
      { id: 0, key: 'green_white', labelKo: '녹숙 (백숙)', description: 'Solid green to pale greenish-white immature jujube' },
      { id: 1, key: 'fresh_blush', labelKo: '생대추 (반적)', description: 'Creamy-white with 20-50% crisp reddish-brown blush' },
      { id: 2, key: 'red_brown_ripe', labelKo: '적숙 (완숙)', description: 'Full glossy mahogany reddish-brown jujube ready for harvest' },
      { id: 3, key: 'wrinkled_overripe', labelKo: '열과/과숙', description: 'Heavily wrinkled, split, or dark dull fruit' },
    ],
  },
  apricot: {
    nameKo: '살구',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (청과)', description: 'Firm green apricot' },
      { id: 1, key: 'yellow_turn', labelKo: '황변기', description: 'Pale yellow-green transitional apricot' },
      { id: 2, key: 'orange_ripe', labelKo: '완숙 (등황)', description: 'Bright golden-orange apricot with light red blush ready for harvest' },
      { id: 3, key: 'overripe_soft', labelKo: '과숙 (연화)', description: 'Dark bruised, mushy, or split apricot' },
    ],
  },
  omija: {
    nameKo: '오미자',
    classes: [
      { id: 0, key: 'green', labelKo: '미숙 (녹과)', description: 'Hard green berry cluster' },
      { id: 1, key: 'pink_turn', labelKo: '착색기 (분홍)', description: 'Mixed pale pink and light orange-red cluster' },
      { id: 2, key: 'crimson_ripe', labelKo: '완숙 (심홍)', description: 'Translucent glossy deep crimson-red omija cluster ready for harvest' },
      { id: 3, key: 'overripe_dark', labelKo: '과숙 (암적)', description: 'Dark maroon shriveled or bruised cluster' },
    ],
  },
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'MISSING_API_KEY' || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 401,
      message: 'Gemini API 키가 설정되지 않았거나 유효하지 않습니다. AI Studio의 Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해주세요.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'API 요청 한도(할당량)에 도달했습니다. 잠시 후 다시 시도하거나 Settings > Secrets에서 결제 연동 키를 확인해주세요.',
    };
  }
  return {
    status: 500,
    message: `추론 요청 처리 중 오류가 발생했습니다: ${msg.slice(0, 200)}`,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: 'gemini-4-hydrogen' });
  });

  app.get('/api/export/colab-preview', (_req, res) => {
    try {
      const payload = buildColabPreviewPayload(__dirname);
      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `노트북 미리보기 생성 오류: ${msg}` });
    }
  });

  app.get('/api/export/colab-ipynb', (req, res) => {
    try {
      const includeImages = req.query.includeImages !== 'false';
      const notebookJson = buildColabNotebookJson(__dirname, includeImages);
      const filename = includeImages
        ? 'crazy_yolo_streamlit_colab_full.ipynb'
        : 'crazy_yolo_streamlit_colab_lite.ipynb';
      res.setHeader('Content-Type', 'application/x-ipynb+json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(notebookJson);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `Colab .ipynb 생성 오류: ${msg}` });
    }
  });

  app.get('/api/export/streamlit-py', (req, res) => {
    try {
      const file = req.query.file === 'data' ? 'data' : 'app';
      const content = file === 'data' ? getStreamlitDataPy() : getStreamlitAppPy();
      const filename = file === 'data' ? 'crazy_yolo_data.py' : 'app.py';
      res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `Python 파일 생성 오류: ${msg}` });
    }
  });

  app.get('/api/export/yolo26-preview', (req, res) => {
    try {
      const weightsRaw = typeof req.query.weights === 'string' ? req.query.weights.split(',') : undefined;
      const fruit = typeof req.query.fruit === 'string' ? req.query.fruit : 'tomato';
      const nmsFree = req.query.nmsFree !== 'false';
      const payload = buildYolo26PreviewPayload(__dirname, {
        weights: weightsRaw,
        fruit,
        nmsFree,
      });
      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `YOLO26 노트북 미리보기 생성 오류: ${msg}` });
    }
  });

  app.get('/api/export/yolo26-colab-ipynb', (req, res) => {
    try {
      const weightsRaw = typeof req.query.weights === 'string' ? req.query.weights.split(',') : undefined;
      const fruit = typeof req.query.fruit === 'string' ? req.query.fruit : 'tomato';
      const nmsFree = req.query.nmsFree !== 'false';
      const includeImages = req.query.includeImages !== 'false';
      const notebookJson = buildYolo26ColabNotebookJson(__dirname, {
        weights: weightsRaw,
        fruit,
        nmsFree,
        includeImages,
      });
      const filename = includeImages
        ? 'crazy_yolo26_nsm_colab.ipynb'
        : 'crazy_yolo26_nsm_colab_lite.ipynb';
      res.setHeader('Content-Type', 'application/x-ipynb+json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(notebookJson);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `YOLO26 Colab .ipynb 생성 오류: ${msg}` });
    }
  });

  app.post('/api/analyze-fruit', async (req, res) => {
    const startMs = Date.now();
    try {
      const {
        imageBase64,
        mimeType,
        fruitCategory = 'apple',
        presetKey,
        confThreshold = 0.45,
        modelWeight = 'yolo26s.pt',
        nmsFree = true,
      } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        fruitCategory?: string;
        presetKey?: string;
        confThreshold?: number;
        modelWeight?: string;
        nmsFree?: boolean;
      };

      const allowedWeights = ['yolo26n.pt', 'yolo26s.pt', 'yolo26m.pt'];
      const resolvedWeight = allowedWeights.includes(String(modelWeight))
        ? String(modelWeight)
        : 'yolo26s.pt';
      const resolvedNmsFree = Boolean(nmsFree);

      const schema = FRUIT_CLASS_MAP[fruitCategory] ?? FRUIT_CLASS_MAP.tomato;
      let base64Data = '';
      let resolvedMime = 'image/jpeg';

      if (presetKey && PRESET_IMAGES[presetKey]) {
        const filename = PRESET_IMAGES[presetKey];
        const devPath = path.resolve(__dirname, 'src/assets/images', filename);
        const prodPath = path.resolve(__dirname, 'dist/src/assets/images', filename);
        const targetPath = fs.existsSync(devPath) ? devPath : prodPath;
        if (!fs.existsSync(targetPath)) {
          res.status(404).json({ error: '샘플 스마트팜·과수원 이미지를 찾을 수 없습니다.' });
          return;
        }
        base64Data = fs.readFileSync(targetPath).toString('base64');
        resolvedMime = 'image/jpeg';
      } else if (typeof imageBase64 === 'string' && imageBase64.length > 32) {
        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (mimeType && allowedMimes.includes(mimeType)) {
          resolvedMime = mimeType;
        }
        base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      } else if (presetKey && FRUIT_CLASS_MAP[presetKey]) {
        res.status(400).json({
          error: `${FRUIT_CLASS_MAP[presetKey].nameKo} 작물은 기본 내장 사진이 없는 확장 스키마입니다. 현장 사진을 업로드해 추론을 실행해주세요.`,
        });
        return;
      } else {
        res.status(400).json({ error: '분석할 이미지 또는 유효한 샘플 키가 필요합니다.' });
        return;
      }

      const ai = getGeminiClient();
      const classDesc = schema.classes
        .map((c) => `- classId ${c.id}: "${c.key}" (${c.labelKo}) — ${c.description}`)
        .join('\n');

      const prompt = [
        `You are the CRAZY YOLO Korean Smart-Farm & Orchard ripeness perception head analyzing an agricultural/greenhouse inspection image.`,
        `Requested deployment weight profile: ${resolvedWeight} (${resolvedNmsFree ? 'End-to-End NMS-Free, nms=False' : 'Standard NMS, nms=True'}).`,
        `Target crop category: ${schema.nameKo} (${fruitCategory}).`,
        `Valid ripeness classes (Korean RDA 4-stage standard):\n${classDesc}`,
        `Detect every clearly visible individual fruit/vegetable (for banana sorting tables, grape clusters, or omija clusters, detect each distinct bunch/cluster as one object; for paprika, treat vivid red, yellow, and orange fully colored peppers all as classId 3 full_color_ripe).`,
        `For each object return tight normalized bounding box coordinates [ymin, xmin, ymax, xmax] scaled strictly from 0 to 1000 (integers).`,
        `Estimate confidence (0.0 to 1.0), continuous ripenessScore (0.00 = completely immature green, 0.35 = early transition, 0.78 = optimal peak ripe, 0.96+ = overripe/rotten), occlusionPct (0 to 100 integer estimating leaf/branch/fruit overlap), concise Korean harvestAction (e.g. "즉시 수확", "3~5일 후 재탐지", "생육 관찰", "폐기/선별 격리"), and brief Korean notes.`,
        `Only include detections with realistic confidence >= ${Math.max(0.2, Math.min(0.95, Number(confThreshold) || 0.45))}.`,
        `Also provide an executive Korean summary (1-2 sentences) and a concrete recommendedDroneAction in Korean for a Korean smart-farm robot (greenhouse rail cart / PX4 drone / harvest UGV).`,
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: resolvedMime, data: base64Data } },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    classId: { type: Type.INTEGER },
                    label: { type: Type.STRING },
                    labelKo: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    ripenessScore: { type: Type.NUMBER },
                    occlusionPct: { type: Type.INTEGER },
                    box_2d: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                      description: '[ymin, xmin, ymax, xmax] normalized 0-1000',
                    },
                    harvestAction: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'classId',
                    'label',
                    'labelKo',
                    'confidence',
                    'ripenessScore',
                    'occlusionPct',
                    'box_2d',
                    'harvestAction',
                  ],
                },
              },
              summary: { type: Type.STRING },
              recommendedDroneAction: { type: Type.STRING },
            },
            required: ['detections', 'summary', 'recommendedDroneAction'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        detections?: Array<{
          classId: number;
          label: string;
          labelKo: string;
          confidence: number;
          ripenessScore: number;
          occlusionPct: number;
          box_2d: number[];
          harvestAction: string;
          notes?: string;
        }>;
        summary?: string;
        recommendedDroneAction?: string;
      };

      const sanitized = (parsed.detections ?? [])
        .filter((d) => Array.isArray(d.box_2d) && d.box_2d.length === 4)
        .map((d, idx) => {
          const matchedClass =
            schema.classes.find((c) => c.key === d.label || c.id === d.classId) ??
            schema.classes[Math.max(0, Math.min(3, d.classId || 0))];
          const [y1, x1, y2, x2] = d.box_2d.map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))));
          const ymin = Math.min(y1, y2);
          const ymax = Math.max(ymin + 12, Math.max(y1, y2));
          const xmin = Math.min(x1, x2);
          const xmax = Math.max(xmin + 12, Math.max(x1, x2));
          return {
            id: `live-${idx + 1}`,
            trackId: idx + 101,
            classId: matchedClass.id,
            stageIndex: matchedClass.id as 0 | 1 | 2 | 3,
            label: matchedClass.key,
            labelKo: matchedClass.labelKo,
            confidence: Math.max(0.1, Math.min(0.99, Number(d.confidence) || 0.8)),
            ripenessScore: Math.max(0, Math.min(1, Number(d.ripenessScore) || 0.5)),
            occlusionPct: Math.max(0, Math.min(95, Math.round(Number(d.occlusionPct) || 0))),
            box_2d: [ymin, xmin, Math.min(1000, ymax), Math.min(1000, xmax)] as [number, number, number, number],
            harvestAction: d.harvestAction || '상태 확인',
            notes: d.notes || '',
          };
        });

      res.json({
        detections: sanitized,
        summary: parsed.summary || `총 ${sanitized.length}개의 과일 객체를 탐지했습니다.`,
        recommendedDroneAction: parsed.recommendedDroneAction || '완숙 밀집 지점을 우선 수확 경로에 등록하세요.',
        latencyMs: Date.now() - startMs,
        source: 'live-gemini-vision',
        modelWeight: resolvedWeight,
        nmsFree: resolvedNmsFree,
      });
    } catch (err) {
      const { status, message } = resolveApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/analyze-wilting', async (req, res) => {
    const startMs = Date.now();
    try {
      const {
        imageBase64,
        mimeType,
        presetKey = 'apple_tree',
        confThreshold = 0.45,
        modelWeight = 'yolo26s.pt',
        nmsFree = true,
      } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        presetKey?: string;
        confThreshold?: number;
        modelWeight?: string;
        nmsFree?: boolean;
      };

      const allowedWeights = ['yolo26n.pt', 'yolo26s.pt', 'yolo26m.pt'];
      const resolvedWeight = allowedWeights.includes(String(modelWeight))
        ? String(modelWeight)
        : 'yolo26s.pt';
      const resolvedNmsFree = Boolean(nmsFree);
      const scenario = WILTING_PRESET_IMAGES[presetKey] ?? WILTING_PRESET_IMAGES.apple_tree;

      let base64Data = '';
      let resolvedMime = 'image/jpeg';

      if (typeof imageBase64 === 'string' && imageBase64.length > 32) {
        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (mimeType && allowedMimes.includes(mimeType)) {
          resolvedMime = mimeType;
        }
        base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      } else if (WILTING_PRESET_IMAGES[presetKey]) {
        const devPath = path.resolve(__dirname, 'src/assets/images', scenario.filename);
        const prodPath = path.resolve(__dirname, 'dist/src/assets/images', scenario.filename);
        const targetPath = fs.existsSync(devPath) ? devPath : prodPath;
        if (!fs.existsSync(targetPath)) {
          res.status(404).json({ error: '시듦 점검 샘플 이미지를 찾을 수 없습니다.' });
          return;
        }
        base64Data = fs.readFileSync(targetPath).toString('base64');
        resolvedMime = 'image/jpeg';
      } else {
        res.status(400).json({ error: '유효한 시나리오 키 또는 분석할 이미지가 필요합니다.' });
        return;
      }

      const ai = getGeminiClient();
      const classDesc = WILTING_CLASSES.map(
        (c) => `- classId ${c.id}: "${c.key}" (${c.labelKo}) — ${c.description}`
      ).join('\n');

      const prompt = [
        `You are the CRAZY-HYDRO YOLO26 agricultural water-stress & wilting detection head analyzing a fruit tree or smart-farm vegetable inspection photograph.`,
        `Deployment profile: ${resolvedWeight} (${resolvedNmsFree ? 'End-to-End NMS-Free, nms=False' : 'Standard NMS'}).`,
        `Target scenario: ${scenario.nameKo} (${scenario.env === 'smart_greenhouse' ? 'hydroponic greenhouse bed' : 'open orchard canopy'}).`,
        `Valid 4-stage CWSI / RDA water-stress classes:\n${classDesc}`,
        `Detect every distinct tree canopy, plant, or plant row section visible in the foreground.`,
        `For each detected tree/plant return tight normalized bounding box [ymin, xmin, ymax, xmax] scaled strictly 0..1000 (integers).`,
        `Estimate confidence (0.0..1.0), continuous wiltingScore (CWSI 0.00 = completely hydrated turgid, 0.38 = mild curl, 0.68 = moderate droop/yellowing, 0.92 = severe brown dehydration), leafDroopDeg (0..82 integer degrees), canopyTempDeltaC (estimated canopy minus air temperature delta -0.5..6.8 C), concise Korean sprayAction (e.g. "분사 생략", "예방 미스트 0.8L", "정밀 관수 2.0L", "긴급 집중 3.6L"), and brief Korean visual notes.`,
        `Only include detections with confidence >= ${Math.max(0.2, Math.min(0.95, Number(confThreshold) || 0.45))}.`,
        `Also return an executive Korean summary (1-2 sentences) and a concrete recommendedSprayAction in Korean specifying priority order for the water-spraying drone (${scenario.env === 'smart_greenhouse' ? 'CRAZY-MIST G6 4.5L' : 'CRAZY-HYDRO X16 16L'}).`,
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: resolvedMime, data: base64Data } },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    classId: { type: Type.INTEGER },
                    label: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    wiltingScore: { type: Type.NUMBER },
                    leafDroopDeg: { type: Type.INTEGER },
                    canopyTempDeltaC: { type: Type.NUMBER },
                    box_2d: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                    sprayAction: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'classId',
                    'label',
                    'confidence',
                    'wiltingScore',
                    'leafDroopDeg',
                    'canopyTempDeltaC',
                    'box_2d',
                    'sprayAction',
                  ],
                },
              },
              summary: { type: Type.STRING },
              recommendedSprayAction: { type: Type.STRING },
            },
            required: ['detections', 'summary', 'recommendedSprayAction'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        detections?: Array<{
          classId: number;
          label: string;
          confidence: number;
          wiltingScore: number;
          leafDroopDeg: number;
          canopyTempDeltaC: number;
          box_2d: number[];
          sprayAction: string;
          notes?: string;
        }>;
        summary?: string;
        recommendedSprayAction?: string;
      };

      const sanitized = (parsed.detections ?? [])
        .filter((d) => Array.isArray(d.box_2d) && d.box_2d.length === 4)
        .map((d, idx) => {
          const matched =
            WILTING_CLASSES.find((c) => c.key === d.label || c.id === d.classId) ??
            WILTING_CLASSES[Math.max(0, Math.min(3, d.classId || 0))];
          const [y1, x1, y2, x2] = d.box_2d.map((v) =>
            Math.max(0, Math.min(1000, Math.round(Number(v) || 0)))
          );
          const ymin = Math.min(y1, y2);
          const ymax = Math.max(ymin + 16, Math.max(y1, y2));
          const xmin = Math.min(x1, x2);
          const xmax = Math.max(xmin + 16, Math.max(x1, x2));
          const recLiters =
            scenario.env === 'smart_greenhouse' ? matched.litersGreenhouse : matched.litersOrchard;
          return {
            id: `wlive-${idx + 1}`,
            trackId: idx + 501,
            classId: matched.id,
            stageIndex: matched.id as 0 | 1 | 2 | 3,
            label: matched.key,
            labelKo: matched.labelKo,
            confidence: Math.max(0.1, Math.min(0.99, Number(d.confidence) || 0.85)),
            wiltingScore: Number(Math.max(0, Math.min(1, Number(d.wiltingScore) || 0.4)).toFixed(2)),
            leafDroopDeg: Math.max(0, Math.min(85, Math.round(Number(d.leafDroopDeg) || 15))),
            canopyTempDeltaC: Number(
              Math.max(-1, Math.min(7.5, Number(d.canopyTempDeltaC) || 1.5)).toFixed(1)
            ),
            recommendedSprayLiters: recLiters,
            nozzlePressureBar: matched.bar,
            box_2d: [ymin, xmin, Math.min(1000, ymax), Math.min(1000, xmax)] as [
              number,
              number,
              number,
              number,
            ],
            sprayAction:
              d.sprayAction ||
              (recLiters > 0 ? `정밀 분사 ${recLiters.toFixed(1)}L` : '분사 생략'),
            notes: d.notes || '',
          };
        });

      res.json({
        detections: sanitized,
        summary: parsed.summary || `총 ${sanitized.length}개 작물/수관의 수분스트레스를 판정했습니다.`,
        recommendedSprayAction:
          parsed.recommendedSprayAction ||
          '심각·중등도 시듦 개체를 우선순위로 물 분사 드론을 출격시키세요.',
        latencyMs: Date.now() - startMs,
        source: 'live-gemini-vision',
        modelWeight: resolvedWeight,
        nmsFree: resolvedNmsFree,
      });
    } catch (err) {
      const { status, message } = resolveApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/agent/command', async (req, res) => {
    const startMs = Date.now();
    try {
      const { command, orchardState } = req.body as {
        command?: string;
        orchardState?: unknown;
      };

      if (!command || typeof command !== 'string' || !command.trim()) {
        res.status(400).json({ error: '에이전트 명령을 입력해주세요.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = `You are the CRAZY AI Framework Multi-Agent Orchard Orchestrator connecting:
1. Perception Agent (CRAZY YOLO + ByteTrack ripeness sensor stream)
2. Mapping Agent (ENU/WGS84 ripeness heatmap & zone aggregation)
3. Mission Agent (PX4 Offboard multi-drone swarm planner & ground UGV harvest robot dispatch)

Respond concisely in clear, practical Korean engineering prose (2-4 sentences). Use exact numbers from the provided orchardState JSON—never invent fake zone ratios.
Return executable UI tool actions ONLY when the user's command implies querying/focusing a zone, changing swarm size, switching mission mode, adjusting flight altitude, starting/pausing flight, toggling heatmap, or dispatching the ground harvest robot (UGV).

Available action types:
- SELECT_ZONE: value is zone ID ("A", "B", "C", "D", "E", or "F")
- HIGHLIGHT_PRIORITY_ZONES: value is minimum ripe ratio percent string (e.g. "50")
- SET_DRONE_COUNT: value is "1", "2", "3", or "4"
- SET_MISSION_MODE: value is "coverage" (전체 정밀 스캔) or "priority" (완숙 우선 수확 경로) or "spot" (집중 호버링 점검)
- SET_ALTITUDE: value is altitude in meters ("3" to "12")
- DISPATCH_UGV: value is target zone ID ("A".."F") to send the ground harvest robot
- START_SIMULATION: value is "true"
- PAUSE_SIMULATION: value is "true"
- TOGGLE_HEATMAP: value is "true" or "false"`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `현재 과수원 실시간 상태 JSON:\n${JSON.stringify(orchardState)}\n\n사용자 명령: ${command.trim().slice(0, 600)}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING, description: 'Concise Korean response with exact metrics' },
              agentTrace: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    agent: { type: Type.STRING, description: 'Perception Agent | Mapping Agent | Mission Agent' },
                    tool: { type: Type.STRING, description: 'Invoked tool function name' },
                    detail: { type: Type.STRING, description: 'Short Korean summary of parameters/output' },
                  },
                  required: ['agent', 'tool', 'detail'],
                },
              },
              actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['type', 'value'],
                },
              },
            },
            required: ['reply', 'agentTrace', 'actions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply?: string;
        agentTrace?: Array<{ agent: string; tool: string; detail: string }>;
        actions?: Array<{ type: string; value: string }>;
      };

      res.json({
        reply: parsed.reply || '요청을 분석하여 미션 상태를 업데이트했습니다.',
        agentTrace: parsed.agentTrace ?? [],
        actions: parsed.actions ?? [],
        latencyMs: Date.now() - startMs,
      });
    } catch (err) {
      const { status, message } = resolveApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CRAZY YOLO Orchard Drone Console listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
