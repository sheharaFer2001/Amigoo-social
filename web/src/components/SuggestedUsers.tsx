'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../lib/api';
import { resolveMediaUrl } from '../lib/media';

interface SuggestedUser {
  id: string;
  username: string;
  bio?: string | null;
  avatarKey?: string | null;
}

export function SuggestedUsers({ onFollowChange }: { onFollowChange?: () => void }) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [followedIds, setFollowedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiFetch<SuggestedUser[]>('/users/suggestions')
      .then(setUsers)
      .catch(() => setUsers([]));
  }, []);

  const toggleFollow = async (targetId: string) => {
    const currentlyFollowing = Boolean(followedIds[targetId]);
    setFollowedIds((prev) => ({ ...prev, [targetId]: !currentlyFollowing }));

    try {
      await apiFetch(`/users/${targetId}/follow`, {
        method: currentlyFollowing ? 'DELETE' : 'POST',
      });
      onFollowChange?.();
    } catch {
      // Revert optimistic state on failure
      setFollowedIds((prev) => ({ ...prev, [targetId]: currentlyFollowing }));
    }
  };

  if (users.length === 0) return null;

  return (
    <aside className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">
          Suggested Amigos
        </h3>
        <span className="text-xs font-medium text-[var(--text-muted)]">
          For you
        </span>
      </div>
      <div className="mt-3.5 space-y-3">
        {users.map((u) => {
          const avatarSrc = resolveMediaUrl(u.avatarKey);
          const isFollowing = Boolean(followedIds[u.id]);

          return (
            <div key={u.id} className="flex items-center justify-between gap-2">
              <Link
                href={`/profile/${u.username}`}
                className="group flex min-w-0 items-center gap-2.5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-container)] text-sm font-bold text-[var(--brand-primary)]">
                  {avatarSrc ? (
                    <img src={avatarSrc} alt={u.username} className="h-full w-full object-cover" />
                  ) : (
                    u.username[0].toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    @{u.username}
                  </p>
                  {u.bio && (
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {u.bio}
                    </p>
                  )}
                </div>
              </Link>

              <button
                type="button"
                onClick={() => toggleFollow(u.id)}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  isFollowing
                    ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    : 'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}