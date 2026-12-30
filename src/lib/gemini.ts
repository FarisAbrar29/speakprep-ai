import { GoogleGenAI, Type } from '@google/genai';
import type {
  CambridgeQuestion,
  ContentLevel,
  ListeningSet,
  ReadingPassage,
} from '@/data/ieltsContentTypes';
import {
  CoachPersona,
  MascotMood,
  PracticeMode,
  ShadowingEvaluation,
  SpeakingEvaluation,
  SpeakingQuestion,
  TalkLanguageMode,
  TalkTurnResponse,
  TalkVibe,
  WritingEvaluation,
  WritingPromptItem,
  WritingTaskType,
} from '@/types/ielts';

function getPersonaInstruction(persona: CoachPersona = 'buddy'): string {
  if (persona === 'strict') {
    return 'Persona: Strict Official IELTS Examiner. Be formal, objective, crisp, and direct—just like a real test-day examiner. No jokes or casual slang.';
  }
  if (persona === 'coach') {
    return 'Persona: Supportive IELTS Coach. Be warm, encouraging, structured, and motivating, focusing clearly on practical band-score strategies.';
  }
  return 'Persona: Friendly, witty speaking buddy (like a fun human tutor). Be conversational, expressive, playful, and sprinkle light, relatable humor or gentle teasing when appropriate while still giving genuinely accurate IELTS advice.';
}

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const SECONDARY_MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview'];

function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const cause =
    err && typeof err === 'object' && 'cause' in err && err.cause
      ? String((err as { cause?: unknown }).cause)
      : '';
  const combined = `${msg} ${cause}`.toLowerCase();
  return (
    combined.includes('fetch failed') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout') ||
    combined.includes('enotfound') ||
    combined.includes('eai_again') ||
    combined.includes('und_err') ||
    combined.includes('socket') ||
    combined.includes('network')
  );
}

function isAuthOrKeyError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid') ||
    msg.includes('permission_denied')
  );
}

function isTransientOrModelError(err: unknown): boolean {
  if (isNetworkError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND')
  );
}

