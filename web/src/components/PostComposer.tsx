'use client';

import React, { useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import { PostItem, uploadImage } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';

interface PostComposerProps {
  onPostCreated: (post: PostItem) => void;
}

export function PostComposer({ onPostCreated }: PostComposerProps) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    const combined = [...files, ...selected].slice(0, 4);
    setFiles(combined);

    previews.forEach((url) => URL.revokeObjectURL(url));
    setPreviews(combined.map((file) => URL.createObjectURL(file)));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(previews[index]);
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);

    try {
      const mediaKeys = files.length
        ? await Promise.all(files.map((file) => uploadImage(file, 'posts')))
        : undefined;

      const created = await apiFetch<PostItem>('/posts', {
        method: 'POST',
        body: JSON.stringify({
          content: trimmed,
          ...(mediaKeys && { mediaKeys }),
        }),
      });

      onPostCreated({ ...created, likedByMe: false });
      setContent('');
      previews.forEach((url) => URL.revokeObjectURL(url));
      setFiles([]);
      setPreviews([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  const maxChars = 500;
  const progress = Math.min(content.length / maxChars, 1);
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
    >
      <div className="flex gap-3.5">
        <Avatar
          username={user.username}
          avatarKey={user.avatarKey}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={maxChars}
            rows={3}
            placeholder="What's happening in your circle?"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />

          {previews.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {previews.map((src, idx) => (
                <div
                  key={src}
                  className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                >
                  <img
                    src={src}
                    alt={`Upload preview ${idx + 1}`}
                    className="h-36 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="absolute right-2 top-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-xs font-semibold text-white hover:bg-slate-900"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <p className="mt-2 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]">
              {error}
            </p>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={files.length >= 4 || submitting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-[var(--brand-primary)] transition hover:bg-[var(--brand-container)] disabled:opacity-40"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Photo{files.length > 0 ? ` (${files.length}/4)` : ''}
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Circular progress ring + 0/500 counter */}
              <div className="flex items-center gap-1.5">
                <svg className="h-5 w-5 -rotate-90" viewBox="0 0 22 22">
                  <circle
                    cx="11"
                    cy="11"
                    r={radius}
                    fill="none"
                    stroke="var(--border-hairline)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="11"
                    cy="11"
                    r={radius}
                    fill="none"
                    stroke={
                      content.length > 450
                        ? '#F97316'
                        : 'var(--brand-primary)'
                    }
                    strokeWidth="2.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
                  {content.length}/{maxChars}
                </span>
              </div>

              <button
                type="submit"
                disabled={!content.trim() || submitting}
                className="rounded-full bg-[var(--brand-primary)] px-5 py-2 text-[13px] font-semibold text-white transition duration-150 hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? 'Posting...' : 'Post'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
