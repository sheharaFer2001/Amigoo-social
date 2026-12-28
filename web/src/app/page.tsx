'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../lib/api';
import { FeedResponse, PostItem } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/Navbar';
import { AuthScreen } from '../components/AuthScreen';
import { PostComposer } from '../components/PostComposer';
import { PostCard } from '../components/PostCard';
import { SuggestedUsers } from '../components/SuggestedUsers';
export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    setError(null);
    try {
      const data = await apiFetch<FeedResponse>('/feed/home?limit=10');
      setPosts(data.items);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load feed');
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadFeed();
    } else {
      setPosts([]);
      setNextCursor(null);
    }
  }, [user, loadFeed]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await apiFetch<FeedResponse>(
        `/feed/home?limit=10&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setPosts((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } finally {
      setLoadingMore(false);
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

  const rightSidebar = (
    <div className="space-y-4">
      <SuggestedUsers onFollowChange={() => void loadFeed()} />

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Your Circle
          </h3>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            For you
          </span>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-muted)]">
          Your home feed shows posts from you and everyone you follow in chronological order.
        </p>
        <Link
          href={`/u/${user.username}`}
          className="mt-4 inline-flex rounded-full bg-[var(--brand-container)] px-4 py-1.5 text-xs font-semibold text-[var(--brand-primary)] transition hover:opacity-90"
        >
          View @{user.username} →
        </Link>
      </div>
    </div>
  );

  return (
    <AppShell rightSidebar={rightSidebar}>
      <div className="space-y-4">
        {/* Sticky Header Card */}
        <div className="sticky top-4 z-20 flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-5 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-md">
          <h1 className="text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Home
          </h1>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--coral-container)] px-3 py-1 text-xs font-semibold text-[var(--coral-on-container)]">
              <span className="h-2 w-2 rounded-full bg-[#F97316]" />
              Circle active
            </span>
          </div>
        </div>

        <PostComposer
          onPostCreated={(newPost) => setPosts((prev) => [newPost, ...prev])}
        />

        {error && (
          <div className="rounded-2xl border border-[#EF4444]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]">
            {error}
          </div>
        )}

        {loadingFeed ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <p className="text-base font-bold text-[var(--text-primary)]">
              Your circle is quiet
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Share your first moment above or find friends by @username.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={(id) =>
                  setPosts((prev) => prev.filter((item) => item.id !== id))
                }
              />
            ))}

            {nextCursor && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                >
                  {loadingMore ? 'Loading more...' : 'Load more posts'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