function isRetryableTransientError(err: unknown): boolean {
  if (isNetworkError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  let lastError: unknown;
  let sawBusyError = false;
  let sawRateLimit = false;
  let sawNetworkError = false;

  const trackError = (err: unknown) => {
    if (isNetworkError(err)) {
      sawNetworkError = true;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
      sawBusyError = true;
    }
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      sawRateLimit = true;
    }
  };

  // Retry PRIMARY_MODEL up to 3 attempts (backoff 800ms, 1600ms)
  const backoffs = [800, 1600];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await ai.models.generateContent({ ...params, model: PRIMARY_MODEL });
    } catch (err) {
      lastError = err;
      trackError(err);
      if (!isRetryableTransientError(err)) {
        break;
      }
      if (attempt < backoffs.length) {
        await new Promise((r) => setTimeout(r, backoffs[attempt]));
      }
    }
  }

  // Fallback to secondary models if primary failed with a transient/model error
  if (isTransientOrModelError(lastError)) {
    for (const model of SECONDARY_MODELS) {
      try {
        return await ai.models.generateContent({ ...params, model });
      } catch (err) {
        lastError = err;
        trackError(err);
        if (!isTransientOrModelError(err)) {
          throw err;
        }
      }
    }
  } else {
    if (isAuthOrKeyError(lastError)) {
      throw new Error(
        'API Key Gemini tidak valid atau ditolak (401/403). Buka menu API Key (BYOK) di Dashboard untuk memeriksa atau mengganti kunci Anda.'
      );
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  if (sawBusyError) {
    throw new Error(
      'Server Gemini sedang sibuk sementara (503 High Demand). Silakan tunggu 3–5 detik lalu coba lagi.'
    );
  }
  if (sawRateLimit) {
    throw new Error(
      'Kuota atau batas request API Key Gemini Anda sedang habis (429). Tunggu sebentar atau ganti API Key baru melalui menu API Key (BYOK) di Dashboard.'
    );
  }
  if (sawNetworkError) {
    throw new Error(
      'Koneksi ke server Gemini terputus (fetch failed). Pastikan internet aktif dan tidak terblokir VPN/proxy, lalu coba lagi.'
    );
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function getFallbackQuestions(mode: PracticeMode): SpeakingQuestion[] {
  const part1: SpeakingQuestion = {
    id: 'fallback-p1',
    part: 1,
    topic: 'Daily Routine & Hometown',
    prompt: 'Let us talk about your hometown and daily routine.',
    followUpQuestions: [
      'What do you like most about the area where you live?',
      'Do you prefer a busy morning or a quiet morning? Why?',
      'Has your daily routine changed much over the last few years?',
    ],
  };
  const part2: SpeakingQuestion = {
    id: 'fallback-p2',
    part: 2,
    topic: 'A Useful Skill You Learned',
    prompt: 'Describe a practical skill that you learned and found very useful in your life.',
    cueCardPoints: [
      'What the skill is',
      'How and when you learned it',
      'How difficult it was to learn',
      'And explain why this skill has been useful to you',
    ],
  };
  const part3: SpeakingQuestion = {
    id: 'fallback-p3',
    part: 3,
    topic: 'Learning & Technology',
    prompt: 'How has technology changed the way people learn new skills today?',
    followUpQuestions: [
      'Do you think online courses can fully replace traditional classrooms?',
      'Why do some adults find it harder to learn new skills compared to children?',
    ],
  };

  if (mode === 'part1') return [part1];
  if (mode === 'part2') return [part2];
  if (mode === 'part3') return [part3];
  return [part1, part2, part3];
}

export function resolveApiKey(headerKey?: string | null): string {
  const userKey = headerKey?.trim();
  if (userKey) return userKey;
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) return envKey;
  throw new Error(
    'API Key Gemini belum diatur. Masukkan API Key Anda di menu Settings atau isi GEMINI_API_KEY di .env.local.'
  );
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

export async function generateSpeakingQuestions(
  apiKey: string,
  mode: PracticeMode,
  customTopic?: string
): Promise<SpeakingQuestion[]> {
  const ai = createGeminiClient(apiKey);
  const topicInstruction = customTopic?.trim()
    ? `Focus the questions around the topic: "${customTopic.trim()}".`
    : 'Choose an authentic, fresh IELTS Speaking topic (e.g., technology, hometown, travel, work/study, environment, culture, or daily habits).';

  const modeInstruction =
    mode === 'full'
      ? 'Generate 3 questions: one for Part 1 (2-3 short interview questions combined), one for Part 2 (a Cue Card with 4 bullet points), and one for Part 3 (2-3 abstract discussion questions).'
      : mode === 'part1'
        ? 'Generate 1 Part 1 item containing an engaging interview topic and 3 short followUpQuestions.'
        : mode === 'part2'
          ? 'Generate 1 Part 2 Cue Card with a clear prompt ("Describe a...") and 4 cueCardPoints.'
          : 'Generate 1 Part 3 item with an abstract discussion prompt and 2-3 analytical followUpQuestions.';

  try {
    const response = await generateWithFallback(ai, {
      contents: `You are an official IELTS Speaking Examiner. ${topicInstruction} ${modeInstruction}
Return realistic, natural IELTS Speaking questions in English.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              part: { type: Type.INTEGER },
              topic: { type: Type.STRING },
              prompt: { type: Type.STRING },
              cueCardPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              followUpQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['id', 'part', 'topic', 'prompt'],
          },
        },
      },
    });

    const text = response.text;
    if (!text) {
      return getFallbackQuestions(mode);
    }
    return JSON.parse(text) as SpeakingQuestion[];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      isTransientOrModelError(err) ||
      isNetworkError(err) ||
      msg.includes('503') ||
      msg.includes('fetch failed') ||
      msg.includes('Koneksi ke server Gemini')
    ) {
      return getFallbackQuestions(mode);
    }
    throw err;
  }
}

export async function evaluateSpeakingAudio(params: {
  apiKey: string;
  audioBase64: string;
  mimeType: string;
  mode: PracticeMode;
  questions: SpeakingQuestion[];
  priorContext?: string;
  persona?: CoachPersona;
  extraAudios?: { label: string; audioBase64: string; mimeType: string }[];
}): Promise<SpeakingEvaluation> {
  const ai = createGeminiClient(params.apiKey);

  const questionsSummary = params.questions
    .map(
      (q) =>
        `Part ${q.part} (${q.topic}): ${q.prompt}${
          q.cueCardPoints?.length ? ` | Points: ${q.cueCardPoints.join('; ')}` : ''
        }${q.followUpQuestions?.length ? ` | Follow-ups: ${q.followUpQuestions.join('; ')}` : ''}`
    )
    .join('\n');

  const extraLabels =
    params.extraAudios && params.extraAudios.length > 0
      ? `\nMultiple sequential audio recordings are attached (primary + ${params.extraAudios.map((a) => a.label).join(', ')}). Listen to ALL attached recordings and transcribe + evaluate the entire session together.`
      : '';

  const promptText = `You are a certified IELTS Speaking Examiner coaching an Indonesian learner.
${getPersonaInstruction(params.persona)}
Listen carefully to the attached audio recording(s) of the candidate answering the following IELTS Speaking prompt(s):
${questionsSummary}

Practice mode: ${params.mode}${extraLabels}
${params.priorContext ? `\nPrevious interactive Q&A turns in this session:\n${params.priorContext}\n` : ''}
Tasks:
1. Transcribe accurately what the candidate actually said across the attached audio(s) (include hesitations/fillers like um, uh, like, you know if noticeable, or note if the audio is silent/unclear).
2. Score each of the 4 official IELTS Speaking criteria on a 0.0 to 9.0 scale in 0.5 increments (e.g., 5.5, 6.0, 6.5, 7.0). Compute overallBand rounded to the nearest 0.5.
3. Write detailed, encouraging, and actionable feedback in **Bahasa Indonesia** (feedbackId) for each criterion, plus a concise English summary (feedbackEn).
4. List 2-3 strengths (strengthsId) and 2-3 priority improvements (improvementsId) in Bahasa Indonesia.
5. Provide 2-3 concrete "sentenceUpgrades": take actual sentences the candidate spoke (original), rewrite them to Band 8.0+ level (upgraded), and explain why in Bahasa Indonesia (explanationId).
6. Provide a natural Band 8.0+ modelAnswer in English for the main prompt.

Be fair, realistic, and constructive—do not inflate scores.`;

  const audioParts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    {
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    },
    ...(params.extraAudios ?? []).map((extra) => ({
      inlineData: {
        mimeType: extra.mimeType,
        data: extra.audioBase64,
      },
    })),
    { text: promptText },
  ];

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: audioParts,
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallBand: { type: Type.NUMBER },
          transcript: { type: Type.STRING },
          criteria: {
            type: Type.OBJECT,
            properties: {
              fluencyCoherence: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              lexicalResource: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              grammaticalRange: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              pronunciation: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
            },
            required: [
              'fluencyCoherence',
              'lexicalResource',
              'grammaticalRange',
              'pronunciation',
            ],
          },
          strengthsId: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          improvementsId: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          sentenceUpgrades: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                upgraded: { type: Type.STRING },
                explanationId: { type: Type.STRING },
                targetBand: { type: Type.STRING },
              },
              required: ['original', 'upgraded', 'explanationId', 'targetBand'],
            },
          },
          modelAnswer: { type: Type.STRING },
        },
        required: [
          'overallBand',
          'transcript',
          'criteria',
          'strengthsId',
          'improvementsId',
          'sentenceUpgrades',
          'modelAnswer',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan hasil evaluasi.');
  }
  return JSON.parse(text) as SpeakingEvaluation;
}

export interface FollowUpTurnResult {
  userTranscript: string;
  examinerReaction: string;
  nextQuestion: string;
}

export async function generateFollowUpTurn(params: {
  apiKey: string;
  audioBase64: string;
  mimeType: string;
  currentQuestion: string;
  topic: string;
  mode: PracticeMode;
  persona?: CoachPersona;
}): Promise<FollowUpTurnResult> {
  const ai = createGeminiClient(params.apiKey);

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.audioBase64,
            },
          },
          {
            text: `You are an IELTS Speaking Examiner conducting a ${params.mode} session on "${params.topic}".
${getPersonaInstruction(params.persona)}
The candidate just answered this question: "${params.currentQuestion}"

Listen to the attached audio and return JSON with:
1. userTranscript: accurate transcript of what the candidate said.
2. examinerReaction: a brief, natural 1-sentence acknowledgement/reaction matching your persona and referencing something specific they said.
3. nextQuestion: 1 natural IELTS-style follow-up question that logically builds on their answer.`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          userTranscript: { type: Type.STRING },
          examinerReaction: { type: Type.STRING },
          nextQuestion: { type: Type.STRING },
        },
        required: ['userTranscript', 'examinerReaction', 'nextQuestion'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan pertanyaan follow-up.');
  }
  return JSON.parse(text) as FollowUpTurnResult;
}

export interface CoachChatTurn {
  role: 'user' | 'coach';
  text: string;
}

export interface CoachChatResponse {
  userMessageTranscript: string;
  coachReply: string;
}

export async function chatWithCoach(params: {
  apiKey: string;
  persona: CoachPersona;
  sessionSummary: string;
  history: CoachChatTurn[];
  userText?: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<CoachChatResponse> {
  const ai = createGeminiClient(params.apiKey);

  const historyText = params.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'User' : 'Coach'}: ${h.text}`)
    .join('\n');

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.audioBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    });
  }

  parts.push({
    text: `You are an AI IELTS Speaking Coach having a live debriefing chat with an Indonesian learner.
${getPersonaInstruction(params.persona)}

Session context:
${params.sessionSummary}

Recent chat history:
${historyText || '(none yet)'}

${
  params.audioBase64
    ? 'The user just sent a voice message (attached audio). Transcribe what they said in userMessageTranscript, then reply naturally.'
    : `The user wrote: "${params.userText ?? ''}". Set userMessageTranscript to that exact text, then reply naturally.`
}

Rules for coachReply:
- Speak naturally like a real person talking out loud (avoid markdown bullet lists, asterisks, or robotic formatting so it sounds great when read aloud via Text-to-Speech!).
- Match the language of the user (Indonesian, English, or casual Indo-English mix as Indonesians naturally talk).
- Keep it concise (2-4 sentences) unless they ask for a detailed example.
- If persona is 'buddy', feel free to joke around, use light humor, or playfully tease them while still being genuinely helpful!`,
  });

  const response = await generateWithFallback(ai, {
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          userMessageTranscript: { type: Type.STRING },
          coachReply: { type: Type.STRING },
        },
        required: ['userMessageTranscript', 'coachReply'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Coach tidak mengembalikan balasan.');
  }
  return JSON.parse(text) as CoachChatResponse;
}

function getTalkVibeInstruction(vibe: TalkVibe = 'sarcastic'): string {
  if (vibe === 'chill') {
    return 'Vibe: Warm, relaxed hangout buddy with casual humor and friendly, supportive corrections.';
  }
  if (vibe === 'savage') {
    return 'Vibe: Extra spicy stand-up comedian roast energy on stiff textbook English and pronunciation slips, hilarious and teasing yet still genuinely constructive and motivating (never cruel or offensive).';
  }
  return 'Vibe: Chill, witty, slightly sarcastic native English friend who banters naturally, playfully teases awkward phrasing or Indonesian-English slips, yet always gives genuinely helpful pronunciation and vocabulary upgrades. Never mean or offensive—always fun and motivating.';
}

function getTalkLanguageInstruction(languageMode: TalkLanguageMode = 'auto'): string {
  if (languageMode === 'en') {
    return 'Language Mode (Full English): Always write aiReply in natural spoken English (set replyLang to "en"), even if the user slips in Indonesian words.';
  }
  if (languageMode === 'id') {
    return 'Language Mode (Santai Bahasa Indonesia): Chat naturally in fun, casual Bahasa Indonesia (with natural English phrases where helpful, set replyLang to "id") while teaching/correcting their English vocabulary and pronunciation.';
  }
  return `Language Mode (Flexible Conditional EN/ID):
- If the user spoke/wrote mostly in English -> write aiReply in natural spoken English and set replyLang to "en".
- If the user spoke/wrote in Bahasa Indonesia, mixed Indo-English (e.g., asked "bahasa Inggrisnya X apa?" or got stuck mid-sentence), or chatted casually in Indonesian -> write aiReply in fun, casual Bahasa Indonesia (helping them express their idea in natural English and inviting them to try saying it or continue) and set replyLang to "id".`;
}

export async function talkOneOnOne(params: {
  apiKey: string;
  vibe: TalkVibe;
  languageMode?: TalkLanguageMode;
  scenario: string;
  history: { role: 'user' | 'ai'; text: string }[];
  audioBase64?: string;
  mimeType?: string;
  userText?: string;
}): Promise<TalkTurnResponse> {
  const ai = createGeminiClient(params.apiKey);

  const historyText = params.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'User' : 'AI Partner'}: ${h.text}`)
    .join('\n');

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.audioBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    });
  }

  parts.push({
    text: `You are having a fun, natural 1-on-1 bilingual conversation with an Indonesian friend.
Scenario: ${params.scenario}
${getTalkVibeInstruction(params.vibe)}
${getTalkLanguageInstruction(params.languageMode)}

Recent conversation history:
${historyText || '(start of conversation)'}

${
  params.audioBase64
    ? 'The user just spoke (attached audio). Listen closely to both WHAT they said and HOW they pronounced it.'
    : `The user typed: "${params.userText ?? ''}".`
}

Return JSON with:
1. userTranscript: accurate transcript of what the user said (or exact typed text).
2. aiReply: natural spoken reply (2-4 sentences) following the Language Mode rule above. Plain conversational speech with NO markdown bullets, asterisks, or emojis so Text-to-Speech reads it like a real human talking. React directly to their point with your vibe and end with a natural follow-up question to keep the 1v1 chat flowing.
3. replyLang: strictly "id" if aiReply is predominantly Bahasa Indonesia, or "en" if aiReply is predominantly English.
4. roastNoteId: 1-2 sentences in fun, casual, slightly sarcastic Bahasa Indonesia reacting to how they sounded or phrased things.
5. pronunciationRating: strictly one of "Mantap", "Lumayan", or "Perlu Poles".
6. pronunciationNotes: 1-3 items ({ word, issueId, howToSay }). ${
      params.audioBase64
        ? 'Catch real English pronunciation issues from the audio (e.g., dropped final consonants, vowel swaps, syllable stress); if the user spoke Indonesian only, teach how to pronounce the upgraded English phrase(s) they should use! Write casual/witty Bahasa Indonesia in issueId and an easy phonetic guide in howToSay (e.g. "komf-tuh-buhl").'
        : 'Pick 1-2 tricky English words from their sentence (or from the upgraded English phrase if they wrote in Indonesian) and give a witty Bahasa Indonesia pronunciation tip in issueId and phonetic guide in howToSay.'
    }
7. vocabUpgrades: 1-3 items ({ said, better, commentId }). Pick plain, stiff, Indoglish, or Indonesian phrasing from what they said ("said"), suggest a natural native English idiom/collocation/higher-band expression ("better"), and write a witty/sarcastic Bahasa Indonesia comment ("commentId") explaining why the upgrade sounds way cooler.
8. mood: strictly one of "neutral", "happy", "sarcastic", "annoyed", or "shocked" representing your mascot face expression:
   - "annoyed": when the user jokes back, teases/roasts you, or makes a playfully infuriating/repeated slip so your mascot looks comically grumpy/angry.
   - "sarcastic": when you are smugly teasing or roasting the user's vocab or delivery.
   - "happy": when the user nailed it, made a fun joke, or the vibe is cheerful.
   - "shocked": when the user drops a funny plot twist, bold claim, or wild mispronunciation.
   - "neutral": relaxed normal chat.`,
  });

  const response = await generateWithFallback(ai, {
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          userTranscript: { type: Type.STRING },
          aiReply: { type: Type.STRING },
          replyLang: { type: Type.STRING },
          mood: { type: Type.STRING },
          roastNoteId: { type: Type.STRING },
          pronunciationRating: { type: Type.STRING },
          pronunciationNotes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                issueId: { type: Type.STRING },
                howToSay: { type: Type.STRING },
              },
              required: ['word', 'issueId', 'howToSay'],
            },
          },
          vocabUpgrades: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                said: { type: Type.STRING },
                better: { type: Type.STRING },
                commentId: { type: Type.STRING },
              },
              required: ['said', 'better', 'commentId'],
            },
          },
        },
        required: [
          'userTranscript',
          'aiReply',
          'replyLang',
          'mood',
          'roastNoteId',
          'pronunciationRating',
          'pronunciationNotes',
          'vocabUpgrades',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Partner AI tidak mengembalikan respons.');
  }
  const parsed = JSON.parse(text) as TalkTurnResponse;
  const allowedRatings = ['Mantap', 'Lumayan', 'Perlu Poles'] as const;
  if (!allowedRatings.includes(parsed.pronunciationRating)) {
    parsed.pronunciationRating = 'Lumayan';
  }
  const allowedMoods: MascotMood[] = ['neutral', 'happy', 'sarcastic', 'annoyed', 'shocked'];
  if (!allowedMoods.includes(parsed.mood)) {
    parsed.mood = 'neutral';
  }
  parsed.replyLang = parsed.replyLang === 'id' ? 'id' : 'en';
  return parsed;
}

export type GeminiVoiceName = 'Puck' | 'Kore' | 'Fenrir' | 'Aoede';

const TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-2.5-flash-preview-tts',
];

function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat: 1 = PCM
  header.writeUInt16LE(1, 22); // NumChannels: 1 (mono)
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // BlockAlign
  header.writeUInt16LE(16, 34); // BitsPerSample
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

export async function synthesizeSpeechWithGemini(params: {
  apiKey: string;
  text: string;
  voiceName: GeminiVoiceName;
  accent: 'en-US' | 'en-GB' | 'en-AU';
  lang: 'en' | 'id';
  vibe: TalkVibe;
}): Promise<{ audioBuffer: Buffer; mimeType: string }> {
  const ai = createGeminiClient(params.apiKey);

  const accentLabel =
    params.lang === 'id'
      ? 'natural, relaxed Bahasa Indonesia conversational tone like chatting with a close friend'
      : params.accent === 'en-GB'
        ? 'natural, conversational British English (London) accent'
        : params.accent === 'en-AU'
          ? 'natural, conversational Australian English accent'
          : 'natural, conversational American English accent';

  const vibeTone =
    params.vibe === 'savage'
      ? 'expressive, comedic, teasing'
      : params.vibe === 'chill'
        ? 'relaxed, friendly, warm'
        : 'warm, witty, slightly playful and sarcastic';

  const styledContent = `Say in a ${vibeTone} ${accentLabel}:\n${params.text}`;

  let lastError: unknown;
  for (const model of TTS_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: styledContent,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voiceName },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find((p) => p.inlineData?.data);
      const inlineData = audioPart?.inlineData;

      if (!inlineData?.data) {
        throw new Error('Gemini TTS tidak mengembalikan data audio.');
      }

      const rawBuffer = Buffer.from(inlineData.data, 'base64');
      const rawMime = inlineData.mimeType ?? 'audio/L16;rate=24000';

      if (!rawMime || rawMime.includes('L16') || rawMime.includes('pcm')) {
        const rateMatch = /rate=(\d+)/i.exec(rawMime);
        const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
        return {
          audioBuffer: pcmToWav(rawBuffer, sampleRate),
          mimeType: 'audio/wav',
        };
      }

      return {
        audioBuffer: rawBuffer,
        mimeType: rawMime,
      };
    } catch (err) {
      lastError = err;
      if (!isTransientOrModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Semua model Gemini TTS sedang tidak tersedia.');
}

function getFallbackWritingPrompt(taskType: WritingTaskType): WritingPromptItem {
  if (taskType === 'task1') {
    return {
      taskType: 'task1',
      topic: 'Energy Consumption Trends',
      prompt:
        'You may upload your own chart/table image on the left, or practice with this prompt: The chart below shows the percentage of households using solar, wind, and fossil-fuel electricity in three countries between 2010 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
      minWords: 150,
      recommendedMinutes: 20,
      tipsId: [
        'Mulai dengan paragraf pembuka (parafrase soal), lalu langsung tulis Overview tren paling menonjol.',
        'Jangan cantumkan opini pribadi—laporkan angka & perbandingan paling signifikan saja.',
        'Minimal 150 kata agar tidak kena penalti Task Achievement.',
      ],
    };
  }
  return {
    taskType: 'task2',
    topic: 'Remote Work & Urban Life',
    prompt:
      'In many countries, more companies are allowing employees to work remotely from home rather than commuting to an office every day. Do the advantages of this trend outweigh the disadvantages? Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
    minWords: 250,
    recommendedMinutes: 40,
    tipsId: [
      'Nyatakan posisi Anda dengan jelas di paragraf pendahuluan (Introduction).',
      'Kembangkan 2 body paragraph dengan ide utama + penjelasan + contoh spesifik.',
      'Targetkan minimal 250 kata dengan variasi kalimat kompleks dan kata penghubung natural.',
    ],
  };
}

export async function generateWritingPrompt(
  apiKey: string,
  taskType: WritingTaskType,
  customTopic?: string
): Promise<WritingPromptItem> {
  const ai = createGeminiClient(apiKey);
  const topicNote = customTopic?.trim()
    ? `Topic focus: "${customTopic.trim()}".`
    : 'Choose an authentic, fresh IELTS Academic Writing topic.';

  const taskInstruction =
    taskType === 'task1'
      ? 'Create an IELTS Academic Writing Task 1 prompt (describing a graph, chart, table, map, or process diagram). Set minWords to 150 and recommendedMinutes to 20.'
      : 'Create an IELTS Writing Task 2 essay prompt (Opinion, Discussion, Problem/Solution, or Advantages/Disadvantages). Set minWords to 250 and recommendedMinutes to 40.';

  try {
    const response = await generateWithFallback(ai, {
      contents: `You are an official IELTS Writing Examiner. ${topicNote} ${taskInstruction}
Also provide 3 concise, practical writing tips in Bahasa Indonesia (tipsId).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            taskType: { type: Type.STRING },
            topic: { type: Type.STRING },
            prompt: { type: Type.STRING },
            minWords: { type: Type.INTEGER },
            recommendedMinutes: { type: Type.INTEGER },
            tipsId: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['taskType', 'topic', 'prompt', 'minWords', 'recommendedMinutes', 'tipsId'],
        },
      },
    });

    const text = response.text;
    if (!text) return getFallbackWritingPrompt(taskType);
    const parsed = JSON.parse(text) as WritingPromptItem;
    parsed.taskType = taskType;
    parsed.minWords = taskType === 'task1' ? 150 : 250;
    parsed.recommendedMinutes = taskType === 'task1' ? 20 : 40;
    return parsed;
  } catch (err) {
    if (isTransientOrModelError(err) || isNetworkError(err)) {
      return getFallbackWritingPrompt(taskType);
    }
    throw err;
  }
}

