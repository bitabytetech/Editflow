'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Film,
  Plus,
  Trash2,
  FolderOpen,
  Clock,
  Sparkles,
  LogOut,
  ShieldCheck,
  X,
  Search,
  User,
} from 'lucide-react';
import type { Project, ProjectTemplate, Resolution, UserProfile } from '@editflow/shared-types';
import { getBuiltInTemplates } from '@editflow/editor-core';
import { Button, Badge } from '@editflow/ui';
import { api, getAuthToken, getStoredUser, subscribeAuthChange } from '@/lib/api';

const RESOLUTION_PRESETS: Array<{ label: string; resolution: Resolution }> = [
  { label: '1080p HD (16:9)', resolution: { width: 1920, height: 1080, label: '1080p HD' } },
  { label: '9:16 Vertical (Reels)', resolution: { width: 1080, height: 1920, label: '9:16 Vertical' } },
  { label: '1:1 Square (1080×1080)', resolution: { width: 1080, height: 1080, label: '1:1 Square' } },
  { label: '4K UHD (3840×2160)', resolution: { width: 3840, height: 2160, label: '4K UHD' } },
];

const FPS_OPTIONS: Array<24 | 25 | 30 | 50 | 60> = [24, 25, 30, 50, 60];

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);

  // New project form state
  const [title, setTitle] = useState('Untitled Video');
  const [resIdx, setResIdx] = useState(0);
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(30);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl_blank_1080p');

  useEffect(() => {
    const sync = () => setUser(getAuthToken() ? getStoredUser() : null);
    sync();
    if (getAuthToken()) {
      void api.auth.me().then((verified) => setUser(verified));
    }
    return subscribeAuthChange(sync);
  }, []);

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.projects.list(),
  });

  const templatesQuery = useQuery({
    queryKey: ['templates'],
    queryFn: () => api.templates.list(),
    initialData: getBuiltInTemplates,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const templates = templatesQuery.data ?? getBuiltInTemplates();
      const tpl: ProjectTemplate | undefined = templates.find((t) => t.id === selectedTemplateId);
      const isCustomBlank = selectedTemplateId === 'tpl_blank_1080p' || !tpl;

      if (isCustomBlank) {
        return api.projects.create({
          title: title.trim() || 'Untitled Video',
          resolution: RESOLUTION_PRESETS[resIdx].resolution,
          fps,
        });
      }

      return api.projects.create({
        title: title.trim() || tpl.name,
        template: {
          ...tpl,
          resolution: RESOLUTION_PRESETS[resIdx].resolution,
          fps,
        },
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setShowNewModal(false);
      router.push(`/editor/${encodeURIComponent(res.project.id)}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.projects.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const handleLogout = async () => {
    await api.auth.logout();
    setUser(null);
    router.push('/auth');
  };

  const projects: Project[] = (projectsQuery.data?.projects ?? []).filter((p) =>
    p.title.toLowerCase().includes(search.trim().toLowerCase())
  );
  
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                <Film className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight">BitaByte Studio</span>
            </Link>
            <span className="text-zinc-700">/</span>
            <span className="text-sm font-medium text-zinc-300">Projects Dashboard</span>
            <Badge tone="indigo">
              <ShieldCheck className="w-3 h-3 mr-1" />
              Browser Storage
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg">
                <User className="w-3.5 h-3.5 text-indigo-400" />
                <span>{user.name}</span>
              </div>
            ) : (
              <Link
                href="/auth"
                className="text-xs text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg"
              >
                Sign In to Export
              </Link>
            )}

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}

            <Button variant="primary" size="md" onClick={() => setShowNewModal(true)}>
              <Plus className="w-4 h-4" />
              New Project
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Your Projects</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Create and edit projects privately in your browser. Sign in only when ready to export.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {projectsQuery.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-52 rounded-2xl border border-zinc-800 bg-zinc-900/40 animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-6 h-6 text-indigo-400" />
            </div>
            <h2 className="text-lg font-semibold text-white">No projects yet</h2>
            <p className="text-sm text-zinc-400 mt-1 max-w-md mx-auto">
              Start a blank 1080p/4K timeline or pick a YouTube/Reels template to begin editing.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="primary" onClick={() => setShowNewModal(true)}>
                <Plus className="w-4 h-4" />
                Create First Project
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="group rounded-2xl border border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 transition-all overflow-hidden flex flex-col"
              >
                <div
                  onClick={() => router.push(`/editor/${encodeURIComponent(proj.id)}`)}
                  className="h-36 bg-gradient-to-br from-zinc-900 via-indigo-950/30 to-zinc-950 border-b border-zinc-800/80 p-4 flex flex-col justify-between cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="indigo">
                      {proj.resolution.width}×{proj.resolution.height}
                    </Badge>
                    <span className="text-[11px] font-mono text-zinc-400">{proj.fps} FPS</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>{proj.timeline.clips.length} clips</span>
                    <span className="font-mono">{proj.timeline.durationSec.toFixed(1)}s</span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-semibold text-white truncate">{proj.title}</h3>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <Clock className="w-3 h-3" />
                      <span>Updated {new Date(proj.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <Link
                      href={`/editor/${encodeURIComponent(proj.id)}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600/90 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Open Editor
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(proj.id)}
                      disabled={deleteMutation.isPending}
                      title="Delete project"
                      className="p-2 rounded-lg bg-zinc-800 hover:bg-red-600/20 hover:text-red-400 text-zinc-400 border border-zinc-700/80 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Create New Project</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Project Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="My Awesome Video"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Resolution
                  </label>
                  <select
                    value={resIdx}
                    onChange={(e) => setResIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {RESOLUTION_PRESETS.map((preset, idx) => (
                      <option key={preset.label} value={idx}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Frame Rate
                  </label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 25 | 30 | 50 | 60)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {FPS_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f} FPS
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">
                  Starting Template
                </label>
                <div className="grid grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                  {(templatesQuery.data ?? getBuiltInTemplates()).map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-indigo-600/15 border-indigo-500 text-white'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{tpl.name}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          {tpl.category} • {tpl.resolution.width}×{tpl.resolution.height}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 flex items-center justify-end gap-2.5 bg-zinc-950/60">
              <Button variant="ghost" onClick={() => setShowNewModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? 'Creating...' : 'Create & Open Editor'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
