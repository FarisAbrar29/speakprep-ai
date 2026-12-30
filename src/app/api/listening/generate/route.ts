import { NextRequest, NextResponse } from 'next/server';
import type { ContentLevel } from '@/data/ieltsContentTypes';
import { generateListeningSet, resolveApiKey } from '@/lib/gemini';

const ALLOWED_LEVELS = new Set<ContentLevel>(['easy', 'medium', 'hard']);

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    let body: { part?: number; level?: string; topic?: string } = {};
    try {
      body = (await req.json()) as { part?: number; level?: string; topic?: string };
    } catch {
      body = {};
    }

    const rawPart = Number(body.part);
    const part: 1 | 2 | 3 | 4 =
      rawPart === 1 || rawPart === 2 || rawPart === 3 || rawPart === 4 ? rawPart : 1;
    const level: ContentLevel =
      body.level && ALLOWED_LEVELS.has(body.level as ContentLevel)
        ? (body.level as ContentLevel)
        : 'medium';
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 120) : undefined;

    const set = await generateListeningSet({ apiKey, part, level, topic });
    return NextResponse.json({ set });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Gagal membuat paket soal IELTS Listening baru.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