export async function evaluateWritingEssay(params: {
  apiKey: string;
  taskType: WritingTaskType;
  prompt: string;
  essay: string;
  chartImageBase64?: string;
  chartImageMimeType?: string;
}): Promise<WritingEvaluation> {
  const ai = createGeminiClient(params.apiKey);
  const actualWordCount = params.essay.trim().split(/\s+/).filter(Boolean).length;

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.chartImageBase64 && params.chartImageMimeType) {
    parts.push({
      inlineData: {
        mimeType: params.chartImageMimeType,
        data: params.chartImageBase64,
      },
    });
  }

  parts.push({
    text: `You are a certified IELTS Writing Examiner coaching an Indonesian learner.
Task Type: IELTS Academic Writing ${params.taskType === 'task1' ? 'Task 1 (min 150 words)' : 'Task 2 (min 250 words)'}
Prompt: "${params.prompt}"
${
  params.chartImageBase64
    ? 'A chart/diagram image is attached. Verify whether the candidate accurately reported key trends and figures from the image!'
    : ''
}

Candidate Essay (${actualWordCount} words):
"""
${params.essay}
"""

Tasks:
1. Score each of the 4 official IELTS Writing criteria on a 0.0 to 9.0 scale in 0.5 increments:
   - taskAchievement (${params.taskType === 'task1' ? 'Task Achievement' : 'Task Response'})
   - coherenceCohesion (Coherence & Cohesion)
   - lexicalResource (Lexical Resource)
   - grammaticalRange (Grammatical Range & Accuracy)
   Compute overallBand rounded to the nearest 0.5. Note if word count is under the minimum (${params.taskType === 'task1' ? 150 : 250}).
2. Set wordCount to ${actualWordCount}.
3. Write clear, actionable feedback in **Bahasa Indonesia** (feedbackId) for each criterion, plus a concise English summary (feedbackEn).
4. List 2-3 strengths (strengthsId) and 2-3 priority improvements (improvementsId) in Bahasa Indonesia.
5. Provide 3 concrete "sentenceUpgrades": pick actual sentences/clauses from the candidate's essay (original), rewrite them to Band 8.0+ academic English (upgraded), explain why in Bahasa Indonesia (explanationId), and set targetBand (e.g., "Band 8.0+").
6. Provide a complete, natural Band 8.0+ modelEssay in English for this prompt.

Be realistic and accurate—do not inflate scores.`,
  });

  const response = await generateWithFallback(ai, {
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallBand: { type: Type.NUMBER },
          wordCount: { type: Type.INTEGER },
          criteria: {
            type: Type.OBJECT,
            properties: {
              taskAchievement: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              coherenceCohesion: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              lexicalResource: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
              grammaticalRange: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  feedbackId: { type: Type.STRING },
                  feedbackEn: { type: Type.STRING },
                },
                required: ['score', 'feedbackId', 'feedbackEn'],
              },
            },
            required: [
              'taskAchievement',
              'coherenceCohesion',
              'lexicalResource',
              'grammaticalRange',
            ],
          },
          strengthsId: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          improvementsId: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          sentenceUpgrades: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                upgraded: { type: Type.STRING },
                explanationId: { type: Type.STRING },
                targetBand: { type: Type.STRING },
              },
              required: ['original', 'upgraded', 'explanationId', 'targetBand'],
            },
          },
          modelEssay: { type: Type.STRING },
        },
        required: [
          'overallBand',
          'wordCount',
          'criteria',
          'strengthsId',
          'improvementsId',
          'sentenceUpgrades',
          'modelEssay',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan hasil evaluasi Writing.');
  }
  const parsed = JSON.parse(text) as WritingEvaluation;
  parsed.wordCount = actualWordCount;
  return parsed;
}

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: true; latencyMs: number }> {
  const ai = createGeminiClient(apiKey);
  const startedAt = Date.now();

  try {
    await generateWithFallback(ai, {
      contents: 'Reply with OK',
      config: {
        maxOutputTokens: 8,
        temperature: 0,
      },
    });
    return { ok: true, latencyMs: Math.max(1, Date.now() - startedAt) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid') ||
      lower.includes('400') ||
      lower.includes('401') ||
      lower.includes('403') ||
      lower.includes('permission_denied')
    ) {
      throw new Error(
        'API Key tidak valid atau belum aktif di Google AI Studio. Pastikan salin key AIza... tanpa spasi.'
      );
    }
    throw err;
  }
}

