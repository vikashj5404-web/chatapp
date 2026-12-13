import React, { useEffect, useState } from 'react';
import { Check, Hash, X } from 'lucide-react';
import { AVATAR_COLORS, STUDIO_AVATARS, type LocalUserProfile } from '../lib/chatUtils';
import { Avatar } from './Avatar';

interface CreateChannelModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string) => void;
}

export function CreateChannelModal({ open, onClose, onCreate }: CreateChannelModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug) return;
    onCreate(slug, description.trim());
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-channel-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="create-channel-title"
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Create a channel
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Channels organize conversations by project, topic, or team. Everyone in the workspace can
          join.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="channel-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Channel name
            </label>
            <div className="relative mt-1.5">
              <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="channel-name"
                type="text"
                autoFocus
                required
                maxLength={48}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="product-launch"
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
            {slug && (
              <p className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                Channel handle: #{slug}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="channel-desc"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Topic <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="channel-desc"
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this channel about?"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!slug}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Create channel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ProfileModalProps {
  open: boolean;
  profile: LocalUserProfile;
  onClose: () => void;
  onSave: (next: LocalUserProfile) => void;
}

export function ProfileModal({ open, profile, onClose, onSave }: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [statusText, setStatusText] = useState(profile.statusText || '');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor);

  useEffect(() => {
    if (open) {
      setName(profile.name);
      setRole(profile.role);
      setStatusText(profile.statusText || '');
      setAvatarUrl(profile.avatarUrl);
      setAvatarColor(profile.avatarColor);
    }
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    onSave({
      ...profile,
      name: cleaned.slice(0, 48),
      role: role.trim().slice(0, 48) || 'Workspace Member',
      statusText: statusText.trim().slice(0, 80),
      avatarUrl,
      avatarColor,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="profile-modal-title"
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Your profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <Avatar
              name={name || 'Guest'}
              avatarUrl={avatarUrl}
              avatarColor={avatarColor}
              size="lg"
              online
              showPresence
            />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {name.trim() || 'Guest'}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {role.trim() || 'Workspace Member'}
                {statusText.trim() ? ` · ${statusText.trim()}` : ''}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Avatar
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {STUDIO_AVATARS.map((item) => {
                const selected = avatarUrl === item.url;
                return (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => setAvatarUrl(item.url)}
                    aria-label={`Select ${item.label} portrait`}
                    className={`relative rounded-lg p-0.5 transition-all ${
                      selected
                        ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-[#111827]'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  </button>
                );
              })}

              <span className="mx-1 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

              {AVATAR_COLORS.map((color) => {
                const selected = !avatarUrl && avatarColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setAvatarUrl(undefined);
                      setAvatarColor(color);
                    }}
                    aria-label={`Use monogram color ${color}`}
                    style={{ backgroundColor: color }}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-white transition-transform hover:scale-105 ${
                      selected ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-[#111827]' : ''
                    }`}
                  >
                    {selected && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-role"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Role
              </label>
              <input
                id="profile-role"
                type="text"
                maxLength={48}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Product Design"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-status"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Status note
              </label>
              <input
                id="profile-status"
                type="text"
                maxLength={80}
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                placeholder="In deep work"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Save profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ImageLightboxProps {
  src: string | null;
  alt: string;
  onClose: () => void;
}

export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image preview"
        className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
      />
    </div>
  );
}
