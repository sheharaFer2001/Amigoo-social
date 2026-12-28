'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { apiFetch } from '../../../lib/api';
import { resolveMediaUrl } from '../../../lib/media';
import { CommentDrawer } from '../../../components/CommentDrawer';

interface PublicProfile {
    id: string;
    username: string;
    bio?: string | null;
    avatarKey?: string | null;
    createdAt: string;
    isFollowing: boolean;
    _count: {
        followers: number;
        following: number;
        posts: number;
    };
}

interface FeedPost {
    id: string;
    content: string;
    createdAt: string;
    media?: { id: string; key: string; mimeType: string }[];
    _count: { likes: number; comments: number };
}

function UserProfileContent() {
    const params = useParams<{ username: string }>();
    const username = params.username;
    const { user: currentUser, refreshUser } = useAuth();

    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [posts, setPosts] = useState<FeedPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [openComments, setOpenComments] = useState<Record<string, boolean>>({});

    // Edit Profile modal state
    const [editing, setEditing] = useState(false);
    const [bioInput, setBioInput] = useState('');
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);

    const isOwnProfile = currentUser?.username === username;

    useEffect(() => {
        async function loadProfileAndPosts() {
            setLoading(true);
            try {
                const [profileData, feedData] = await Promise.all([
                    apiFetch<PublicProfile>(`/users/${username}`),
                    apiFetch<{ items: FeedPost[] }>(`/feed/user/${username}`),
                ]);
                setProfile(profileData);
                setBioInput(profileData.bio || '');
                setPosts(feedData.items || []);
            } finally {
                setLoading(false);
            }
        }
        if (username) loadProfileAndPosts();
    }, [username]);

    const handleToggleFollow = async () => {
        if (!profile) return;
        const nextState = !profile.isFollowing;

        setProfile((prev) =>
            prev
                ? {
                    ...prev,
                    isFollowing: nextState,
                    _count: {
                        ...prev._count,
                        followers: prev._count.followers + (nextState ? 1 : -1),
                    },
                }
                : null,
        );

        await apiFetch(`/users/${profile.id}/follow`, {
            method: nextState ? 'POST' : 'DELETE',
        });
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!profile) return;
        setSaving(true);

        try {
            let uploadedAvatarKey = profile.avatarKey || undefined;

            // 1. If user chose a new avatar file, presign and upload to RustFS first
            if (avatarFile) {
                const presign = await apiFetch<{ uploadUrl: string; key: string }>(
                    '/media/presign',
                    {
                        method: 'POST',
                        body: JSON.stringify({
                            folder: 'avatars',
                            contentType: avatarFile.type,
                        }),
                    },
                );

                await fetch(presign.uploadUrl, {
                    method: 'PUT',
                    headers: { 'Content-Type': avatarFile.type },
                    body: avatarFile,
                });

                uploadedAvatarKey = presign.key;
            }

            // 2. Patch bio and avatarKey in PostgreSQL
            const updated = await apiFetch<PublicProfile>('/users/me', {
                method: 'PATCH',
                body: JSON.stringify({
                    bio: bioInput,
                    avatarKey: uploadedAvatarKey,
                }),
            });

            setProfile((prev) =>
                prev ? { ...prev, bio: updated.bio, avatarKey: updated.avatarKey } : null,
            );
            await refreshUser();
            setEditing(false);
            setAvatarFile(null);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--bg-canvas)] p-8 text-center text-sm text-[var(--text-muted)]">
                Loading profile...
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="min-h-screen bg-[var(--bg-canvas)] p-8 text-center text-sm text-[#EF4444]">
                User @{username} not found.
            </div>
        );
    }

    const avatarSrc = resolveMediaUrl(profile.avatarKey);

    return (
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
            <div className="mx-auto max-w-2xl px-4 py-6">
                <Link href="/" className="text-sm font-semibold text-[var(--brand-primary)] hover:underline">
                    ← Back to Home Feed
                </Link>

                {/* Profile Header Card */}
                <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="h-32 bg-gradient-to-r from-[#4F46E5] to-[#F97316]" />
                    <div className="px-6 pb-6">
                        <div className="-mt-11 flex items-end justify-between">
                            <div className="flex h-22 w-22 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--bg-surface)] bg-[var(--brand-container)] text-2xl font-bold text-[var(--brand-primary)] shadow-sm">
                                {avatarSrc ? (
                                    <img src={avatarSrc} alt={profile.username} className="h-full w-full object-cover" />
                                ) : (
                                    profile.username[0].toUpperCase()
                                )}
                            </div>

                            {isOwnProfile ? (
                                <button
                                    onClick={() => setEditing(true)}
                                    className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-1.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                                >
                                    Edit Profile
                                </button>
                            ) : (
                                currentUser && (
                                    <button
                                        onClick={handleToggleFollow}
                                        className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${profile.isFollowing
                                                ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                                                : 'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]'
                                            }`}
                                    >
                                        {profile.isFollowing ? 'Following' : 'Follow'}
                                    </button>
                                )
                            )}
                        </div>

                        <h1 className="mt-3 text-xl font-bold text-[var(--text-primary)]">@{profile.username}</h1>
                        {profile.bio && <p className="mt-1.5 text-sm text-[var(--text-muted)]">{profile.bio}</p>}

                        <div className="mt-4 flex gap-5 text-sm text-[var(--text-muted)] tabular-nums">
                            <span>
                                <strong className="text-[var(--text-primary)]">{profile._count.followers}</strong> Followers
                            </span>
                            <span>
                                <strong className="text-[var(--text-primary)]">{profile._count.following}</strong> Following
                            </span>
                            <span>
                                <strong className="text-[var(--text-primary)]">{profile._count.posts}</strong> Posts
                            </span>
                        </div>
                    </div>
                </div>

                {/* User's Posts */}
                <div className="mt-6 space-y-4">
                    {posts.map((post) => (
                        <article
                            key={post.id}
                            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                        >
                            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                                <span className="font-semibold text-[var(--text-primary)]">@{profile.username}</span>
                                <span>{new Date(post.createdAt).toLocaleString()}</span>
                            </div>

                            <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--text-primary)]">{post.content}</p>

                            {post.media && post.media.length > 0 && (
                                <div className="mt-3 grid gap-2">
                                    {post.media.map((m) => {
                                        const url = resolveMediaUrl(m.key);
                                        return url ? (
                                            <img
                                                key={m.id}
                                                src={url}
                                                alt="Post attachment"
                                                className="max-h-96 w-full rounded-xl object-cover"
                                            />
                                        ) : null;
                                    })}
                                </div>
                            )}

                            <div className="mt-3 flex items-center gap-6 border-t border-[var(--border-hairline)] pt-3 text-xs font-medium text-[var(--text-muted)]">
                                <span>♥ {post._count.likes} Likes</span>
                                <button
                                    onClick={() =>
                                        setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                                    }
                                    className="hover:text-[var(--brand-primary)]"
                                >
                                    💬 {post._count.comments} Comments
                                </button>
                            </div>

                            {openComments[post.id] && <CommentDrawer postId={post.id} />}
                        </article>
                    ))}
                </div>
            </div>

            {/* Edit Profile Modal */}
            {editing && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <form
                        onSubmit={handleSaveProfile}
                        className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl"
                    >
                        <h2 className="text-lg font-bold text-[var(--text-primary)]">Edit Profile</h2>

                        <div className="mt-4">
                            <label className="block text-sm font-medium text-[var(--text-primary)]">Avatar Image</label>
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                                className="mt-1 block w-full text-sm text-[var(--text-muted)]"
                            />
                        </div>

                        <div className="mt-4">
                            <label className="block text-sm font-medium text-[var(--text-primary)]">
                                Bio ({bioInput.length}/160)
                            </label>
                            <textarea
                                rows={3}
                                maxLength={160}
                                value={bioInput}
                                onChange={(e) => setBioInput(e.target.value)}
                                className="mt-1 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                            />
                        </div>

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-full bg-[var(--brand-primary)] px-5 py-1.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default function UserProfilePage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12 text-center text-sm text-[var(--text-muted)]">
                    Loading profile...
                </div>
            }
        >
            <UserProfileContent />
        </Suspense>
    );
}