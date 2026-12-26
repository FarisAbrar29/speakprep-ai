import { NextRequest, NextResponse } from 'next/server';
import { chatWithCoach, CoachChatTurn, resolveApiKey } from '@/lib/gemini';
import { CoachPersona } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const persona = (formData.get('persona') as CoachPersona | null) ?? 'buddy';
    const sessionSummary = (formData.get('sessionSummary') as string | null) ?? '';
    const historyRaw = (formData.get('history') as string | null) ?? '[]';
    const userText = (formData.get('userText') as string | null) ?? undefined;
    const audioFile = formData.get('audio');

    const history = JSON.parse(historyRaw) as CoachChatTurn[];

    let audioBase64: string | undefined;
    let mimeType: string | undefined;
    if (audioFile instanceof Blob && audioFile.size > 0) {
      const arrayBuffer = await audioFile.arrayBuffer();
      audioBase64 = Buffer.from(arrayBuffer).toString('base64');
      mimeType = audioFile.type || 'audio/webm';
    }

    if (!audioBase64 && !userText?.trim()) {
      return NextResponse.json(
        { error: 'Kirim pesan teks atau rekaman suara untuk berbicara dengan Coach.' },
        { status: 400 }
      );
    }

    const reply = await chatWithCoach({
      apiKey,
      persona,
      sessionSummary,
      history,
      userText,
      audioBase64,
      mimeType,
    });

    return NextResponse.json(reply);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menghubungi AI Coach.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
