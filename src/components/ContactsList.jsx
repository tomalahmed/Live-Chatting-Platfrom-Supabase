'use client';

/**
 * ContactsList — everyone else in `profiles`, sorted A–Z.
 * Starting a chat calls the `get_or_create_dm` RPC in Supabase so two users always reuse the same DM room.
 */
import React, { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { Search, UserPlus, MessageCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

function SkeletonContact() {
  return (
    <div className="flex animate-pulse items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
      <div className="h-12 w-12 rounded-full bg-slate-200" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-28 rounded bg-slate-200" />
        <div className="h-3 w-40 max-w-full rounded bg-slate-100" />
      </div>
    </div>
  );
}

export default function ContactsList() {
  const [contacts, setContacts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchContacts = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .neq('id', user.id)
          .order('full_name', { ascending: true });

        if (error) throw error;

        setContacts(data || []);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching contacts:', error);
        setLoading(false);
      }
    };

    fetchContacts();
  }, [supabase]);

  const filteredContacts = contacts.filter((contact) =>
    (contact.full_name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const groupedContacts = filteredContacts.reduce((acc, contact) => {
    const letter = (contact.full_name || 'U').charAt(0).toUpperCase();
    if (!acc[letter]) {
      acc[letter] = [];
    }
    acc[letter].push(contact);
    return acc;
  }, {});

  const sortedLetters = Object.keys(groupedContacts).sort();

  const handleStartChat = async (contact) => {
    setActionError(null);
    try {
      const { data: roomId, error } = await supabase.rpc('get_or_create_dm', {
        other_user: contact.id,
      });

      if (error) {
        setActionError(
          error.message ||
            'Could not open chat. Run the SQL migration in Supabase (function get_or_create_dm) if you have not yet.'
        );
        return;
      }

      if (roomId) {
        router.push(`/chat/${roomId}`);
      }
    } catch (error) {
      console.error('Error starting chat:', error);
      setActionError(error.message || 'Could not start chat');
    }
  };

  if (loading) {
    return (
      <aside className="flex h-full min-h-0 w-full max-w-md flex-col bg-white lg:max-w-lg lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
        <div className="border-b border-slate-100 px-4 py-5 sm:px-6">
          <div className="mb-4 h-8 w-36 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
        {[1, 2, 3, 4, 5, 6].map((k) => (
          <SkeletonContact key={k} />
        ))}
      </aside>
    );
  }

  return (
    <aside className="flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden bg-white lg:max-w-lg lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
      <div className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Contacts</h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">Tap someone to message them</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {contacts.length}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search people…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-11 rounded-xl border border-slate-200/90 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none ring-teal-500/30 transition focus:border-teal-500 focus:bg-white focus:ring-2"
          />
        </div>
      </div>

      {actionError && (
        <div className="mx-4 mb-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:mx-6">
          {actionError}
        </div>
      )}

      <div className="border-b border-slate-100 px-4 pb-3 sm:px-6">
        <button
          type="button"
          className="flex w-full min-h-11 items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.99]"
        >
          <UserPlus className="h-5 w-5 shrink-0" />
          Invite friends
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {sortedLetters.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-slate-500">
            <MessageCircle className="h-10 w-10 text-slate-300" />
            <p>No contacts match your search</p>
          </div>
        ) : (
          sortedLetters.map((letter) => (
            <div key={letter}>
              <div className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/95 px-4 py-2 backdrop-blur-sm sm:px-6">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{letter}</p>
              </div>

              {groupedContacts[letter].map((contact) => (
                <div
                  key={contact.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleStartChat(contact)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleStartChat(contact);
                  }}
                  className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100 sm:gap-4 sm:px-5 sm:py-4"
                >
                  <div className="relative shrink-0">
                    <img
                      src={contact.avatar_url || `https://i.pravatar.cc/150?u=${contact.id}`}
                      alt=""
                      className="h-12 w-12 rounded-full object-cover ring-2 ring-white"
                    />
                    {contact.is_online && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{contact.full_name || 'User'}</p>
                    <p className="truncate text-sm text-slate-500">
                      {contact.is_online ? 'Active now' : `Last seen ${contact.last_seen || 'recently'}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
