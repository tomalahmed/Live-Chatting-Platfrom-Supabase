import { useEffect, useState } from 'react';
import { createClient } from './client';

/** Subscribe to presence state for a channel keyed by userId (optional helper). */
export const useUserPresence = (userId) => {
  const [presence, setPresence] = useState(null);
  const supabase = createClient();

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`presence-${userId}`)
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        if (state[userId]) {
          setPresence(state[userId][0]);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, supabase]);

  return presence;
};

/** Load a single profile row by id. */
export const useUserProfile = (userId) => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!userId) return;

    const fetchProfile = async () => {
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
      setProfile(data);
      setLoading(false);
    };

    fetchProfile();
  }, [userId, supabase]);

  return { profile, loading };
};
