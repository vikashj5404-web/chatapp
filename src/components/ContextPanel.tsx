import { useMemo, useState } from 'react';
import { Hash, MessageSquare, Pin, Search, X } from 'lucide-react';
import type { Channel, ChatMessage, UserProfile } from '../types/chat';
import {
  formatRelativeTime,
  formatTime,
  getChannelDisplayName,
} from '../lib/chatUtils';
import { Avatar } from './Avatar';

export type ContextTab = 'members' | 'pinned' | 'search';

interface ContextPanelProps {
  open: boolean;
  tab: ContextTab;
  activeChannel: Channel | undefined;
  channels: Channel[];
  messages: ChatMessage[];
  users: UserProfile[];
  currentUserId: string;
  onTabChange: (tab: ContextTab) => void;
  onClose: () => void;
  onStartDm: (userId: string) => void;
  onJumpToMessage: (channelId: string, messageId: string) => void;
  onUnpinMessage: (messageId: string) => void;
}

export function ContextPanel({
  open,
  tab,
  activeChannel,
  channels,
  messages,
  users,
  currentUserId,
  onTabChange,
  onClose,
  onStartDm,
  onJumpToMessage,
  onUnpinMessage,
}: ContextPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'channel' | 'all'>('channel');

  const onlineMembers = useMemo(() => users.filter((u) => u.online), [users]);
  const offlineMembers = useMemo(() => users.filter((u) => !u.online), [users]);

  const pinnedMessages = useMemo(() => {
    if (!activeChannel) return [];
    return messages
      .filter((m) => m.channelId === activeChannel.id && m.pinned)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [messages, activeChannel]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return messages
      .filter((m) => {
        if (searchScope === 'channel' && activeChannel && m.channelId !== activeChannel.id) {
          return false;
        }
        return (
          m.content.toLowerCase().includes(q) ||
          m.senderName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 40);
  }, [messages, searchQuery, searchScope, activeChannel]);

  if (!open) return null;

  const panelBody = (
    <aside className="flex h-full w-[312px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
      {/* Panel header with segmented tabs */}
      <div className="flex h-14 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-slate-800">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800/80">
          {(
            [
              { id: 'members', label: 'Members' },
              { id: 'pinned', label: 'Pinned' },
              { id: 'search', label: 'Search' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'members' && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Online · <span className="font-mono tabular-nums">{onlineMembers.length}</span>
              </h3>
              <ul className="space-y-2">
                {onlineMembers.map((member) => {
                  const isSelf = member.id === currentUserId;
                  return (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={member.name}
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          size="sm"
                          online
                          showPresence
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {member.name}
                            {isSelf && (
                              <span className="ml-1.5 text-xs font-normal text-slate-400">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {member.statusText || member.role}
                          </p>
                        </div>
                      </div>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => onStartDm(member.id)}
                          title={`Message ${member.name}`}
                          aria-label={`Message ${member.name}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {offlineMembers.length > 0 && (
              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Offline · <span className="font-mono tabular-nums">{offlineMembers.length}</span>
                </h3>
                <ul className="space-y-2">
                  {offlineMembers.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={member.name}
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          size="sm"
                          online={false}
                          showPresence
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                            {member.name}
                          </p>
                          <p className="truncate text-xs text-slate-400 dark:text-slate-500">
                            {member.role} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatRelativeTime(member.lastSeenAt)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartDm(member.id)}
                        title={`Message ${member.name}`}
                        aria-label={`Message ${member.name}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'pinned' && (
          <div className="space-y-3">
            {pinnedMessages.length === 0 ? (
              <div className="py-10 text-center">
                <Pin className="mx-auto h-6 w-6 text-slate-300 dark:text-slate-600" />
                <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                  No pinned messages
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Hover over any message and click the pin icon to keep key decisions handy here.
                </p>
              </div>
            ) : (
              pinnedMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {msg.senderName}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {msg.content || (msg.attachment ? `Image: ${msg.attachment.name}` : '')}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(msg.channelId, msg.id)}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Jump to message
                    </button>
                    <button
                      type="button"
                      onClick={() => onUnpinMessage(msg.id)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      Unpin
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'search' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search messages or people..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setSearchScope('channel')}
                  className={`flex-1 rounded-md py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    searchScope === 'channel'
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  This room
                </button>
                <button
                  type="button"
                  onClick={() => setSearchScope('all')}
                  className={`flex-1 rounded-md py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    searchScope === 'all'
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  All channels
                </button>
              </div>
            </div>

            {!searchQuery.trim() ? (
              <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                Type a keyword or sender name to search message history.
              </p>
            ) : searchResults.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No messages matched &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            ) : (
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] tabular-nums text-slate-400">
                  {searchResults.length} result{searchResults.length === 1 ? '' : 's'}
                </p>
                {searchResults.map((msg) => {
                  const ch = channels.find((c) => c.id === msg.channelId);
                  const chLabel = ch
                    ? getChannelDisplayName(ch, currentUserId, users)
                    : msg.channelId;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => onJumpToMessage(msg.channelId, msg.id)}
                      className="block w-full rounded-lg border border-slate-200 p-3 text-left transition-colors hover:border-blue-600/40 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/60"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {msg.senderName}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {msg.content}
                      </p>
                      {searchScope === 'all' && ch && (
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
                          {ch.type === 'channel' && <Hash className="h-3 w-3" />}
                          <span>{chLabel}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full xl:block">{panelBody}</div>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-slate-950/35 backdrop-blur-[1px] xl:hidden"
        onClick={onClose}
      >
        <div className="h-full" onClick={(e) => e.stopPropagation()}>
          {panelBody}
        </div>
      </div>
    </>
  );
}
