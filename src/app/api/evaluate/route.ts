import { NextRequest, NextResponse } from 'next/server';
import { evaluateSpeakingAudio, resolveApiKey } from '@/lib/gemini';
import { MAX_TOTAL_AUDIO_BYTES, validateAudioBlob } from '@/lib/uploadGuard';
import { CoachPersona, PracticeMode, SpeakingQuestion } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const singleAudio = formData.get('audio');
    const multiAudios = formData.getAll('audios').filter((a): a is File => a instanceof Blob);
    const audioLabelsRaw = formData.get('audioLabels') as string | null;
    const audioLabels = audioLabelsRaw ? (JSON.parse(audioLabelsRaw) as string[]) : [];

    const mode = (formData.get('mode') as PracticeMode | null) ?? 'part2';
    const questionsRaw = formData.get('questions') as string | null;
    const priorContext = (formData.get('priorContext') as string | null) ?? undefined;
    const persona = (formData.get('persona') as CoachPersona | null) ?? 'buddy';

    const allAudios: Blob[] =
      multiAudios.length > 0
        ? multiAudios
        : singleAudio instanceof Blob
          ? [singleAudio]
          : [];

    if (allAudios.length === 0) {
      return NextResponse.json(
        { error: 'File audio rekaman tidak ditemukan.' },
        { status: 400 }
      );
    }

    let totalAudioBytes = 0;
    for (const blob of allAudios) {
      const check = validateAudioBlob(blob);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: check.status });
      }
      totalAudioBytes += blob.size;
    }
    if (totalAudioBytes > MAX_TOTAL_AUDIO_BYTES) {
      return NextResponse.json(
        { error: 'Total ukuran rekaman audio terlalu besar (maksimal 30 MB).' },
        { status: 413 }
      );
    }

    if (!questionsRaw) {
      return NextResponse.json(
        { error: 'Data pertanyaan tidak ditemukan.' },
        { status: 400 }
      );
    }

    const questions = JSON.parse(questionsRaw) as SpeakingQuestion[];
    const encoded = await Promise.all(
      allAudios.map(async (blob, idx) => ({
        label: audioLabels[idx] ?? `Part ${idx + 1}`,
        audioBase64: Buffer.from(await blob.arrayBuffer()).toString('base64'),
        mimeType: blob.type || 'audio/webm',
      }))
    );

    const [primary, ...extraAudios] = encoded;

    const evaluation = await evaluateSpeakingAudio({
      apiKey,
      audioBase64: primary.audioBase64,
      mimeType: primary.mimeType,
      mode,
      questions,
      priorContext,
      persona,
      extraAudios: extraAudios.length > 0 ? extraAudios : undefined,
    });

    return NextResponse.json({ evaluation });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengevaluasi rekaman audio.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
