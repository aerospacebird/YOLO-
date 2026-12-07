/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { Download, Menu, X } from 'lucide-react';
import { SwarmMissionView } from './components/SwarmMissionView';
import { VisionInspectorView } from './components/VisionInspectorView';
import { IrrigationDroneView } from './components/IrrigationDroneView';
import { Ros2ArchitectureView } from './components/Ros2ArchitectureView';
import { TensorRtBenchmarkView } from './components/TensorRtBenchmarkView';
import { SitlSwarmPlaybookView } from './components/SitlSwarmPlaybookView';
import { ExportModal } from './components/ExportModal';
import { exportFullEngineeringBundle } from './utils/exportBundle';
import { PHOTO_VERIFIED_CROPS } from './data/fruitSchemas';
import type { AppTab, FruitCategoryKey, ZoneSummary } from './types/crazyYolo';

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'swarm', label: '미션·스웜' },
  { id: 'vision', label: '성숙도 탐지' },
  { id: 'irrigation', label: '관수·시듦' },
  { id: 'ros2', label: 'ROS2·코드' },
  { id: 'tensorrt', label: 'TensorRT' },
  { id: 'sitl', label: 'SITL·구축' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('swarm');
  const [activeFruit, setActiveFruit] = useState<FruitCategoryKey>('tomato');
  const [selectedFruits, setSelectedFruits] = useState<FruitCategoryKey[]>(() => [
    ...PHOTO_VERIFIED_CROPS,
  ]);
  const [yamlMode, setYamlMode] = useState<'single_multiclass' | 'per_fruit_router'>(
    'single_multiclass'
  );
  const [zoneSummaries, setZoneSummaries] = useState<ZoneSummary[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  const handleToggleFruit = useCallback((key: FruitCategoryKey) => {
    setSelectedFruits((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  }, []);

  const handleExportBundle = useCallback(() => {
    exportFullEngineeringBundle({
      selectedFruits,
      yamlMode,
      zoneSummaries,
    });
    notify('전체 ROS2·Colab·TensorRT·Gazebo 통합 스크립트(crazy_yolo_drone_bundle.sh)를 저장했습니다.');
  }, [selectedFruits, yamlMode, zoneSummaries, notify]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleSelectTab('swarm')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CRAZY YOLO
          </button>

          {/* Zone 2: Concise single-line text navigation links */}
          <nav
            aria-label="주요 메뉴"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`relative py-4 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (plus mobile menu trigger on <md) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              내보내기 / .ipynb
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-md"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full text-left px-3 py-2.5 text-sm rounded-md whitespace-nowrap ${
                    active
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setExportModalOpen(true);
              }}
              className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-md"
            >
              <Download className="w-3.5 h-3.5" />
              내보내기 / .ipynb
            </button>
          </div>
        )}
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'swarm' && (
          <SwarmMissionView
            activeFruit={activeFruit}
            onChangeFruit={setActiveFruit}
            onZoneSummariesChange={setZoneSummaries}
            onNotify={notify}
            onOpenVision={() => handleSelectTab('vision')}
          />
        )}

        {activeTab === 'vision' && (
          <VisionInspectorView
            activeFruit={activeFruit}
            onChangeFruit={setActiveFruit}
            onNotify={notify}
            onOpenColabExport={() => setExportModalOpen(true)}
          />
        )}

        {activeTab === 'irrigation' && <IrrigationDroneView onNotify={notify} />}

        {activeTab === 'ros2' && (
          <Ros2ArchitectureView
            selectedFruits={selectedFruits}
            onToggleFruit={handleToggleFruit}
            onSetSelectedFruits={setSelectedFruits}
            yamlMode={yamlMode}
            onChangeYamlMode={setYamlMode}
            onNotify={notify}
            onExportAll={handleExportBundle}
            onOpenColabExport={() => setExportModalOpen(true)}
          />
        )}

        {activeTab === 'tensorrt' && <TensorRtBenchmarkView onNotify={notify} />}

        {activeTab === 'sitl' && <SitlSwarmPlaybookView onNotify={notify} />}
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>CRAZY YOLO 대한민국 24종 과수·스마트팜 성숙도 · 시듦 관수 드론 통합 워크벤치</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectTab('irrigation')}
              className="hover:text-slate-900 transition-colors"
            >
              관수·시듦 드론
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('ros2')}
              className="hover:text-slate-900 transition-colors"
            >
              코드 템플릿
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('sitl')}
              className="hover:text-slate-900 transition-colors"
            >
              하드웨어 BOM
            </button>
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="text-teal-700 font-medium hover:underline"
            >
              Colab .ipynb / 패키지 다운로드
            </button>
          </div>
        </div>
      </footer>

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExportShellBundle={handleExportBundle}
        selectedFruits={selectedFruits}
        zoneSummaries={zoneSummaries}
        onNotify={notify}
      />

      {/* Accessible Non-Blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-2.5 rounded-md text-xs shadow-lg border border-slate-700"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
