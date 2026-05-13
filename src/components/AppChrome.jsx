'use client';

/**
 * AppChrome — layout wrapper I added for mobile UX.
 *
 * Why: On small screens there is no left rail, so users need a thumb-friendly
 * way to jump between Messages, Contacts, Profile, and Settings. This bottom
 * bar stays fixed; main content gets extra bottom padding so nothing hides
 * behind it. On lg+ we hide the bar because NavigationSidebar already exists.
 *
 * Auth routes are excluded so login/signup stay full-screen and distraction-free.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageSquare, Users, UserCircle, Settings } from 'lucide-react';

const tabs = [
  { href: '/messages', label: 'Chats', icon: MessageSquare, match: (p) => p === '/messages' || p.startsWith('/chat/') },
  { href: '/contacts', label: 'People', icon: Users, match: (p) => p.startsWith('/contacts') },
  { href: '/profile', label: 'You', icon: UserCircle, match: (p) => p.startsWith('/profile') },
  { href: '/settings', label: 'More', icon: Settings, match: (p) => p.startsWith('/settings') },
];

export default function AppChrome({ children }) {
  const pathname = usePathname() || '';

  if (pathname.startsWith('/auth')) {
    return children;
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Scroll area: bottom padding = tab bar height + iPhone home indicator safe area */}
      <div className="flex flex-1 flex-col min-h-0 overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {children}
      </div>

      <nav
        aria-label="Mobile primary"
        className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-slate-200/90 bg-white/90 backdrop-blur-md lg:hidden pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_24px_rgba(15,23,42,0.06)]"
      >
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors min-h-[3.25rem] active:scale-[0.98] ${
                active ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
