import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  EyeOff,
  Loader2,
  ScanSearch,
  Upload,
} from 'lucide-react';
import {
  CROP_GROUP_META,
  CROP_GROUP_ORDER,
  FRUIT_CATEGORY_LIST,
  FRUIT_PRESETS,
  formatDetectionsToYoloTxt,
  getCropsByGroup,
} from '../data/fruitSchemas';
import { MODEL_VARIANTS } from '../data/tensorrtBenchmarks';
import { downloadTextFile } from '../utils/exportBundle';
import type {
  CropGroupKey,
  FruitCategoryKey,
  FruitDetection,
  Yolo26WeightKey,
} from '../types/crazyYolo';

const YOLO26_WEIGHT_KEYS: Yolo26WeightKey[] = ['yolo26n', 'yolo26s', 'yolo26m'];

interface VisionInspectorViewProps {
  activeFruit: FruitCategoryKey;
  onChangeFruit: (key: FruitCategoryKey) => void;
  onNotify: (msg: string) => void;
  onOpenColabExport?: () => void;
}

type InferenceSource = 'baseline' | 'live';

function computeIoU(a: [number, number, number, number], b: [number, number, number, number]): number {
  const [ay1, ax1, ay2, ax2] = a;
  const [by1, bx1, by2, bx2] = b;
  const iw = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const ih = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  const inter = iw * ih;
  const areaA = Math.max(1, (ax2 - ax1) * (ay2 - ay1));
  const areaB = Math.max(1, (bx2 - bx1) * (by2 - by1));
  return inter / (areaA + areaB - inter);
}

function applyNms(detections: FruitDetection[], iouThreshold: number): FruitDetection[] {
  const sorted = [...detections].sort((a, b) => b.confidence - a.confidence);
  const kept: FruitDetection[] = [];
  for (const cand of sorted) {
    const overlaps = kept.some((k) => computeIoU(k.box_2d, cand.box_2d) > iouThreshold);
    if (!overlaps) kept.push(cand);
  }
  return kept;
}

