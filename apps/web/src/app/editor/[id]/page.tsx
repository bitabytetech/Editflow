'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createNewProject, getBuiltInTemplates } from '@editflow/editor-core';
import { api, upsertLocalProject } from '@/lib/api';
import { hydrateStoredMedia } from '@/lib/mediaStorage';
import { useEditorStore } from '@/store/editorStore';
import { EditorHeader } from '@/components/editor/EditorHeader';
import { LeftSidebar } from '@/components/editor/LeftSidebar';
import { PreviewCanvas } from '@/components/editor/PreviewCanvas';
import { InspectorPanel } from '@/components/editor/InspectorPanel';
import { TimelinePanel } from '@/components/editor/TimelinePanel';
import { ExportModal } from '@/components/editor/ExportModal';

function EditorWorkspaceInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const projectId = decodeURIComponent(params?.id ?? 'quick-start');
  const templateId = searchParams.get('template');

  const [loading, setLoading] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);

  const project = useEditorStore((s) => s.project);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const setProject = useEditorStore((s) => s.setProject);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const registerMediaAsset = useEditorStore((s) => s.registerMediaAsset);

  // Load or initialize project + hydrate IndexedDB media
  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      try {
        // Hydrate local IndexedDB media first
        const storedMedia = await hydrateStoredMedia();
        if (!cancelled) {
          for (const item of storedMedia) {
            registerMediaAsset(item.asset, item.element, item.audioBuffer);
          }
        }

        if (projectId === 'new' || projectId === 'quick-start') {
          const templates = getBuiltInTemplates();
          const tpl = templateId
            ? templates.find((t) => t.id === templateId)
            : templates.find((t) => t.id === 'tpl_youtube_intro');
          const res = await api.projects.create({
            title: tpl ? tpl.name : 'Quick Start Project',
            template: tpl,
          });
          if (!cancelled) {
            setProject(res.project);
            setSaveStatus(res.offline ? 'offline' : 'saved');
            router.replace(`/editor/${encodeURIComponent(res.project.id)}`);
          }
          return;
        }

        const res = await api.projects.get(projectId);
        if (cancelled) return;

        if (res.project) {
          setProject(res.project);
          setSaveStatus(res.offline ? 'offline' : 'saved');
        } else {
          const fallback = createNewProject('Untitled Project', { id: projectId });
          upsertLocalProject(fallback);
          setProject(fallback);
          setSaveStatus('offline');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [projectId, templateId, router, setProject, setSaveStatus, registerMediaAsset]);

  const handleSave = useCallback(async () => {
    const current = useEditorStore.getState().project;
    if (!current) return;
    setSaveStatus('saving');
    try {
      const res = await api.projects.update(current.id, {
        title: current.title,
        description: current.description,
        resolution: current.resolution,
        fps: current.fps,
        backgroundColor: current.backgroundColor,
        timeline: current.timeline,
      });
      setSaveStatus(res.offline ? 'offline' : 'saved');
    } catch {
      upsertLocalProject(current);
      setSaveStatus('offline');
    }
  }, [setSaveStatus]);

  // Debounced auto-save
  useEffect(() => {
    if (saveStatus !== 'unsaved') return;
    const timer = setTimeout(() => {
      void handleSave();
    }, 2500);
    return () => clearTimeout(timer);
  }, [saveStatus, handleSave]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      const state = useEditorStore.getState();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        state.undo();
        return;
      }
      if ((mod && e.shiftKey && e.key.toLowerCase() === 'z') || (mod && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        state.redo();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        state.setIsPlaying(!state.isPlaying);
      } else if (e.key.toLowerCase() === 's' && !mod) {
        e.preventDefault();
        state.splitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (state.selectedClipId) {
          e.preventDefault();
          state.deleteSelected();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const fps = state.project?.fps ?? 30;
        state.setPlayheadSec(Math.max(0, state.playheadSec - 1 / fps));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const fps = state.project?.fps ?? 30;
        state.setPlayheadSec(state.playheadSec + 1 / fps);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave]);

  if (loading || !project) {
    return (
      <div className="h-screen w-screen bg-[#09090b] flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        <span className="text-sm">Loading BitaByte Studio...</span>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#09090b] text-zinc-100">
      <EditorHeader onSave={() => void handleSave()} onOpenExport={() => setExportOpen(true)} />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftSidebar />
        <PreviewCanvas />
        <InspectorPanel />
      </div>

      <TimelinePanel />

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-[#09090b] flex items-center justify-center text-zinc-400">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        </div>
      }
    >
      <EditorWorkspaceInner />
    </Suspense>
  );
}
