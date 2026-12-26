import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    ok: true,
    service: 'speakprep-ai',
    timestamp: new Date().toISOString(),
  });
}
