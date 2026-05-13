'use client';

/**
 * Settings hub — mostly static rows for now; profile bit is live from Supabase.
 * Styling matches the rest of the app (teal accent, soft cards) so it feels like one product.
 */
import React, { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Bell, Lock, BarChart3, Palette, LogOut, Edit2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function SettingsPanel() {
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('Available for new projects');
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { user, signOut } = useAuth();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        if (!user) {
          setLoading(false);
          return;
        }

        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profileData) {
          setProfile(profileData);
          setStatus(profileData.status || 'Available for new projects');
        }

        setLoading(false);
      } catch (error) {
        console.error('Error fetching user data:', error);
        setLoading(false);
      }
    };

    fetchUserData();
  }, [user, supabase]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      router.push('/auth/login');
    } catch (error) {
      console.error('Error logging out:', error);
      setIsLoggingOut(false);
    }
  };

  const settingsItems = [
    { icon: Bell, label: 'Notifications', color: 'bg-teal-50 text-teal-800' },
    { icon: Lock, label: 'Privacy', color: 'bg-slate-100 text-slate-800' },
    { icon: BarChart3, label: 'Data usage', color: 'bg-slate-100 text-slate-800' },
    { icon: Palette, label: 'Appearance', color: 'bg-slate-100 text-slate-800', sublabel: 'Light' },
  ];

  if (loading) {
    return (
      <div className="flex h-full min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center bg-white lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
        <p className="mt-3 text-sm text-slate-500">Loading settings…</p>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain bg-white lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
      <div className="border-b border-slate-100 px-4 pb-6 pt-6 sm:px-8 sm:pt-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5">
            <img
              src={profile?.avatar_url || `https://i.pravatar.cc/150?u=${user?.id}`}
              alt=""
              className="h-28 w-28 rounded-full border-4 border-white object-cover shadow-md ring-1 ring-slate-200/80 sm:h-32 sm:w-32"
            />
            <button
              type="button"
              onClick={() => router.push('/profile')}
              className="absolute bottom-1 right-1 flex min-h-11 min-w-11 items-center justify-center rounded-full bg-teal-600 p-3 text-white shadow-md transition hover:bg-teal-700 active:scale-95"
              aria-label="Edit profile"
            >
              <Edit2 size={18} />
            </button>
          </div>

          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{profile?.full_name || user?.email}</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">{user?.email}</p>

          <div className="mt-6 w-full max-w-sm rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-left">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
              <span className="text-sm text-slate-700">{status}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-6 sm:px-8">
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Preferences</h3>
        <div className="space-y-2">
          {settingsItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                className="flex w-full min-h-[3.25rem] items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-3 text-left transition hover:bg-slate-50 active:bg-slate-100 sm:px-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`flex shrink-0 rounded-xl p-2.5 ${item.color}`}>
                    <Icon size={20} aria-hidden />
                  </div>
                  <span className="font-medium text-slate-900">{item.label}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.sublabel && <span className="text-sm text-slate-500">{item.sublabel}</span>}
                  <span className="text-slate-400" aria-hidden>
                    ›
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 py-6 sm:px-8">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 py-3 font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LogOut size={20} />
          {isLoggingOut ? 'Signing out…' : 'Log out'}
        </button>
      </div>

      <p className="px-4 pb-8 text-center text-xs text-slate-400 sm:px-8">Live Chat · portfolio build</p>
    </div>
  );
}
