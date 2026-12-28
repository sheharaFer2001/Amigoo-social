'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../../lib/api';
import {
  formatRelativeTime,
  NotificationItem,
  NotificationsResponse,
} from '../../lib/types';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/Navbar';
import { AuthScreen } from '../../components/AuthScreen';
import { Avatar } from '../../components/Avatar';

function getNotificationCopy(item: NotificationItem): string {
  switch (item.type) {
    case 'LIKE':
      return 'liked your post';
    case 'COMMENT':
      return 'commented on your post';
    case 'FOLLOW':
      return 'started following you';
  }
}

function NotificationBadgeIcon({ type }: { type: NotificationItem['type'] }) {
  if (type === 'LIKE') {
    return (
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#F97316] text-white ring-2 ring-[var(--bg-surface)]">
        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </span>
    );
  }

  if (type === 'COMMENT') {
    return (
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#4F46E5] text-white ring-2 ring-[var(--bg-surface)]">
        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
          <path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z" />
        </svg>
      </span>
    );
  }

  return (
    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#10B981] text-white ring-2 ring-[var(--bg-surface)]">
      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zm10-3v6m3-3h-6" />
      </svg>
    </span>
  );
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<NotificationsResponse>('/notifications');
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load notifications',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadNotifications();
    } else {
      setItems([]);
      setUnreadCount(0);
    }
  }, [user, loadNotifications]);

  useEffect(() => {
    if (!user) return;

    const handleIncoming = (event: Event) => {
      const incoming = (event as CustomEvent<NotificationItem>).detail;
      if (!incoming?.id) return;

      setItems((prev) => {
        if (prev.some((entry) => entry.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
      setUnreadCount((count) => count + (incoming.read ? 0 : 1));
    };

    window.addEventListener('amigo:notification-received', handleIncoming);
    return () => {
      window.removeEventListener('amigo:notification-received', handleIncoming);
    };
  }, [user]);

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.read) {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, read: true } : entry,
        ),
      );
      setUnreadCount((count) => Math.max(0, count - 1));

      try {
        await apiFetch(`/notifications/${item.id}/read`, { method: 'PATCH' });
        window.dispatchEvent(new Event('amigo:notifications-updated'));
      } catch {
        setItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, read: false } : entry,
          ),
        );
        setUnreadCount((count) => count + 1);
      }
    }

    if (item.postId) {
      router.push(`/posts/${item.postId}`);
    } else {
      router.push(`/u/${encodeURIComponent(item.actor.username)}`);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    const previousItems = items;
    const previousCount = unreadCount;

    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);

    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      window.dispatchEvent(new Event('amigo:notifications-updated'));
    } catch {
      setItems(previousItems);
      setUnreadCount(previousCount);
    } finally {
      setMarkingAll(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand-primary)] border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen initialMode="login" />;
  }

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Sticky Header Card */}
        <div className="sticky top-4 z-20 flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-5 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[var(--coral-container)] px-2.5 py-0.5 text-xs font-semibold text-[var(--coral-on-container)]">
                {unreadCount} new
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllAsRead()}
              className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-primary)] transition hover:bg-[var(--brand-container)] disabled:opacity-50"
            >
              {markingAll ? 'Marking...' : 'Mark all read'}
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-[#EF4444]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <p className="text-base font-bold text-[var(--text-primary)]">
              You&apos;re all caught up
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Likes, comments, and new followers will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleNotificationClick(item)}
                className={`flex w-full items-start gap-3.5 px-5 py-4 text-left transition duration-150 ${
                  idx > 0 ? 'border-t border-[var(--border-hairline)]' : ''
                } ${
                  item.read
                    ? 'hover:bg-[var(--bg-subtle)]/70'
                    : 'bg-[var(--brand-container)]/50 hover:bg-[var(--brand-container)]/80'
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar
                    username={item.actor.username}
                    avatarKey={item.actor.avatarKey}
                    size="md"
                  />
                  <NotificationBadgeIcon type={item.type} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-snug text-[var(--text-primary)]">
                    <Link
                      href={`/u/${item.actor.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-bold hover:text-[var(--brand-primary)]"
                    >
                      @{item.actor.username}
                    </Link>{' '}
                    <span className="text-[var(--text-muted)]">
                      {getNotificationCopy(item)}
                    </span>
                  </p>

                  {item.post?.content && (
                    <p className="mt-1 truncate text-[13px] text-[var(--text-muted)]">
                      &ldquo;{item.post.content}&rdquo;
                    </p>
                  )}

                  <p className="tabular-nums mt-1 text-xs text-[var(--text-muted)]">
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </div>

                {!item.read && (
                  <span
                    aria-label="Unread"
                    className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#F97316]"
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
