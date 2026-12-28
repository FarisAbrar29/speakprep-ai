'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildRecordedAudioBlob,
  createBestAudioRecorder,
  getAudioFileExtension,
} from '@/lib/audioRecorder';
import { getSavedApiKey } from '@/lib/storage';
import { playSpeech, TtsEngine, TtsVoiceName } from '@/lib/ttsClient';
import { CoachPersona, SpeakingSession } from '@/types/ielts';

interface ChatMessage {
  role: 'user' | 'coach';
  text: string;
}

interface CoachDebriefProps {
  session: SpeakingSession;
}

const PERSONA_OPTIONS: { value: CoachPersona; label: string }[] = [
  { value: 'buddy', label: 'Santai & Bercanda' },
  { value: 'coach', label: 'Supportive Coach' },
  { value: 'strict', label: 'Strict Examiner' },
];

const QUICK_PROMPTS = [
  'Roasting dong jawaban saya tadi haha, apa yang paling lucu atau aneh?',
  'Kenapa skor Pronunciation saya segitu? Kasih tips simpelnya dong.',
  'Coba kasih contoh kalimat jawaban yang lebih santai tapi tetap Band 8!',
];

export function CoachDebrief({ session }: CoachDebriefProps) {
  const [persona, setPersona] = useState<CoachPersona>(session.persona ?? 'buddy');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceEngine, setVoiceEngine] = useState<TtsEngine>('gemini');
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      if (ttsHandleRef.current) {
        ttsHandleRef.current.stop();
        ttsHandleRef.current = null;
      }
    };
  }, []);

  const speakReply = (text: string) => {
    if (!autoSpeak || !text.trim()) return;
    if (ttsHandleRef.current) {
      ttsHandleRef.current.stop();
      ttsHandleRef.current = null;
    }
    const voiceName: TtsVoiceName =
      persona === 'buddy' ? 'Puck' : persona === 'strict' ? 'Fenrir' : 'Kore';
    const vibe = persona === 'buddy' ? 'sarcastic' : 'chill';
    ttsHandleRef.current = playSpeech({
      text,
      engine: voiceEngine,
      voiceName,
      lang: 'id',
      vibe,
      rate: 1.02,
    });
  };

  const sessionSummary = `Topic: ${session.topic} (${session.mode})
Overall Band: ${session.evaluation.overallBand}
Fluency: ${session.evaluation.criteria.fluencyCoherence.score}, Lexical: ${session.evaluation.criteria.lexicalResource.score}, Grammar: ${session.evaluation.criteria.grammaticalRange.score}, Pronunciation: ${session.evaluation.criteria.pronunciation.score}
Candidate Transcript: "${session.evaluation.transcript}"
Key Improvements: ${session.evaluation.improvementsId.join('; ')}`;

  const sendToCoach = async (payload: { text?: string; audio?: Blob }) => {
    setLoading(true);
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('persona', persona);
      formData.append('sessionSummary', sessionSummary);
      formData.append('history', JSON.stringify(messages));

      if (payload.text) {
        formData.append('userText', payload.text);
      }
      if (payload.audio) {
        const ext = getAudioFileExtension(payload.audio.type);
        formData.append('audio', payload.audio, `coach-voice.${ext}`);
      }

      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: {
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: formData,
      });

      const data = (await res.json()) as {
        userMessageTranscript?: string;
        coachReply?: string;
        error?: string;
      };

      if (!res.ok || !data.coachReply) {
        throw new Error(data.error ?? 'Gagal mendapatkan balasan Coach.');
      }

      const userMsg = data.userMessageTranscript ?? payload.text ?? '(Pesan suara)';
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: userMsg },
        { role: 'coach', text: data.coachReply! },
      ]);
      speakReply(data.coachReply);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    void sendToCoach({ text: trimmed });
  };

  const startVoiceNote = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const { recorder, mimeType: selectedMime } = createBestAudioRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = buildRecordedAudioBlob(
          chunksRef.current,
          recorder.mimeType,
          selectedMime
        );
        stream.getTracks().forEach((t) => t.stop());
        void sendToCoach({ audio: blob });
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch {
      setError('Izin mikrofon ditolak atau tidak tersedia.');
    }
  };

  const stopVoiceNote = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <section className="result-block paper paper-ink space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Ngobrol dengan AI Coach (Debriefing)
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Tanya soal skor, minta tips, atau ajak bercanda pakai suara &amp; teks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={voiceEngine}
            onChange={(e) => setVoiceEngine(e.target.value as TtsEngine)}
            className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground focus:outline-none"
          >
            <option value="gemini">Suara: Gemini Natural</option>
            <option value="browser">Suara: Browser</option>
          </select>

          <select
            value={persona}
            onChange={(e) => setPersona(e.target.value as CoachPersona)}
            className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground focus:outline-none"
          >
            {PERSONA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setAutoSpeak((v) => !v);
              if (autoSpeak && ttsHandleRef.current) {
                ttsHandleRef.current.stop();
                ttsHandleRef.current = null;
              }
            }}
            aria-label="Toggle suara Coach"
            className="rounded-lg border border-border bg-background p-1.5 text-foreground hover:bg-muted"
          >
            {autoSpeak ? (
              <Volume2 className="h-4 w-4 text-accent-strong" />
            ) : (
              <VolumeX className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendToCoach({ text: q })}
              className="rounded-xl border border-border bg-muted/60 px-3 py-1.5 text-left text-xs font-medium text-foreground transition hover:bg-muted"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div
          ref={listRef}
          className="max-h-72 space-y-3 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4"
        >
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'border border-foreground/75 bg-accent font-semibold text-accent-foreground'
                    : 'border border-border bg-card text-foreground'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-strong" />
              Coach sedang membalas...
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs font-medium text-danger">{error}</p>}

      <form onSubmit={handleSubmitText} className="flex items-center gap-2">
        {!recording ? (
          <button
            type="button"
            onClick={startVoiceNote}
            disabled={loading}
            title="Bicara ke Coach lewat mikrofon"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-2.5 text-xs font-bold text-foreground hover:brightness-95 disabled:opacity-50"
          >
            <Mic className="h-4 w-4 text-accent-strong" />
            <span className="hidden sm:inline">Bicara</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopVoiceNote}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-foreground bg-danger px-3 py-2.5 text-xs font-bold text-white"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        )}

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || recording}
          placeholder="Ketik pertanyaan atau candaan ke Coach..."
          className="flex-1 rounded-xl border border-input bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
        />

        <button
          type="submit"
          disabled={!input.trim() || loading || recording}
          className="stamp-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}
