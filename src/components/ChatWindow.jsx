'use client';

/**
 * ChatWindow — main conversation view.
 *
 * What I focused on for UX:
 * - One header row on all sizes (back chevron only on small screens so you can return to the list).
 * - composer pinned to the bottom with safe-area padding for notched phones.
 * - Realtime INSERT subscription cleaned up in useEffect return to avoid leaks when switching rooms.
 */
import { useEffect, useState, useRef, useCallback } from 'react';
import { createClient } from '@/utils/supabase/client';
import { Plus, Smile, Send, CheckCheck, Search, MoreVertical, ChevronLeft } from 'lucide-react';

export default function ChatWindow({
  roomId,
  currentUser,
  roomInfo,
  /** Shown in the header (usually the other person's name for a DM). */
  chatTitle,
  /** When set, shows a back control on mobile/tablet only — desktop uses the sidebar / list. */
  onBack,
}) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [otherUser, setOtherUser] = useState(null);
  const [nameByUserId, setNameByUserId] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sendError, setSendError] = useState(null);
  const messagesEndRef = useRef(null);
  const supabase = createClient();

  const attachProfiles = useCallback(
    async (msgs) => {
      const ids = [...new Set((msgs || []).map((m) => m.user_id))];
      if (ids.length === 0) return {};
      const { data, error: pe } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', ids);
      if (pe) return {};
      const map = {};
      for (const p of data || []) {
        map[p.id] = p.full_name || 'User';
      }
      return map;
    },
    [supabase]
  );

  useEffect(() => {
    let cancelled = false;
    let channel = null;

    async function load() {
      if (!roomId) return;

      setLoading(true);
      setError(null);

      try {
        const { data: msgs, error: msgError } = await supabase
          .from('messages')
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: true });

        if (msgError) throw msgError;
        if (cancelled) return;

        setMessages(msgs || []);
        setNameByUserId(await attachProfiles(msgs || []));

        if (!roomInfo?.is_group) {
          const { data: participants, error: partError } = await supabase
            .from('participants')
            .select('user_id')
            .eq('room_id', roomId)
            .neq('user_id', currentUser.id);

          if (partError) throw partError;

          if (participants?.length > 0) {
            const { data: profile, error: prError } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', participants[0].user_id)
              .single();
            if (!prError && profile) setOtherUser(profile);
          }
        } else {
          setOtherUser(null);
        }

        channel = supabase
          .channel(`room-${roomId}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'messages',
              filter: `room_id=eq.${roomId}`,
            },
            async (payload) => {
              const row = payload.new;
              setMessages((prev) => {
                if (prev.some((m) => m.id === row.id)) return prev;
                return [...prev, row];
              });
              if (row.user_id) {
                setNameByUserId((prev) => {
                  if (prev[row.user_id]) return prev;
                  return { ...prev, [row.user_id]: 'User' };
                });
                const { data: prof } = await supabase
                  .from('profiles')
                  .select('id, full_name')
                  .eq('id', row.user_id)
                  .maybeSingle();
                if (prof) {
                  setNameByUserId((prev) => ({
                    ...prev,
                    [prof.id]: prof.full_name || 'User',
                  }));
                }
              }
            }
          )
          .subscribe();

        if (cancelled && channel) {
          supabase.removeChannel(channel);
          channel = null;
        }
      } catch (e) {
        console.error('Error fetching messages:', e);
        if (!cancelled) setError(e.message || 'Could not load messages');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomId, currentUser.id, roomInfo?.is_group, supabase, attachProfiles]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const messageToSend = newMessage.trim();
    setNewMessage('');
    setSendError(null);

    try {
      const { error: insError } = await supabase.from('messages').insert([
        {
          room_id: roomId,
          user_id: currentUser.id,
          content: messageToSend,
        },
      ]);

      if (insError) throw insError;
    } catch (err) {
      console.error('Error sending message:', err);
      setSendError(err.message || 'Message failed to send');
      setNewMessage(messageToSend);
    }
  };

  const headerName =
    otherUser?.full_name || chatTitle || roomInfo?.name || 'Chat';

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-slate-50/80">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" aria-hidden />
        <p className="text-sm text-slate-500">Loading messages…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-50 p-6 text-center">
        <p className="text-sm text-rose-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-100 lg:rounded-2xl lg:border lg:border-slate-200/80 lg:bg-slate-50 lg:shadow-sm">
      {/* Single top bar: avoids the "double header" problem on phones */}
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-200/80 bg-white px-3 py-3 sm:px-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95 lg:hidden"
            aria-label="Back to conversations"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <div className="flex min-w-0 flex-1 items-center gap-3">
          {otherUser && (
            <div className="relative shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-teal-100 to-cyan-50 text-sm font-semibold text-teal-800">
                {(otherUser.full_name || 'U').charAt(0).toUpperCase()}
              </div>
              {otherUser.is_online && (
                <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
              )}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">{headerName}</h1>
            <p className="truncate text-xs text-slate-500">
              {otherUser
                ? otherUser.is_online
                  ? 'Active now'
                  : `Last seen ${otherUser.last_seen || 'recently'}`
                : roomInfo?.is_group
                  ? 'Group chat'
                  : 'Conversation'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="flex min-h-10 min-w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100"
            aria-label="Search in chat"
          >
            <Search className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="flex min-h-10 min-w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100"
            aria-label="More options"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </div>
      </header>

      {sendError && (
        <div className="mx-3 mt-2 shrink-0 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:mx-4">
          {sendError}
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4 sm:space-y-4">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-2 px-4 text-center text-slate-500">
            <p className="text-sm font-medium text-slate-600">No messages yet</p>
            <p className="max-w-xs text-xs leading-relaxed">Say hi — messages sync live for everyone in the room.</p>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isMe = msg.user_id === currentUser.id;
              const label = nameByUserId[msg.user_id] || (isMe ? 'You' : 'User');
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`flex max-w-[min(100%,22rem)] gap-2 sm:max-w-[min(100%,26rem)] sm:gap-3 ${
                      isMe ? 'flex-row-reverse items-end' : 'flex-row items-start'
                    }`}
                  >
                    {!isMe && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-100 to-cyan-50 text-xs font-semibold text-teal-800">
                        {label.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm sm:px-4 sm:py-3 ${
                          isMe
                            ? 'rounded-br-md bg-teal-600 text-white'
                            : 'rounded-bl-md border border-slate-200/80 bg-white text-slate-800'
                        }`}
                      >
                        {msg.content}
                      </div>
                      <div className={`mt-1 flex items-center gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <span className="text-[10px] font-medium text-slate-400">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMe && <CheckCheck className="h-3.5 w-3.5 text-teal-200" aria-hidden />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <form
        onSubmit={handleSendMessage}
        className="shrink-0 border-t border-slate-200/80 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-1.5 sm:gap-2 sm:p-2">
          <button
            type="button"
            className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white hover:text-slate-600"
            aria-label="Add attachment"
          >
            <Plus className="h-5 w-5" />
          </button>
          <input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            placeholder="Message…"
            className="min-h-10 flex-1 bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white hover:text-slate-600"
            aria-label="Emoji"
          >
            <Smile className="h-5 w-5" />
          </button>
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
