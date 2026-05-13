'use client';

/**
 * Desktop-only primary navigation (icon rail).
 * Mobile uses AppChrome bottom tabs instead — one pattern per breakpoint keeps code easier to reason about.
 */
import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MessageSquare, Users, Settings, UserCircle, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const NavigationSidebar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { signOut } = useAuth();

  const navItems = [
    { icon: <MessageSquare size={20} />, label: 'Chats', route: '/messages' },
    { icon: <Users size={20} />, label: 'Contacts', route: '/contacts' },
    { icon: <Settings size={20} />, label: 'Settings', route: '/settings' },
  ];

  const isActive = (route) => pathname?.startsWith(route);

  const handleLogout = async () => {
    const { error } = await signOut();
    if (!error) {
      router.push('/auth/login');
    }
  };

  return (
    <nav
      aria-label="Primary"
      className="flex h-full w-full flex-col items-center border-r border-slate-200/80 bg-white py-6"
    >
      <div className="mb-8">
        <button
          type="button"
          onClick={() => router.push('/messages')}
          aria-label="Home"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 shadow-sm transition hover:bg-teal-100"
        >
          <MessageSquare size={22} />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center gap-3">
        {navItems.map((item) => (
          <button
            key={item.route}
            type="button"
            onClick={() => router.push(item.route)}
            aria-label={item.label}
            className={`relative flex h-12 w-12 items-center justify-center rounded-2xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
              isActive(item.route)
                ? 'bg-teal-50 text-teal-700 shadow-sm'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            <span
              className={`absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-md ${
                isActive(item.route) ? 'bg-teal-500' : 'bg-transparent'
              }`}
            />
            {item.icon}
            <span className="sr-only">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-auto flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => router.push('/profile')}
          aria-label="Profile"
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
        >
          <UserCircle size={20} />
        </button>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Logout"
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-rose-500 transition hover:bg-rose-50"
        >
          <LogOut size={18} />
        </button>
      </div>
    </nav>
  );
};

export default NavigationSidebar;
