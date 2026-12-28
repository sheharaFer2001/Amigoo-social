'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../lib/api';
import { resolveMediaUrl } from '../lib/media';

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    username: string;
    avatarKey?: string | null;
  };
}

interface CommentDrawerProps {
  postId: string;
  onCommentAdded?: () => void;
}

export function CommentDrawer({ postId, onCommentAdded }: CommentDrawerProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Fetch full post details (which includes chronological comments) when opened
  useEffect(() => {
    let active = true;
    async function loadComments() {
      try {
        const post = await apiFetch<{ comments: CommentItem[] }>(`/posts/${postId}`);
        if (active) setComments(post.comments || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadComments();
    return () => {
      active = false;
    };
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    try {
      const newComment = await apiFetch<CommentItem>(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });
      setComments((prev) => [...prev, newComment]);
      setContent('');
      onCommentAdded?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
      {loading ? (
        <p className="text-xs text-[var(--text-muted)]">Loading comments...</p>
      ) : (
        <div className="space-y-2.5">
          {comments.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No comments yet. Start the reply!</p>
          ) : (
            comments.map((comment) => {
              const avatarSrc = resolveMediaUrl(comment.author.avatarKey);
              return (
                <div
                  key={comment.id}
                  className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-container)] text-xs font-bold text-[var(--brand-primary)]">
                    {avatarSrc ? (
                      <img src={avatarSrc} alt={comment.author.username} className="h-full w-full object-cover" />
                    ) : (
                      comment.author.username[0].toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/profile/${comment.author.username}`}
                        className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                      >
                        @{comment.author.username}
                      </Link>
                      <span className="text-xs text-[var(--text-muted)]">
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[var(--text-primary)]">{comment.content}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Inline reply form */}
      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          maxLength={300}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a comment..."
          className="flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="rounded-full bg-[var(--brand-primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
        >
          {submitting ? '...' : 'Reply'}
        </button>
      </form>
    </div>
  );
}