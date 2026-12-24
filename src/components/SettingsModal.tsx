import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Keyboard,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/AppContext';
import { NoteLabelMode } from '../theory';
import { forceRefreshAppCache } from '../utils/cacheRefresh';
import { getSystemTheme, ThemePreference } from '../utils/theme';
import { audioEngine } from '../audio/engine';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const LABEL_MODES: Array<{ id: NoteLabelMode; label: string; desc: string }> = [
  { id: 'both', label: '双标 C/Do（新手推荐）', desc: '同时看懂字母与唱名' },
  { id: 'cde', label: '纯音名 C D E', desc: '和弦标记通用' },
  { id: 'doremi', label: '固定唱名 Do Re Mi', desc: 'C=Do，对齐五线谱' },
  { id: 'degree', label: '首调级数 1 2 3', desc: '按当前调主音=1' },
  { id: 'off', label: '隐藏标注', desc: '盲弹进阶训练' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { progress, updateSettings, exportCode, importCode } = useAppStore();
  const [copied, setCopied] = useState(false);
  const [backupInput, setBackupInput] = useState('');
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentTheme: ThemePreference = progress.settings.theme ?? 'system';
  const systemTheme = getSystemTheme();
  const masterVolume = progress.settings.masterVolume ?? 0.85;
  const showQwertyHints = progress.settings.showQwertyHints ?? true;

  const THEME_OPTIONS: Array<{
    id: ThemePreference;
    label: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'system',
      label: '跟随系统',
      desc: systemTheme === 'dark' ? '当前深色' : '当前浅色',
      icon: Monitor,
    },
    { id: 'light', label: '浅色谱纸', desc: '日间清爽', icon: Sun },
    { id: 'dark', label: '护眼深色', desc: '夜间练琴', icon: Moon },
  ];

  const handleCopy = async () => {
    const code = exportCode();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setBackupInput(code);
      setImportMsg({ ok: true, text: '已生成存档码到下方文本框，请全选复制保存。' });
    }
  };

  const handleImport = () => {
    const res = importCode(backupInput);
    if (res.ok) {
      setImportMsg({ ok: true, text: '存档导入成功！进度与笔记已恢复。' });
      setBackupInput('');
    } else {
      setImportMsg({ ok: false, text: res.error });
    }
  };

  const handleForceRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await forceRefreshAppCache();
  };

  const handleVolumeChange = (pct: number) => {
    const nextVol = Math.max(0, Math.min(1, pct / 100));
    updateSettings({ masterVolume: nextVol });
    audioEngine.setMasterVolume?.(nextVol);
  };

  const handleTestTone = () => {
    if (progress.settings.silentMode) return;
    audioEngine.playPiano?.([60, 64, 67], 0.45, 0.65);
  };

  return (
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-end justify-center bg-[#0A0F1A]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="modal-panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E3E7F0] bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#141923]" />
            <h2 id="settings-modal-title" className="text-base font-bold text-[#141923]">
              排练室设置与存档
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#5A6475] hover:bg-[#F5F6FA]"
            aria-label="关闭设置"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Appearance Theme */}
        <div className="mb-5">
          <p className="mb-2 text-xs font-bold text-[#5A6475]">外观主题（五线谱保持护眼谱纸清晰度）</p>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = currentTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateSettings({ theme: opt.id })}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? 'border-[#E63973] bg-[#FDF2F6]'
                      : 'border-[#E3E7F0] bg-white hover:bg-[#F5F6FA]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${selected ? 'text-[#E63973]' : 'text-[#5A6475]'}`} />
                  <div className="mt-1.5 text-xs font-bold text-[#141923]">{opt.label}</div>
                  <div className="text-[10px] text-[#5A6475]">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Master Volume */}
        <div className="mb-5 rounded-2xl border border-[#E3E7F0] bg-[#F5F6FA] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141923]">
              <Volume2 className="h-4 w-4 text-[#E63973]" />
              合成器主音量
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#5A6475] tabular-nums">
                {Math.round(masterVolume * 100)}%
              </span>
              <button
                type="button"
                disabled={progress.settings.silentMode}
                onClick={handleTestTone}
                className="rounded-lg border border-[#E3E7F0] bg-white px-2 py-0.5 text-[11px] font-bold text-[#141923] hover:border-[#E63973] disabled:opacity-45"
              >
                试听
              </button>
            </div>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={Math.round(masterVolume * 100)}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            aria-label="合成器主音量"
            className="w-full accent-[#E63973]"
          />
          {progress.settings.silentMode && (
            <p className="mt-1 text-[11px] text-[#5A6475]">当前处于静音模式，恢复声音后即按此音量发声。</p>
          )}
        </div>

        {/* Label mode */}
        <div className="mb-5">
          <p className="mb-2 text-xs font-bold text-[#5A6475]">乐器键位文字显示</p>
          <div className="grid grid-cols-2 gap-2">
            {LABEL_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => updateSettings({ noteLabelMode: m.id })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  progress.settings.noteLabelMode === m.id
                    ? 'border-[#E63973] bg-[#FDF2F6]'
                    : 'border-[#E3E7F0] bg-white hover:bg-[#F5F6FA]'
                }`}
              >
                <div className="text-xs font-bold text-[#141923]">{m.label}</div>
                <div className="mt-0.5 text-[11px] text-[#5A6475]">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="mb-5 space-y-2.5">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E3E7F0] p-3">
            <div>
              <div className="text-xs font-bold text-[#141923]">静音通勤学习模式</div>
              <div className="text-[11px] text-[#5A6475]">彻底关闭全站发声，坐地铁/没带耳机也能安心刷题</div>
            </div>
            <input
              type="checkbox"
              checked={progress.settings.silentMode}
              onChange={(e) => updateSettings({ silentMode: e.target.checked })}
              className="h-4 w-4 accent-[#E63973]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E3E7F0] p-3">
            <div>
              <div className="text-xs font-bold text-[#141923]">闯关自由探索解锁</div>
              <div className="text-[11px] text-[#5A6475]">开启后可直接体验全部 8 章 32 关，不强制按顺序</div>
            </div>
            <input
              type="checkbox"
              checked={progress.settings.freeUnlock}
              onChange={(e) => updateSettings({ freeUnlock: e.target.checked })}
              className="h-4 w-4 accent-[#E63973]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E3E7F0] p-3">
            <div>
              <div className="text-xs font-bold text-[#141923]">贝斯指板翻转（低头看琴视角）</div>
              <div className="text-[11px] text-[#5A6475]">默认标准 TAB（G弦在上）；开启后最粗 E 弦在上</div>
            </div>
            <input
              type="checkbox"
              checked={progress.settings.bassFlipView}
              onChange={(e) => updateSettings({ bassFlipView: e.target.checked })}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E3E7F0] p-3">
            <div>
              <div className="text-xs font-bold text-[#141923]">钢琴键盘显示电脑键帽提示</div>
              <div className="text-[11px] text-[#5A6475]">桌面端工坊钢琴上标注 A-L / W-O 键位，键盘直接弹奏</div>
            </div>
            <input
              type="checkbox"
              checked={showQwertyHints}
              onChange={(e) => updateSettings({ showQwertyHints: e.target.checked })}
              className="h-4 w-4 accent-[#D98A16]"
            />
          </label>
        </div>

        {/* Desktop Shortcuts quick reference */}
        <div className="mb-5 rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#141923]">
            <Keyboard className="h-3.5 w-3.5 text-[#5A6475]" />
            桌面快捷操作
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#5A6475]">
            <div><kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">Ctrl+K</kbd> 乐理图鉴</div>
            <div><kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">Space</kbd> 播放/暂停</div>
            <div><kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">[</kbd> / <kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">]</kbd> 扒谱设 A/B 点</div>
            <div><kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">←</kbd> / <kbd className="rounded border border-[#E3E7F0] bg-white px-1 py-0.5 font-mono text-[10px]">→</kbd> 进退 2 秒</div>
          </div>
        </div>

        {/* Backup / Restore */}
        <div className="rounded-2xl border border-[#E3E7F0] bg-[#F5F6FA] p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#141923]">跨设备存档码（本地免登录）</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg bg-[#141923] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#2A3346]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已复制' : '复制存档码'}
            </button>
          </div>
          <textarea
            rows={2}
            value={backupInput}
            onChange={(e) => setBackupInput(e.target.value)}
            placeholder="把旧设备复制的 OTOGAKU1:... 存档码粘在这里导入"
            className="w-full rounded-xl border border-[#E3E7F0] bg-white p-2 text-xs text-[#141923] focus:border-[#E63973] focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#5A6475]">
              <Download className="mr-1 inline h-3 w-3" />
              换手机前复制一份防丢
            </span>
            <button
              type="button"
              onClick={handleImport}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E3E7F0] bg-white px-3 py-1 text-xs font-semibold text-[#141923] hover:bg-[#FDE4EE] hover:text-[#E63973]"
            >
              <Upload className="h-3.5 w-3.5" />
              导入恢复
            </button>
          </div>
          {importMsg && (
            <p className={`mt-2 text-xs font-medium ${importMsg.ok ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
              {importMsg.text}
            </p>
          )}
        </div>

        {/* Force clear PWA cache & reload without touching localStorage */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E3E7F0] bg-white p-3.5">
          <div>
            <div className="text-xs font-bold text-[#141923]">更新版本 / 强制清缓存刷新</div>
            <div className="mt-0.5 text-[11px] text-[#5A6475]">
              清理 PWA 离线旧缓存并重拉最新版，不会清除你的学习进度
            </div>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleForceRefresh()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FDF2F6] px-3 py-2 text-xs font-bold text-[#E63973] ring-1 ring-[#F9C6D8] hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? '刷新中...' : '强制刷新'}
          </button>
        </div>
      </div>
    </div>
  );
};
