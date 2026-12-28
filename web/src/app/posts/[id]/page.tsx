'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import {
  CommentItem,
  formatRelativeTime,
  getMediaUrl,
  PostDetail,
} from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { AppShell } from '../../../components/Navbar';
import { Avatar } from '../../../components/Avatar';

function PostDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const postId = params.id;
  const { user } = useAuth();

  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [liking, setLiking] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadPost = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<PostDetail>(`/posts/${postId}`);
      setPost(data);
      setComments(data.comments ?? []);
      setLikeCount(data._count?.likes ?? 0);
      setLiked(Boolean(data.likedByMe));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Post not found');
      setPost(null);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  const toggleLike = async () => {
    if (!post || !user || liking) return;
    setLiking(true);

    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));

    try {
      await apiFetch(`/posts/${post.id}/like`, {
        method: nextLiked ? 'POST' : 'DELETE',
      });
    } catch {
      setLiked(!nextLiked);
      setLikeCount((c) => (!nextLiked ? c + 1 : Math.max(0, c - 1)));
    } finally {
      setLiking(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!post || !trimmed || !user || submittingComment) return;

    setSubmittingComment(true);
    try {
      const created = await apiFetch<CommentItem>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });
      setComments((prev) => [...prev, created]);
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!post || deleting) return;
    setDeleting(true);
    try {
      await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
      router.push('/');
    } catch {
      setDeleting(false);
    }
  };

  const isOwner = Boolean(
    user && post && (user.id === post.authorId || user.id === post.author.id),
  );

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Sticky Back Header Card */}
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
          <h1 className="text-base font-bold text-[var(--text-primary)]">
            Post
          </h1>
        </div>

        {loading ? (
          <div className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        ) : error || !post ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Post unavailable
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {error || 'This post may have been deleted.'}
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex rounded-full bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              Back to Home
            </Link>
          </div>
        ) : (
          <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {/* Author Header */}
            <div className="flex items-start justify-between gap-3">
              <Link
                href={`/u/${post.author.username}`}
                className="group flex items-center gap-3"
              >
                <Avatar
                  username={post.author.username}
                  avatarKey={post.author.avatarKey}
                  size="md"
                />
                <div>
                  <div className="text-[15px] font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {post.author.username}
                  </div>
                  <div className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    @{post.author.username} · {formatRelativeTime(post.createdAt)}
                  </div>
                </div>
              </Link>

              {isOwner && (
                <button
                  type="button"
                  disabled={deleting}
                  aria-label="Delete post"
                  onClick={() => void handleDelete()}
                  className="rounded-full p-2 text-[var(--text-muted)] transition hover:bg-[#FEF2F2] hover:text-[#EF4444] dark:hover:bg-[#7F1D1D] disabled:opacity-50"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              )}
            </div>

            {/* Content */}
            <p className="mt-4 whitespace-pre-wrap text-[16px] leading-relaxed text-[var(--text-primary)]">
              {post.content}
            </p>

            {/* Media */}
            {post.media && post.media.length > 0 && (
              <div
                className={`mt-4 grid gap-2 ${
                  post.media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {post.media.map((item) => {
                  const url = getMediaUrl(item.objectKey);
                  if (!url) return null;
                  return (
                    <img
                      key={item.id}
                      src={url}
                      alt="Post attachment"
                      className="max-h-[480px] w-full rounded-xl border border-[var(--border-hairline)] object-cover"
                    />
                  );
                })}
              </div>
            )}

            {/* Actions */}
            <div className="mt-4 flex items-center gap-3 border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                disabled={!user || liking}
                onClick={() => void toggleLike()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition duration-150 ${
                  liked
                    ? 'bg-[#FFEDE6] text-[#F97316] dark:bg-[#552100]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                } disabled:cursor-default`}
              >
                <svg
                  className="h-4 w-4"
                  fill={liked ? 'currentColor' : 'none'}
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
                <span className="tabular-nums">{likeCount}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-[var(--text-muted)]">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                  />
                </svg>
                <span className="tabular-nums">{comments.length}</span>
              </span>
            </div>

            {/* Comments Section */}
            <div className="mt-4 space-y-3 border-t border-[var(--border-hairline)] pt-4">
              {user && (
                <form onSubmit={handleAddComment} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={300}
                    placeholder="Write a comment..."
                    className="flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || submittingComment}
                    aria-label="Send comment"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white transition hover:bg-[var(--brand-primary-hover)] disabled:opacity-45"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  </button>
                </form>
              )}

              {comments.length === 0 ? (
                <p className="py-2 text-center text-xs text-[var(--text-muted)]">
                  No comments yet. Start the conversation!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex gap-2.5 rounded-xl bg-[var(--bg-subtle)] p-3"
                    >
                      <Avatar
                        username={comment.author.username}
                        avatarKey={comment.author.avatarKey}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/u/${comment.author.username}`}
                            className="text-xs font-bold text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                          >
                            @{comment.author.username}
                          </Link>
                          <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[14px] text-[var(--text-primary)]">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        )}
      </div>
    </AppShell>
  );
}

export default function PostDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[620px] px-4 py-10">
          <div className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </div>
      }
    >
      <PostDetailContent />
    </Suspense>
  );
}
