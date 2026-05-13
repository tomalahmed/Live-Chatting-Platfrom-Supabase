'use client';

/**
 * Chat room route — loads room + membership before rendering ChatWindow.
 * I pass chatTitle + onBack into ChatWindow so the conversation UI owns the whole top chrome
 * (fixes overlapping headers on small screens).
 */
import ChatWindow from '@/components/ChatWindow';
import { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useParams, useRouter } from 'next/navigation';

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId;
  const [currentUser, setCurrentUser] = useState(null);
  const [roomInfo, setRoomInfo] = useState(null);
  const [headerTitle, setHeaderTitle] = useState('Chat');
  const [accessError, setAccessError] = useState(null);
  const [checking, setChecking] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    let ignore = false;

    async function run() {
      setChecking(true);
      setAccessError(null);
      setHeaderTitle('Chat');

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        if (!ignore) {
          setCurrentUser(null);
          setChecking(false);
        }
        return;
      }
      if (!ignore) setCurrentUser(user);

      if (!roomId) {
        if (!ignore) setChecking(false);
        return;
      }

      const { data: membership, error: memError } = await supabase
        .from('participants')
        .select('id')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (memError || !membership) {
        if (!ignore) {
          setRoomInfo(null);
          setAccessError('You are not in this room, or it does not exist.');
        }
        if (!ignore) setChecking(false);
        return;
      }

      const { data: room, error: roomError } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();

      if (!ignore) {
        if (roomError || !room) {
          setRoomInfo(null);
          setAccessError('Could not load this chat.');
        } else {
          setRoomInfo(room);
          if (room.is_group) {
            setHeaderTitle(room.name || 'Group');
          } else {
            const { data: others } = await supabase
              .from('participants')
              .select('user_id')
              .eq('room_id', roomId)
              .neq('user_id', user.id)
              .limit(1);
            const peerId = others?.[0]?.user_id;
            if (peerId) {
              const { data: peer } = await supabase
                .from('profiles')
                .select('full_name')
                .eq('id', peerId)
                .maybeSingle();
              setHeaderTitle(peer?.full_name || room.name || 'Chat');
            } else {
              setHeaderTitle(room.name || 'Chat');
            }
          }
        }
        setChecking(false);
      }
    }

    run();
    return () => {
      ignore = true;
    };
  }, [roomId, supabase]);

  if (!currentUser || checking) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-slate-50/50">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
        <p className="text-sm text-slate-500">Opening chat…</p>
      </div>
    );
  }

  if (accessError || !roomInfo) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-slate-50/80 px-6 text-center">
        <p className="text-sm text-slate-700">{accessError || 'Chat unavailable.'}</p>
        <button
          type="button"
          onClick={() => router.push('/messages')}
          className="rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.98]"
        >
          Back to messages
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <ChatWindow
        roomId={roomId}
        currentUser={currentUser}
        roomInfo={roomInfo}
        chatTitle={headerTitle}
        onBack={() => router.push('/messages')}
      />
    </div>
  );
}
