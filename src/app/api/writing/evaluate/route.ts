import { NextRequest, NextResponse } from 'next/server';
import { evaluateWritingEssay, resolveApiKey } from '@/lib/gemini';
import { MAX_ESSAY_CHARS, validateImageBlob } from '@/lib/uploadGuard';
import { WritingTaskType } from '@/types/ielts';

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req.headers.get('x-gemini-api-key'));
    const formData = await req.formData();

    const taskType =
      (formData.get('taskType') as WritingTaskType | null) === 'task1' ? 'task1' : 'task2';
    const prompt = (formData.get('prompt') as string | null) ?? '';
    const essay = (formData.get('essay') as string | null) ?? '';
    const chartImage = formData.get('chartImage');

    if (!essay.trim()) {
      return NextResponse.json(
        { error: 'Esai tidak boleh kosong sebelum dievaluasi.' },
        { status: 400 }
      );
    }

    if (essay.length > MAX_ESSAY_CHARS) {
      return NextResponse.json(
        { error: 'Esai terlalu panjang (maksimal 15.000 karakter).' },
        { status: 400 }
      );
    }

    let chartImageBase64: string | undefined;
    let chartImageMimeType: string | undefined;
    if (chartImage instanceof Blob && chartImage.size > 0) {
      const imageCheck = validateImageBlob(chartImage);
      if (!imageCheck.ok) {
        return NextResponse.json(
          { error: imageCheck.error },
          { status: imageCheck.status }
        );
      }
      const arrayBuffer = await chartImage.arrayBuffer();
      chartImageBase64 = Buffer.from(arrayBuffer).toString('base64');
      chartImageMimeType = chartImage.type || 'image/png';
    }

    const evaluation = await evaluateWritingEssay({
      apiKey,
      taskType,
      prompt,
      essay,
      chartImageBase64,
      chartImageMimeType,
    });

    return NextResponse.json({ evaluation });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengevaluasi esai Writing.';
    const status = message.includes('API Key') ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
