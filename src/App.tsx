import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Hash,
  Menu,
  MessageSquare,
  Pin,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { Channel, ChatMessage } from './types/chat';
import {
  formatDayLabel,
  getChannelDisplayName,
  getDmPeer,
  isSameDay,
  loadOrCreateLocalProfile,
  loadReadMap,
  loadThemePreference,
  saveLocalProfile,
  saveReadMap,
  saveThemePreference,
  type LocalUserProfile,
} from './lib/chatUtils';
import { useRelaySocket } from './hooks/useRelaySocket';
import { Sidebar } from './components/Sidebar';
import { MessageItem } from './components/MessageItem';
import { Composer } from './components/Composer';
import { ContextPanel, type ContextTab } from './components/ContextPanel';
import { Avatar } from './components/Avatar';
import {
  CreateChannelModal,
  ImageLightbox,
  ProfileModal,
} from './components/Modals';

export default function App() {
  const [profile, setProfile] = useState<LocalUserProfile>(() => loadOrCreateLocalProfile());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeChannelId, setActiveChannelId] = useState<string>('general');
  const [readMap, setReadMap] = useState<Record<string, number>>(() => loadReadMap());

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [contextPanelOpen, setContextPanelOpen] = useState(true);
  const [contextTab, setContextTab] = useState<ContextTab>('members');

  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [localAlert, setLocalAlert] = useState<string | null>(null);

  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  const handleChannelCreated = useCallback((channel: Channel) => {
    setActiveChannelId(channel.id);
    setReplyingTo(null);
  }, []);

  const {
    status,
    initialized,
    channels,
    messages,
    users,
    typing,
    errorMessage,
    clearError,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    togglePin,
    createChannel,
    startDirectMessage,
    updateProfile,
    notifyTyping,
  } = useRelaySocket(profile, handleChannelCreated);

  // Ensure active channel always points to an accessible channel
  useEffect(() => {
    if (channels.length > 0 && !channels.some((c) => c.id === activeChannelId)) {
      setActiveChannelId(channels[0].id);
    }
  }, [channels, activeChannelId]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId),
    [channels, activeChannelId]
  );

  const activeDmPeer = useMemo(
    () => (activeChannel ? getDmPeer(activeChannel, profile.id, users) : undefined),
    [activeChannel, profile.id, users]
  );

  const channelMessages = useMemo(() => {
    return messages
      .filter((m) => m.channelId === activeChannelId)
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [messages, activeChannelId]);

  const messageById = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of messages) {
      map.set(m.id, m);
    }
    return map;
  }, [messages]);

  const pinnedCount = useMemo(
    () => channelMessages.filter((m) => m.pinned).length,
    [channelMessages]
  );

  const activeTypingUsers = useMemo(() => {
    const list = typing[activeChannelId] || [];
    return list.filter((u) => u.userId !== profile.id);
  }, [typing, activeChannelId, profile.id]);

  // Mark active channel as read whenever viewing or receiving messages in it
  useEffect(() => {
    if (!activeChannelId) return;
    const latestTs =
      channelMessages.length > 0
        ? channelMessages[channelMessages.length - 1].createdAt
        : Date.now();
    setReadMap((prev) => {
      if ((prev[activeChannelId] || 0) >= latestTs) return prev;
      const next = { ...prev, [activeChannelId]: latestTs };
      saveReadMap(next);
      return next;
    });
  }, [activeChannelId, channelMessages]);

  // Compute unread counts for inactive channels
  const unreadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const msg of messages) {
      if (msg.channelId === activeChannelId) continue;
      if (msg.senderId === profile.id) continue;
      const lastRead = readMap[msg.channelId] || 0;
      if (msg.createdAt > lastRead) {
        counts[msg.channelId] = (counts[msg.channelId] || 0) + 1;
      }
    }
    return counts;
  }, [messages, activeChannelId, profile.id, readMap]);

  // Auto-scroll to bottom when channel changes or new message arrives near bottom
  const lastMessageId = channelMessages[channelMessages.length - 1]?.id;
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const isNearBottom = distanceFromBottom < 260;
    const lastMsg = channelMessages[channelMessages.length - 1];
    if (isNearBottom || lastMsg?.senderId === profile.id) {
      messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [lastMessageId, activeChannelId, channelMessages, profile.id]);

  // Jump cleanly on channel switch
  useEffect(() => {
    setReplyingTo(null);
    requestAnimationFrame(() => {
      messageEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    });
  }, [activeChannelId]);

  const handleJumpToMessage = useCallback(
    (channelId: string, messageId: string) => {
      if (channelId !== activeChannelId) {
        setActiveChannelId(channelId);
      }
      requestAnimationFrame(() => {
        setTimeout(() => {
          const el = document.getElementById(`msg-${messageId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setHighlightedMessageId(messageId);
            if (highlightTimerRef.current !== null) {
              window.clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = window.setTimeout(() => {
              setHighlightedMessageId(null);
            }, 2200);
          }
        }, 60);
      });
    },
    [activeChannelId]
  );

  const handleSaveProfile = useCallback(
    (nextProfile: LocalUserProfile) => {
      setProfile(nextProfile);
      saveLocalProfile(nextProfile);
      updateProfile(nextProfile);
    },
    [updateProfile]
  );

  const toggleContextTab = (targetTab: ContextTab) => {
    if (contextPanelOpen && contextTab === targetTab) {
      setContextPanelOpen(false);
    } else {
      setContextTab(targetTab);
      setContextPanelOpen(true);
    }
  };

  const activeTitle = activeChannel
    ? getChannelDisplayName(activeChannel, profile.id, users)
    : 'general';

  const bannerError = errorMessage || localAlert;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Left Navigation Sidebar */}
      <Sidebar
        currentUser={profile}
        channels={channels}
        users={users}
        activeChannelId={activeChannelId}
        unreadCounts={unreadCounts}
        theme={theme}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectChannel={(cid) => setActiveChannelId(cid)}
        onOpenCreateChannel={() => setCreateChannelOpen(true)}
        onStartDirectMessage={(uid) => startDirectMessage(uid)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {/* Center Conversation Viewport */}
      <main className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#0B0F17]">
        {/* Top Conversation Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open channels menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>

            {activeChannel?.type === 'dm' && activeDmPeer ? (
              <Avatar
                name={activeDmPeer.name}
                avatarUrl={activeDmPeer.avatarUrl}
                avatarColor={activeDmPeer.avatarColor}
                size="sm"
                online={Boolean(activeDmPeer.online)}
                showPresence
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Hash className="h-4 w-4" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white">
                  {activeTitle}
                </h1>
                {activeChannel?.type === 'dm' && activeDmPeer && (
                  <span className="hidden text-xs text-slate-400 sm:inline dark:text-slate-500">
                    · {activeDmPeer.online ? 'Online' : activeDmPeer.role}
                  </span>
                )}
              </div>
              {activeChannel?.type === 'channel' && activeChannel.description && (
                <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                  {activeChannel.description}
                </p>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleContextTab('search')}
              aria-label="Search messages"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                contextPanelOpen && contextTab === 'search'
                  ? 'bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={() => toggleContextTab('pinned')}
              aria-label="Pinned messages"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                contextPanelOpen && contextTab === 'pinned'
                  ? 'bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pinned</span>
              {pinnedCount > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                  {pinnedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleContextTab('members')}
              aria-label="Workspace members"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                contextPanelOpen && contextTab === 'members'
                  ? 'bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Members</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                {users.length}
              </span>
            </button>
          </div>
        </header>

        {/* Disconnected / Error notices (only shown when actionable) */}
        {status === 'reconnecting' && (
          <div className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            Reconnecting to live messaging server. Any messages you send will be queued.
          </div>
        )}

        {bannerError && (
          <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {bannerError}
            </span>
            <button
              type="button"
              onClick={() => {
                clearError();
                setLocalAlert(null);
              }}
              aria-label="Dismiss notice"
              className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Message Stream */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
          {!initialized ? (
            /* Clean skeleton loading state */
            <div className="space-y-5 p-6">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex gap-3.5 animate-pulse">
                  <div className="h-9 w-9 shrink-0 rounded-lg bg-slate-200 dark:bg-slate-800" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3.5 w-36 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3.5 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : channelMessages.length === 0 ? (
            /* Empty Channel State */
            <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                {activeChannel?.type === 'dm' ? (
                  <MessageSquare className="h-5 w-5" />
                ) : (
                  <Hash className="h-5 w-5" />
                )}
              </div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                {activeChannel?.type === 'dm'
                  ? `Start a conversation with ${activeTitle}`
                  : `Welcome to #${activeTitle}`}
              </h2>
              <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                {activeChannel?.type === 'dm'
                  ? 'Messages sent here are private between the two of you and sync instantly.'
                  : activeChannel?.description ||
                    'This is the very beginning of the channel. Write the first message below.'}
              </p>
            </div>
          ) : (
            <div className="py-5">
              {/* Channel Intro Header */}
              <div className="mb-6 border-b border-slate-100 px-5 pb-5 dark:border-slate-800/80">
                <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                  {activeChannel?.type === 'dm' ? activeTitle : `#${activeTitle}`}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {activeChannel?.type === 'dm'
                    ? `Direct conversation with ${activeTitle}.`
                    : activeChannel?.description || 'Workspace channel.'}
                </p>
              </div>

              {/* Chronological Messages with Day Dividers & Author Grouping */}
              {channelMessages.map((msg, index) => {
                const prev = index > 0 ? channelMessages[index - 1] : null;
                const showDateDivider = !prev || !isSameDay(prev.createdAt, msg.createdAt);
                const grouped =
                  !showDateDivider &&
                  prev !== null &&
                  prev.senderId === msg.senderId &&
                  !msg.replyToId &&
                  msg.createdAt - prev.createdAt < 5 * 60 * 1000;

                const replyTarget = msg.replyToId ? messageById.get(msg.replyToId) : undefined;

                return (
                  <React.Fragment key={msg.id}>
                    {showDateDivider && (
                      <div className="my-4 flex items-center gap-4 px-5">
                        <div className="h-px flex-1 bg-slate-200/80 dark:bg-slate-800" />
                        <span className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {formatDayLabel(msg.createdAt)}
                        </span>
                        <div className="h-px flex-1 bg-slate-200/80 dark:bg-slate-800" />
                      </div>
                    )}

                    <MessageItem
                      message={msg}
                      replyTarget={replyTarget}
                      grouped={grouped}
                      isOwn={msg.senderId === profile.id}
                      currentUserId={profile.id}
                      highlighted={highlightedMessageId === msg.id}
                      onReply={(target) => setReplyingTo(target)}
                      onEdit={editMessage}
                      onDelete={deleteMessage}
                      onReact={toggleReaction}
                      onTogglePin={togglePin}
                      onJumpToMessage={(targetId) => handleJumpToMessage(activeChannelId, targetId)}
                      onPreviewImage={(src, alt) => setLightboxImage({ src, alt })}
                    />
                  </React.Fragment>
                );
              })}
              <div ref={messageEndRef} />
            </div>
          )}
        </div>

        {/* Message Composer */}
        <Composer
          channelId={activeChannelId}
          placeholder={
            activeChannel?.type === 'dm'
              ? `Message ${activeTitle}`
              : `Message #${activeTitle}`
          }
          replyingTo={replyingTo}
          typingUsers={activeTypingUsers}
          onCancelReply={() => setReplyingTo(null)}
          onSend={(content, options) => sendMessage(activeChannelId, content, options)}
          onTypingChange={(isTyping) => notifyTyping(activeChannelId, isTyping)}
          onUploadError={(msg) => setLocalAlert(msg)}
        />
      </main>

      {/* Right Context Panel (Members / Pinned / Search) */}
      <ContextPanel
        open={contextPanelOpen}
        tab={contextTab}
        activeChannel={activeChannel}
        channels={channels}
        messages={messages}
        users={users}
        currentUserId={profile.id}
        onTabChange={setContextTab}
        onClose={() => setContextPanelOpen(false)}
        onStartDm={(uid) => startDirectMessage(uid)}
        onJumpToMessage={handleJumpToMessage}
        onUnpinMessage={togglePin}
      />

      {/* Modals & Lightbox */}
      <CreateChannelModal
        open={createChannelOpen}
        onClose={() => setCreateChannelOpen(false)}
        onCreate={createChannel}
      />

      <ProfileModal
        open={profileModalOpen}
        profile={profile}
        onClose={() => setProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />

      <ImageLightbox
        src={lightboxImage?.src ?? null}
        alt={lightboxImage?.alt ?? ''}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
