import { NextRequest, NextResponse } from 'next/server';
import { generateWritingPrompt, resolveApiKey } from '@/lib/gemini';
import { WritingTaskType } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const body = (await req.json()) as { taskType?: WritingTaskType; topic?: string };
    const taskType: WritingTaskType = body.taskType === 'task1' ? 'task1' : 'task2';

    const promptItem = await generateWritingPrompt(apiKey, taskType, body.topic);
    return NextResponse.json({ promptItem });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal membuat soal IELTS Writing.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