export interface ReadingWordDefinition {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningId: string;
  contextExplanationId: string;
  bandExample: string;
}

export async function defineWordInContext(params: {
  apiKey: string;
  word: string;
  sentence: string;
}): Promise<ReadingWordDefinition> {
  const ai = createGeminiClient(params.apiKey);

  const response = await generateWithFallback(ai, {
    contents: `You are an IELTS Reading & Vocabulary tutor for Indonesian learners.
Target word: "${params.word}"
Context sentence from passage: "${params.sentence}"

Explain the target word specifically as used in this IELTS context:
- word: canonical base/surface form cleanly capitalized lowercase (or proper noun if applicable)
- phonetic: IPA transcription (e.g., /ˈhæb.ɪ.tæt/)
- partOfSpeech: short grammatical label (e.g., noun, verb, adjective, adverb)
- meaningId: concise accurate translation in Bahasa Indonesia
- contextExplanationId: 1-2 sentences in Bahasa Indonesia explaining its nuance/meaning in the given sentence
- bandExample: 1 fresh Band 8.0+ IELTS example sentence using this word`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          phonetic: { type: Type.STRING },
          partOfSpeech: { type: Type.STRING },
          meaningId: { type: Type.STRING },
          contextExplanationId: { type: Type.STRING },
          bandExample: { type: Type.STRING },
        },
        required: [
          'word',
          'phonetic',
          'partOfSpeech',
          'meaningId',
          'contextExplanationId',
          'bandExample',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan definisi kata.');
  }
  return JSON.parse(text) as ReadingWordDefinition;
}

export async function evaluateShadowingAudio(params: {
  apiKey: string;
  targetText: string;
  audioBase64: string;
  mimeType: string;
}): Promise<ShadowingEvaluation> {
  const ai = createGeminiClient(params.apiKey);

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || 'audio/webm',
              data: params.audioBase64,
            },
          },
          {
            text: `You are a supportive IELTS Pronunciation & Shadowing coach for an Indonesian learner.
The user attempted to shadow (repeat aloud) this exact English target text:
"${params.targetText}"

Listen carefully to the audio and evaluate pronunciation, clarity, word stress, and natural rhythm:
1. overallScore: integer 0-100 representing pronunciation & shadowing accuracy.
2. bandEquivalent: realistic IELTS Pronunciation band score (4.0 to 9.0 in 0.5 increments).
3. heardTranscript: what you literally heard the learner say.
4. wordFeedback: break down every word (or key words if long, up to 16 tokens) from targetText in order, with:
   - word: exact word token
   - status: "good" (clear & accurate), "close" (understandable but slight vowel/consonant/ending slip), or "needs_work" (mispronounced, dropped, or omitted)
   - tipId: short tip in Bahasa Indonesia when status is "close" or "needs_work" (optional for "good").
5. intonationNoteId: 1-2 encouraging sentences in Bahasa Indonesia about intonation, linking, or pace.
6. nextTipId: 1 actionable tip in Bahasa Indonesia for the next attempt.`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.INTEGER },
          bandEquivalent: { type: Type.NUMBER },
          heardTranscript: { type: Type.STRING },
          wordFeedback: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                status: { type: Type.STRING },
                tipId: { type: Type.STRING },
              },
              required: ['word', 'status'],
            },
          },
          intonationNoteId: { type: Type.STRING },
          nextTipId: { type: Type.STRING },
        },
        required: [
          'overallScore',
          'bandEquivalent',
          'heardTranscript',
          'wordFeedback',
          'intonationNoteId',
          'nextTipId',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan hasil evaluasi Shadowing.');
  }
  return JSON.parse(text) as ShadowingEvaluation;
}

