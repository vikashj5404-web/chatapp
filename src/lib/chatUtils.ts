import React from 'react';
import type { Channel, MessageAttachment, UserProfile } from '../types/chat';

export function resolveAssetUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

export const STUDIO_AVATARS = [
  {
    label: 'Maya',
    url: './src/assets/images/avatar_studio_maya_1797170930661.jpg',
  },
  {
    label: 'David',
    url: './src/assets/images/avatar_studio_david_1797170931974.jpg',
  },
  {
    label: 'Elena',
    url: './src/assets/images/avatar_studio_elena_1797170931892.jpg',
  },
  {
    label: 'Arjun',
    url: './src/assets/images/avatar_studio_arjun_1797170935066.jpg',
  },
];

export const AVATAR_COLORS = [
  '#2563EB',
  '#0F766E',
  '#4F46E5',
  '#B45309',
  '#0369A1',
  '#334155',
];

export const QUICK_EMOJIS = ['👍', '❤️', '🎉', '👀', '🔥', '🙌', '⚡', '✅'];

export const PICKER_EMOJIS = [
  '👍', '👎', '❤️', '🔥', '🎉', '✨', '🚀', '👀',
  '🙌', '👏', '✅', '⚡', '💡', '📌', '☕', '👋',
  '😊', '😄', '🤔', '😅', '🙏', '💯', '🎯', '🛠️',
];

const PROFILE_STORAGE_KEY = 'relay_profile_v1';
const READ_MAP_STORAGE_KEY = 'relay_read_map_v1';
const THEME_STORAGE_KEY = 'relay_theme_v1';

const DEFAULT_NAMES = [
  'Jordan Rivera',
  'Samira Chen',
  'Lucas Meyer',
  'Priya Nair',
  'Hannah Brooks',
  'Noah Sato',
];

export type LocalUserProfile = Omit<UserProfile, 'online' | 'lastSeenAt'>;

export function loadOrCreateLocalProfile(): LocalUserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalUserProfile;
      if (parsed && parsed.id && parsed.name) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  const randomIndex = Math.floor(Math.random() * DEFAULT_NAMES.length);
  const colorIndex = Math.floor(Math.random() * AVATAR_COLORS.length);
  const id = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const profile: LocalUserProfile = {
    id,
    name: DEFAULT_NAMES[randomIndex],
    role: 'Product Team',
    avatarColor: AVATAR_COLORS[colorIndex],
    statusText: 'Available',
  };

  saveLocalProfile(profile);
  return profile;
}

export function saveLocalProfile(profile: LocalUserProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function loadReadMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(READ_MAP_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, number>;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveReadMap(map: Record<string, number>): void {
  try {
    localStorage.setItem(READ_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatDayLabel(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));

  if (dayDiff === 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function isSameDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function getDmPeer(
  channel: Channel,
  currentUserId: string,
  users: UserProfile[]
): UserProfile | undefined {
  if (channel.type !== 'dm' || !channel.memberIds) return undefined;
  const peerId = channel.memberIds.find((id) => id !== currentUserId);
  if (!peerId) return undefined;
  return users.find((u) => u.id === peerId);
}

export function getChannelDisplayName(
  channel: Channel,
  currentUserId: string,
  users: UserProfile[]
): string {
  if (channel.type === 'channel') return channel.name;
  const peer = getDmPeer(channel, currentUserId, users);
  return peer ? peer.name : channel.name;
}

/**
 * Safely renders inline markdown (**bold**, *italic*, `code`, and https:// links)
 * into React nodes without dangerouslySetInnerHTML.
 */
export function renderFormattedText(text: string): React.ReactNode[] {
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|https?:\/\/[^\s<]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        React.createElement(
          'code',
          {
            key: key++,
            className:
              'rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-800 dark:bg-slate-800 dark:text-slate-200',
          },
          token.slice(1, -1)
        )
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        React.createElement(
          'strong',
          {
            key: key++,
            className: 'font-semibold text-slate-950 dark:text-white',
          },
          token.slice(2, -2)
        )
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        React.createElement(
          'em',
          {
            key: key++,
            className: 'italic',
          },
          token.slice(1, -1)
        )
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        React.createElement(
          'a',
          {
            key: key++,
            href: token,
            target: '_blank',
            rel: 'noopener noreferrer',
            className:
              'text-blue-600 underline decoration-blue-600/40 underline-offset-2 hover:decoration-blue-600 dark:text-blue-400',
          },
          token
        )
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

/**
 * Compresses an uploaded image file on the client to fit comfortably over WebSocket frames.
 */
export async function compressImageAttachment(file: File): Promise<MessageAttachment> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are supported.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file.'));
    image.src = dataUrl;
  });

  const maxDimension = 960;
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing unavailable.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let compressed = canvas.toDataURL('image/jpeg', quality);
  while (compressed.length > 400_000 && quality > 0.35) {
    quality -= 0.12;
    compressed = canvas.toDataURL('image/jpeg', quality);
  }

  if (compressed.length > 430_000) {
    throw new Error('Image is still too large after compression. Try a smaller photo.');
  }

  return {
    type: 'image',
    name: file.name,
    dataUrl: compressed,
    size: Math.round((compressed.length * 3) / 4),
  };
}
