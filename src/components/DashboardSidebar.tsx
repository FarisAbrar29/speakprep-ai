'use client';

import Link from 'next/link';
import {
  BookOpen,
  Compass,
  FileText,
  HardDriveDownload,
  Headphones,
  KeyRound,
  Layers,
  LayoutDashboard,
  MessageCircle,
  MessageSquarePlus,
  Mic,
  Play,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { AccountButton } from '@/components/AccountButton';
import { ThemeToggle } from '@/components/ThemeToggle';

interface DashboardSidebarProps {
  hasByok: boolean;
  unmasteredVocabCount: number;
  onOpenApiKey: () => void;
  onOpenBackup: () => void;
  onOpenFeedback: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function DashboardSidebar({
  hasByok,
  unmasteredVocabCount,
  onOpenApiKey,
  onOpenBackup,
  onOpenFeedback,
  mobileOpen,
  onCloseMobile,
}: DashboardSidebarProps) {
  const mainLinks = [
    {
      href: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      iconClass: 'text-foreground',
      active: true,
    },
    {
      href: '/practice?mode=part2',
      label: 'Speaking',
      icon: Mic,
      iconClass: 'text-skill-speaking',
      active: false,
    },
    {
      href: '/talk',
      label: '1v1 AI Talk',
      icon: MessageCircle,
      iconClass: 'text-skill-speaking',
      active: false,
    },
    {
      href: '/reading',
      label: 'Reading Lab',
      icon: BookOpen,
      iconClass: 'text-skill-reading',
      active: false,
    },
    {
      href: '/listening',
      label: 'Listening Studio',
      icon: Headphones,
      iconClass: 'text-skill-listening',
      active: false,
    },
    {
      href: '/writing',
      label: 'AI Writing',
      icon: FileText,
      iconClass: 'text-skill-writing',
      active: false,
    },
    {
      href: '/mock',
      label: 'Full Mock Exam',
      icon: Trophy,
      iconClass: 'text-streak',
      active: false,
    },
  ];

  const renderSidebarBody = (showCloseButton: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-foreground/75 bg-accent text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)]">
            <Mic className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="font-display block truncate text-sm font-extrabold tracking-tight text-foreground">
              SpeakPrep AI
            </span>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              IELTS Field Journal
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {showCloseButton && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu"
              className="rounded-xl border border-border bg-background p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Speaking CTA */}
      <div className="px-3.5 pt-4 pb-2">
        <Link
          href="/practice?mode=part2"
          onClick={onCloseMobile}
          className="stamp-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Mulai Speaking
        </Link>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Menu Utama
          </p>
          {mainLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                  item.active
                    ? 'border-foreground/30 bg-accent/25 font-bold text-foreground'
                    : 'border-transparent font-semibold text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${item.iconClass}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Pendukung
          </p>
          <Link
            href="/vocab"
            onClick={onCloseMobile}
            className="flex items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-border hover:bg-muted/70 hover:text-foreground"
          >
            <span className="flex items-center gap-2.5">
              <Layers className="h-4 w-4 shrink-0 text-skill-reading" />
              <span>Vocab Deck</span>
            </span>
            {unmasteredVocabCount > 0 && (
              <span className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-accent-foreground tabular-nums">
                {unmasteredVocabCount}
              </span>
            )}
          </Link>
          <Link
            href="/placement"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-border hover:bg-muted/70 hover:text-foreground"
          >
            <Compass className="h-4 w-4 shrink-0 text-accent-strong" />
            <span>Tes Penempatan</span>
          </Link>
          <Link
            href="/settings"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-border hover:bg-muted/70 hover:text-foreground"
          >
            <Settings className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span>Pengaturan Akun</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenFeedback();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-semibold text-muted-foreground transition hover:border-border hover:bg-muted/70 hover:text-foreground"
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0 text-skill-writing" />
            <span>Beri Masukan / Bug</span>
          </button>
        </div>
      </nav>

      {/* Bottom Account & Settings Footer */}
      <div className="space-y-2 border-t border-border p-3.5">
        <AccountButton fullWidth />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenApiKey();
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition ${
              hasByok
                ? 'border-accent-strong bg-accent/20 text-foreground'
                : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{hasByok ? 'BYOK Aktif' : 'API Key'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenBackup();
            }}
            title="Backup & Pindah Perangkat"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-[11px] font-semibold text-foreground transition hover:bg-muted"
          >
            <HardDriveDownload className="h-3.5 w-3.5 shrink-0 text-skill-reading" />
            <span>Backup</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Left Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col border-r border-border bg-card">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
