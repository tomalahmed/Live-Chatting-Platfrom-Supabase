'use client';

/**
 * ChatList — inbox of all rooms you are in.
 *
 * How the data is built (high level):
 * 1) Read my rows from `participants` and join `rooms`.
 * 2) Load everyone in those rooms so we can label a DM with the *other* person's name.
 * 3) Pull recent messages once, then keep the newest per room for the preview line.
 * 4) Supabase Realtime on `messages` INSERT triggers a refresh — simple and good enough for a portfolio.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { MessageCircle, Search, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';

async function loadRoomRows(supabase, userId) {
  const { data: membership, error: memError } = await supabase
    .from('participants')
    .select('room_id, rooms ( id, created_at, is_group, name )')
    .eq('user_id', userId);

  if (memError) throw memError;

  const roomMap = new Map();
  for (const row of membership || []) {
    const room = row.rooms;
    if (room?.id) roomMap.set(room.id, room);
  }

  const rooms = Array.from(roomMap.values()).sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );

  if (rooms.length === 0) {
    return [];
  }

  const roomIds = rooms.map((r) => r.id);

  const { data: allParticipants, error: pError } = await supabase
    .from('participants')
    .select('room_id, user_id')
    .in('room_id', roomIds);

  if (pError) throw pError;

  const peersByRoom = {};
  for (const row of allParticipants || []) {
    if (!peersByRoom[row.room_id]) peersByRoom[row.room_id] = [];
    peersByRoom[row.room_id].push(row.user_id);
  }

  const otherIds = new Set();
  for (const room of rooms) {
    if (room.is_group) continue;
    const ids = peersByRoom[room.id] || [];
    const other = ids.find((id) => id !== userId);
    if (other) otherIds.add(other);
  }

  let profileById = {};
  if (otherIds.size > 0) {
    const { data: profiles, error: profError } = await supabase
      .from('profiles')
      .select('id, full_name, is_online, last_seen')
      .in('id', Array.from(otherIds));

    if (profError) throw profError;
    for (const p of profiles || []) {
      profileById[p.id] = p;
    }
  }

  const { data: allMessages, error: mError } = await supabase
    .from('messages')
    .select('room_id, content, created_at')
    .in('room_id', roomIds)
    .order('created_at', { ascending: false });

  if (mError) throw mError;

  const lastMessageByRoom = {};
  for (const msg of allMessages || []) {
    if (!lastMessageByRoom[msg.room_id]) {
      lastMessageByRoom[msg.room_id] = msg;
    }
  }

  return rooms.map((room) => {
    let listTitle = room.name;
    let dmPeer = null;

    if (!room.is_group) {
      const ids = peersByRoom[room.id] || [];
      const otherId = ids.find((id) => id !== userId);
      dmPeer = otherId ? profileById[otherId] : null;
      if (!listTitle && dmPeer?.full_name) {
        listTitle = dmPeer.full_name;
      }
      if (!listTitle) listTitle = 'Direct message';
    } else if (!listTitle) {
      listTitle = 'Group';
    }

    return {
      ...room,
      listTitle,
      dmPeer,
      last_message: lastMessageByRoom[room.id] || null,
    };
  });
}

function SkeletonRow() {
  return (
    <div className="flex animate-pulse items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
      <div className="h-12 w-12 rounded-full bg-slate-200" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-3 w-full max-w-[12rem] rounded bg-slate-100" />
      </div>
    </div>
  );
}

export default function ChatList() {
  const [rows, setRows] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const router = useRouter();
  const supabase = createClient();

  const refresh = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    setError(null);
    try {
      const data = await loadRoomRows(supabase, user.id);
      setRows(data);
    } catch (e) {
      console.error('Error fetching rooms:', e);
      setError(e.message || 'Could not load chats');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    let channel = null;

    async function setup() {
      await refresh();
      if (cancelled) return;

      channel = supabase
        .channel('messages-changes')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          () => {
            refresh();
          }
        )
        .subscribe();
    }

    setup();

    return () => {
      cancelled = true;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [refresh, supabase]);

  const filtered = rows.filter((r) =>
    (r.listTitle || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <aside className="flex h-full min-h-0 w-full max-w-md flex-col bg-white lg:max-w-lg lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
        <div className="border-b border-slate-100 px-4 py-5 sm:px-6">
          <div className="mb-4 h-8 w-40 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
        {[1, 2, 3, 4, 5].map((k) => (
          <SkeletonRow key={k} />
        ))}
      </aside>
    );
  }

  return (
    <aside className="flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden bg-white lg:max-w-lg lg:rounded-2xl lg:border lg:border-slate-200/80 lg:shadow-sm">
      <div className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Messages</h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">Tap a row to open the thread</p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/contacts')}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.98] sm:text-sm"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            New
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-11 rounded-xl border border-slate-200/90 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none ring-teal-500/30 transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-2"
          />
        </div>
      </div>

      {error && (
        <div className="mx-4 mb-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:mx-6">
          {error}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[14rem] flex-col items-center justify-center gap-3 px-6 py-12 text-center text-slate-500">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <MessageCircle className="h-7 w-7" />
            </div>
            <p className="font-medium text-slate-700">No conversations yet</p>
            <p className="max-w-xs text-sm leading-relaxed">Start from Contacts — we open (or reuse) a direct room for you.</p>
            <button
              type="button"
              onClick={() => router.push('/contacts')}
              className="mt-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.98]"
            >
              Go to contacts
            </button>
          </div>
        ) : (
          filtered.map((conv) => (
            <div
              key={conv.id}
              role="button"
              tabIndex={0}
              onClick={() => router.push(`/chat/${conv.id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') router.push(`/chat/${conv.id}`);
              }}
              className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100 sm:gap-4 sm:px-5 sm:py-4"
            >
              <div className="relative shrink-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-teal-100 to-cyan-50 text-sm font-semibold text-teal-800">
                  {(conv.listTitle || 'U').charAt(0).toUpperCase()}
                </div>
                {conv.dmPeer?.is_online && (
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center justify-between gap-2">
                  <h3 className="truncate font-medium text-slate-900">{conv.listTitle}</h3>
                  <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400 sm:text-xs">
                    {conv.last_message
                      ? new Date(conv.last_message.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </div>
                <p className="truncate text-sm text-slate-600">{conv.last_message?.content || 'No messages yet'}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
