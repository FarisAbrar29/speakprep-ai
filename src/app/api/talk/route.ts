import { NextRequest, NextResponse } from 'next/server';
import { resolveApiKey, talkOneOnOne } from '@/lib/gemini';
import { validateAudioBlob } from '@/lib/uploadGuard';
import { TalkLanguageMode, TalkVibe } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const vibe = (formData.get('vibe') as TalkVibe | null) ?? 'sarcastic';
    const languageMode = (formData.get('languageMode') as TalkLanguageMode | null) ?? 'auto';
    const scenario = (formData.get('scenario') as string | null) ?? 'Free Talk';
    const historyRaw = (formData.get('history') as string | null) ?? '[]';
    const userText = (formData.get('userText') as string | null) ?? undefined;
    const audioFile = formData.get('audio');

    const history = JSON.parse(historyRaw) as { role: 'user' | 'ai'; text: string }[];

    let audioBase64: string | undefined;
    let mimeType: string | undefined;
    if (audioFile instanceof Blob && audioFile.size > 0) {
      const audioCheck = validateAudioBlob(audioFile);
      if (!audioCheck.ok) {
        return NextResponse.json(
          { error: audioCheck.error },
          { status: audioCheck.status }
        );
      }
      const arrayBuffer = await audioFile.arrayBuffer();
      audioBase64 = Buffer.from(arrayBuffer).toString('base64');
      mimeType = audioFile.type || 'audio/webm';
    }

    if ((userText?.length ?? 0) > 4000) {
      return NextResponse.json(
        { error: 'Pesan terlalu panjang (maksimal 4.000 karakter).' },
        { status: 400 }
      );
    }

    if (!audioBase64 && !userText?.trim()) {
      return NextResponse.json(
        { error: 'Kirim rekaman suara atau ketik pesan dulu ya.' },
        { status: 400 }
      );
    }

    const result = await talkOneOnOne({
      apiKey,
      vibe,
      languageMode,
      scenario,
      history,
      audioBase64,
      mimeType,
      userText,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menghubungi Partner 1v1 AI.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
