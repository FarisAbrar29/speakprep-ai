'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildRecordedAudioBlob,
  createBestAudioRecorder,
} from '@/lib/audioRecorder';
import { getSavedApiKey } from '@/lib/storage';
import { playSpeech, TtsAccent, TtsEngine } from '@/lib/ttsClient';
import { ShadowingEvaluation } from '@/types/ielts';

interface ShadowingModalProps {
  isOpen: boolean;
  targetText: string;
  phonetic?: string;
  onClose: () => void;
}

export function ShadowingModal({
  isOpen,
  targetText,
  phonetic,
  onClose,
}: ShadowingModalProps) {
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [engine, setEngine] = useState<TtsEngine>('gemini');
  const [accent, setAccent] = useState<TtsAccent>('en-GB');
  const [rate, setRate] = useState<number>(0.92);
  const [playingNative, setPlayingNative] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [evaluation, setEvaluation] = useState<ShadowingEvaluation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cleanupResources = () => {
    const prevTts = ttsHandleRef.current;
    ttsHandleRef.current = null;
    prevTts?.stop();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleClose = () => {
    cleanupResources();
    setPlayingNative(false);
    setRecording(false);
    setEvaluation(null);
    setError(null);
    setRecordSeconds(0);
    onClose();
  };

  useEffect(() => {
    return () => cleanupResources();
  }, []);

  if (!isOpen) return null;

  const handlePlayNative = () => {
    if (playingNative) {
      ttsHandleRef.current?.stop();
      setPlayingNative(false);
      return;
    }
    ttsHandleRef.current = playSpeech({
      text: targetText,
      engine,
      voiceName: 'Kore',
      accent,
      lang: 'en',
      rate,
      onStart: () => setPlayingNative(true),
      onEnd: () => setPlayingNative(false),
    });
  };

  const evaluateBlob = async (blob: Blob) => {
    setAnalyzing(true);
    setError(null);
    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('audio', blob, 'shadowing.webm');
      formData.append('targetText', targetText);

      const res = await fetch('/api/shadowing', {
        method: 'POST',
        headers: {
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: formData,
      });

      const data = (await res.json()) as {
        evaluation?: ShadowingEvaluation;
        error?: string;
      };

      if (!res.ok || !data.evaluation) {
        throw new Error(data.error ?? 'Gagal menilai pelafalan Anda.');
      }
      setEvaluation(data.evaluation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setAnalyzing(false);
    }
  };

  const startRecording = async () => {
    if (recording || analyzing) return;
    ttsHandleRef.current?.stop();
    setPlayingNative(false);
    setError(null);
    setEvaluation(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const { recorder, mimeType: selectedMime } = createBestAudioRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = buildRecordedAudioBlob(
          chunksRef.current,
          recorder.mimeType,
          selectedMime
        );
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (blob.size > 0) {
          void evaluateBlob(blob);
        }
      };

      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Gagal mengakses mikrofon. Pastikan izin mikrofon aktif di browser.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const wordStatusClass = (status: string) => {
    if (status === 'good') {
      return 'border-accent-strong/50 bg-accent/25 text-foreground';
    }
    if (status === 'close') {
      return 'border-streak/50 bg-streak/15 text-streak';
    }
    return 'border-danger/50 bg-danger/15 text-danger';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="paper paper-ink max-h-[90vh] w-full max-w-xl overflow-y-auto bg-card p-6 text-foreground space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                Mode Shadowing &amp; Pelafalan Native
              </h2>
              <p className="text-xs text-muted-foreground">
                Dengar contoh native, lalu tirukan sejelas mungkin untuk dinilai AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Target Sentence Box */}
        <div className="rounded-xl border border-border bg-muted/55 p-4 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Target Ucap:
          </p>
          <p className="prose-reading text-base font-bold text-foreground">
            &ldquo;{targetText}&rdquo;
          </p>
          {phonetic && (
            <p className="font-mono text-xs text-accent-strong">/{phonetic}/</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handlePlayNative}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-muted"
            >
              {playingNative ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current text-danger" />
                  Stop Audio
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-accent-strong" />
                  Dengar Native
                </>
              )}
            </button>

            <select
              value={accent}
              onChange={(e) => setAccent(e.target.value as TtsAccent)}
              className="rounded-xl border border-input bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
            >
              <option value="en-GB">British (UK)</option>
              <option value="en-US">American (US)</option>
              <option value="en-AU">Australian (AU)</option>
            </select>

            <select
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="rounded-xl border border-input bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
            >
              <option value={0.85}>0.85x (Pelan)</option>
              <option value={0.92}>0.92x (Natural)</option>
              <option value={1.0}>1.0x (Normal)</option>
            </select>

            <select
              value={engine}
              onChange={(e) => setEngine(e.target.value as TtsEngine)}
              className="rounded-xl border border-input bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
            >
              <option value="gemini">Gemini TTS</option>
              <option value="browser">Browser TTS</option>
            </select>
          </div>
        </div>

        {/* Recording Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-foreground">
              {recording
                ? `Merekam tiruan Anda... (${recordSeconds} dtk)`
                : analyzing
                  ? 'Gemini AI sedang menilai pelafalan & intonasi...'
                  : 'Rekam suara Anda menirukan teks di atas'}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Gunakan intonasi dan penekanan suku kata seperti audio contoh.
            </p>
          </div>

          {recording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-xl border border-danger bg-danger px-4 py-2.5 text-xs font-bold text-white hover:brightness-95"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop &amp; Nilai Pelafalan
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={analyzing}
              className="stamp-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
            >
              {analyzing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              {analyzing
                ? 'Menilai...'
                : evaluation
                  ? 'Rekam Ulang'
                  : 'Rekam Tiruan'}
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 p-3 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        {/* Evaluation Result */}
        {evaluation && (
          <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-accent-strong" />
                <div>
                  <p className="text-sm font-extrabold text-foreground">
                    Akurasi Shadowing: {evaluation.overallScore}%
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Setara Pronunciation Band {evaluation.bandEquivalent.toFixed(1)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEvaluation(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Hasil
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Feedback Per Kata (Hijau: Jelas • Oranye: Hampir • Merah: Perlu Poles):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.wordFeedback.map((wf, idx) => (
                  <span
                    key={`${wf.word}-${idx}`}
                    title={wf.tipId ?? ''}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${wordStatusClass(
                      wf.status
                    )}`}
                  >
                    {wf.word}
                  </span>
                ))}
              </div>
            </div>

            {evaluation.wordFeedback.some((w) => w.tipId) && (
              <div className="space-y-1 rounded-xl border border-border bg-card p-3 text-xs">
                <p className="font-bold text-foreground">Detail Koreksi Kata:</p>
                <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                  {evaluation.wordFeedback
                    .filter((w) => w.tipId && w.status !== 'good')
                    .map((w, idx) => (
                      <li key={idx}>
                        <strong className="text-foreground">{w.word}:</strong> {w.tipId}
                      </li>
                    ))}
                </ul>
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <p className="text-muted-foreground">
                <strong>Terdengar AI:</strong> &ldquo;{evaluation.heardTranscript}&rdquo;
              </p>
              <p className="text-foreground">
                <strong>Intonasi &amp; Ritme:</strong> {evaluation.intonationNoteId}
              </p>
              <p className="font-semibold text-accent-strong">
                Saran Latihan Berikutnya: {evaluation.nextTipId}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
