import { useMemo, useState } from 'react';
import {
  Hash,
  MessageSquarePlus,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type { Channel, UserProfile } from '../types/chat';
import { getDmPeer, type LocalUserProfile } from '../lib/chatUtils';
import { Avatar } from './Avatar';

interface SidebarProps {
  currentUser: LocalUserProfile;
  channels: Channel[];
  users: UserProfile[];
  activeChannelId: string;
  unreadCounts: Record<string, number>;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectChannel: (channelId: string) => void;
  onOpenCreateChannel: () => void;
  onStartDirectMessage: (targetUserId: string) => void;
  onOpenProfile: () => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  currentUser,
  channels,
  users,
  activeChannelId,
  unreadCounts,
  theme,
  mobileOpen,
  onCloseMobile,
  onSelectChannel,
  onOpenCreateChannel,
  onStartDirectMessage,
  onOpenProfile,
  onToggleTheme,
}: SidebarProps) {
  const [filterQuery, setFilterQuery] = useState('');

  const normalizedQuery = filterQuery.trim().toLowerCase();

  const publicChannels = useMemo(() => {
    return channels
      .filter((c) => c.type === 'channel')
      .filter((c) => !normalizedQuery || c.name.toLowerCase().includes(normalizedQuery));
  }, [channels, normalizedQuery]);

  const dmChannels = useMemo(() => {
    return channels.filter((c) => c.type === 'dm');
  }, [channels]);

  // Combine teammates and existing DMs into a clean Direct Messages list
  const peopleEntries = useMemo(() => {
    const others = users.filter((u) => u.id !== currentUser.id);
    return others
      .filter(
        (u) =>
          !normalizedQuery ||
          u.name.toLowerCase().includes(normalizedQuery) ||
          u.role.toLowerCase().includes(normalizedQuery)
      )
      .map((person) => {
        const existingDm = dmChannels.find((dm) => {
          const peer = getDmPeer(dm, currentUser.id, users);
          return peer?.id === person.id;
        });
        return {
          user: person,
          dmChannelId: existingDm?.id ?? null,
          unread: existingDm ? unreadCounts[existingDm.id] || 0 : 0,
        };
      });
  }, [users, currentUser.id, dmChannels, normalizedQuery, unreadCounts]);

  const onlineCount = useMemo(() => users.filter((u) => u.online).length, [users]);

  const sidebarContent = (
    <aside className="flex h-full w-[272px] shrink-0 flex-col border-r border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-[#111827]">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600">
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
              <path
                d="M4 5.5C4 4.67157 4.67157 4 5.5 4H14.5C15.3284 4 16 4.67157 16 5.5V11.5C16 12.3284 15.3284 13 14.5 13H8.5L5 16V13H5.5C4.67157 13 4 12.3284 4 11.5V5.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            Relay
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenCreateChannel}
            title="New channel"
            aria-label="New channel"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick filter */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter channels & people"
            aria-label="Filter channels and people"
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              aria-label="Clear filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable navigation lists */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-6" aria-label="Workspace channels">
        {/* Public Channels */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Channels
            </span>
            <button
              type="button"
              onClick={onOpenCreateChannel}
              aria-label="Create channel"
              className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200/80 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <ul className="space-y-0.5">
            {publicChannels.map((channel) => {
              const active = channel.id === activeChannelId;
              const unread = unreadCounts[channel.id] || 0;
              return (
                <li key={channel.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChannel(channel.id);
                      onCloseMobile();
                    }}
                    className={`group flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 ${
                      active
                        ? 'bg-white font-semibold text-slate-950 shadow-2xs ring-1 ring-slate-200/90 dark:bg-slate-800/90 dark:text-white dark:ring-slate-700/80'
                        : unread > 0
                        ? 'font-semibold text-slate-900 hover:bg-slate-200/60 dark:text-slate-100 dark:hover:bg-slate-800/50'
                        : 'font-normal text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/50 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Hash
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-400 group-hover:text-slate-500 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{channel.name}</span>
                    </span>
                    {unread > 0 && !active && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {publicChannels.length === 0 && (
              <li className="px-2.5 py-2 text-xs text-slate-400 dark:text-slate-500">
                No matching channels
              </li>
            )}
          </ul>
        </div>

        {/* Direct Messages */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Direct Messages
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
              {onlineCount} online
            </span>
          </div>

          <ul className="space-y-0.5">
            {peopleEntries.map(({ user, dmChannelId, unread }) => {
              const active = dmChannelId !== null && dmChannelId === activeChannelId;
              return (
                <li key={user.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (dmChannelId) {
                        onSelectChannel(dmChannelId);
                      } else {
                        onStartDirectMessage(user.id);
                      }
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 ${
                      active
                        ? 'bg-white font-semibold text-slate-950 shadow-2xs ring-1 ring-slate-200/90 dark:bg-slate-800/90 dark:text-white dark:ring-slate-700/80'
                        : unread > 0
                        ? 'font-semibold text-slate-900 hover:bg-slate-200/60 dark:text-slate-100 dark:hover:bg-slate-800/50'
                        : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/50 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        name={user.name}
                        avatarUrl={user.avatarUrl}
                        avatarColor={user.avatarColor}
                        size="xs"
                        online={Boolean(user.online)}
                        showPresence
                      />
                      <span className="truncate">{user.name}</span>
                    </span>
                    {unread > 0 && !active && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {peopleEntries.length === 0 && (
              <li className="px-2.5 py-2 text-xs text-slate-400 dark:text-slate-500">
                No matching teammates
              </li>
            )}
          </ul>
        </div>
      </nav>

      {/* Current User Footer */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 dark:hover:bg-slate-800"
          >
            <Avatar
              name={currentUser.name}
              avatarUrl={currentUser.avatarUrl}
              avatarColor={currentUser.avatarColor}
              size="sm"
              online
              showPresence
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {currentUser.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {currentUser.statusText || currentUser.role}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Edit profile"
              aria-label="Edit profile"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden h-full lg:block">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-slate-950/45 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
