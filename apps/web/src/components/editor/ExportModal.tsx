'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
  ExportProgress,
  ExportResolutionPreset,
  ExportSettings,
  UserProfile,
} from '@editflow/shared-types';
import { ExportRenderer } from '@editflow/rendering-engine';
import { renderOfflineAudio } from '@editflow/audio-engine';
import { Button } from '@editflow/ui';
import { AuthForm } from '@/components/auth/AuthForm';
import {
  api,
  getAuthToken,
  getStoredUser,
  isAuthenticated,
  subscribeAuthChange,
} from '@/lib/api';
import { useEditorStore } from '@/store/editorStore';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

const PRESET_DIMENSIONS: Record<ExportResolutionPreset, { width: number; height: number }> = {
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '1440p': { width: 2560, height: 1440 },
  '4k': { width: 3840, height: 2160 },
};

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose }) => {
  const project = useEditorStore((s) => s.project);
  const mediaElements = useEditorStore((s) => s.mediaElements);
  const audioBuffers = useEditorStore((s) => s.audioBuffers);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [verifyingAuth, setVerifyingAuth] = useState(false);

  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [preset, setPreset] = useState<ExportResolutionPreset>('1080p');
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(project?.fps ?? 30);
  const [bitrateMbps, setBitrateMbps] = useState(8);
  const [filename, setFilename] = useState(
    () => (project?.title ?? 'bitabyte-studio-export').replace(/[^a-zA-Z0-9_-]/g, '_')
  );

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const syncLocal = () => {
      setCurrentUser(getAuthToken() ? getStoredUser() : null);
    };
    syncLocal();
    return subscribeAuthChange(syncLocal);
  }, []);

  useEffect(() => {
    if (!open) return;
    const token = getAuthToken();
    if (!token) {
      setCurrentUser(null);
      return;
    }

    let cancelled = false;
    setVerifyingAuth(true);
    void api.auth
      .me()
      .then((verified) => {
        if (!cancelled) {
          setCurrentUser(verified);
        }
      })
      .finally(() => {
        if (!cancelled) setVerifyingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open || !project) return null;

  const isPortrait = project.resolution.height > project.resolution.width;
  const baseDims = PRESET_DIMENSIONS[preset];
  const width = isPortrait ? baseDims.height : baseDims.width;
  const height = isPortrait ? baseDims.width : baseDims.height;

  const handleStartExport = async () => {
    setError(null);
    if (!isAuthenticated()) {
      setCurrentUser(null);
      setError('Please sign in to export your video.');
      return;
    }

    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setExporting(true);
    setProgress({
      phase: 'preparing',
      progress: 0,
      currentFrame: 0,
      totalFrames: Math.max(1, Math.ceil(project.timeline.durationSec * fps)),
      message: 'Initializing export pipeline...',
    });

    const settings: ExportSettings = {
      format,
      resolutionPreset: preset,
      width,
      height,
      fps,
      videoBitrateMbps: bitrateMbps,
      audioBitrateKbps: 192,
      filename: `${filename.trim() || 'bitabyte-studio-export'}.${format}`,
    };

    try {
      const renderer = new ExportRenderer({
        timeline: project.timeline,
        mediaElements,
        settings,
        backgroundColor: project.backgroundColor,
        renderAudio: async (tl) => {
          if (audioBuffers.size === 0) return null;
          return renderOfflineAudio(tl, audioBuffers, 44100);
        },
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });

      const result = await renderer.export();
      const url = URL.createObjectURL(result.blob);
      setDownloadUrl(url);
      setDownloadName(result.filename);

      // Trigger automatic browser download
      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      a.click();

      // Record export history locally in browser storage
      void api.exports.create({
        projectId: project.id,
        settings,
        status: 'completed',
        progress: 100,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Export cancelled.');
      } else {
        setError(err instanceof Error ? err.message : 'Export failed');
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const isLoggedIn = Boolean(currentUser);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#162B52] bg-[#0A162E] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#162B52] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              {!isLoggedIn && !verifyingAuth && <Lock className="w-4 h-4 text-[#00A0F0]" />}
              {isLoggedIn ? 'Export Video' : 'Sign In to Export'}
            </h2>
            <p className="text-xs text-zinc-400">
              {isLoggedIn
                ? 'Client-side WebCodecs & OfflineAudio render (zero server upload)'
                : 'Account required to export • Your media stays private in your browser'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#0B1B3B] disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {verifyingAuth && !isLoggedIn ? (
          <div className="p-8 flex flex-col items-center justify-center gap-3 text-xs text-zinc-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#00A0F0]" />
            <span>Checking account session...</span>
          </div>
        ) : !isLoggedIn ? (
          <div className="p-5">
            <AuthForm
              compact
              initialMode="login"
              title="Sign in to unlock export"
              subtitle="Your timeline edits and media files stay right here in your browser—sign in or create a free account to render and download."
              onSuccess={(user) => {
                setCurrentUser(user);
                setError(null);
              }}
            />
          </div>
        ) : (
          <>
            <div className="p-5 space-y-4 text-xs">
              <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  Signed in as <strong>{currentUser?.name}</strong>
                </span>
                <span className="text-[11px] text-emerald-400/80">Export unlocked</span>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Filename</label>
                <input
                  type="text"
                  value={filename}
                  disabled={exporting}
                  onChange={(e) => setFilename(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white focus:outline-none focus:border-[#00A0F0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Format</label>
                  <select
                    value={format}
                    disabled={exporting}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                    className="w-full px-3 py-2 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white"
                  >
                    <option value="mp4">MP4 (H.264 / AAC)</option>
                    <option value="webm">WebM (VP9 / Opus)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Resolution</label>
                  <select
                    value={preset}
                    disabled={exporting}
                    onChange={(e) => setPreset(e.target.value as ExportResolutionPreset)}
                    className="w-full px-3 py-2 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white"
                  >
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                    <option value="1440p">1440p QHD</option>
                    <option value="4k">4K UHD</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Frame Rate</label>
                  <select
                    value={fps}
                    disabled={exporting}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 25 | 30 | 50 | 60)}
                    className="w-full px-3 py-2 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white"
                  >
                    {[24, 25, 30, 50, 60].map((f) => (
                      <option key={f} value={f}>
                        {f} FPS
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-medium mb-1">
                    Bitrate ({bitrateMbps} Mbps)
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={30}
                    value={bitrateMbps}
                    disabled={exporting}
                    onChange={(e) => setBitrateMbps(Number(e.target.value))}
                    className="w-full mt-2 accent-[#F07000]"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#050C1B]/80 border border-[#162B52] flex items-center justify-between text-[11px] text-zinc-400">
                <span>Output Dimensions</span>
                <span className="font-mono text-zinc-200">
                  {width}×{height} • {fps}fps
                </span>
              </div>

              {/* Progress */}
              {progress && (exporting || progress.phase === 'completed') && (
                <div className="p-3 rounded-xl bg-[#050C1B] border border-[#162B52] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-200 flex items-center gap-1.5">
                      {exporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A0F0]" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      {progress.message}
                    </span>
                    <span className="font-mono text-[#00A0F0]">
                      {Math.round(progress.progress)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-[#F07000] transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.max(0, progress.progress))}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    Frame {progress.currentFrame} / {progress.totalFrames}
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {downloadUrl && !exporting && (
                <a
                  href={downloadUrl}
                  download={downloadName}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download {downloadName}
                </a>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#162B52] flex items-center justify-end gap-2.5 bg-[#050C1B]/80">
              {exporting ? (
                <Button variant="danger" onClick={handleCancel}>
                  Cancel Export
                </Button>
              ) : (
                <>
                  <Button variant="ghost" onClick={onClose}>
                    Close
                  </Button>
                  <Button variant="primary" onClick={handleStartExport}>
                    <Download className="w-4 h-4" />
                    Start Export
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
