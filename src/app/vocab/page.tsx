'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  Layers,
  Library,
  List,
  Mic,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ShadowingModal } from '@/components/ShadowingModal';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  ALL_STARTER_WORDS,
  STARTER_VOCAB_DECKS,
  StarterVocabWord,
} from '@/data/vocab';
import { formatDueStatus, isCardDue, previewSrsLabel, SrsRating } from '@/lib/srs';
import {
  CLOUD_SYNCED_EVENT,
  deleteVocabCard,
  getVocabCards,
  rateVocabCardSrs,
  saveVocabCard,
  toggleVocabMastered,
} from '@/lib/storage';
import { VocabCard, VocabCardKind } from '@/types/ielts';

type ViewTab = 'drill' | 'list' | 'starter';
type FilterMode = 'all' | 'vocab' | 'pronunciation' | 'unmastered';

export default function VocabDeckPage() {
  const cardRef = useRef<HTMLDivElement>(null);

  const [cards, setCards] = useState<VocabCard[]>([]);
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<ViewTab>('drill');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [drillScope, setDrillScope] = useState<'due' | 'all'>('due');
  const [drillIndex, setDrillIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shadowTarget, setShadowTarget] = useState<{
    text: string;
    phonetic?: string;
  } | null>(null);

  // Starter Decks state
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    STARTER_VOCAB_DECKS[0]?.id ?? 'academic-core'
  );
  const [starterSearch, setStarterSearch] = useState('');

  // Manual add form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newKind, setNewKind] = useState<VocabCardKind>('vocab');
  const [newTerm, setNewTerm] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newNoteId, setNewNoteId] = useState('');
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setCards(getVocabCards());
      setNowMs(Date.now());
      setMounted(true);
    });
    const handleCloudSynced = () => {
      setCards(getVocabCards());
      setNowMs(Date.now());
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const refreshCards = useCallback(() => {
    setCards(getVocabCards());
    setNowMs(Date.now());
  }, []);

  const speakTerm = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const scoreVoice = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      const l = v.lang.toLowerCase();
      let s = l.startsWith('en') ? 50 : 0;
      if (n.includes('natural')) s += 50;
      if (n.includes('online')) s += 40;
      if (n.includes('google')) s += 35;
      return s;
    };
    const best = voices
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
    if (best) utterance.voice = best;
    utterance.lang = best?.lang ?? 'en-US';
    utterance.rate = 0.94;
    window.speechSynthesis.speak(utterance);
  };

  const savedTermSet = useMemo(() => {
    return new Set(cards.map((c) => c.term.trim().toLowerCase()));
  }, [cards]);

  const dueCards = useMemo(() => {
    if (!mounted) return [];
    return cards.filter((c) => isCardDue(c, nowMs));
  }, [cards, mounted, nowMs]);

  const drillCards = useMemo(() => {
    if (drillScope === 'due') {
      return dueCards;
    }
    const unmastered = cards.filter((c) => !c.mastered);
    return unmastered.length > 0 ? unmastered : cards;
  }, [cards, drillScope, dueCards]);

  const activeCard =
    drillCards.length > 0 ? drillCards[drillIndex % drillCards.length] : null;
  const activeCardId = activeCard?.id ?? null;

  useEffect(() => {
    if (!mounted || tab !== 'drill' || !activeCardId) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { y: 12, opacity: 0, scale: 0.98 },
        { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' }
      );
    }, cardRef);
    return () => ctx.revert();
  }, [activeCardId, flipped, mounted, tab]);

  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      if (filter === 'vocab') return c.kind === 'vocab';
      if (filter === 'pronunciation') return c.kind === 'pronunciation';
      if (filter === 'unmastered') return !c.mastered;
      return true;
    });
  }, [cards, filter]);

  const activeStarterDeck = useMemo(
    () =>
      STARTER_VOCAB_DECKS.find((d) => d.id === selectedDeckId) ??
      STARTER_VOCAB_DECKS[0],
    [selectedDeckId]
  );

  const visibleStarterWords = useMemo(() => {
    const base = activeStarterDeck?.words ?? [];
    const q = starterSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        w.meaningId.toLowerCase().includes(q) ||
        w.definitionEn.toLowerCase().includes(q)
    );
  }, [activeStarterDeck, starterSearch]);

  const stats = useMemo(() => {
    const total = cards.length;
    const mastered = cards.filter((c) => c.mastered).length;
    return { total, mastered, toReview: dueCards.length };
  }, [cards, dueCards.length]);

  const handleNextCard = () => {
    setFlipped(false);
    setDrillIndex((i) => (drillCards.length > 0 ? (i + 1) % drillCards.length : 0));
  };

  const handleRateSrs = (id: string, rating: SrsRating) => {
    rateVocabCardSrs(id, rating);
    refreshCards();
    setFlipped(false);
  };

  const handleToggleMastered = (id: string) => {
    toggleVocabMastered(id);
    refreshCards();
    setFlipped(false);
  };

  const handleDelete = (id: string) => {
    deleteVocabCard(id);
    refreshCards();
  };

  const handleSaveStarterWord = (w: StarterVocabWord) => {
    saveVocabCard({
      kind: 'vocab',
      term: w.word,
      noteId: `${w.meaningId} — ${w.definitionEn} | Contoh: ${w.exampleSentence}`,
      source: 'manual',
    });
    refreshCards();
  };

  const handleSaveTop5FromDeck = () => {
    const candidates = (activeStarterDeck?.words ?? []).filter(
      (w) => !savedTermSet.has(w.word.toLowerCase())
    );
    candidates.slice(0, 5).forEach((w) => {
      saveVocabCard({
        kind: 'vocab',
        term: w.word,
        noteId: `${w.meaningId} — ${w.definitionEn} | Contoh: ${w.exampleSentence}`,
        source: 'manual',
      });
    });
    refreshCards();
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newNoteId.trim()) return;
    saveVocabCard({
      kind: newKind,
      term: newTerm.trim(),
      phonetic: newPhonetic.trim() || undefined,
      noteId: newNoteId.trim(),
      source: 'manual',
    });
    setNewTerm('');
    setNewPhonetic('');
    setNewNoteId('');
    setShowAddForm(false);
    refreshCards();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <BookOpen className="h-3 w-3" />
              Vocab &amp; Pronunciation
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Kartu
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {/* Title + KPI Row */}
        <section className="space-y-4">
          <div>
            <h1 className="display-sm text-foreground">
              Personal <span className="hl">Vocab Deck</span> &amp; Starter Library
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Kumpulkan koreksi kalimat Anda atau impor langsung dari {ALL_STARTER_WORDS.length} kosakata kurasi IELTS Quest.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="paper p-4">
              <p className="text-xs text-muted-foreground">Kartu Saya</p>
              <p className="mt-1 text-2xl font-extrabold text-foreground tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="paper p-4">
              <p className="text-xs text-muted-foreground">Sudah Hafal</p>
              <p className="mt-1 text-2xl font-extrabold text-accent-strong tabular-nums">
                {stats.mastered}
              </p>
            </div>
            <div className="paper p-4">
              <p className="text-xs text-muted-foreground">Jatuh Tempo SRS</p>
              <p className="mt-1 text-2xl font-extrabold text-streak tabular-nums">
                {stats.toReview}
              </p>
            </div>
          </div>
        </section>

        {/* Manual Add Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddManual}
            className="paper paper-ink space-y-3 p-5"
          >
            <h2 className="text-sm font-bold text-foreground">Tambah Kartu Manual</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as VocabCardKind)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none"
              >
                <option value="vocab">Vocabulary / Phrase</option>
                <option value="pronunciation">Pronunciation</option>
              </select>
              <input
                type="text"
                required
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Kata / Frasa English (misal: comfortable)"
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
              />
              <input
                type="text"
                value={newPhonetic}
                onChange={(e) => setNewPhonetic(e.target.value)}
                placeholder="Fonetik opsional (misal: komf-tuh-buhl)"
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                required
                value={newNoteId}
                onChange={(e) => setNewNoteId(e.target.value)}
                placeholder="Penjelasan singkat dalam Bahasa Indonesia..."
                className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
              />
              <button
                type="submit"
                className="stamp-btn rounded-xl px-5 py-2 text-xs"
              >
                Simpan Kartu
              </button>
            </div>
          </form>
        )}

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setTab('drill')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'drill'
                  ? 'bg-accent text-accent-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Flashcard Drill
            </button>
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'list'
                  ? 'bg-accent text-accent-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Deck Saya ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('starter')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'starter'
                  ? 'bg-accent text-accent-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Library className="h-3.5 w-3.5" />
              Starter Decks ({ALL_STARTER_WORDS.length} Kata)
            </button>
          </div>
        </div>

        {/* Starter Decks Tab (15 curated decks, 304 words) */}
        {tab === 'starter' ? (
          <section className="space-y-4">
            <div className="paper p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    15 Tema Kosakata Kurasi IELTS Quest
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Klik kata untuk simpan ke Deck Saya lalu latih lewat Flashcard Drill.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveTop5FromDeck}
                  className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Simpan 5 Kata Deck Ini
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STARTER_VOCAB_DECKS.map((deck) => (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => setSelectedDeckId(deck.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      selectedDeckId === deck.id
                        ? 'border-foreground bg-accent text-accent-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {deck.title} ({deck.words.length})
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={starterSearch}
                  onChange={(e) => setStarterSearch(e.target.value)}
                  placeholder={`Cari kata di deck ${activeStarterDeck?.title ?? ''}...`}
                  className="w-full rounded-xl border border-input bg-background py-2 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {visibleStarterWords.map((w) => {
                const isSaved = savedTermSet.has(w.word.toLowerCase());
                return (
                  <div
                    key={w.id}
                    className="paper flex flex-col justify-between gap-3 p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="text-base font-extrabold text-foreground">
                              {w.word}
                            </h3>
                            <span className="text-[11px] italic text-muted-foreground">
                              {w.partOfSpeech}
                            </span>
                            <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-bold text-foreground tabular-nums">
                              {w.level} • Band {w.bandTarget}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-accent-strong">
                            {w.meaningId}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => speakTerm(w.word)}
                            aria-label={`Dengar pengucapan ${w.word}`}
                            className="rounded-lg border border-border bg-background p-1.5 text-foreground hover:bg-muted"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveStarterWord(w)}
                            disabled={isSaved}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                              isSaved
                                ? 'border-accent-strong/40 bg-accent/25 text-foreground'
                                : 'border-border bg-background text-foreground hover:bg-muted'
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <Check className="h-3 w-3 text-accent-strong" />
                                Tersimpan
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-3 w-3" />
                                Simpan
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground">{w.definitionEn}</p>
                      <p className="prose-reading rounded-lg bg-muted/70 px-2.5 py-1.5 text-xs italic text-foreground">
                        “{w.exampleSentence}”
                      </p>

                      {w.collocations.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {w.collocations.slice(0, 3).map((col) => (
                            <span
                              key={col}
                              className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : cards.length === 0 ? (
          /* Empty Personal Deck State */
          <div className="paper border-dashed p-10 text-center space-y-3">
            <p className="text-sm font-bold text-foreground">
              Deck pribadi Anda masih kosong!
            </p>
            <p className="mx-auto max-w-md text-xs text-muted-foreground">
              Ambil kosakata siap pakai dari tab{' '}
              <button
                type="button"
                onClick={() => setTab('starter')}
                className="font-bold text-accent-strong underline"
              >
                Starter Decks (304 Kata)
              </button>
              , atau klik <strong>&ldquo;Simpan&rdquo;</strong> saat berlatih di{' '}
              <Link href="/talk" className="font-bold text-streak underline">
                1v1 AI Talk
              </Link>
              , Speaking, maupun Writing.
            </p>
          </div>
        ) : tab === 'drill' ? (
          /* Flashcard Drill View with SRS + Shadowing */
          <section className="mx-auto max-w-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-border bg-muted p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDrillScope('due');
                    setDrillIndex(0);
                    setFlipped(false);
                  }}
                  className={`rounded-lg px-3 py-1 font-bold transition ${
                    drillScope === 'due'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Jatuh Tempo ({dueCards.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrillScope('all');
                    setDrillIndex(0);
                    setFlipped(false);
                  }}
                  className={`rounded-lg px-3 py-1 font-bold transition ${
                    drillScope === 'all'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Semua Kartu ({cards.length})
                </button>
              </div>
              {activeCard && (
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Status: {mounted ? formatDueStatus(activeCard, nowMs) : '...'}
                </span>
              )}
            </div>

            {!activeCard ? (
              <div className="paper space-y-3 border-dashed p-8 text-center">
                <p className="text-sm font-bold text-foreground">
                  Semua kartu jatuh tempo hari ini sudah selesai diulang! 🎉
                </p>
                <p className="text-xs text-muted-foreground">
                  Sistem SRS menjadwalkan ulang kartu Anda otomatis sesuai tingkat kesulitannya. Anda tetap bisa melatih semua kartu di tab &ldquo;Semua Kartu&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setDrillScope('all')}
                  className="stamp-btn rounded-xl px-4 py-2 text-xs"
                >
                  Latih Semua Kartu
                </button>
              </div>
            ) : (
              <>
                <div
                  ref={cardRef}
                  onClick={() => setFlipped((f) => !f)}
                  className="paper paper-ink cursor-pointer p-8 text-center transition hover:brightness-[0.99]"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="sticker">
                      {activeCard.kind === 'pronunciation' ? 'Pronunciation' : 'Vocabulary'}
                    </span>
                    <span className="font-semibold text-muted-foreground">
                      Sumber: {activeCard.source.toUpperCase()}
                    </span>
                  </div>

                  <div className="my-8 space-y-3">
                    <h2 className="display-sm text-foreground">{activeCard.term}</h2>
                    {activeCard.phonetic && (
                      <p className="font-mono text-sm font-semibold text-accent-strong">
                        /{activeCard.phonetic}/
                      </p>
                    )}

                    {flipped ? (
                      <div className="mt-5 space-y-2 rounded-2xl border border-border bg-muted p-4 text-left">
                        {activeCard.original && (
                          <p className="text-xs text-danger">
                            Sebelumnya: <span className="line-through">{activeCard.original}</span>
                          </p>
                        )}
                        <p className="text-xs leading-relaxed text-foreground">
                          {activeCard.noteId}
                        </p>
                      </div>
                    ) : (
                      <p className="pt-2 text-xs text-muted-foreground">
                        Klik kartu untuk melihat penjelasan &amp; catatan perbaikan
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakTerm(activeCard.term);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <Volume2 className="h-4 w-4 text-accent-strong" />
                      Dengar
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShadowTarget({
                          text: activeCard.term,
                          phonetic: activeCard.phonetic,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-accent-strong/50 bg-accent/20 px-3.5 py-2 text-xs font-bold text-foreground hover:brightness-95"
                    >
                      <Mic className="h-3.5 w-3.5 text-accent-strong" />
                      Latih Ucapkan
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFlipped((f) => !f);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      {flipped ? 'Tutup' : 'Balik Kartu'}
                    </button>
                  </div>
                </div>

                {/* SRS Interval Rating Buttons */}
                <div className="paper space-y-2 p-3.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-foreground">
                      Nilai Ingatan (Jadwal SRS Otomatis):
                    </span>
                    <button
                      type="button"
                      onClick={handleNextCard}
                      className="inline-flex items-center gap-1 font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Lewati <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        {
                          rating: 'again' as const,
                          label: 'Lupa',
                          cls: 'border-danger/50 bg-danger/10 text-danger hover:bg-danger/20',
                        },
                        {
                          rating: 'hard' as const,
                          label: 'Sulit',
                          cls: 'border-streak/50 bg-streak/10 text-streak hover:bg-streak/20',
                        },
                        {
                          rating: 'good' as const,
                          label: 'Bagus',
                          cls: 'border-skill-reading/50 bg-skill-reading/10 text-skill-reading hover:bg-skill-reading/20',
                        },
                        {
                          rating: 'easy' as const,
                          label: 'Mudah',
                          cls: 'border-accent-strong/50 bg-accent/25 text-foreground hover:brightness-95',
                        },
                      ]
                    ).map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        onClick={() => handleRateSrs(activeCard.id, btn.rating)}
                        className={`flex flex-col items-center rounded-xl border px-2 py-2 text-xs font-bold transition ${btn.cls}`}
                      >
                        <span>{btn.label}</span>
                        <span className="text-[10px] font-medium opacity-85 tabular-nums">
                          {previewSrsLabel(activeCard, btn.rating)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        ) : (
          /* List View */
          <section className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'unmastered', label: 'Perlu Diulang' },
                  { key: 'vocab', label: 'Vocabulary' },
                  { key: 'pronunciation', label: 'Pronunciation' },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    filter === f.key
                      ? 'border-foreground bg-accent text-accent-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {filteredCards.map((c) => (
                <div
                  key={c.id}
                  className="paper flex flex-col justify-between gap-3 p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground">
                          {c.kind === 'pronunciation' ? 'Pronunciation' : 'Vocab'} •{' '}
                          {c.source.toUpperCase()}
                        </span>
                        {mounted && (
                          <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {formatDueStatus(c, nowMs)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakTerm(c.term)}
                          aria-label="Dengar pengucapan"
                          className="rounded-lg p-1.5 text-accent-strong hover:bg-muted"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShadowTarget({ text: c.term, phonetic: c.phonetic })
                          }
                          aria-label="Latih shadowing"
                          title="Latih Ucapkan (Shadowing)"
                          className="rounded-lg p-1.5 text-skill-speaking hover:bg-muted"
                        >
                          <Mic className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleMastered(c.id)}
                          aria-label="Tandai hafal"
                          className={`rounded-lg p-1.5 hover:bg-muted ${
                            c.mastered ? 'text-accent-strong' : 'text-muted-foreground'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          aria-label="Hapus kartu"
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-bold text-foreground">{c.term}</h3>
                      {c.phonetic && (
                        <span className="font-mono text-xs text-accent-strong">
                          /{c.phonetic}/
                        </span>
                      )}
                    </div>
                    {c.original && (
                      <p className="text-[11px] text-danger line-through">{c.original}</p>
                    )}
                    <p className="text-xs leading-relaxed text-muted-foreground">{c.noteId}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <ShadowingModal
        key={shadowTarget?.text ?? 'shadow'}
        isOpen={Boolean(shadowTarget)}
        targetText={shadowTarget?.text ?? ''}
        phonetic={shadowTarget?.phonetic}
        onClose={() => setShadowTarget(null)}
      />
    </div>
  );
}
