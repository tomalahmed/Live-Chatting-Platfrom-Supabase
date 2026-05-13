'use client';

/**
 * Home route — tiny loader while AuthContext decides where to send the user.
 */
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.push('/messages');
      } else {
        router.push('/auth/login');
      }
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-b from-teal-50/60 to-slate-50 px-4">
      <div className="flex h-12 w-12 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
      <p className="text-sm text-slate-600">Loading…</p>
    </div>
  );
}
