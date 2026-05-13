'use client';

/**
 * Profile screen — reads/writes the `profiles` row for the signed-in user.
 * I kept email read-only (comes from Supabase Auth) and only edit fields that exist on `profiles`.
 */
import React, { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { ArrowLeft, Camera } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    status: '',
  });
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser) {
          router.push('/');
          return;
        }

        setUser(authUser);

        const { data: profileData } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();

        if (profileData) {
          setProfile(profileData);
          setFormData({
            full_name: profileData.full_name || '',
            status: profileData.status || '',
          });
        }

        setLoading(false);
      } catch (error) {
        console.error('Error fetching profile:', error);
        setLoading(false);
      }
    };

    fetchUserData();
  }, [router, supabase]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const { error } = await supabase.from('profiles').update(formData).eq('id', user.id);

      if (error) throw error;

      setProfile({ ...profile, ...formData });
      setIsEditing(false);
      setIsSaving(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center bg-white lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
        <p className="mt-3 text-sm text-slate-500">Loading profile…</p>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain bg-white lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-100 bg-white/95 px-3 py-3 backdrop-blur-sm sm:px-6 sm:py-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 lg:hidden"
          aria-label="Go back"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold text-slate-900 sm:text-2xl">Your profile</h1>
      </header>

      <div className="mx-auto max-w-md px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-8 flex flex-col items-center">
          <div className="relative mb-3">
            <img
              src={profile?.avatar_url || `https://i.pravatar.cc/150?u=${user?.id}`}
              alt=""
              className="h-28 w-28 rounded-full border-4 border-teal-50 object-cover shadow sm:h-32 sm:w-32"
            />
            <button
              type="button"
              className="absolute bottom-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-full bg-teal-600 p-3 text-white shadow-lg transition hover:bg-teal-700"
              aria-label="Change photo (placeholder)"
            >
              <Camera size={20} />
            </button>
          </div>
          <p className="text-center text-xs text-slate-500">Photo upload can be wired to Supabase Storage later.</p>
        </div>

        <div className="space-y-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="full_name">
              Full name
            </label>
            {isEditing ? (
              <input
                id="full_name"
                type="text"
                name="full_name"
                value={formData.full_name}
                onChange={handleInputChange}
                className="min-h-11 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none ring-teal-500/25 focus:border-teal-500 focus:ring-2"
              />
            ) : (
              <p className="text-base font-medium text-slate-900">{profile?.full_name || 'Not set'}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
            <p className="text-slate-900">{user?.email}</p>
            <p className="mt-1 text-xs text-slate-500">Managed by Supabase Auth — not edited here.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="status">
              Status
            </label>
            {isEditing ? (
              <input
                id="status"
                type="text"
                name="status"
                value={formData.status}
                onChange={handleInputChange}
                placeholder="What are you up to?"
                className="min-h-11 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none ring-teal-500/25 focus:border-teal-500 focus:ring-2"
              />
            ) : (
              <p className="text-slate-900">{profile?.status || 'Not set'}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">User ID</label>
            <p className="break-all font-mono text-xs text-slate-600">{user?.id}</p>
          </div>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:gap-3">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="min-h-11 flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
                >
                  {isSaving ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setFormData({
                      full_name: profile?.full_name || '',
                      status: profile?.status || '',
                    });
                  }}
                  className="min-h-11 flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="min-h-11 w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
              >
                Edit profile
              </button>
            )}
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Account</h3>
          <div className="space-y-1 text-sm text-slate-600">
            <p>Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}</p>
            <p>Profile updated {profile?.updated_at ? new Date(profile.updated_at).toLocaleDateString() : '—'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
