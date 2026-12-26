import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ALLOWED_CATEGORIES = new Set(['bug', 'feature', 'ux', 'other']);

interface FeedbackBody {
  category?: unknown;
  rating?: unknown;
  message?: unknown;
  pagePath?: unknown;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase belum dikonfigurasi pada server ini.' },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Silakan masuk ke akun Anda terlebih dahulu untuk mengirim masukan.' },
        { status: 401 }
      );
    }

    let body: FeedbackBody = {};
    try {
      body = (await req.json()) as FeedbackBody;
    } catch {
      return NextResponse.json(
        { error: 'Format data masukan tidak valid.' },
        { status: 400 }
      );
    }

    const category =
      typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
        ? body.category
        : 'other';

    const cleanMessage =
      typeof body.message === 'string' ? body.message.trim() : '';
    if (cleanMessage.length < 5) {
      return NextResponse.json(
        { error: 'Pesan masukan minimal terdiri dari 5 karakter.' },
        { status: 400 }
      );
    }
    if (cleanMessage.length > 2000) {
      return NextResponse.json(
        { error: 'Pesan masukan maksimal 2.000 karakter.' },
        { status: 400 }
      );
    }

    let rating: number | null = null;
    if (body.rating !== null && body.rating !== undefined) {
      const parsed = Number(body.rating);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
        return NextResponse.json(
          { error: 'Rating pengalaman harus bernilai antara 1 sampai 5.' },
          { status: 400 }
        );
      }
      rating = parsed;
    }

    const cleanPath =
      typeof body.pagePath === 'string'
        ? body.pagePath.trim().slice(0, 200) || null
        : null;
    const userAgent = req.headers.get('user-agent')?.slice(0, 300) ?? null;

    const { error } = await supabase.from('user_feedback').insert({
      user_id: user.id,
      category,
      rating,
      message: cleanMessage,
      page_path: cleanPath,
      user_agent: userAgent,
    });

    if (error) {
      const code = (error as { code?: string }).code ?? '';
      const msg = error.message ?? '';
      if (
        code === '42P01' ||
        code === 'PGRST205' ||
        msg.toLowerCase().includes('user_feedback')
      ) {
        return NextResponse.json(
          {
            error:
              'Tabel user_feedback belum dipasang di Supabase. Jalankan file supabase/feedback.sql di Supabase Dashboard → SQL Editor terlebih dahulu.',
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: msg || 'Gagal menyimpan masukan ke database.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat mengirim masukan.',
      },
      { status: 500 }
    );
  }
}
