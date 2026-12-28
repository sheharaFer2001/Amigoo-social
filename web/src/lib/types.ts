import { apiFetch, MEDIA_URL } from './api';

export interface PostAuthor {
  id: string;
  username: string;
  avatarKey?: string | null;
}

export interface PostMedia {
  id: string;
  objectKey: string;
  mimeType: string;
}

export interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  author: PostAuthor;
}

export interface PostItem {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor;
  media?: PostMedia[];
  likedByMe?: boolean;
  _count: {
    likes: number;
    comments: number;
  };
}

export interface PostDetail extends PostItem {
  comments: CommentItem[];
}

export interface FeedResponse {
  items: PostItem[];
  nextCursor: string | null;
}

export interface PublicProfile {
  id: string;
  username: string;
  bio: string | null;
  avatarKey: string | null;
  createdAt: string;
  _count: {
    followers: number;
    following: number;
    posts: number;
  };
}

export type NotificationType = 'LIKE' | 'COMMENT' | 'FOLLOW';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  recipientId: string;
  actorId: string;
  postId: string | null;
  actor: PostAuthor;
  post: {
    id: string;
    content: string;
  } | null;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
}

export function getMediaUrl(key?: string | null): string | null {
  if (!key) return null;
  if (key.startsWith('http://') || key.startsWith('https://')) return key;
  return `${MEDIA_URL}/${key}`;
}

export async function uploadImage(
  file: File,
  folder: 'avatars' | 'posts',
): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are allowed');
  }

  const { uploadUrl, key } = await apiFetch<{
    uploadUrl: string;
    key: string;
    publicUrl: string;
  }>('/media/presign', {
    method: 'POST',
    body: JSON.stringify({
      contentType: file.type,
      folder,
    }),
  });

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  if (!uploadRes.ok) {
    throw new Error('Failed to upload image to storage');
  }

  return key;
}

export function formatRelativeTime(dateInput: string): string {
  const date = new Date(dateInput);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
