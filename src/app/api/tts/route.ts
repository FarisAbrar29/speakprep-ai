import { NextRequest, NextResponse } from 'next/server';
import {
  GeminiVoiceName,
  resolveApiKey,
  synthesizeSpeechWithGemini,
} from '@/lib/gemini';
import { TalkVibe } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const body = (await req.json()) as {
      text?: string;
      voiceName?: GeminiVoiceName;
      accent?: 'en-US' | 'en-GB' | 'en-AU';
      lang?: 'en' | 'id';
      vibe?: TalkVibe;
    };

    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json(
        { error: 'Teks untuk disuarakan tidak boleh kosong.' },
        { status: 400 }
      );
    }

    const { audioBuffer, mimeType } = await synthesizeSpeechWithGemini({
      apiKey,
      text,
      voiceName: body.voiceName ?? 'Puck',
      accent: body.accent ?? 'en-US',
      lang: body.lang ?? 'en',
      vibe: body.vibe ?? 'sarcastic',
    });

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menghasilkan suara Gemini TTS.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