const BAND_BY_LEVEL: Record<ContentLevel, number> = {
  easy: 6.0,
  medium: 7.0,
  hard: 8.0,
};

export async function generateReadingPassage(params: {
  apiKey: string;
  level: ContentLevel;
  topic?: string;
}): Promise<ReadingPassage> {
  const ai = createGeminiClient(params.apiKey);
  const topicHint = params.topic?.trim()
    ? `Use the topic: "${params.topic.trim()}".`
    : 'Choose an engaging IELTS Academic topic (science, ecology, urban history, psychology, or technology).';

  const levelGuide =
    params.level === 'easy'
      ? 'Target Band 5.5-6.0 vocabulary and straightforward structure.'
      : params.level === 'hard'
        ? 'Target Band 7.5-8.5 dense academic prose with subtle paraphrasing and nuanced distractors.'
        : 'Target Band 6.5-7.0 balanced academic prose with clear paraphrasing.';

  const response = await generateWithFallback(ai, {
    contents: [
      `Create an ORIGINAL IELTS Academic Reading passage with 6 Cambridge-style questions.
${topicHint}
${levelGuide}

Requirements:
1. Exactly 4 academic paragraphs labeled "A", "B", "C", "D" (90-130 words each).
2. Exactly 6 questions numbered 1 to 6:
   - Questions 1 and 2: type "true-false-not-given" with answer exactly "TRUE", "FALSE", or "NOT GIVEN".
   - Questions 3 and 4: type "multiple-choice-single" with 4 options labeled id "A", "B", "C", "D" and answer matching one id.
   - Questions 5 and 6: type "sentence-completion" with a blank "____", wordLimit = 2, answer copied verbatim (1-2 words) from the passage, and acceptedAnswers array including case variations.
3. For EVERY question, provide:
   - evidence: exact short quote copied verbatim from one paragraph.
   - explanation: concise clear explanation in Bahasa Indonesia.`,
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          topic: { type: Type.STRING },
          paragraphs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                text: { type: Type.STRING },
              },
              required: ['label', 'text'],
            },
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                number: { type: Type.INTEGER },
                type: { type: Type.STRING },
                prompt: { type: Type.STRING },
                answer: { type: Type.STRING },
                acceptedAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                options: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                    required: ['id', 'text'],
                  },
                },
                wordLimit: { type: Type.INTEGER },
                evidence: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['number', 'type', 'prompt', 'answer', 'explanation'],
            },
          },
        },
        required: ['title', 'topic', 'paragraphs', 'questions'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan passage Reading.');
  }

  const parsed = JSON.parse(text) as {
    title: string;
    topic: string;
    paragraphs: { label: string; text: string }[];
    questions: {
      number: number;
      type: string;
      prompt: string;
      answer: string;
      acceptedAnswers?: string[];
      options?: { id: string; text: string }[];
      wordLimit?: number;
      evidence?: string;
      explanation: string;
    }[];
  };

  const passageId = `ai-read-${crypto.randomUUID().slice(0, 8)}`;
  const normalizedQuestions: CambridgeQuestion[] = parsed.questions.map((q, idx) => {
    const qType =
      q.type === 'true-false-not-given' ||
      q.type === 'multiple-choice-single' ||
      q.type === 'sentence-completion'
        ? q.type
        : 'sentence-completion';
    return {
      id: `${passageId}-q${idx + 1}`,
      number: idx + 1,
      type: qType,
      prompt: q.prompt,
      answer: q.answer.trim(),
      acceptedAnswers:
        q.acceptedAnswers && q.acceptedAnswers.length > 0
          ? q.acceptedAnswers
          : qType === 'sentence-completion'
            ? [q.answer.trim()]
            : undefined,
      options: q.options && q.options.length > 0 ? q.options : undefined,
      wordLimit: qType === 'sentence-completion' ? (q.wordLimit ?? 2) : undefined,
      evidence: q.evidence,
      explanation: q.explanation,
    };
  });

  return {
    id: passageId,
    skill: 'reading',
    title: parsed.title.trim(),
    level: params.level,
    topic: parsed.topic.trim(),
    minutes: 15,
    bandTarget: BAND_BY_LEVEL[params.level],
    source: 'original',
    cambridgeStyle: true,
    vocabIds: [],
    paragraphs: parsed.paragraphs.slice(0, 4).map((p, i) => ({
      label: p.label?.trim() || String.fromCharCode(65 + i),
      text: p.text.trim(),
    })),
    questions: normalizedQuestions,
  };
}

