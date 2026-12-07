import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckSquare, Copy, Download, Square, Cpu } from 'lucide-react';
import { DRONE_HARDWARE_IMAGE } from '../data/fruitSchemas';
import {
  HARDWARE_BOM,
  SITL_STEPS,
  SWARM_TOPOLOGIES,
  generateOrchardSdf,
} from '../data/sitlPlaybook';
import { downloadTextFile } from '../utils/exportBundle';

interface SitlSwarmPlaybookViewProps {
  onNotify: (msg: string) => void;
}

const STORAGE_KEY = 'crazy_yolo_sitl_checked_v1';

export const SitlSwarmPlaybookView: React.FC<SitlSwarmPlaybookViewProps> = ({ onNotify }) => {
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedSwarmCount, setSelectedSwarmCount] = useState<1 | 2 | 4 | 8>(4);
  const [rigImgError, setRigImgError] = useState(false);

  // Domain Randomization Gazebo SDF parameters
  const [rows, setRows] = useState(4);
  const [treesPerRow, setTreesPerRow] = useState(6);
  const [sunElev, setSunElev] = useState(48);
  const [occlusionPct, setOcclusionPct] = useState(25);
  const [haze, setHaze] = useState(0.15);
  const [ripeRatio, setRipeRatio] = useState(55);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedSteps));
    } catch {
      // ignore storage quota errors
    }
  }, [checkedSteps]);

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopy = async (id: string, text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    onNotify(`${label} 명령어를 복사했습니다.`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const sdfXml = useMemo(
    () =>
      generateOrchardSdf({
        rows,
        treesPerRow,
        sunElevationDeg: sunElev,
        occlusionPct,
        hazeDensity: haze,
        ripeRatioPct: ripeRatio,
      }),
    [rows, treesPerRow, sunElev, occlusionPct, haze, ripeRatio]
  );

  const totalBomWeightG = HARDWARE_BOM.reduce((acc, item) => acc + item.weightG, 0);
  const totalBomUsd = HARDWARE_BOM.reduce((acc, item) => acc + item.unitUsd, 0);
  const activeTopology =
    SWARM_TOPOLOGIES.find((t) => t.count === selectedSwarmCount) ?? SWARM_TOPOLOGIES[2];
  const progressPct = Math.round((checkedSteps.length / SITL_STEPS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Sim-to-Real 검증 · Gazebo Harmonic + PX4 SITL · 멀티 드론 스웜 확장
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            시뮬레이션 구축, 스웜 확장 및 하드웨어 구성
          </h1>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          구축 체크리스트 진행률 {checkedSteps.length} / {SITL_STEPS.length} ({progressPct}%)
        </div>
      </div>

      {/* Hardware Rig Hero Split (items-stretch balanced 2 columns) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-lg overflow-hidden items-stretch">
        <div className="lg:col-span-7 bg-slate-100 min-h-[240px]">
          {!rigImgError ? (
            <img
              src={DRONE_HARDWARE_IMAGE}
              alt="Pixhawk 6C, Jetson Orin Nano, RealSense RGB-D 짐벌이 장착된 Holybro X500 과수원 점검 드론"
              referrerPolicy="no-referrer"
              onError={() => setRigImgError(true)}
              className="w-full h-full object-cover block"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-slate-500 text-xs gap-2">
              <Cpu className="w-8 h-8 text-slate-400" />
              <span>Holybro X500 + Pixhawk 6C + Jetson Orin Nano + RealSense D435i</span>
            </div>
          )}
        </div>
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <p className="text-xs text-teal-700 font-semibold">권장 실기 레퍼런스 플랫폼</p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Holybro X500 + Jetson Orin Nano
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Gazebo SITL의 <span className="font-mono text-xs text-slate-800">gz_x500_depth</span>{' '}
              모델과 기체 동역학·센서 토픽 구조가 일치해 시뮬레이션에서 검증한 ROS2 노드를 최소 수정으로 실기에 이식할 수 있습니다.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-200 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-slate-500">총 이륙중량</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-base mt-0.5">
                {(totalBomWeightG / 1000).toFixed(2)} kg
              </div>
            </div>
            <div>
              <div className="text-slate-500">대당 예상 BOM</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-base mt-0.5">
                ${totalBomUsd.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-slate-500">온보드 추론</div>
              <div className="font-mono tabular-nums font-semibold text-teal-700 text-base mt-0.5">
                38–62 FPS
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 6-Step PX4 SITL + Gazebo Harmonic Setup Checklist */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              PX4 SITL + Gazebo Harmonic 단계별 구축 가이드
            </h2>
            <p className="text-xs text-slate-500">
              각 단계를 완료하면 체크하세요. 진행 상태는 브라우저에 자동 저장됩니다.
            </p>
          </div>
          {checkedSteps.length > 0 && (
            <button
              type="button"
              onClick={() => setCheckedSteps([])}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              체크 초기화
            </button>
          )}
        </div>

        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-teal-700 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="divide-y divide-slate-200">
          {SITL_STEPS.map((step) => {
            const done = checkedSteps.includes(step.id);
            return (
              <div key={step.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="flex items-start gap-2.5 text-left group"
                  >
                    {done ? (
                      <CheckSquare className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 group-hover:text-slate-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-xs text-slate-500">
                        {step.phase} · 예상 {step.durationMin}분
                      </div>
                      <h3
                        className={`text-sm font-semibold mt-0.5 ${
                          done ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </h3>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(step.id, step.command, step.phase)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    {copiedId === step.id ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === step.id ? '복사됨' : '명령 복사'}
                  </button>
                </div>

                <p className="text-xs text-slate-600 pl-6">{step.summary}</p>

                <div className="pl-6 space-y-1.5">
                  <pre className="p-3 bg-slate-950 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto code-scroll leading-relaxed">
                    <code>{step.command}</code>
                  </pre>
                  <div className="text-[11px] text-slate-500">
                    검증 기준: <span className="font-mono text-slate-700">{step.verifyHint}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Split: Multi-Drone Swarm Topology + Gazebo Orchard SDF Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Multi-Drone Swarm Scaling */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          <div className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              멀티 드론 스웜 확장 설계
            </h2>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
              {([1, 2, 4, 8] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setSelectedSwarmCount(cnt)}
                  className={`py-1.5 text-xs font-mono font-medium rounded transition-colors ${
                    selectedSwarmCount === cnt
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cnt}대
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <div className="text-base font-semibold text-slate-900">{activeTopology.title}</div>

            <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-100">
              <div>
                <div className="text-slate-500">시간당 매핑 면적</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-teal-700">
                  {activeTopology.areaPerHourHa.toFixed(1)} ha/h
                </div>
              </div>
              <div>
                <div className="text-slate-500">대역폭 절감 (메타 vs 원본)</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-1">
                  {activeTopology.bandwidthMetaKbps} KB/s
                  <span className="text-slate-400 font-normal">
                    {' '}
                    / {activeTopology.bandwidthRawMbps} MB/s
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <div className="font-semibold text-slate-800">충돌 방지 고도 레이어</div>
                <p className="text-slate-600 font-mono mt-0.5">{activeTopology.altLayersM}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-800">구역 분할 전략</div>
                <p className="text-slate-600 mt-0.5 leading-relaxed">
                  {activeTopology.partitionStrategy}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800">배터리 RTL / 장애 인수</div>
                <p className="text-slate-600 mt-0.5 leading-relaxed">
                  {activeTopology.failoverPolicy}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-800">ROS2 DDS / 네트워크</div>
                <p className="text-slate-600 mt-0.5 leading-relaxed">{activeTopology.ddsNote}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Gazebo Orchard SDF Domain Randomization Builder */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Gazebo 과수원 월드 (SDF) · Domain Randomization 생성기
              </h2>
              <p className="text-xs text-slate-500">
                조명·안개·잎 가림·완숙 비율을 조절해 Sim-to-Real 합성 데이터를 생성하세요
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadTextFile('orchard_world.sdf', sdfXml, 'application/xml');
                onNotify('orchard_world.sdf 파일을 다운로드했습니다.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              SDF 저장
            </button>
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-slate-200 bg-slate-50 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">과수 열 수</span>
                <span className="font-mono tabular-nums text-slate-900">{rows}열</span>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="과수 열 수"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">열당 나무 수</span>
                <span className="font-mono tabular-nums text-slate-900">{treesPerRow}그루</span>
              </div>
              <input
                type="range"
                min={4}
                max={12}
                value={treesPerRow}
                onChange={(e) => setTreesPerRow(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="열당 나무 수"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">태양 고도각</span>
                <span className="font-mono tabular-nums text-slate-900">{sunElev}°</span>
              </div>
              <input
                type="range"
                min={15}
                max={80}
                value={sunElev}
                onChange={(e) => setSunElev(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="태양 고도각"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">잎 가림 비율</span>
                <span className="font-mono tabular-nums text-slate-900">{occlusionPct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={occlusionPct}
                onChange={(e) => setOcclusionPct(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="잎 가림 비율"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">안개 / 연무</span>
                <span className="font-mono tabular-nums text-slate-900">{haze.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.05}
                value={haze}
                onChange={(e) => setHaze(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="안개 밀도"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">완숙 과실 비율</span>
                <span className="font-mono tabular-nums text-orange-700">{ripeRatio}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={ripeRatio}
                onChange={(e) => setRipeRatio(Number(e.target.value))}
                className="w-full precision-slider"
                aria-label="완숙 과실 비율"
              />
            </div>
          </div>

          <pre className="p-4 bg-slate-950 text-slate-100 text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[300px] code-scroll">
            <code>{sdfXml}</code>
          </pre>
        </section>
      </div>

      {/* Hardware BOM Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            권장 하드웨어 구성표 (BOM · 1기체 기준)
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            합계 {totalBomWeightG.toLocaleString()} g · ${totalBomUsd.toLocaleString()} (참고 단가)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-2.5 px-4 font-medium">구성 요소</th>
                <th className="py-2.5 px-4 font-medium">추천 모델</th>
                <th className="py-2.5 px-4 font-medium">핵심 사양</th>
                <th className="py-2.5 px-4 font-medium">역할</th>
                <th className="py-2.5 px-4 font-medium text-right">중량</th>
                <th className="py-2.5 px-4 font-medium text-right">예상가</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {HARDWARE_BOM.map((item) => (
                <tr key={item.subsystem} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    {item.subsystem}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-800 whitespace-nowrap">
                    {item.model}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{item.spec}</td>
                  <td className="py-2.5 px-4 text-slate-600">{item.role}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {item.weightG} g
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    ${item.unitUsd}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td colSpan={4} className="py-2.5 px-4">
                  합계 ({selectedSwarmCount}대 스웜 구축 시 예상 BOM: $
                  {(totalBomUsd * selectedSwarmCount).toLocaleString()})
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                  {totalBomWeightG.toLocaleString()} g
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                  ${totalBomUsd.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};
