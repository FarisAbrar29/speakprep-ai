import type { EmailOtpType } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type') as EmailOtpType | null;
  const next = requestUrl.searchParams.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';

  if (tokenHash && type) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error) {
        return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
      }
    }
  }

  const loginErrorUrl = new URL('/login', requestUrl.origin);
  loginErrorUrl.searchParams.set(
    'error',
    'Tautan verifikasi tidak valid atau sudah kedaluwarsa. Silakan masuk atau daftar ulang.'
  );
  return NextResponse.redirect(loginErrorUrl);
}
