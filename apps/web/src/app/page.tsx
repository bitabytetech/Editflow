import Link from 'next/link';
import {
  ArrowRight,
  AudioWaveform,
  Film,
  Layers,
  Sparkles,
  Wand2,
  Zap,
  Play,
  Sliders,
  Download,
} from 'lucide-react';
import { getBuiltInTemplates } from '@editflow/editor-core';

export default function LandingPage() {
  const templates = getBuiltInTemplates();

  const features = [
    {
      icon: Layers,
      title: 'Multi-Track Timeline',
      description:
        'Precision video, overlay, text, sticker, and audio tracks with snap-to-grid, ripple-free trimming, split, merge, and keyframe animation.',
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      icon: Wand2,
      title: 'Real-Time Color & FX',
      description:
        'Live Canvas2D compositor with 10+ cinematic presets, color grading, Gaussian blur, RGB glitch, vignette, and green-screen Chroma Key.',
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      icon: AudioWaveform,
      title: 'Web Audio Studio',
      description:
        'Real-time waveform visualization, 3-band EQ, voice enhancer, pan, fades, built-in synth music generator, and live mic voiceover recorder.',
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      icon: Download,
      title: 'Client-Side MP4 & WebM',
      description:
        'Hardware-accelerated WebCodecs & OfflineAudioContext rendering up to 4K 60fps directly in your browser with zero server wait.',
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      icon: Sparkles,
      title: 'Smart AI Assistant',
      description:
        'Context-aware timeline diagnostics for intro titles, audio fades, crossfade transitions, plus built-in Web Speech TTS voiceover preview.',
      accent: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
    {
      icon: Zap,
      title: 'Local-First Reliability',
      description:
        'Zero server video uploads — your media stays strictly in your browser (IndexedDB & localStorage). Edit as a guest and sign in only to export.',
      accent: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Film className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">BitaByte Studio</span>
            <span className="hidden sm:inline-flex text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              BitaByte.in
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-zinc-400">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#templates" className="hover:text-white transition-colors">
              Templates
            </a>
            <Link href="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/auth"
              className="text-sm text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/editor/quick-start"
              className="inline-flex items-center gap-1.5 text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg shadow-lg shadow-indigo-600/25 transition-all"
            >
              Launch Editor
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-24 px-6">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[420px] bg-indigo-600/20 blur-[130px] rounded-full" />
          <div className="absolute top-20 right-1/4 w-[360px] h-[280px] bg-purple-600/10 blur-[110px] rounded-full" />
        </div>

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Browser-Native Multi-Track Video Engine • Up to 4K 60fps Export</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Edit Video at the{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-purple-400 bg-clip-text text-transparent">
              Speed of Thought
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            BitaByte Studio by BitaByte Technologies combines the intuitive workflow of modern social editors with a real
            multi-track timeline, Web Audio mixer, keyframe animations, and zero-upload client-side
            rendering.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/editor/quick-start"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 py-3 rounded-xl shadow-xl shadow-indigo-600/30 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Editor
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-zinc-700 font-semibold px-6 py-3 rounded-xl transition-all"
            >
              Open Dashboard
            </Link>
          </div>

          {/* Sleek Editor Workspace Preview Card */}
          <div className="mt-14 rounded-2xl border border-zinc-800 bg-zinc-950/90 shadow-2xl shadow-black/60 overflow-hidden text-left">
            <div className="h-10 px-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/70">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-3 text-xs text-zinc-400 font-medium">
                  Product_Launch_4K.mp4
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-zinc-500">1920×1080 • 60 FPS</span>
                <span className="px-2.5 py-0.5 rounded bg-indigo-600 text-[11px] font-medium text-white">
                  Export MP4
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 h-64 sm:h-72 border-b border-zinc-800">
              <div className="col-span-3 border-r border-zinc-800 p-3 hidden sm:flex flex-col gap-2 bg-zinc-900/30">
                <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Media & Assets
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-14 rounded-lg bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center text-[10px] text-indigo-300">
                    Intro_Clip.mp4
                  </div>
                  <div className="h-14 rounded-lg bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-[10px] text-emerald-300">
                    Synth_Beat.wav
                  </div>
                  <div className="h-14 rounded-lg bg-zinc-800/80 border border-zinc-700/70 flex items-center justify-center text-[10px] text-zinc-400">
                    B-Roll_02.mp4
                  </div>
                  <div className="h-14 rounded-lg bg-zinc-800/80 border border-zinc-700/70 flex items-center justify-center text-[10px] text-zinc-400">
                    Logo_Overlay.png
                  </div>
                </div>
              </div>
              <div className="col-span-12 sm:col-span-6 bg-black flex flex-col items-center justify-center relative p-4">
                <div className="w-full max-w-sm aspect-video rounded-lg bg-gradient-to-br from-slate-900 via-indigo-950/60 to-zinc-900 border border-zinc-800 flex flex-col items-center justify-center shadow-inner">
                  <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                    BITABYTE STUDIO
                  </span>
                  <span className="text-xs text-sky-400 mt-1">
                    Real-time Canvas2D + WebAudio Engine
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-zinc-400 font-mono">
                  <span>00:00:04:12</span>
                  <div className="w-32 h-1 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="w-1/2 h-full bg-indigo-500" />
                  </div>
                  <span>00:00:15:00</span>
                </div>
              </div>
              <div className="col-span-3 border-l border-zinc-800 p-3 hidden sm:flex flex-col gap-2.5 bg-zinc-900/30">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                  <span>Inspector</span>
                  <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                </div>
                <div className="space-y-2">
                  <div className="h-2 rounded bg-zinc-800 w-3/4" />
                  <div className="h-1.5 rounded bg-indigo-500/70 w-full" />
                  <div className="h-2 rounded bg-zinc-800 w-1/2 mt-3" />
                  <div className="h-1.5 rounded bg-emerald-500/70 w-4/5" />
                  <div className="h-2 rounded bg-zinc-800 w-2/3 mt-3" />
                  <div className="h-1.5 rounded bg-sky-500/70 w-2/3" />
                </div>
              </div>
            </div>

            {/* Mock Timeline Tracks */}
            <div className="p-3 space-y-2 bg-zinc-950">
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-500">VIDEO 1</span>
                <div className="flex-1 h-7 rounded bg-zinc-900 relative overflow-hidden flex items-center gap-1 px-1">
                  <div className="h-5 w-2/5 rounded bg-indigo-600/80 border border-indigo-400/50 text-[10px] px-2 flex items-center text-white truncate">
                    Intro_Clip.mp4
                  </div>
                  <div className="h-5 w-1/3 rounded bg-indigo-600/60 border border-indigo-400/40 text-[10px] px-2 flex items-center text-white truncate">
                    B-Roll_02.mp4
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-500">TEXT 1</span>
                <div className="flex-1 h-6 rounded bg-zinc-900 relative overflow-hidden flex items-center px-8">
                  <div className="h-4 w-1/3 rounded bg-sky-500/70 border border-sky-300/50 text-[10px] px-2 flex items-center text-white truncate">
                    BITABYTE STUDIO
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-500">AUDIO 1</span>
                <div className="flex-1 h-6 rounded bg-zinc-900 relative overflow-hidden flex items-center px-1">
                  <div className="h-4 w-4/5 rounded bg-emerald-600/70 border border-emerald-400/40 text-[10px] px-2 flex items-center text-white truncate">
                    Synth_Beat.wav (Waveform)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 px-6 border-t border-zinc-800/80 bg-zinc-950/40">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Built for Creators & Editors
            </h2>
            <p className="mt-3 text-zinc-400">
              Every tool you need from rough cut to final 4K master — running smoothly in your
              browser.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${feat.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{feat.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Templates Showcase */}
      <section id="templates" className="py-20 px-6 border-t border-zinc-800/80">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-white">
                Start Faster with Templates
              </h2>
              <p className="mt-2 text-zinc-400">
                Pre-configured aspect ratios, animated titles, and multi-track timelines.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              View all in Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {templates.map((tpl) => (
              <Link
                key={tpl.id}
                href={`/editor/new?template=${encodeURIComponent(tpl.id)}`}
                className="group rounded-2xl border border-zinc-800 bg-zinc-900/50 hover:border-indigo-500/60 hover:bg-zinc-900 transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-3">
                    <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {tpl.category}
                    </span>
                    <span className="font-mono text-zinc-500">
                      {tpl.resolution.width}×{tpl.resolution.height}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white group-hover:text-indigo-300 transition-colors">
                    {tpl.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                  <span>{tpl.fps} FPS</span>
                  <span className="inline-flex items-center gap-1 text-indigo-400 font-medium">
                    Use Template <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-zinc-800/80 py-8 px-6 text-center text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 BitaByte Technologies (bitabyte.in) — BitaByte Studio</span>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-zinc-300">
              Dashboard
            </Link>
            <Link href="/auth" className="hover:text-zinc-300">
              Account
            </Link>
            <Link href="/editor/quick-start" className="hover:text-zinc-300">
              Editor
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
