import { NextRequest, NextResponse } from 'next/server';
import { generateFollowUpTurn, resolveApiKey } from '@/lib/gemini';
import { CoachPersona, PracticeMode } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const audioFile = formData.get('audio');
    const currentQuestion = (formData.get('currentQuestion') as string | null) ?? '';
    const topic = (formData.get('topic') as string | null) ?? 'IELTS Speaking';
    const mode = (formData.get('mode') as PracticeMode | null) ?? 'part1';
    const persona = (formData.get('persona') as CoachPersona | null) ?? 'buddy';

    if (!(audioFile instanceof Blob)) {
      return NextResponse.json(
        { error: 'File audio rekaman tidak ditemukan.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = audioFile.type || 'audio/webm';

    const result = await generateFollowUpTurn({
      apiKey,
      audioBase64,
      mimeType,
      currentQuestion,
      topic,
      mode,
      persona,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membuat pertanyaan follow-up.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
