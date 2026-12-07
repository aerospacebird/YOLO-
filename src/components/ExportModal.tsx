import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Package,
  Terminal,
  X,
} from 'lucide-react';
import { downloadTextFile } from '../utils/exportBundle';
import type { FruitCategoryKey, Yolo26WeightKey, ZoneSummary } from '../types/crazyYolo';

interface CellPreview {
  index: number;
  cellType: 'markdown' | 'code';
  title: string;
  summary: string;
  source: string;
  lineCount: number;
}

interface PreviewPayload {
  cells: CellPreview[];
  estimatedFullMb: number;
  estimatedLiteKb: number;
  embeddedImageCount: number;
  assetNames: string[];
}

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  onExportShellBundle: () => void;
  selectedFruits: FruitCategoryKey[];
  zoneSummaries: ZoneSummary[];
  onNotify: (msg: string) => void;
}

type PreviewTarget = 'streamlit' | 'yolo26';

const YOLO26_WEIGHT_OPTIONS: Array<{
  key: Yolo26WeightKey;
  file: string;
  params: string;
}> = [
  { key: 'yolo26n', file: 'yolo26n.pt', params: '2.4M' },
  { key: 'yolo26s', file: 'yolo26s.pt', params: '9.5M' },
  { key: 'yolo26m', file: 'yolo26m.pt', params: '20.4M' },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  onExportShellBundle,
  selectedFruits,
  zoneSummaries,
  onNotify,
}) => {
  const [modalTab, setModalTab] = useState<'download' | 'preview'>('download');
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget>('streamlit');

  // Streamlit + Cloudflare .ipynb options
  const [includeImages, setIncludeImages] = useState<boolean>(true);
  const [downloadingStreamlit, setDownloadingStreamlit] = useState<boolean>(false);

  // Standalone YOLO26 n/s/m .ipynb options
  const [selectedWeights, setSelectedWeights] = useState<Yolo26WeightKey[]>([
    'yolo26n',
    'yolo26s',
    'yolo26m',
  ]);
  const [y26NmsFree, setY26NmsFree] = useState<boolean>(true);
  const [y26IncludeImages, setY26IncludeImages] = useState<boolean>(true);
  const [downloadingY26, setDownloadingY26] = useState<boolean>(false);

  // Cached previews
  const [streamlitPreview, setStreamlitPreview] = useState<PreviewPayload | null>(null);
  const [yolo26Preview, setYolo26Preview] = useState<PreviewPayload | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [activeCellIdx, setActiveCellIdx] = useState<number>(7);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || (streamlitPreview && yolo26Preview) || previewLoading) return;
    setPreviewLoading(true);
    setPreviewError(null);
    Promise.all([
      fetch('/api/export/colab-preview').then(async (r) => {
        if (!r.ok) throw new Error('Streamlit 노트북 미리보기 로드에 실패했습니다.');
        return (await r.json()) as PreviewPayload;
      }),
      fetch('/api/export/yolo26-preview?weights=yolo26n,yolo26s,yolo26m&nmsFree=true').then(
        async (r) => {
          if (!r.ok) throw new Error('YOLO26 노트북 미리보기 로드에 실패했습니다.');
          return (await r.json()) as PreviewPayload;
        }
      ),
    ])
      .then(([stData, y26Data]) => {
        setStreamlitPreview(stData);
        setYolo26Preview(y26Data);
      })
      .catch((err) => setPreviewError(err instanceof Error ? err.message : '오류가 발생했습니다.'))
      .finally(() => setPreviewLoading(false));
  }, [open, streamlitPreview, yolo26Preview, previewLoading]);

  if (!open) return null;

  const toggleWeight = (key: Yolo26WeightKey) => {
    setSelectedWeights((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return YOLO26_WEIGHT_OPTIONS.map((o) => o.key).filter(
        (k) => k === key || prev.includes(k)
      );
    });
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadStreamlitIpynb = async () => {
    if (downloadingStreamlit) return;
    setDownloadingStreamlit(true);
    try {
      const qs = includeImages ? 'true' : 'false';
      const res = await fetch(`/api/export/colab-ipynb?includeImages=${qs}`);
      if (!res.ok) throw new Error('Colab .ipynb 생성 요청이 실패했습니다.');
      const blob = await res.blob();
      const filename = includeImages
        ? 'crazy_yolo_streamlit_colab_full.ipynb'
        : 'crazy_yolo_streamlit_colab_lite.ipynb';
      triggerBlobDownload(blob, filename);
      onNotify(`${filename} 다운로드를 시작했습니다. Google Colab에 업로드 후 모두 실행하세요.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '다운로드 중 오류가 발생했습니다.');
    } finally {
      setDownloadingStreamlit(false);
    }
  };

  const handleDownloadYolo26Ipynb = async () => {
    if (downloadingY26) return;
    setDownloadingY26(true);
    try {
      const qs = new URLSearchParams({
        weights: selectedWeights.join(','),
        fruit: selectedFruits[0] ?? 'tomato',
        nmsFree: String(y26NmsFree),
        includeImages: String(y26IncludeImages),
      });
      const res = await fetch(`/api/export/yolo26-colab-ipynb?${qs.toString()}`);
      if (!res.ok) throw new Error('YOLO26 Colab .ipynb 생성 요청이 실패했습니다.');
      const blob = await res.blob();
      const filename = y26IncludeImages
        ? 'crazy_yolo26_nsm_colab.ipynb'
        : 'crazy_yolo26_nsm_colab_lite.ipynb';
      triggerBlobDownload(blob, filename);
      onNotify(`${filename} 다운로드를 시작했습니다. (${selectedWeights.map((w) => `${w}.pt`).join(', ')})`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '다운로드 중 오류가 발생했습니다.');
    } finally {
      setDownloadingY26(false);
    }
  };

  const handleDownloadPy = async (file: 'app' | 'data') => {
    try {
      const res = await fetch(`/api/export/streamlit-py?file=${file}`);
      if (!res.ok) throw new Error('Python 파일 다운로드에 실패했습니다.');
      const text = await res.text();
      const fname = file === 'app' ? 'app.py' : 'crazy_yolo_data.py';
      downloadTextFile(fname, text, 'text/x-python;charset=utf-8');
      onNotify(`${fname} 파일을 저장했습니다.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '다운로드 오류');
    }
  };

  const handleCopyCell = async (cell: CellPreview) => {
    await navigator.clipboard.writeText(cell.source);
    const key = `${previewTarget}-${cell.index}`;
    setCopiedKey(key);
    onNotify(`${cell.title} 셀 코드를 복사했습니다.`);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const openPreviewFor = (target: PreviewTarget, defaultIdx: number) => {
    setPreviewTarget(target);
    setActiveCellIdx(defaultIdx);
    setModalTab('preview');
  };

  const activePreview = previewTarget === 'streamlit' ? streamlitPreview : yolo26Preview;
  const activeCell = activePreview?.cells[activeCellIdx] ?? activePreview?.cells[0] ?? null;
  const stCellCount = streamlitPreview?.cells.length ?? 9;
  const y26CellCount = yolo26Preview?.cells.length ?? 8;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-slate-900">
              패키지 및 Google Colab (.ipynb) 내보내기
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              YOLO26 n·s·m 실제 가중치 추론 · Streamlit + Cloudflare Tunnel 시현 · ROS2/PX4 워크스페이스
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setModalTab('download')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  modalTab === 'download'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                다운로드 옵션
              </button>
              <button
                type="button"
                onClick={() => setModalTab('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  modalTab === 'preview'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                노트북 셀 미리보기
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {modalTab === 'download' ? (
          <div className="p-5 overflow-y-auto space-y-5">
            {/* Option 1: Standalone YOLO26 n/s/m Inference, Benchmark & Fine-Tuning .ipynb */}
            <section className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="text-xs font-semibold text-teal-700">
                    Ultralytics YOLO26 전용 노트북 · nbformat 4.5 · GPU/CPU 즉시 실행
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    YOLO26 n·s·m 가중치 추론 · 비교 · 학습 (.ipynb)
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    공식 <span className="font-mono text-slate-800">yolo26n.pt</span> (2.4M),{' '}
                    <span className="font-mono text-slate-800">yolo26s.pt</span> (9.5M),{' '}
                    <span className="font-mono text-slate-800">yolo26m.pt</span> (20.4M) 가중치를 직접 불러와{' '}
                    대한민국 스마트팜 24종(토마토·파프리카 포함, 96클래스) 대상{' '}
                    <span className="font-mono text-slate-800">NMS-Free (nms=False)</span> 추론, HSV 4단계 성숙도 추정, 10회 실측 FPS 벤치마크,{' '}
                    <span className="font-mono text-slate-800">MuSGD</span> 파인튜닝을 실행합니다.
                  </p>
                  <div className="text-xs text-slate-500 pt-1">
                    구성: {y26CellCount}개 셀 · 24종 96클래스 data.yaml 자동 생성 · 커스텀 파인튜닝 .pt 업로드 지원 · API 키 불필요
                  </div>
                </div>

                <div className="flex flex-col gap-2 shrink-0 min-w-[230px]">
                  <button
                    type="button"
                    disabled={downloadingY26}
                    onClick={() => void handleDownloadYolo26Ipynb()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {downloadingY26 ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {downloadingY26 ? '생성 중...' : 'YOLO26 .ipynb 다운로드'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPreviewFor('yolo26', 4)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    {y26CellCount}개 셀 코드 미리보기
                  </button>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-800">포함 가중치</span>
                  <div className="inline-flex flex-wrap items-center gap-1">
                    {YOLO26_WEIGHT_OPTIONS.map((opt) => {
                      const active = selectedWeights.includes(opt.key);
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => toggleWeight(opt.key)}
                          className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white border-teal-600 text-slate-900 font-semibold'
                              : 'bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {opt.file} · {opt.params}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setY26NmsFree((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                      y26NmsFree
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-white border-slate-300 text-slate-600'
                    }`}
                  >
                    NMS-Free {y26NmsFree ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
                  <button
                    type="button"
                    onClick={() => setY26IncludeImages(true)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      y26IncludeImages
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    샘플 {yolo26Preview?.embeddedImageCount ?? 11}장 내장 (
                    <span className="font-mono tabular-nums">
                      {yolo26Preview ? `~${yolo26Preview.estimatedFullMb} MB` : '...'}
                    </span>
                    )
                  </button>
                  <button
                    type="button"
                    onClick={() => setY26IncludeImages(false)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      !y26IncludeImages
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    경량 (
                    <span className="font-mono tabular-nums">
                      {yolo26Preview ? `~${yolo26Preview.estimatedLiteKb} KB` : '...'}
                    </span>
                    )
                  </button>
                </div>
              </div>
            </section>

            {/* Option 2: Colab Streamlit + Cloudflare Tunnel .ipynb */}
            <section className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="text-xs font-semibold text-slate-600">
                    Streamlit 전체 웹 앱 복제 · Cloudflare Tunnel 공개 시현 · nbformat 4.5
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Streamlit 앱 + YOLO26 n·s·m + Cloudflare Tunnel (.ipynb)
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    현재 웹 화면의 5개 탭과 대한민국 24종 과일·과채류(토마토·파프리카 포함) RDA 성숙도 스키마·스마트팜 환경 목표를 동일 UI/UX로 재현하고, 성숙도 탐지 탭에 <span className="font-mono text-slate-800">yolo26n/s/m.pt</span> 실제 가중치 추론·3종 비교를 탑재했습니다. <span className="font-mono text-slate-800">cloudflared</span>로 즉시 HTTPS URL을 발급합니다.
                  </p>
                  <div className="text-xs text-slate-500 pt-1">
                    구성: {stCellCount}개 셀 · ultralytics + cloudflared 자동 설치 · YOLO26 n/s/m 사전 캐싱 · 클릭형 공개 URL 카드
                  </div>
                </div>

                <div className="flex flex-col gap-2 shrink-0 min-w-[230px]">
                  <button
                    type="button"
                    disabled={downloadingStreamlit}
                    onClick={() => void handleDownloadStreamlitIpynb()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {downloadingStreamlit ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {downloadingStreamlit ? '생성 중...' : 'Streamlit .ipynb 다운로드'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPreviewFor('streamlit', 7)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    {stCellCount}개 셀 코드 미리보기
                  </button>
                </div>
              </div>

              {/* Asset Embedding Mode Selector */}
              <div className="px-5 py-3.5 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-800">이미지 에셋 포함 방식</span>
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
                    <button
                      type="button"
                      onClick={() => setIncludeImages(true)}
                      className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        includeImages
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      고해상도 {streamlitPreview?.embeddedImageCount ?? 12}장 내장 (완전판 ·{' '}
                      <span className="font-mono tabular-nums">
                        {streamlitPreview ? `~${streamlitPreview.estimatedFullMb} MB` : '계산 중'}
                      </span>
                      )
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncludeImages(false)}
                      className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        !includeImages
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      코드 전용 (경량 ·{' '}
                      <span className="font-mono tabular-nums">
                        {streamlitPreview ? `~${streamlitPreview.estimatedLiteKb} KB` : '계산 중'}
                      </span>
                      )
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleDownloadPy('app')}
                    className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline whitespace-nowrap"
                  >
                    app.py 단독 저장
                  </button>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => void handleDownloadPy('data')}
                    className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline whitespace-nowrap"
                  >
                    crazy_yolo_data.py 저장
                  </button>
                </div>
              </div>

              {/* Quick 3-step Colab usage guide */}
              <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
                <div>
                  <div className="font-semibold text-slate-900">1. Colab 업로드 &amp; T4 GPU</div>
                  <p className="mt-0.5 leading-relaxed">
                    Google Colab → 노트북 업로드에서 <span className="font-mono">.ipynb</span>를 열고 T4 GPU 런타임을 권장합니다.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-900">2. Secrets 연동 (선택)</div>
                  <p className="mt-0.5 leading-relaxed">
                    YOLO26 <span className="font-mono">.pt</span> 추론은 키 없이 실행되며, Gemini 기능만 <span className="font-mono">GEMINI_API_KEY</span>가 필요합니다.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-900">3. 모두 실행 (Ctrl+F9)</div>
                  <p className="mt-0.5 leading-relaxed">
                    8번 셀의 <span className="font-mono">https://*.trycloudflare.com</span> 링크로 Streamlit 웹 콘솔을 엽니다.
                  </p>
                </div>
              </div>
            </section>

            {/* Secondary Export Options */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 border border-slate-200 rounded-lg flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Terminal className="w-3.5 h-3.5 text-slate-500" />
                    ROS2 · PX4 · TensorRT 통합 스크립트 (.sh)
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    선택 과일 {selectedFruits.length}종 기준 <span className="font-mono">fruit_ripeness.yaml</span>, <span className="font-mono">yolo26_nsm_inference.py</span>, ROS2 노드 3종, <span className="font-mono">trtexec</span>, Gazebo SDF를 생성합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExportShellBundle}
                  className="px-3 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  .sh 저장
                </button>
              </div>

              <div className="p-4 border border-slate-200 rounded-lg flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Package className="w-3.5 h-3.5 text-slate-500" />
                    과수원 구역 성숙도 스냅샷 (.json)
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    현재 시뮬레이터의 A~F 6개 구역별 완숙 비율, 단계별 과실 수, 수확 우선순위 데이터를 JSON으로 저장합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      'zone_ripeness_snapshot.json',
                      JSON.stringify(zoneSummaries, null, 2),
                      'application/json'
                    );
                    onNotify('zone_ripeness_snapshot.json 파일을 저장했습니다.');
                  }}
                  className="px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  .json 저장
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Notebook Cell Preview Mode */
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Notebook Switcher Bar */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTarget('yolo26');
                    setActiveCellIdx(4);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    previewTarget === 'yolo26'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  YOLO26 n·s·m 추론 (.ipynb · {y26CellCount}셀)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTarget('streamlit');
                    setActiveCellIdx(7);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    previewTarget === 'streamlit'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Streamlit + Cloudflare (.ipynb · {stCellCount}셀)
                </button>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {activePreview
                  ? `완전판 ~${activePreview.estimatedFullMb} MB · 경량 ~${activePreview.estimatedLiteKb} KB · 내장 이미지 ${activePreview.embeddedImageCount}장`
                  : ''}
              </span>
            </div>

            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
              {previewLoading ? (
                <div className="flex-1 p-10 flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                  노트북 셀 미리보기를 불러오는 중...
                </div>
              ) : previewError ? (
                <div className="flex-1 p-10 text-center text-xs text-rose-700">{previewError}</div>
              ) : (
                <>
                  <aside className="lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50 overflow-y-auto divide-y divide-slate-200">
                    {activePreview?.cells.map((cell, i) => {
                      const active = i === activeCellIdx;
                      return (
                        <button
                          key={`${previewTarget}-${cell.index}`}
                          type="button"
                          onClick={() => setActiveCellIdx(i)}
                          className={`w-full text-left p-3 transition-colors block ${
                            active ? 'bg-white text-slate-900' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                            <span className={active ? 'text-teal-700 font-semibold' : ''}>
                              Cell {cell.index} · {cell.cellType === 'markdown' ? 'MD' : 'PY'}
                            </span>
                            <span className="tabular-nums">{cell.lineCount}L</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-900 mt-0.5 truncate">
                            {cell.title}
                          </div>
                        </button>
                      );
                    })}
                  </aside>

                  <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
                    {activeCell && (
                      <>
                        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                              <FileCode2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                              <span className="truncate">{activeCell.title}</span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">{activeCell.summary}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleCopyCell(activeCell)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              {copiedKey === `${previewTarget}-${activeCell.index}` ? (
                                <Check className="w-3.5 h-3.5 text-teal-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedKey === `${previewTarget}-${activeCell.index}` ? '복사됨' : '셀 복사'}
                            </button>
                            <button
                              type="button"
                              disabled={
                                previewTarget === 'yolo26' ? downloadingY26 : downloadingStreamlit
                              }
                              onClick={() =>
                                void (previewTarget === 'yolo26'
                                  ? handleDownloadYolo26Ipynb()
                                  : handleDownloadStreamlitIpynb())
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              .ipynb 저장
                            </button>
                          </div>
                        </div>
                        <pre className="flex-1 bg-slate-950 text-slate-100 p-4 text-[11.5px] font-mono leading-relaxed overflow-auto code-scroll">
                          <code>{activeCell.source}</code>
                        </pre>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
