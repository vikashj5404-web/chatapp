import { useState } from 'react';
import { getInitials, resolveAssetUrl } from '../lib/chatUtils';

interface AvatarProps {
  name: string;
  avatarUrl?: string;
  avatarColor: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  showPresence?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
};

const DOT_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-2 w-2 -bottom-0.5 -right-0.5 border',
  sm: 'h-2.5 w-2.5 -bottom-0.5 -right-0.5 border-2',
  md: 'h-2.5 w-2.5 -bottom-0.5 -right-0.5 border-2',
  lg: 'h-3 w-3 bottom-0 right-0 border-2',
};

export function Avatar({
  name,
  avatarUrl,
  avatarColor,
  size = 'md',
  online = false,
  showPresence = false,
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveAssetUrl(avatarUrl);

  return (
    <div className="relative inline-flex shrink-0 select-none">
      {resolvedUrl && !imgFailed ? (
        <img
          src={resolvedUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10`}
        />
      ) : (
        <div
          style={{ backgroundColor: avatarColor }}
          aria-label={name}
          className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-lg font-semibold tracking-tight text-white`}
        >
          {getInitials(name)}
        </div>
      )}

      {showPresence && (
        <span
          title={online ? 'Online' : 'Offline'}
          className={`${DOT_CLASSES[size]} absolute rounded-full border-white dark:border-[#111827] ${
            online ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        />
      )}
    </div>
  );
}
