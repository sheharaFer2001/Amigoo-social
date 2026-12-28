'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../lib/api';
import {
  CommentItem,
  formatRelativeTime,
  getMediaUrl,
  PostDetail,
  PostItem,
} from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';

interface PostCardProps {
  post: PostItem;
  onDelete?: (postId: string) => void;
}

export function PostCard({ post, onDelete }: PostCardProps) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [likeCount, setLikeCount] = useState(post._count?.likes ?? 0);
  const [commentCount, setCommentCount] = useState(post._count?.comments ?? 0);
  const [liking, setLiking] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  const isOwner = user?.id === post.authorId || user?.id === post.author.id;
  const mediaList = post.media ?? [];

  const toggleLike = async () => {
    if (!user || liking) return;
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

  const toggleComments = async () => {
    const nextOpen = !showComments;
    setShowComments(nextOpen);

    if (nextOpen && comments.length === 0) {
      setLoadingComments(true);
      try {
        const detail = await apiFetch<PostDetail>(`/posts/${post.id}`);
        setComments(detail.comments ?? []);
      } catch {
        // Keep empty on error
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || !user || submittingComment) return;

    setSubmittingComment(true);
    try {
      const created = await apiFetch<CommentItem>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });
      setComments((prev) => [...prev, created]);
      setCommentCount((c) => c + 1);
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!isOwner || deleting) return;
    setDeleting(true);
    try {
      await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
      onDelete?.(post.id);
    } catch {
      setDeleting(false);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/u/${post.author.username}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition duration-150">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <Link
          href={`/u/${post.author.username}`}
          className="flex items-center gap-3 group"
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

        {isOwner && onDelete && (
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

      {/* Body */}
      <p className="mt-3.5 whitespace-pre-wrap text-[15px] leading-[22px] text-[var(--text-primary)]">
        {post.content}
      </p>

      {/* Media Grid */}
      {mediaList.length > 0 && (
        <div
          className={`mt-3.5 grid gap-2 ${
            mediaList.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {mediaList.map((item) => {
            const url = getMediaUrl(item.objectKey);
            if (!url) return null;
            return (
              <img
                key={item.id}
                src={url}
                alt="Post attachment"
                className="max-h-96 w-full rounded-xl border border-[var(--border-hairline)] object-cover"
              />
            );
          })}
        </div>
      )}

      {/* Action Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
        <div className="flex items-center gap-2">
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

          <button
            type="button"
            onClick={() => void toggleComments()}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-[var(--text-muted)] transition duration-150 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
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
            <span className="tabular-nums">{commentCount}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-[var(--text-muted)] transition duration-150 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Expandable Inline Comment Drawer */}
      {showComments && (
        <div className="mt-3 space-y-3 border-t border-[var(--border-hairline)] pt-3">
          {loadingComments ? (
            <p className="text-xs text-[var(--text-muted)]">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div className="space-y-2.5">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="flex gap-2.5 rounded-xl bg-[var(--bg-subtle)] p-2.5"
                >
                  <Avatar
                    username={comment.author.username}
                    avatarKey={comment.author.avatarKey}
                    size="xs"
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
                    <p className="mt-0.5 text-[13px] text-[var(--text-primary)]">
                      {comment.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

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
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white transition hover:bg-[var(--brand-primary-hover)] disabled:opacity-45"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
            </form>
          )}
        </div>
      )}
    </article>
  );
}
