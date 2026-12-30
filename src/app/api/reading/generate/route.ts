import { NextRequest, NextResponse } from 'next/server';
import type { ContentLevel } from '@/data/ieltsContentTypes';
import { generateReadingPassage, resolveApiKey } from '@/lib/gemini';

const ALLOWED_LEVELS = new Set<ContentLevel>(['easy', 'medium', 'hard']);

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    let body: { level?: string; topic?: string } = {};
    try {
      body = (await req.json()) as { level?: string; topic?: string };
    } catch {
      body = {};
    }

    const level: ContentLevel =
      body.level && ALLOWED_LEVELS.has(body.level as ContentLevel)
        ? (body.level as ContentLevel)
        : 'medium';
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 120) : undefined;

    const passage = await generateReadingPassage({ apiKey, level, topic });
    return NextResponse.json({ passage });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Gagal membuat passage IELTS Reading baru.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
