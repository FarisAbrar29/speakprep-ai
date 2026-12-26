'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { AuthModal } from '@/components/AuthModal';
import {
  clearAllLocalPracticeData,
  setActiveApiKeyOwner,
  STORAGE_MUTATION_EVENT,
  StorageMutationDetail,
} from '@/lib/storage';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import { pushStorageMutation, syncOnLogin } from '@/lib/supabase/sync';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface AuthSyncContextValue {
  configured: boolean;
  user: User | null;
  loading: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  refreshUser: () => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthSyncContext = createContext<AuthSyncContextValue>({
  configured: false,
  user: null,
  loading: false,
  syncStatus: 'idle',
  lastSyncedAt: null,
  syncError: null,
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  refreshUser: async () => {},
  syncNow: async () => {},
  signOut: async () => {},
});

export function useAuth(): AuthSyncContextValue {
  return useContext(AuthSyncContext);
}

export function AuthSyncProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const syncedUserIdRef = useRef<string | null>(null);

  const runCloudSync = useCallback(async (targetUser: User) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const displayName =
        (targetUser.user_metadata?.display_name as string | undefined) ||
        (targetUser.user_metadata?.full_name as string | undefined) ||
        targetUser.email?.split('@')[0];

      await syncOnLogin(supabase, targetUser.id, displayName);
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncStatus('error');
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Gagal sinkronisasi ke database cloud.'
      );
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let mounted = true;

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!mounted) return;
        const verifiedUser = !error ? (data.user ?? null) : null;
        setActiveApiKeyOwner(verifiedUser?.id ?? null);
        setUser(verifiedUser);
        setLoading(false);

        if (verifiedUser && syncedUserIdRef.current !== verifiedUser.id) {
          syncedUserIdRef.current = verifiedUser.id;
          void runCloudSync(verifiedUser);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setActiveApiKeyOwner(nextUser?.id ?? null);
      setUser(nextUser);
      setLoading(false);

      if (nextUser && syncedUserIdRef.current !== nextUser.id) {
        syncedUserIdRef.current = nextUser.id;
        void runCloudSync(nextUser);
      } else if (!nextUser && event === 'SIGNED_OUT') {
        syncedUserIdRef.current = null;
        setSyncStatus('idle');
        setLastSyncedAt(null);
        setSyncError(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [runCloudSync]);

  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const handleMutation = (e: Event) => {
      const custom = e as CustomEvent<StorageMutationDetail>;
      if (!custom.detail) return;

      setSyncStatus('syncing');
      setSyncError(null);
      void pushStorageMutation(supabase, user.id, custom.detail)
        .then(() => {
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan perubahan ke cloud.'
          );
        });
    };

    window.addEventListener(STORAGE_MUTATION_EVENT, handleMutation);
    return () => window.removeEventListener(STORAGE_MUTATION_EVENT, handleMutation);
  }, [user]);

  const refreshUser = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase.auth.getUser();
    if (!error) {
      setUser(data.user ?? null);
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await runCloudSync(user);
  }, [runCloudSync, user]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    syncedUserIdRef.current = null;
    setUser(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    setSyncError(null);
    setActiveApiKeyOwner(null);
    clearAllLocalPracticeData();
    setIsAuthModalOpen(false);
    if (configured) {
      router.replace('/login');
      router.refresh();
    }
  }, [configured, router]);

  return (
    <AuthSyncContext.Provider
      value={{
        configured,
        user,
        loading,
        syncStatus,
        lastSyncedAt,
        syncError,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        refreshUser,
        syncNow,
        signOut,
      }}
    >
      {children}
      <AuthModal />
    </AuthSyncContext.Provider>
  );
}
