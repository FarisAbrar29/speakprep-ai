import { NextRequest, NextResponse } from 'next/server';
import { generateSpeakingQuestions, resolveApiKey } from '@/lib/gemini';
import { PracticeMode } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const body = (await req.json()) as { mode?: PracticeMode; topic?: string };
    const mode: PracticeMode = body.mode ?? 'part2';

    const questions = await generateSpeakingQuestions(apiKey, mode, body.topic);
    return NextResponse.json({ questions });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membuat soal IELTS Speaking.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
