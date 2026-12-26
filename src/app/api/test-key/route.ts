import { NextRequest, NextResponse } from 'next/server';
import { resolveApiKey, testGeminiApiKey } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    let bodyKey = '';
    try {
      const body = (await req.json()) as { apiKey?: string };
      bodyKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    } catch {
      bodyKey = '';
    }

    const headerKey = req.headers.get('x-gemini-api-key')?.trim() ?? '';
    const candidate = bodyKey || headerKey;
    const source: 'byok' | 'server' = candidate ? 'byok' : 'server';
    const apiKey = resolveApiKey(candidate || null);

    const result = await testGeminiApiKey(apiKey);
    return NextResponse.json({
      ok: true,
      latencyMs: result.latencyMs,
      source,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menguji koneksi API Key.';
    const status =
      message.includes('tidak valid') || message.includes('belum diatur') ? 401 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
