'use client';

import ChatList from '@/components/ChatList';

/** Messages home — full height so the list can scroll inside the shell (important on mobile). */
export default function MessagesPage() {
  return (
    <div className="flex h-full min-h-0 w-full flex-1 justify-center overflow-hidden">
      <ChatList />
    </div>
  );
}
