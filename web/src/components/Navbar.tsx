'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';
import { connectNotificationStream } from '../lib/notifications-stream';
import { NotificationItem, NotificationsResponse } from '../lib/types';
import { AmigoLogo, Avatar } from './Avatar';

export function AppShell({
  children,
  rightSidebar,
}: {
  children: React.ReactNode;
  rightSidebar?: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    let active = true;
    const abortController = new AbortController();

    const fetchUnread = async () => {
      try {
        const data = await apiFetch<NotificationsResponse>('/notifications');
        if (active) setUnreadCount(data.unreadCount ?? 0);
      } catch {
        // Ignore transient fetch errors for the badge
      }
    };

    void fetchUnread();

    void connectNotificationStream({
      signal: abortController.signal,
      onNotification: (notification: NotificationItem) => {
        if (!active) return;
        setUnreadCount((count) => count + 1);
        window.dispatchEvent(
          new CustomEvent('amigo:notification-received', {
            detail: notification,
          }),
        );
      },
    });

    const handleUpdated = () => void fetchUnread();
    window.addEventListener('amigo:notifications-updated', handleUpdated);

    return () => {
      active = false;
      abortController.abort();
      window.removeEventListener('amigo:notifications-updated', handleUpdated);
    };
  }, [user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim().replace(/^@/, '');
    if (!cleaned) return;
    setSearchQuery('');
    router.push(`/u/${encodeURIComponent(cleaned)}`);
  };

  const isHome = pathname === '/';
  const isNotifications = pathname === '/notifications';
  const isProfile = user
    ? pathname === `/u/${user.username}` || pathname === `/profile/${user.username}`
    : false;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-20 md:pb-0">
      {/* Mobile / Tablet Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-[660px] items-center justify-between px-4 py-3">
          <Link href="/">
            <AmigoLogo size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle appearance"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>

            {user ? (
              <>
                <Link
                  href="/notifications"
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  <svg className="h-4 w-4" fill={isNotifications ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  {unreadCount > 0 && (
                    <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link href={`/u/${user.username}`}>
                  <Avatar
                    username={user.username}
                    avatarKey={user.avatarKey}
                    size="sm"
                  />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-full bg-[var(--brand-primary)] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Desktop 3-Column Centered Shell: 240px | max 620px | 300px with 24px gaps */}
      <div className="mx-auto flex max-w-[1208px] justify-center gap-6 px-4 py-6 lg:px-8">
        {/* Left Rail (240px fixed on lg+) */}
        <aside className="hidden w-[240px] shrink-0 lg:block">
          <div className="sticky top-6 flex min-h-[calc(100vh-3rem)] flex-col justify-between">
            <div className="space-y-6">
              <div className="px-2">
                <Link href="/">
                  <AmigoLogo />
                </Link>
              </div>

              <nav className="flex flex-col gap-1.5">
                <Link
                  href="/"
                  className={`flex items-center gap-3.5 rounded-full px-4 py-2.5 text-[15px] font-semibold transition duration-150 ${
                    isHome
                      ? 'bg-[var(--brand-container)] text-[var(--brand-primary)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <svg
                    className="h-5 w-5"
                    fill={isHome ? 'currentColor' : 'none'}
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={isHome ? 1.5 : 2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9.5z"
                    />
                  </svg>
                  Home
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    const input = document.getElementById('explore-search');
                    input?.focus();
                  }}
                  className="flex items-center gap-3.5 rounded-full px-4 py-2.5 text-left text-[15px] font-semibold text-[var(--text-primary)] transition duration-150 hover:bg-[var(--bg-subtle)]"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a10 10 0 100 20 10 10 0 000-20zm3.5 6.5l-2.1 5.6-5.6 2.1 2.1-5.6 5.6-2.1z" />
                  </svg>
                  Explore
                </button>

                {user && (
                  <>
                    <Link
                      href="/notifications"
                      className={`flex items-center justify-between rounded-full px-4 py-2.5 text-[15px] font-semibold transition duration-150 ${
                        isNotifications
                          ? 'bg-[var(--brand-container)] text-[var(--brand-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-3.5">
                        <svg
                          className="h-5 w-5"
                          fill={isNotifications ? 'currentColor' : 'none'}
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                          />
                        </svg>
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F97316] px-1.5 text-[11px] font-bold text-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </Link>

                    <Link
                      href={`/u/${user.username}`}
                      className={`flex items-center gap-3.5 rounded-full px-4 py-2.5 text-[15px] font-semibold transition duration-150 ${
                        isProfile
                          ? 'bg-[var(--brand-container)] text-[var(--brand-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <svg
                        className="h-5 w-5"
                        fill={isProfile ? 'currentColor' : 'none'}
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Profile
                    </Link>
                  </>
                )}
              </nav>

              {/* Appearance Toggle Pill */}
              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition duration-150 hover:bg-[var(--bg-subtle)]"
              >
                <span>Appearance</span>
                {theme === 'dark' ? (
                  <svg className="h-4 w-4 text-[var(--coral-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4 text-[var(--text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Bottom User Card */}
            {user ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <Link
                  href={`/u/${user.username}`}
                  className="flex items-center gap-3 group"
                >
                  <Avatar
                    username={user.username}
                    avatarKey={user.avatarKey}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      {user.username}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      @{user.username}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Log out
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Join Amigo
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Sign in to share moments with your circle.
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <Link
                    href="/login"
                    className="w-full rounded-full bg-[var(--brand-primary)] py-2 text-center text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    className="w-full rounded-full border border-[var(--border-hairline)] py-2 text-center text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Create an account
                  </Link>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Column (max-width 620px) */}
        <main className="w-full max-w-[620px] min-w-0">{children}</main>

        {/* Right Rail (300px fixed on xl/lg) */}
        <aside className="hidden w-[300px] shrink-0 xl:block">
          <div className="sticky top-6 space-y-5">
            <form
              onSubmit={handleSearch}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Explore Amigos
                </h3>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Search
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <input
                  id="explore-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find @username..."
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--brand-primary-hover)]"
                >
                  Go
                </button>
              </div>
            </form>

            {rightSidebar}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 py-2 backdrop-blur-md md:hidden">
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 rounded-full px-4 py-1 text-[11px] font-semibold ${
            isHome ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
          }`}
        >
          <svg className="h-5 w-5" fill={isHome ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9.5z" />
          </svg>
          Home
        </Link>
        {user ? (
          <>
            <Link
              href="/notifications"
              className={`relative flex flex-col items-center gap-0.5 rounded-full px-4 py-1 text-[11px] font-semibold ${
                isNotifications
                  ? 'text-[var(--brand-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <span className="relative">
                <svg className="h-5 w-5" fill={isNotifications ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[9px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </span>
              Alerts
            </Link>
            <Link
              href={`/u/${user.username}`}
              className={`flex flex-col items-center gap-0.5 rounded-full px-4 py-1 text-[11px] font-semibold ${
                isProfile
                  ? 'text-[var(--brand-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <svg className="h-5 w-5" fill={isProfile ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Profile
            </Link>
          </>
        ) : (
          <Link
            href="/login"
            className="flex flex-col items-center gap-0.5 rounded-full px-4 py-1 text-[11px] font-semibold text-[var(--text-muted)]"
          >
            Log in
          </Link>
        )}
      </nav>
    </div>
  );
}
