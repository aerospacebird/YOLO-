import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Download, FileCode2 } from 'lucide-react';
import { CODE_TEMPLATES, ROS2_NODES } from '../data/ros2CodeTemplates';
import {
  CROP_GROUP_META,
  CROP_GROUP_ORDER,
  FRUIT_CATEGORY_LIST,
  FRUIT_PRESETS,
  PHOTO_VERIFIED_CROPS,
  generateDataYaml,
  getCropsByGroup,
} from '../data/fruitSchemas';
import { downloadTextFile } from '../utils/exportBundle';
import type { FruitCategoryKey } from '../types/crazyYolo';

interface Ros2ArchitectureViewProps {
  selectedFruits: FruitCategoryKey[];
  onToggleFruit: (key: FruitCategoryKey) => void;
  onSetSelectedFruits?: (keys: FruitCategoryKey[]) => void;
  yamlMode: 'single_multiclass' | 'per_fruit_router';
  onChangeYamlMode: (mode: 'single_multiclass' | 'per_fruit_router') => void;
  onNotify: (msg: string) => void;
  onExportAll: () => void;
  onOpenColabExport?: () => void;
}

export const Ros2ArchitectureView: React.FC<Ros2ArchitectureViewProps> = ({
  selectedFruits,
  onToggleFruit,
  onSetSelectedFruits,
  yamlMode,
  onChangeYamlMode,
  onNotify,
  onExportAll,
  onOpenColabExport,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('yolo');
  const [activeFileId, setActiveFileId] = useState<string>('crazy_yolo_node');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedNode =
    ROS2_NODES.find((n) => n.id === selectedNodeId) ?? ROS2_NODES[1];

  const dynamicYaml = useMemo(
    () => generateDataYaml(selectedFruits, yamlMode),
    [selectedFruits, yamlMode]
  );

  const allFiles = useMemo(
    () => [
      ...CODE_TEMPLATES,
      {
        id: 'fruit_ripeness_yaml',
        filename: 'fruit_ripeness.yaml',
        path: 'colab/fruit_ripeness.yaml',
        language: 'yaml' as const,
        categoryKo: '동적 데이터셋 설정',
        summaryKo: '선택된 과일 클래스와 단일/라우터 전략에 맞춰 자동 생성된 YOLO YAML',
        content: dynamicYaml,
      },
    ],
    [dynamicYaml]
  );

  const activeFile = allFiles.find((f) => f.id === activeFileId) ?? allFiles[0];

  const handleSelectNode = (nodeId: string, codeFileId: string) => {
    setSelectedNodeId(nodeId);
    setActiveFileId(codeFileId);
  };

  const handleCopy = async (id: string, text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    onNotify(`${label} 코드를 클립보드에 복사했습니다.`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const totalClassCount =
    yamlMode === 'per_fruit_router'
      ? 4
      : Math.max(1, selectedFruits.length) * 4;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            ROS2 Humble/Jazzy · Micro XRCE-DDS · PX4 v1.15+ · Colab 학습 스크립트
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            ROS2 + PX4 + YOLO 노드 아키텍처 및 코드
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {onOpenColabExport && (
            <button
              type="button"
              onClick={onOpenColabExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Colab Streamlit (.ipynb)
            </button>
          )}
          <button
            type="button"
            onClick={onExportAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            워크스페이스 스크립트 (.sh)
          </button>
        </div>
      </div>

      {/* Interactive 6-Node ROS2 Pipeline Graph */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            실시간 데이터 파이프라인 (노드를 클릭해 토픽·QoS 및 코드 확인)
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            End-to-End 30 Hz (Orin Nano FP16 기준)
          </span>
        </div>

        <div className="p-4 overflow-x-auto">
          <div className="min-w-[820px] grid grid-cols-6 gap-2 items-stretch">
            {ROS2_NODES.map((node, idx) => {
              const active = node.id === selectedNodeId;
              return (
                <div key={node.id} className="relative flex items-stretch">
                  <button
                    type="button"
                    onClick={() => handleSelectNode(node.id, node.codeFileId)}
                    className={`w-full text-left p-3 rounded-md border transition-colors flex flex-col justify-between ${
                      active
                        ? 'bg-teal-50/70 border-teal-700 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">
                        0{node.stageOrder}. {node.rateHz}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 mt-1 leading-snug">
                        {node.roleKo}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                        {node.name}
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200/80 text-[10px] text-slate-500 truncate">
                      {node.computeTarget}
                    </div>
                  </button>
                  {idx < ROS2_NODES.length - 1 && (
                    <ArrowRight
                      className="w-3.5 h-3.5 text-slate-400 shrink-0 self-center -mr-2.5 ml-0.5 z-10"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Node Inspector Strip */}
        <div className="px-4 py-4 border-t border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
          <div className="md:col-span-5 space-y-1">
            <div className="font-semibold text-slate-900">
              {selectedNode.roleKo}{' '}
              <span className="font-mono font-normal text-slate-500">
                ({selectedNode.packageName})
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">{selectedNode.descriptionKo}</p>
            <div className="text-[11px] font-mono text-slate-500 pt-1">
              QoS: {selectedNode.qos}
            </div>
          </div>
          <div className="md:col-span-3 space-y-1">
            <div className="font-semibold text-slate-700">구독 토픽 (Sub)</div>
            <ul className="font-mono text-[11px] text-slate-600 space-y-0.5">
              {selectedNode.subscribes.map((t) => (
                <li key={t} className="truncate" title={t}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="md:col-span-4 space-y-1">
            <div className="font-semibold text-slate-700">발행 토픽 (Pub)</div>
            <ul className="font-mono text-[11px] text-teal-800 space-y-0.5">
              {selectedNode.publishes.map((t) => (
                <li key={t} className="truncate" title={t}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Dynamic Class Schema / data.yaml Configurator (24 Korean Crops · up to 96 classes) */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-900">
              CRAZY YOLO 대한민국 스마트팜 클래스 설계 (fruit_ripeness.yaml 자동 반영)
            </div>
            {onSetSelectedFruits && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                <button
                  type="button"
                  onClick={() => {
                    onSetSelectedFruits([...FRUIT_CATEGORY_LIST]);
                    setActiveFileId('fruit_ripeness_yaml');
                  }}
                  className="hover:text-teal-700 font-medium underline-offset-2 hover:underline whitespace-nowrap"
                >
                  전체 24종 (96cls)
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onSetSelectedFruits([...PHOTO_VERIFIED_CROPS]);
                    setActiveFileId('fruit_ripeness_yaml');
                  }}
                  className="hover:text-teal-700 font-medium underline-offset-2 hover:underline whitespace-nowrap"
                >
                  실물 17종 (68cls)
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onSetSelectedFruits(getCropsByGroup('greenhouse_veg'));
                    setActiveFileId('fruit_ripeness_yaml');
                  }}
                  className="hover:text-teal-700 font-medium underline-offset-2 hover:underline whitespace-nowrap"
                >
                  과채류 2종 (토마토·파프리카)
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onSetSelectedFruits(getCropsByGroup('orchard_fruit'));
                    setActiveFileId('fruit_ripeness_yaml');
                  }}
                  className="hover:text-teal-700 font-medium underline-offset-2 hover:underline whitespace-nowrap"
                >
                  노지 과수 12종
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onSetSelectedFruits(getCropsByGroup('facility_fruit'));
                    setActiveFileId('fruit_ripeness_yaml');
                  }}
                  className="hover:text-teal-700 font-medium underline-offset-2 hover:underline whitespace-nowrap"
                >
                  시설·아열대 10종
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="inline-flex p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => {
                  onChangeYamlMode('single_multiclass');
                  setActiveFileId('fruit_ripeness_yaml');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  yamlMode === 'single_multiclass'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                단일 멀티클래스
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeYamlMode('per_fruit_router');
                  setActiveFileId('fruit_ripeness_yaml');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  yamlMode === 'per_fruit_router'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                작물별 모델 + 라우터
              </button>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
              {selectedFruits.length}종 · nc = {totalClassCount}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-slate-100">
          {CROP_GROUP_ORDER.map((gKey) => {
            const groupCrops = getCropsByGroup(gKey);
            return (
              <div
                key={gKey}
                className="flex flex-col sm:flex-row sm:items-start gap-2"
              >
                <span className="text-[11px] font-medium text-slate-500 sm:w-28 shrink-0 sm:pt-1.5 whitespace-nowrap">
                  {CROP_GROUP_META[gKey].labelKo} ({groupCrops.length})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {groupCrops.map((key) => {
                    const checked = selectedFruits.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          onToggleFruit(key);
                          setActiveFileId('fruit_ripeness_yaml');
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                          checked
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {FRUIT_PRESETS[key].nameKo}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Multi-File Code Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* File List Sidebar */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50 divide-y divide-slate-200">
          {allFiles.map((file) => {
            const active = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setActiveFileId(file.id)}
                className={`w-full text-left p-3.5 transition-colors block ${
                  active ? 'bg-white text-slate-900' : 'text-slate-600 hover:bg-slate-100/70'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                  <FileCode2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{file.filename}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{file.categoryKo}</div>
              </button>
            );
          })}
        </aside>

        {/* Active Code Viewer */}
        <div className="lg:col-span-9 flex flex-col min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{activeFile.summaryKo}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(activeFile.id, activeFile.content, activeFile.filename)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedId === activeFile.id ? (
                  <Check className="w-3.5 h-3.5 text-teal-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === activeFile.id ? '복사됨' : '복사'}
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(activeFile.filename, activeFile.content);
                  onNotify(`${activeFile.filename} 파일을 다운로드했습니다.`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                다운로드
              </button>
            </div>
          </div>

          <pre className="flex-1 bg-slate-950 text-slate-100 p-4 text-[12px] font-mono leading-relaxed overflow-x-auto max-h-[560px] code-scroll">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>

      {/* Reference Architecture Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            CRAZY YOLO 커스텀 모듈 설계 요약
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-2.5 px-4 font-medium">구성 영역</th>
                <th className="py-2.5 px-4 font-medium">추천 모듈</th>
                <th className="py-2.5 px-4 font-medium">현장 문제 해결</th>
                <th className="py-2.5 px-4 font-medium">참고 연구 (2025~2026)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">Backbone / Neck</td>
                <td className="py-2.5 px-4 font-mono">C3k2 + Ghost + BiFPN</td>
                <td className="py-2.5 px-4">파라미터 35% 절감 및 소형 과실(딸기·청귤) 다중 스케일 특징 융합</td>
                <td className="py-2.5 px-4 text-slate-500">Edge-YOLOv11, BGWL-YOLO</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">Attention</td>
                <td className="py-2.5 px-4 font-mono">SE / Collaborative Attn</td>
                <td className="py-2.5 px-4">녹색 잎과 색상이 유사한 미숙 과실 및 부분 가림 분리 강화</td>
                <td className="py-2.5 px-4 text-slate-500">DC-YOLO (감귤 5단계)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">Detection Head</td>
                <td className="py-2.5 px-4 font-mono">Decoupled + Reg Head</td>
                <td className="py-2.5 px-4">이산 클래스 분류와 연속 성숙도 점수(0.0~1.0) 동시 예측</td>
                <td className="py-2.5 px-4 text-slate-500">YOLO11s-TSFL (용과)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">Loss Function</td>
                <td className="py-2.5 px-4 font-mono">Shape-IoU + SmoothL1</td>
                <td className="py-2.5 px-4">구형/타원형 과실 종횡비 정밀 정합 및 가림률 가중치 반영</td>
                <td className="py-2.5 px-4 text-slate-500">CR-YOLOv9, Inner-IoU</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">데이터 증강</td>
                <td className="py-2.5 px-4 font-mono">hsv_h≤0.01 + Erasing</td>
                <td className="py-2.5 px-4">성숙도 색상 왜곡을 막으면서 잎 가림·조명 변화 내성 확보</td>
                <td className="py-2.5 px-4 text-slate-500">Sim-to-Real Orchard Aug</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
