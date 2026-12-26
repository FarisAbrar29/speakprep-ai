'use client';

import { useEffect } from 'react';

export function useSessionGuard(
  active: boolean,
  message = 'Sesi latihan masih berlangsung. Yakin ingin keluar? Progres yang belum disimpan bisa hilang.'
): void {
  useEffect(() => {
    if (!active) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [active, message]);
}

export function confirmLeaveIfActive(
  active: boolean,
  message = 'Sesi latihan sedang berjalan dan belum disimpan. Yakin ingin kembali ke Dashboard?'
): boolean {
  if (!active || typeof window === 'undefined') return true;
  return window.confirm(message);
}
