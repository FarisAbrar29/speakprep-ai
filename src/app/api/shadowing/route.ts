import { NextRequest, NextResponse } from 'next/server';
import { evaluateShadowingAudio, resolveApiKey } from '@/lib/gemini';
import { validateAudioBlob } from '@/lib/uploadGuard';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const audio = formData.get('audio');
    const targetText = String(formData.get('targetText') ?? '').trim();

    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json(
        { error: 'Rekaman suara tidak ditemukan.' },
        { status: 400 }
      );
    }

    const audioCheck = validateAudioBlob(audio);
    if (!audioCheck.ok) {
      return NextResponse.json(
        { error: audioCheck.error },
        { status: audioCheck.status }
      );
    }

    if (!targetText) {
      return NextResponse.json(
        { error: 'Teks target shadowing tidak boleh kosong.' },
        { status: 400 }
      );
    }

    if (targetText.length > 2000) {
      return NextResponse.json(
        { error: 'Teks target shadowing terlalu panjang (maksimal 2.000 karakter).' },
        { status: 400 }
      );
    }

    const arrayBuffer = await audio.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuffer).toString('base64');

    const evaluation = await evaluateShadowingAudio({
      apiKey,
      targetText,
      audioBase64,
      mimeType: audio.type || 'audio/webm',
    });

    return NextResponse.json({ evaluation });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menilai latihan Shadowing.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
