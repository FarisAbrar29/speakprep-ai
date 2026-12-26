import { NextRequest, NextResponse } from 'next/server';
import { defineWordInContext, resolveApiKey } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const body = (await req.json()) as { word?: string; sentence?: string };
    const word = (body.word ?? '').trim();
    const sentence = (body.sentence ?? '').trim();

    if (!word) {
      return NextResponse.json({ error: 'Kata tidak boleh kosong.' }, { status: 400 });
    }

    const definition = await defineWordInContext({
      apiKey,
      word,
      sentence: sentence || word,
    });
    return NextResponse.json({ definition });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal mencari arti kata.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
