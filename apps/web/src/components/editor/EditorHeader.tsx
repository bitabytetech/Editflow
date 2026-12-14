'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CloudOff,
  Download,
  Film,
  Loader2,
  Lock,
  Redo2,
  Save,
  Undo2,
  User,
} from 'lucide-react';
import type { UserProfile } from '@editflow/shared-types';
import { Button } from '@editflow/ui';
import { getAuthToken, getStoredUser, subscribeAuthChange } from '@/lib/api';
import { useEditorStore } from '@/store/editorStore';

interface EditorHeaderProps {
  onSave: () => void;
  onOpenExport: () => void;
}

export const EditorHeader: React.FC<EditorHeaderProps> = ({ onSave, onOpenExport }) => {
  const project = useEditorStore((s) => s.project);
  const updateProjectMeta = useEditorStore((s) => s.updateProjectMeta);
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const saveStatus = useEditorStore((s) => s.saveStatus);

  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const sync = () => setUser(getAuthToken() ? getStoredUser() : null);
    sync();
    return subscribeAuthChange(sync);
  }, []);

  return (
    <header className="h-13 shrink-0 border-b border-zinc-800 bg-zinc-950 px-3 flex items-center justify-between gap-3">
      {/* Left: Back + Brand + Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/dashboard"
          title="Back to Dashboard"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div
          title="BitaByte Studio"
          className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0"
        >
          <Film className="w-3.5 h-3.5 text-white" />
        </div>

        <input
          type="text"
          value={project?.title ?? 'Untitled Project'}
          onChange={(e) => updateProjectMeta({ title: e.target.value })}
          className="bg-transparent border border-transparent hover:border-zinc-800 focus:border-indigo-500 focus:bg-zinc-900 rounded-md px-2 py-1 text-sm font-semibold text-zinc-100 focus:outline-none truncate max-w-[200px] sm:max-w-[280px]"
        />

        {project && (
          <span className="hidden md:inline-flex text-[11px] font-mono text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md">
            {project.resolution.width}×{project.resolution.height} • {project.fps}fps
          </span>
        )}
      </div>

      {/* Center: Undo / Redo */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Right: Account Status + Save Status + Save + Export */}
      <div className="flex items-center gap-2.5">
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-zinc-400">
          {saveStatus === 'saving' && (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              <span>Saving...</span>
            </>
          )}
          {saveStatus === 'saved' && (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Saved in browser</span>
            </>
          )}
          {saveStatus === 'unsaved' && (
            <span className="text-amber-400">Unsaved changes</span>
          )}
          {saveStatus === 'offline' && (
            <>
              <CloudOff className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300">Saved in browser</span>
            </>
          )}
        </div>

        {user ? (
          <span
            title={`Signed in as ${user.email}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-lg"
          >
            <User className="w-3.5 h-3.5 text-emerald-400" />
            <span className="max-w-[110px] truncate">{user.name}</span>
          </span>
        ) : (
          <Link
            href="/auth"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-lg transition-colors"
          >
            Guest • Sign In
          </Link>
        )}

        <Button variant="secondary" size="sm" onClick={onSave}>
          <Save className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Save</span>
        </Button>

        <Button variant="primary" size="sm" onClick={onOpenExport}>
          {user ? <Download className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          <span>Export</span>
        </Button>
      </div>
    </header>
  );
};