export const VisionInspectorView: React.FC<VisionInspectorViewProps> = ({
  activeFruit,
  onChangeFruit,
  onNotify,
  onOpenColabExport,
}) => {
  const preset = FRUIT_PRESETS[activeFruit];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cropGroupFilter, setCropGroupFilter] = useState<'all' | CropGroupKey>('all');
  const [yoloWeight, setYoloWeight] = useState<Yolo26WeightKey>('yolo26s');
  const [nmsFree, setNmsFree] = useState<boolean>(true);
  const [downloadingColab, setDownloadingColab] = useState<boolean>(false);

  const visibleCropKeys = useMemo(
    () => getCropsByGroup(cropGroupFilter),
    [cropGroupFilter]
  );

  const [uploadedImage, setUploadedImage] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [liveDetections, setLiveDetections] = useState<FruitDetection[] | null>(null);
  const [liveSummary, setLiveSummary] = useState<string | null>(null);
  const [liveAction, setLiveAction] = useState<string | null>(null);
  const [liveLatencyMs, setLiveLatencyMs] = useState<number | null>(null);
  const [liveWeightUsed, setLiveWeightUsed] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<InferenceSource>('baseline');

  const [confThreshold, setConfThreshold] = useState<number>(0.45);
  const [iouThreshold, setIouThreshold] = useState<number>(0.6);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showRipenessScore, setShowRipenessScore] = useState<boolean>(true);
  const [selectedStageFilter, setSelectedStageFilter] = useState<number | 'all'>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [imgError, setImgError] = useState<boolean>(false);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showYoloTxt, setShowYoloTxt] = useState<boolean>(false);

  const activeWeightSpec = MODEL_VARIANTS[yoloWeight];
  const activeWeightFile = activeWeightSpec.weightFile ?? `${yoloWeight}.pt`;

  const handleDownloadYolo26Colab = async () => {
    if (downloadingColab) return;
    setDownloadingColab(true);
    try {
      const qs = new URLSearchParams({
        weights: 'yolo26n,yolo26s,yolo26m',
        fruit: activeFruit,
        nmsFree: String(nmsFree),
        includeImages: 'true',
      });
      const res = await fetch(`/api/export/yolo26-colab-ipynb?${qs.toString()}`);
      if (!res.ok) throw new Error('YOLO26 Colab .ipynb 생성에 실패했습니다.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'crazy_yolo26_nsm_colab.ipynb';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('crazy_yolo26_nsm_colab.ipynb 다운로드를 시작했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '노트북 다운로드 오류');
    } finally {
      setDownloadingColab(false);
    }
  };

  const handleSelectFruit = (key: FruitCategoryKey) => {
    onChangeFruit(key);
    setUploadedImage(null);
    setLiveDetections(null);
    setLiveSummary(null);
    setLiveAction(null);
    setLiveLatencyMs(null);
    setSourceMode('baseline');
    setSelectedStageFilter('all');
    setErrorMsg(null);
    setImgError(false);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('JPG, PNG, WEBP 형식의 이미지만 업로드할 수 있습니다.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('이미지 크기는 12MB 이하로 선택해주세요.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setUploadedImage({ dataUrl, mimeType: file.type, name: file.name });
      setLiveDetections([]);
      setLiveSummary(null);
      setLiveAction(null);
      setSourceMode('live');
      setErrorMsg(null);
      setImgError(false);
      // Automatically run live vision analysis on newly uploaded photo
      void runLiveInference({ dataUrl, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const runLiveInference = async (customUpload?: { dataUrl: string; mimeType: string }) => {
    const targetUpload = customUpload ?? uploadedImage;
    if (!targetUpload && !preset.hasSamplePhoto) {
      onNotify(`${preset.nameKo} 작물은 현장 사진을 업로드하면 즉시 AI 추론이 실행됩니다.`);
      fileInputRef.current?.click();
      return;
    }
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      let resolvedUpload = targetUpload
        ? { dataUrl: targetUpload.dataUrl, mimeType: targetUpload.mimeType }
        : null;

      if (!resolvedUpload && preset.imageUrl.endsWith('.svg')) {
        try {
          resolvedUpload = await new Promise<{ dataUrl: string; mimeType: string }>((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = 960;
              canvas.height = 720;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                reject(new Error('Canvas context unavailable'));
                return;
              }
              ctx.fillStyle = '#F4F7F3';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), mimeType: 'image/jpeg' });
            };
            img.onerror = () => reject(new Error('SVG 샘플 변환에 실패했습니다.'));
            img.src = preset.imageUrl;
          });
        } catch {
          setIsAnalyzing(false);
          onNotify(`${preset.nameKo} 도감 샘플 변환에 실패했습니다. 현장 사진을 업로드해주세요.`);
          fileInputRef.current?.click();
          return;
        }
      }

      const body = resolvedUpload
        ? {
            imageBase64: resolvedUpload.dataUrl,
            mimeType: resolvedUpload.mimeType,
            fruitCategory: activeFruit,
            confThreshold,
            modelWeight: activeWeightFile,
            nmsFree,
          }
        : {
            presetKey: activeFruit,
            fruitCategory: activeFruit,
            confThreshold,
            modelWeight: activeWeightFile,
            nmsFree,
          };

      const res = await fetch('/api/analyze-fruit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '비전 추론 요청이 실패했습니다.');
      }

      setLiveDetections(data.detections ?? []);
      setLiveSummary(data.summary ?? '');
      setLiveAction(data.recommendedDroneAction ?? '');
      setLiveLatencyMs(data.latencyMs ?? null);
      setLiveWeightUsed(data.modelWeight ?? activeWeightFile);
      setSourceMode('live');
      onNotify(
        `실시간 성숙도 추론 완료 (${data.modelWeight ?? activeWeightFile}): ${(data.detections ?? []).length}개 객체 탐지`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '추론 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const rawDetections = useMemo(() => {
    if (sourceMode === 'live' && liveDetections !== null) {
      return liveDetections;
    }
    return uploadedImage ? [] : preset.baselineDetections;
  }, [sourceMode, liveDetections, uploadedImage, preset.baselineDetections]);

  const filteredDetections = useMemo(() => {
    const byConf = rawDetections.filter((d) => d.confidence >= confThreshold);
    const processed = nmsFree ? byConf : applyNms(byConf, iouThreshold);
    if (selectedStageFilter === 'all') return processed;
    return processed.filter((d) => d.stageIndex === selectedStageFilter);
  }, [rawDetections, confThreshold, iouThreshold, nmsFree, selectedStageFilter]);

  const stageCounts = useMemo(() => {
    const counts = [0, 0, 0, 0];
    const byConf = rawDetections.filter((d) => d.confidence >= confThreshold);
    const base = nmsFree ? byConf : applyNms(byConf, iouThreshold);
    base.forEach((d) => {
      const idx = Math.max(0, Math.min(3, d.stageIndex));
      counts[idx] += 1;
    });
    return counts;
  }, [rawDetections, confThreshold, iouThreshold, nmsFree]);

  const totalAfterConf = stageCounts[0] + stageCounts[1] + stageCounts[2] + stageCounts[3];
  const avgRipenessScore =
    filteredDetections.length > 0
      ? filteredDetections.reduce((acc, d) => acc + d.ripenessScore, 0) / filteredDetections.length
      : 0;
  const harvestReadyCount = preset.stages.reduce(
    (acc, s, i) => (s.isHarvestTarget ? acc + stageCounts[i] : acc),
    0
  );

  const yoloTxt = useMemo(
    () => formatDetectionsToYoloTxt(filteredDetections),
    [filteredDetections]
  );

  const activeImageUrl = uploadedImage ? uploadedImage.dataUrl : preset.imageUrl;
  const activeSummary = sourceMode === 'live' && liveSummary ? liveSummary : preset.baselineSummary;
  const activeDroneAction =
    sourceMode === 'live' && liveAction ? liveAction : preset.baselineAction;

  const handleCopyYolo = async () => {
    await navigator.clipboard.writeText(yoloTxt);
    onNotify('YOLO 포맷 라벨(.txt)을 클립보드에 복사했습니다.');
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            대한민국 스마트팜·과수 24종 (96클래스) · {preset.smartFarm.cultivationLabelKo} · {preset.paperRef}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            CRAZY YOLO 과일·과채 성숙도 실시간 탐지
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            이미지 업로드
          </button>
          <button
            type="button"
            disabled={downloadingColab}
            onClick={() => void handleDownloadYolo26Colab()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {downloadingColab ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            YOLO26 Colab (.ipynb)
          </button>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => void runLiveInference()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ScanSearch className="w-3.5 h-3.5" />
            )}
            {isAnalyzing
              ? '실시간 추론 중...'
              : !uploadedImage && !preset.hasSamplePhoto
                ? '사진 업로드 후 AI 추론'
                : '실시간 AI 추론 실행'}
          </button>
        </div>
      </div>

      {/* 24-Crop Group Filter & Segmented Selector */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setCropGroupFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                cropGroupFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              전체 ({FRUIT_CATEGORY_LIST.length})
            </button>
            {CROP_GROUP_ORDER.map((gKey) => {
              const count = getCropsByGroup(gKey).length;
              const active = cropGroupFilter === gKey;
              return (
                <button
                  key={gKey}
                  type="button"
                  onClick={() => {
                    setCropGroupFilter(gKey);
                    const items = getCropsByGroup(gKey);
                    if (!items.includes(activeFruit) && items.length > 0) {
                      handleSelectFruit(items[0]);
                    }
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {CROP_GROUP_META[gKey].labelKo} ({count})
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums">
            mAP50 {preset.benchmarkMap50.toFixed(1)}% · {preset.recommendedModel} ·{' '}
            {preset.imageUrl.endsWith('.svg')
              ? '식물 도감 샘플 · 업로드 가능'
              : '실물 샘플 포함'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {visibleCropKeys.map((key) => {
            const item = FRUIT_PRESETS[key];
            const active = key === activeFruit;
            const isBotanical = item.imageUrl.endsWith('.svg');
            return (
              <button
                key={key}
                type="button"
                title={
                  isBotanical
                    ? `${item.nameKo} · 식물 도감 4단계 샘플 + 탐지 박스`
                    : `${item.nameKo} · 실물 사진 샘플 + 탐지 박스`
                }
                onClick={() => handleSelectFruit(key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : isBotanical
                      ? 'bg-white border-dashed border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {item.nameKo}
              </button>
            );
          })}
        </div>
      </div>

      {/* YOLO26 n / s / m Weight & NMS-Free Selector Strip */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              YOLO26 가중치
            </span>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {YOLO26_WEIGHT_KEYS.map((key) => {
                const spec = MODEL_VARIANTS[key];
                const active = key === yoloWeight;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setYoloWeight(key)}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {spec.weightFile} · {spec.paramsM.toFixed(1)}M
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setNmsFree((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                nmsFree
                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              NMS-Free (e2e) {nmsFree ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-600">
            {activeWeightSpec.gflops.toFixed(1)}B FLOPs · COCO {activeWeightSpec.cocoMap5095} · T4 TRT{' '}
            {activeWeightSpec.t4TrtMs?.toFixed(1)} ms · CPU ONNX {activeWeightSpec.cpuOnnxMs?.toFixed(1)} ms
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            브라우저 미리보기는 선택된 {activeWeightFile} ({nmsFree ? 'nms=False' : 'nms=True'}) 프로필로 서버 Gemini Vision을 호출하며, 실제 PyTorch/CUDA <span className="font-mono text-slate-700">ultralytics.YOLO(&quot;{activeWeightFile}&quot;)</span> 가중치 추론은 다운로드한 Google Colab (.ipynb)에서 실행됩니다.
          </span>
          {onOpenColabExport && (
            <button
              type="button"
              onClick={onOpenColabExport}
              className="text-teal-700 font-medium hover:underline whitespace-nowrap shrink-0"
            >
              전체 Colab 옵션 열기
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">추론 오류</div>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Main Split: Annotated Image Canvas (7 cols) + Results & YOLO Export (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Annotated Vision Viewport */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 truncate">
              <strong className="text-slate-900">
                {uploadedImage
                  ? uploadedImage.name
                  : preset.hasSamplePhoto
                    ? preset.imageUrl.endsWith('.svg')
                      ? `${preset.nameKo} 식물 도감 4단계 샘플`
                      : `${preset.nameKo} 스마트팜·드론 샘플 프레임`
                    : `${preset.nameKo} RDA 4단계 착색 판정 스키마`}
              </strong>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="font-mono text-slate-700">
                {sourceMode === 'live' && liveWeightUsed ? liveWeightUsed : activeWeightFile} ·{' '}
                {nmsFree ? 'NMS-Free' : `NMS ${iouThreshold.toFixed(2)}`}
              </span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span>
                {sourceMode === 'live'
                  ? `실시간 AI 추론${liveLatencyMs ? ` (${liveLatencyMs} ms)` : ''}`
                  : preset.hasSamplePhoto
                    ? '사전 검수 라벨 (Baseline)'
                    : '사진 업로드 대기'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!uploadedImage && liveDetections !== null && (
                <button
                  type="button"
                  onClick={() =>
                    setSourceMode((m) => (m === 'live' ? 'baseline' : 'live'))
                  }
                  className="px-2.5 py-1 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {sourceMode === 'live' ? 'Baseline 보기' : '실시간 결과 보기'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                라벨
              </button>
              <button
                type="button"
                onClick={() => setShowRipenessScore((v) => !v)}
                className={`px-2.5 py-1 border rounded whitespace-nowrap shrink-0 ${
                  showRipenessScore
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                숙도점수
              </button>
            </div>
          </div>

          {/* 4:3 Image + Normalized SVG Bounding Box Layer */}
          <div className="relative w-full aspect-[4/3] bg-slate-100 select-none overflow-hidden">
            {!uploadedImage && !preset.hasSamplePhoto ? (
              <div className="w-full h-full bg-white p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="text-xs font-mono text-slate-500">
                    {preset.nameEn} · {preset.smartFarm.cultivationLabelKo} · {preset.smartFarm.regionsKo}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    {preset.nameKo} 농촌진흥청(RDA) 4단계 성숙도 착색 스펙트럼
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {preset.smartFarm.rdaStandardKo} · 목표 당도{' '}
                    <span className="font-mono text-slate-900">{preset.smartFarm.targetBrix}</span> · 수확기{' '}
                    <span className="text-slate-800">{preset.smartFarm.harvestSeasonKo}</span>
                  </p>
                </div>

                {/* 4-Band Precision Color Spectrum Bar */}
                <div className="space-y-3 my-4">
                  <div className="h-4 w-full grid grid-cols-4 overflow-hidden rounded-xs">
                    {preset.stages.map((st) => (
                      <div
                        key={st.key}
                        style={{ backgroundColor: st.color }}
                        title={`${st.labelKo} (${st.key})`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {preset.stages.map((st) => (
                      <div key={st.key} className="space-y-1 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: st.color }}
                          />
                          <span className="font-semibold text-slate-900 truncate">
                            {st.id}. {st.shortKo}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 truncate">
                          {preset.key}_{st.key}
                        </div>
                        {st.hueGuide && (
                          <div className="text-[11px] font-mono text-slate-600">{st.hueGuide}</div>
                        )}
                        <div className="text-[11px] text-slate-500 leading-snug">
                          {st.harvestNote}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    현장 온실·과수원 사진을 올리면 위 4단계 클래스로 즉시 바운딩 박스 탐지 및 YOLO 라벨(.txt)을 생성합니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {preset.nameKo} 사진 업로드 및 즉시 AI 추론
                  </button>
                </div>
              </div>
            ) : !imgError ? (
              <img
                src={activeImageUrl}
                alt={uploadedImage ? uploadedImage.name : preset.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover block"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 text-xs gap-2 p-6 text-center">
                <ScanSearch className="w-8 h-8 text-slate-400" />
                <span>이미지를 불러올 수 없습니다. 다른 작물을 선택하거나 직접 업로드하세요.</span>
              </div>
            )}

            {/* SVG Overlay (0..1000 normalized coordinate space) */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {filteredDetections.map((det) => {
                const stage = preset.stages[det.stageIndex] ?? preset.stages[0];
                const [ymin, xmin, ymax, xmax] = det.box_2d;
                const w = Math.max(8, xmax - xmin);
                const h = Math.max(8, ymax - ymin);
                const isHovered = hoveredId === det.id;
                const dimmed = hoveredId !== null && !isHovered;

                return (
                  <g
                    key={det.id}
                    opacity={dimmed ? 0.32 : 1}
                    className="transition-opacity duration-150"
                  >
                    <rect
                      x={xmin}
                      y={ymin}
                      width={w}
                      height={h}
                      fill={isHovered ? stage.bgTint : 'transparent'}
                      stroke={stage.color}
                      strokeWidth={isHovered ? 5 : 3.2}
                    />
                    {/* Crisp corner ticks */}
                    <path
                      d={`M${xmin} ${ymin + 18} L${xmin} ${ymin} L${xmin + 18} ${ymin}
                          M${xmax - 18} ${ymin} L${xmax} ${ymin} L${xmax} ${ymin + 18}
                          M${xmin} ${ymax - 18} L${xmin} ${ymax} L${xmin + 18} ${ymax}
                          M${xmax - 18} ${ymax} L${xmax} ${ymax} L${xmax} ${ymax - 18}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                    />
                  </g>
                );
              })}
            </svg>

            {/* HTML crisp text labels (never warped by preserveAspectRatio) */}
            {showLabels &&
              filteredDetections.map((det) => {
                const stage = preset.stages[det.stageIndex] ?? preset.stages[0];
                const [ymin, xmin, , xmax] = det.box_2d;
                const isHovered = hoveredId === det.id;
                const topPct = ymin < 60 ? Math.min(92, (det.box_2d[2] / 10) + 0.5) : Math.max(0.5, ymin / 10 - 3.6);
                const leftPct = Math.min(78, Math.max(0.5, xmin / 10));
                const boxWidthPct = (xmax - xmin) / 10;

                return (
                  <button
                    key={`lbl-${det.id}`}
                    type="button"
                    onMouseEnter={() => setHoveredId(det.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    style={{
                      top: `${topPct}%`,
                      left: `${leftPct}%`,
                      backgroundColor: stage.color,
                      minWidth: boxWidthPct > 12 ? undefined : 'auto',
                    }}
                    className={`absolute px-1.5 py-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums font-medium text-white rounded-xs leading-tight shadow-xs whitespace-nowrap transition-transform duration-150 ${
                      isHovered ? 'scale-105 z-20 ring-2 ring-white' : 'z-10'
                    }`}
                  >
                    #{det.trackId} {stage.shortKo} {(det.confidence * 100).toFixed(0)}%
                    {showRipenessScore ? ` · R:${det.ripenessScore.toFixed(2)}` : ''}
                  </button>
                );
              })}

            {isAnalyzing && (
              <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center">
                <div className="bg-white border border-slate-200 px-4 py-3 rounded-md text-xs font-medium text-slate-900 flex items-center gap-2 shadow-sm">
                  <Loader2 className="w-4 h-4 text-teal-700 animate-spin" />
                  CRAZY YOLO 비전 헤드로 성숙도 및 Bounding Box 분석 중...
                </div>
              </div>
            )}
          </div>

          {/* Threshold Sliders & Camera Metadata */}
          <div className="p-4 border-t border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Confidence 임계값</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {confThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.95}
                step={0.05}
                value={confThreshold}
                onChange={(e) => setConfThreshold(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="Confidence 임계값"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={nmsFree ? 'text-slate-400' : 'text-slate-600'}>
                  Shape-IoU NMS 임계값
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {nmsFree ? 'End-to-End (nms=False)' : iouThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.9}
                step={0.05}
                value={iouThreshold}
                disabled={nmsFree}
                onChange={(e) => setIouThreshold(Number(e.target.value))}
                className={`w-full precision-slider ${nmsFree ? 'opacity-40 cursor-not-allowed' : ''}`}
                aria-label="Shape-IoU NMS 임계값"
              />
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>{uploadedImage ? '사용자 업로드 이미지' : preset.cameraMeta}</span>
            <span className="font-mono tabular-nums">표시 객체 {filteredDetections.length}개</span>
          </div>

          {/* Flat Korean Smart-Farm Environment & RDA Target Strip */}
          <div className="border-t border-slate-200 bg-white">
            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900">
                한국 스마트팜 생육·환경 목표 ({preset.nameKo})
              </span>
              <span className="text-slate-500">
                {preset.smartFarm.cultivationLabelKo} · {preset.smartFarm.regionsKo} · 수확기{' '}
                {preset.smartFarm.harvestSeasonKo}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 text-xs">
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">주 / 야간 온도</div>
                <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {preset.smartFarm.tempDayC} / {preset.smartFarm.tempNightC}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">상대습도</div>
                <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {preset.smartFarm.humidityPct}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">CO₂ 농도</div>
                <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {preset.smartFarm.co2Ppm}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">양액 EC</div>
                <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {preset.smartFarm.ecMsCm}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">pH 범위</div>
                <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {preset.smartFarm.phRange}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">목표 당도</div>
                <div className="font-mono tabular-nums font-medium text-teal-800 mt-0.5">
                  {preset.smartFarm.targetBrix}
                </div>
              </div>
            </div>
            <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/70 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>투입 로봇: {preset.smartFarm.robotPlatformKo}</span>
              <span>RDA 기준: {preset.smartFarm.rdaStandardKo}</span>
            </div>
          </div>
        </section>

        {/* Right Inspection & Export Column */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-3 divide-x divide-slate-200">
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">탐지 과실</div>
              <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                {totalAfterConf}
                <span className="text-xs font-normal text-slate-400 ml-1">개</span>
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">즉시 수확 대상</div>
              <div className="text-xl font-mono font-semibold tabular-nums text-orange-700 mt-0.5">
                {harvestReadyCount}
                <span className="text-xs font-normal text-slate-400 ml-1">개</span>
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">평균 숙도 점수</div>
              <div className="text-xl font-mono font-semibold tabular-nums text-teal-700 mt-0.5">
                {avgRipenessScore.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Stage Distribution & Interactive Filter */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-900">성숙 단계별 분포 및 필터</h2>
              {selectedStageFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedStageFilter('all')}
                  className="text-xs text-teal-700 hover:underline"
                >
                  전체 보기
                </button>
              )}
            </div>
            <div className="space-y-2">
              {preset.stages.map((st, idx) => {
                const count = stageCounts[idx];
                const pct = totalAfterConf > 0 ? (count / totalAfterConf) * 100 : 0;
                const isActive = selectedStageFilter === idx;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() =>
                      setSelectedStageFilter((cur) => (cur === idx ? 'all' : idx))
                    }
                    className={`w-full text-left p-1.5 -mx-1.5 rounded transition-colors ${
                      isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800">
                        {st.labelKo}
                        {st.isHarvestTarget ? ' · 수확' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {count}개 ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full transition-all duration-200"
                        style={{ width: `${pct}%`, backgroundColor: st.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detection Decision & Drone Action */}
          <div className="p-4 space-y-2 text-xs">
            <div className="font-semibold text-slate-900">판독 요약 및 에이전트 권고</div>
            <p className="text-slate-600 leading-relaxed">{activeSummary}</p>
            <p className="text-teal-800 bg-teal-50 px-3 py-2 rounded-md leading-relaxed">
              권고 조치: {activeDroneAction}
            </p>
          </div>

          {/* Detection Object Table */}
          <div className="max-h-[260px] overflow-y-auto">
            {filteredDetections.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                표시할 탐지 결과가 없습니다. 임계값을 낮추거나 ‘실시간 AI 추론 실행’을 눌러주세요.
              </div>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">ID</th>
                    <th className="py-2 px-2 font-medium">단계</th>
                    <th className="py-2 px-2 font-medium text-right">신뢰도</th>
                    <th className="py-2 px-2 font-medium text-right">숙도</th>
                    <th className="py-2 px-2 font-medium text-right">가림</th>
                    <th className="py-2 px-3 font-medium text-right">판정</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDetections.map((det) => {
                    const st = preset.stages[det.stageIndex] ?? preset.stages[0];
                    const isHovered = hoveredId === det.id;
                    return (
                      <tr
                        key={det.id}
                        onMouseEnter={() => setHoveredId(det.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        className={isHovered ? 'bg-slate-100' : 'hover:bg-slate-50'}
                      >
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                          #{det.trackId}
                        </td>
                        <td className={`py-2 px-2 font-medium whitespace-nowrap ${st.textClass}`}>
                          {st.shortKo}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                          {(det.confidence * 100).toFixed(0)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-900">
                          {det.ripenessScore.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500">
                          {det.occlusionPct}%
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                          {det.harvestAction}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* YOLO Format Label Export */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowYoloTxt((v) => !v)}
                className="text-xs font-semibold text-slate-900 hover:text-teal-700"
              >
                YOLO 라벨 포맷 (.txt) {showYoloTxt ? '접기' : '미리보기'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyYolo()}
                  className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                >
                  <Copy className="w-3.5 h-3.5" />
                  복사
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(`${activeFruit}_frame_labels.txt`, yoloTxt);
                    onNotify(`${activeFruit}_frame_labels.txt 파일을 다운로드했습니다.`);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-teal-700 font-medium hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  저장
                </button>
              </div>
            </div>
            {showYoloTxt && (
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto code-scroll leading-relaxed">
                {yoloTxt || '# 탐지된 객체가 없습니다.'}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