export async function generateListeningSet(params: {
  apiKey: string;
  part: 1 | 2 | 3 | 4;
  level: ContentLevel;
  topic?: string;
}): Promise<ListeningSet> {
  const ai = createGeminiClient(params.apiKey);
  const topicHint = params.topic?.trim()
    ? `Use the topic: "${params.topic.trim()}".`
    : 'Choose a realistic IELTS Listening topic matching the part format.';

  const partGuide =
    params.part === 1
      ? 'Part 1: Everyday 2-speaker conversation (e.g., booking, inquiry, membership, accommodation) with natural self-corrections.'
      : params.part === 2
        ? 'Part 2: Single-speaker monologue (e.g., guided tour, community orientation, local facility briefing).'
        : params.part === 3
          ? 'Part 3: Academic 2-to-3 speaker discussion (students and tutor discussing a project/assignment).'
          : 'Part 4: Academic university lecture monologue (single speaker explaining research or historical/scientific topic).';

  const response = await generateWithFallback(ai, {
    contents: [
      `Create an ORIGINAL IELTS Listening practice script and 6 Cambridge-style questions.
${partGuide}
${topicHint}
Difficulty level: ${params.level} (Band target ${BAND_BY_LEVEL[params.level]}).

Requirements:
1. script: 8 to 12 natural spoken lines (speaker name + concise spoken text, English only, realistic distractors/corrections).
2. Exactly 6 questions numbered 1 to 6 in chronological order of the script:
   - Questions 1 to 3: type "multiple-choice-single" with 3 options labeled id "A", "B", "C" and answer matching one id.
   - Questions 4 to 6: type "note-completion" with a blank "____", wordLimit = 2, answer copied verbatim (1-2 words/numbers) from the script, and acceptedAnswers array.
3. For EVERY question, provide:
   - evidence: exact short quote copied verbatim from the script.
   - explanation: concise clear explanation in Bahasa Indonesia.`,
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          topic: { type: Type.STRING },
          script: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING },
                text: { type: Type.STRING },
              },
              required: ['speaker', 'text'],
            },
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                number: { type: Type.INTEGER },
                type: { type: Type.STRING },
                prompt: { type: Type.STRING },
                answer: { type: Type.STRING },
                acceptedAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                options: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                    required: ['id', 'text'],
                  },
                },
                wordLimit: { type: Type.INTEGER },
                evidence: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['number', 'type', 'prompt', 'answer', 'explanation'],
            },
          },
        },
        required: ['title', 'topic', 'script', 'questions'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini tidak mengembalikan paket soal Listening.');
  }

  const parsed = JSON.parse(text) as {
    title: string;
    topic: string;
    script: { speaker: string; text: string }[];
    questions: {
      number: number;
      type: string;
      prompt: string;
      answer: string;
      acceptedAnswers?: string[];
      options?: { id: string; text: string }[];
      wordLimit?: number;
      evidence?: string;
      explanation: string;
    }[];
  };

  const setId = `ai-listen-${crypto.randomUUID().slice(0, 8)}`;
  const normalizedQuestions: CambridgeQuestion[] = parsed.questions.map((q, idx) => {
    const qType =
      q.type === 'multiple-choice-single' || q.type === 'note-completion'
        ? q.type
        : 'note-completion';
    return {
      id: `${setId}-q${idx + 1}`,
      number: idx + 1,
      type: qType,
      prompt: q.prompt,
      answer: q.answer.trim(),
      acceptedAnswers:
        q.acceptedAnswers && q.acceptedAnswers.length > 0
          ? q.acceptedAnswers
          : qType === 'note-completion'
            ? [q.answer.trim()]
            : undefined,
      options: q.options && q.options.length > 0 ? q.options : undefined,
      wordLimit: qType === 'note-completion' ? (q.wordLimit ?? 2) : undefined,
      evidence: q.evidence,
      explanation: q.explanation,
    };
  });

  return {
    id: setId,
    skill: 'listening',
    title: parsed.title.trim(),
    level: params.level,
    part: params.part,
    topic: parsed.topic.trim(),
    minutes: 8,
    bandTarget: BAND_BY_LEVEL[params.level],
    source: 'original',
    cambridgeStyle: true,
    vocabIds: [],
    script: parsed.script.map((line) => ({
      speaker: line.speaker.trim() || 'Speaker',
      text: line.text.trim(),
    })),
    questions: normalizedQuestions,
  };
}
