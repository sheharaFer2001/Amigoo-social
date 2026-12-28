'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import {
  FeedResponse,
  PostItem,
  PublicProfile,
  uploadImage,
} from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { AppShell } from '../../../components/Navbar';
import { Avatar } from '../../../components/Avatar';
import { PostCard } from '../../../components/PostCard';

function UserProfileContent() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const username = decodeURIComponent(params.username || '');
  const { user, refreshUser } = useAuth();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  const [editing, setEditing] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const isOwnProfile = Boolean(user && profile && user.id === profile.id);

  const loadProfileAndPosts = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    setError(null);
    try {
      const [profileData, feedData] = await Promise.all([
        apiFetch<PublicProfile>(`/users/${encodeURIComponent(username)}`),
        apiFetch<FeedResponse>(
          `/feed/user/${encodeURIComponent(username)}?limit=10`,
        ),
      ]);
      setProfile(profileData);
      setBioInput(profileData.bio || '');
      setPosts(feedData.items);
      setNextCursor(feedData.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'User not found');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void loadProfileAndPosts();
  }, [loadProfileAndPosts]);

  const handleFollowToggle = async () => {
    if (!profile || !user || followLoading) return;
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await apiFetch(`/users/${profile.id}/follow`, { method: 'DELETE' });
        setIsFollowing(false);
        setProfile((p) =>
          p
            ? {
                ...p,
                _count: {
                  ...p._count,
                  followers: Math.max(0, p._count.followers - 1),
                },
              }
            : p,
        );
      } else {
        await apiFetch(`/users/${profile.id}/follow`, { method: 'POST' });
        setIsFollowing(true);
        setProfile((p) =>
          p
            ? {
                ...p,
                _count: { ...p._count, followers: p._count.followers + 1 },
              }
            : p,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.toLowerCase().includes('already following')) {
        setIsFollowing(true);
      } else if (message.toLowerCase().includes('not following')) {
        setIsFollowing(false);
      }
    } finally {
      setFollowLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || savingProfile) return;
    setSavingProfile(true);
    setSaveError(null);
    try {
      const avatarKey = avatarFile
        ? await uploadImage(avatarFile, 'avatars')
        : undefined;

      const updated = await apiFetch<{
        bio: string | null;
        avatarKey: string | null;
      }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          bio: bioInput,
          ...(avatarKey && { avatarKey }),
        }),
      });

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              bio: updated.bio,
              avatarKey: updated.avatarKey,
            }
          : prev,
      );
      setAvatarFile(null);
      setEditing(false);
      await refreshUser();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to update profile',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await apiFetch<FeedResponse>(
        `/feed/user/${encodeURIComponent(username)}?limit=10&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setPosts((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  };

  const joinedLabel = profile
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <AppShell>
      {loading ? (
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
          <div className="h-64 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
          <div className="h-32 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </div>
      ) : error || !profile ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Profile unavailable
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {error || `Could not find @${username}.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top Back Header Card */}
          <div className="sticky top-4 z-20 flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Go back"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <div className="text-base font-bold text-[var(--text-primary)]">
                @{profile.username}
              </div>
              <div className="tabular-nums text-xs text-[var(--text-muted)]">
                {profile._count.posts} Posts
              </div>
            </div>
          </div>

          {/* Profile Header Card */}
          <section className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {/* 140px Indigo-to-Warm-Coral cover banner */}
            <div className="h-[140px] bg-gradient-to-r from-[#4F46E5] to-[#F97316]" />

            <div className="px-6 pb-6">
              <div className="-mt-11 flex items-end justify-between gap-4">
                <Avatar
                  username={profile.username}
                  avatarKey={profile.avatarKey}
                  size="xl"
                  className="border-4 border-[var(--bg-surface)] shadow-sm"
                />

                {isOwnProfile ? (
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-2 text-[13px] font-semibold text-[var(--text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:bg-[var(--bg-subtle)]"
                  >
                    {editing ? 'Cancel' : 'Edit Profile'}
                  </button>
                ) : user ? (
                  <button
                    type="button"
                    disabled={followLoading}
                    onClick={() => void handleFollowToggle()}
                    className={`rounded-full px-5 py-2 text-[13px] font-semibold transition duration-150 ${
                      isFollowing
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#EF4444]/40 hover:text-[#EF4444]'
                        : 'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]'
                    }`}
                  >
                    {followLoading
                      ? 'Updating...'
                      : isFollowing
                        ? 'Following'
                        : 'Follow'}
                  </button>
                ) : null}
              </div>

              <div className="mt-4">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h1 className="text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                    {profile.username}
                  </h1>
                  <span className="text-sm text-[var(--text-muted)]">
                    @{profile.username}
                  </span>
                </div>

                <p className="mt-2 text-[15px] leading-[22px] text-[var(--text-primary)]">
                  {profile.bio || 'No bio added yet.'}
                </p>

                <div className="mt-3 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>Joined {joinedLabel}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-5 border-t border-[var(--border-hairline)] pt-4 text-sm tabular-nums">
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {profile._count.followers}
                  </span>{' '}
                  <span className="text-[var(--text-muted)]">Followers</span>
                </div>
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {profile._count.following}
                  </span>{' '}
                  <span className="text-[var(--text-muted)]">Following</span>
                </div>
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {profile._count.posts}
                  </span>{' '}
                  <span className="text-[var(--text-muted)]">Posts</span>
                </div>
              </div>

              {editing && (
                <form
                  onSubmit={handleSaveProfile}
                  className="mt-5 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4"
                >
                  <div>
                    <label
                      htmlFor="bio-input"
                      className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                    >
                      Bio
                    </label>
                    <textarea
                      id="bio-input"
                      rows={3}
                      maxLength={160}
                      value={bioInput}
                      onChange={(e) => setBioInput(e.target.value)}
                      placeholder="Tell people a little about yourself..."
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          setAvatarFile(e.target.files?.[0] || null)
                        }
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                      >
                        {avatarFile
                          ? `Selected: ${avatarFile.name}`
                          : 'Change Avatar'}
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-full bg-[var(--brand-primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                    >
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>

                  {saveError && (
                    <p className="text-xs font-medium text-[#EF4444]">
                      {saveError}
                    </p>
                  )}
                </form>
              )}
            </div>
          </section>

          {/* Profile Posts Feed */}
          <section className="space-y-4">
            {posts.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                @{profile.username} hasn&apos;t posted anything yet.
              </div>
            ) : (
              <>
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onDelete={(id) => {
                      setPosts((prev) => prev.filter((item) => item.id !== id));
                      setProfile((p) =>
                        p
                          ? {
                              ...p,
                              _count: {
                                ...p._count,
                                posts: Math.max(0, p._count.posts - 1),
                              },
                            }
                          : p,
                      );
                    }}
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
              </>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

export default function UserProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[620px] space-y-4 px-4 py-10">
          <div className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
          <div className="h-32 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </div>
      }
    >
      <UserProfileContent />
    </Suspense>
  );
}
