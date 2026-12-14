import Link from 'next/link';
import {
  ArrowRight,
  AudioWaveform,
  Layers,
  Sparkles,
  Wand2,
  Zap,
  Play,
  Sliders,
  Download,
} from 'lucide-react';
import { getBuiltInTemplates } from '@editflow/editor-core';
import { BrandLogo } from '@/components/brand/BrandLogo';

export default function LandingPage() {
  const templates = getBuiltInTemplates();

  const features = [
    {
      icon: Layers,
      title: 'Multi-Track Timeline',
      description:
        'Precision video, overlay, text, sticker, and audio tracks with snap-to-grid, ripple-free trimming, split, merge, and keyframe animation.',
      accent: 'text-[#00A0F0] bg-[#00A0F0]/10 border-[#00A0F0]/25',
    },
    {
      icon: Wand2,
      title: 'Real-Time Color & FX',
      description:
        'Live Canvas2D compositor with 10+ cinematic presets, color grading, Gaussian blur, RGB glitch, vignette, and green-screen Chroma Key.',
      accent: 'text-[#F07000] bg-[#F07000]/10 border-[#F07000]/25',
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
      accent: 'text-[#F07000] bg-[#F07000]/10 border-[#F07000]/25',
    },
    {
      icon: Sparkles,
      title: 'Smart AI Assistant',
      description:
        'Context-aware timeline diagnostics for intro titles, audio fades, crossfade transitions, plus built-in Web Speech TTS voiceover preview.',
      accent: 'text-[#00A0F0] bg-[#00A0F0]/10 border-[#00A0F0]/25',
    },
    {
      icon: Zap,
      title: 'Zero-Upload Privacy',
      description:
        'Your media never leaves your browser (IndexedDB & localStorage). Edit freely as a guest and verify your email only when exporting.',
      accent: 'text-[#38BDF8] bg-[#002050]/80 border-[#00A0F0]/30',
    },
  ];

  return (
    <div className="min-h-screen bg-[#050C1B] text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#162B52] bg-[#050C1B]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center">
            <BrandLogo size="md" showBadge badgeText="Video Studio" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-zinc-300">
            <a href="#features" className="hover:text-[#00A0F0] transition-colors">
              Features
            </a>
            <a href="#templates" className="hover:text-[#00A0F0] transition-colors">
              Templates
            </a>
            <Link href="/dashboard" className="hover:text-[#00A0F0] transition-colors">
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/auth"
              className="text-sm text-zinc-200 hover:text-white px-3 py-1.5 rounded-lg border border-[#162B52] hover:border-[#00A0F0]/60 bg-[#0A162E] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/editor/quick-start"
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-[#F07000] hover:bg-[#ff7f14] text-white px-4 py-2 rounded-lg shadow-lg shadow-[#F07000]/25 transition-all"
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
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[820px] h-[440px] bg-[#00A0F0]/15 blur-[130px] rounded-full" />
          <div className="absolute top-24 right-1/4 w-[380px] h-[280px] bg-[#F07000]/12 blur-[120px] rounded-full" />
        </div>

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0A162E] border border-[#162B52] text-xs text-zinc-200 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-[#00A0F0]" />
            <span>BitaByte Technologies • Browser-Native Multi-Track Video Studio</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Edit Video at the{' '}
            <span className="bg-gradient-to-r from-[#00A0F0] via-white to-[#F07000] bg-clip-text text-transparent">
              Speed of Thought
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-zinc-300 max-w-2xl mx-auto leading-relaxed">
            BitaByte Studio combines a precision multi-track timeline, Web Audio mixer, keyframe
            animations, and zero-upload client-side rendering—keeping every video private on your
            device.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/editor/quick-start"
              className="inline-flex items-center gap-2 bg-[#F07000] hover:bg-[#ff7f14] text-white font-semibold px-6 py-3 rounded-xl shadow-xl shadow-[#F07000]/30 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Editor Free
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 bg-[#002050] hover:bg-[#0A2F6E] text-white border border-[#00A0F0]/40 font-semibold px-6 py-3 rounded-xl transition-all"
            >
              Open Dashboard
            </Link>
          </div>

          {/* Sleek Editor Workspace Preview Card */}
          <div className="mt-14 rounded-2xl border border-[#162B52] bg-[#060F21] shadow-2xl shadow-black/60 overflow-hidden text-left">
            <div className="h-10 px-4 border-b border-[#162B52] flex items-center justify-between bg-[#0A162E]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F07000]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#00A0F0]" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-3 text-xs text-zinc-300 font-medium">
                  Product_Launch_4K.mp4
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-zinc-400">1920×1080 • 60 FPS</span>
                <span className="px-2.5 py-0.5 rounded bg-[#F07000] text-[11px] font-semibold text-white">
                  Export MP4
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 h-64 sm:h-72 border-b border-[#162B52]">
              <div className="col-span-3 border-r border-[#162B52] p-3 hidden sm:flex flex-col gap-2 bg-[#081327]">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Media & Assets
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-14 rounded-lg bg-[#002050]/90 border border-[#00A0F0]/40 flex items-center justify-center text-[10px] text-[#38BDF8]">
                    Intro_Clip.mp4
                  </div>
                  <div className="h-14 rounded-lg bg-[#F07000]/15 border border-[#F07000]/40 flex items-center justify-center text-[10px] text-[#FF9333]">
                    Synth_Beat.wav
                  </div>
                  <div className="h-14 rounded-lg bg-[#0B1B3B] border border-[#162B52] flex items-center justify-center text-[10px] text-zinc-300">
                    B-Roll_02.mp4
                  </div>
                  <div className="h-14 rounded-lg bg-[#0B1B3B] border border-[#162B52] flex items-center justify-center text-[10px] text-zinc-300">
                    Logo_Overlay.png
                  </div>
                </div>
              </div>
              <div className="col-span-12 sm:col-span-6 bg-black flex flex-col items-center justify-center relative p-4">
                <div className="w-full max-w-sm aspect-video rounded-lg bg-gradient-to-br from-[#002050] via-[#061534] to-[#040B1A] border border-[#00A0F0]/35 flex flex-col items-center justify-center shadow-inner">
                  <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                    BITABYTE <span className="text-[#F07000]">STUDIO</span>
                  </span>
                  <span className="text-xs text-[#00A0F0] mt-1">
                    Real-time Canvas2D + WebAudio Engine
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-zinc-400 font-mono">
                  <span className="text-[#00A0F0]">00:00:04:12</span>
                  <div className="w-32 h-1 rounded-full bg-[#12264B] overflow-hidden">
                    <div className="w-1/2 h-full bg-[#F07000]" />
                  </div>
                  <span>00:00:15:00</span>
                </div>
              </div>
              <div className="col-span-3 border-l border-[#162B52] p-3 hidden sm:flex flex-col gap-2.5 bg-[#081327]">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                  <span>Inspector</span>
                  <Sliders className="w-3.5 h-3.5 text-[#00A0F0]" />
                </div>
                <div className="space-y-2">
                  <div className="h-2 rounded bg-[#12264B] w-3/4" />
                  <div className="h-1.5 rounded bg-[#F07000] w-full" />
                  <div className="h-2 rounded bg-[#12264B] w-1/2 mt-3" />
                  <div className="h-1.5 rounded bg-[#00A0F0] w-4/5" />
                  <div className="h-2 rounded bg-[#12264B] w-2/3 mt-3" />
                  <div className="h-1.5 rounded bg-emerald-500/70 w-2/3" />
                </div>
              </div>
            </div>

            {/* Mock Timeline Tracks */}
            <div className="p-3 space-y-2 bg-[#050C1B]">
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-400">VIDEO 1</span>
                <div className="flex-1 h-7 rounded bg-[#0A162E] relative overflow-hidden flex items-center gap-1 px-1">
                  <div className="h-5 w-2/5 rounded bg-[#002050] border border-[#00A0F0]/60 text-[10px] px-2 flex items-center text-white truncate">
                    Intro_Clip.mp4
                  </div>
                  <div className="h-5 w-1/3 rounded bg-[#002050]/80 border border-[#00A0F0]/40 text-[10px] px-2 flex items-center text-white truncate">
                    B-Roll_02.mp4
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-400">TEXT 1</span>
                <div className="flex-1 h-6 rounded bg-[#0A162E] relative overflow-hidden flex items-center px-8">
                  <div className="h-4 w-1/3 rounded bg-[#00A0F0]/80 border border-[#00A0F0] text-[10px] px-2 flex items-center text-white truncate">
                    BITABYTE STUDIO
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] font-mono text-zinc-400">AUDIO 1</span>
                <div className="flex-1 h-6 rounded bg-[#0A162E] relative overflow-hidden flex items-center px-1">
                  <div className="h-4 w-4/5 rounded bg-[#F07000]/80 border border-[#F07000] text-[10px] px-2 flex items-center text-white truncate">
                    Synth_Beat.wav (Waveform)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 px-6 border-t border-[#162B52] bg-[#040A17]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Built for Creators & Teams
            </h2>
            <p className="mt-3 text-zinc-400">
              Every tool you need from rough cut to final 4K master — running smoothly in your
              browser with zero media uploads.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-6 rounded-2xl bg-[#0A162E]/75 border border-[#162B52] hover:border-[#00A0F0]/50 transition-colors"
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
      <section id="templates" className="py-20 px-6 border-t border-[#162B52]">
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
              className="text-sm font-medium text-[#00A0F0] hover:text-[#38BDF8] inline-flex items-center gap-1"
            >
              View all in Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {templates.map((tpl) => (
              <Link
                key={tpl.id}
                href={`/editor/new?template=${encodeURIComponent(tpl.id)}`}
                className="group rounded-2xl border border-[#162B52] bg-[#0A162E]/70 hover:border-[#F07000]/70 hover:bg-[#0B1B3B] transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-3">
                    <span className="px-2 py-0.5 rounded-full bg-[#002050] text-[#38BDF8] border border-[#00A0F0]/35">
                      {tpl.category}
                    </span>
                    <span className="font-mono text-zinc-400">
                      {tpl.resolution.width}×{tpl.resolution.height}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white group-hover:text-[#F07000] transition-colors">
                    {tpl.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#162B52] flex items-center justify-between text-xs text-zinc-400">
                  <span>{tpl.fps} FPS</span>
                  <span className="inline-flex items-center gap-1 text-[#F07000] font-medium">
                    Use Template <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#162B52] py-8 px-6 text-center text-xs text-[#8A94A6]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span>© 2026 BitaByte Technologies (bitabyte.in) — BitaByte Studio</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-white">
              Dashboard
            </Link>
            <Link href="/auth" className="hover:text-white">
              Account
            </Link>
            <Link href="/editor/quick-start" className="hover:text-white">
              Editor
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
