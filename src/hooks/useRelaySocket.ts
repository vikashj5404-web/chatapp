import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Channel,
  ChatMessage,
  ClientEvent,
  MessageAttachment,
  PersistedStore,
  ServerEvent,
  TypingMap,
  UserProfile,
} from '../types/chat';
import type { LocalUserProfile } from '../lib/chatUtils';
import { loadStaticStore, saveStaticStore } from '../lib/staticFallbackStore';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

interface UseRelaySocketReturn {
  status: ConnectionStatus;
  initialized: boolean;
  channels: Channel[];
  messages: ChatMessage[];
  users: UserProfile[];
  typing: TypingMap;
  errorMessage: string | null;
  clearError: () => void;
  sendMessage: (
    channelId: string,
    content: string,
    options?: { replyToId?: string; attachment?: MessageAttachment }
  ) => void;
  editMessage: (messageId: string, content: string) => void;
  deleteMessage: (messageId: string) => void;
  toggleReaction: (messageId: string, emoji: string) => void;
  togglePin: (messageId: string) => void;
  createChannel: (name: string, description: string) => void;
  startDirectMessage: (targetUserId: string) => void;
  updateProfile: (profile: LocalUserProfile) => void;
  notifyTyping: (channelId: string, isTyping: boolean) => void;
}

const BROADCAST_CHANNEL_NAME = 'relay_static_sync_v1';

type StaticBusMessage =
  | { type: 'store:sync'; store: PersistedStore }
  | { type: 'typing'; channelId: string; userId: string; userName: string; isTyping: boolean };

function sortUsers(usersMap: Record<string, UserProfile>): UserProfile[] {
  return Object.values(usersMap).sort((a, b) => {
    if (Boolean(a.online) !== Boolean(b.online)) {
      return a.online ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

function sanitizeChannelSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

export function useRelaySocket(
  currentUser: LocalUserProfile,
  onChannelCreated?: (channel: Channel) => void
): UseRelaySocketReturn {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [initialized, setInitialized] = useState(false);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [typing, setTyping] = useState<TypingMap>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const modeRef = useRef<'detecting' | 'websocket' | 'static'>('detecting');
  const staticStoreRef = useRef<PersistedStore | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const pendingQueueRef = useRef<ClientEvent[]>([]);
  const userRef = useRef(currentUser);
  const onChannelCreatedRef = useRef(onChannelCreated);
  const lastTypingEmitRef = useRef<Record<string, number>>({});

  useEffect(() => {
    userRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    onChannelCreatedRef.current = onChannelCreated;
  }, [onChannelCreated]);

  const applyStaticStore = useCallback((store: PersistedStore, broadcast = false) => {
    staticStoreRef.current = store;
    saveStaticStore(store);
    setChannels([...store.channels]);
    setMessages([...store.messages].sort((a, b) => a.createdAt - b.createdAt));
    setUsers(sortUsers(store.users));
    setStatus('connected');
    setInitialized(true);
    if (broadcast && broadcastRef.current) {
      try {
        broadcastRef.current.postMessage({ type: 'store:sync', store } satisfies StaticBusMessage);
      } catch {
        // ignore closed channel errors
      }
    }
  }, []);

  const activateStaticMode = useCallback(() => {
    if (modeRef.current === 'static') return;
    modeRef.current = 'static';
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    const loaded = loadStaticStore(userRef.current);
    applyStaticStore(loaded, false);

    if (typeof BroadcastChannel !== 'undefined' && !broadcastRef.current) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = (evt: MessageEvent<StaticBusMessage>) => {
        const data = evt.data;
        if (!data) return;
        if (data.type === 'store:sync' && data.store) {
          applyStaticStore(data.store, false);
        } else if (data.type === 'typing') {
          setTyping((prev) => {
            const currentList = (prev[data.channelId] || []).filter(
              (u) => u.userId !== data.userId
            );
            const nextList = data.isTyping
              ? [...currentList, { userId: data.userId, userName: data.userName }]
              : currentList;
            return { ...prev, [data.channelId]: nextList };
          });
        }
      };
      broadcastRef.current = bc;
    }
  }, [applyStaticStore]);

  const sendEvent = useCallback((event: ClientEvent, queueIfOffline = false) => {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(event));
      return;
    }
    if (queueIfOffline) {
      pendingQueueRef.current.push(event);
    }
  }, []);

  useEffect(() => {
    let unmounted = false;

    const handleStorageEvent = (e: StorageEvent) => {
      if (modeRef.current === 'static' && e.key === 'relay_static_store_v1' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as PersistedStore;
          applyStaticStore(parsed, false);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // GitHub Pages (*.github.io) is static-only hosting; boot directly into local + cross-tab mode
    if (
      window.location.hostname.endsWith('.github.io') ||
      window.location.protocol === 'file:'
    ) {
      activateStaticMode();
      return () => {
        unmounted = true;
        window.removeEventListener('storage', handleStorageEvent);
        if (broadcastRef.current) {
          broadcastRef.current.close();
          broadcastRef.current = null;
        }
      };
    }

    const connect = () => {
      if (unmounted || modeRef.current === 'static') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      setStatus(reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting');

      let socket: WebSocket;
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        activateStaticMode();
        return;
      }
      wsRef.current = socket;

      // If no backend WebSocket responds on initial load, switch smoothly to static hosting mode
      if (modeRef.current === 'detecting') {
        fallbackTimerRef.current = window.setTimeout(() => {
          if (!unmounted && modeRef.current === 'detecting') {
            activateStaticMode();
          }
        }, 1800);
      }

      socket.onopen = () => {
        if (unmounted || modeRef.current === 'static') {
          socket.close();
          return;
        }
        modeRef.current = 'websocket';
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
        reconnectAttemptRef.current = 0;
        setStatus('connected');

        const joinEvent: ClientEvent = {
          type: 'user:join',
          payload: { user: userRef.current },
        };
        socket.send(JSON.stringify(joinEvent));

        if (pendingQueueRef.current.length > 0) {
          const queued = [...pendingQueueRef.current];
          pendingQueueRef.current = [];
          for (const evt of queued) {
            socket.send(JSON.stringify(evt));
          }
        }
      };

      socket.onmessage = (event) => {
        if (modeRef.current === 'static') return;
        let parsed: ServerEvent;
        try {
          parsed = JSON.parse(String(event.data)) as ServerEvent;
        } catch {
          return;
        }

        switch (parsed.type) {
          case 'state:init': {
            setChannels(parsed.payload.channels);
            setMessages((prev) => {
              const serverMessages = parsed.payload.messages;
              const serverIds = new Set(serverMessages.map((m) => m.id));
              const stillPending = prev.filter((m) => m.pending && !serverIds.has(m.id));
              return [...serverMessages, ...stillPending].sort((a, b) => a.createdAt - b.createdAt);
            });
            setUsers(parsed.payload.users);
            setTyping(parsed.payload.typing);
            setInitialized(true);
            break;
          }

          case 'channel:created': {
            const created = parsed.payload.channel;
            setChannels((prev) => {
              if (prev.some((c) => c.id === created.id)) return prev;
              return [...prev, created];
            });
            if (created.createdBy === userRef.current.id || created.type === 'dm') {
              onChannelCreatedRef.current?.(created);
            }
            break;
          }

          case 'message:created': {
            const incoming = parsed.payload.message;
            setMessages((prev) => {
              const idx = prev.findIndex((m) => m.id === incoming.id);
              if (idx !== -1) {
                const next = [...prev];
                next[idx] = { ...incoming, pending: false };
                return next;
              }
              return [...prev, incoming];
            });
            break;
          }

          case 'message:updated': {
            const updated = parsed.payload.message;
            setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
            break;
          }

          case 'message:deleted': {
            const { messageId } = parsed.payload;
            setMessages((prev) => prev.filter((m) => m.id !== messageId));
            break;
          }

          case 'presence:update': {
            setUsers(parsed.payload.users);
            break;
          }

          case 'typing:update': {
            const { channelId, users: typingUsers } = parsed.payload;
            setTyping((prev) => ({
              ...prev,
              [channelId]: typingUsers,
            }));
            break;
          }

          case 'error': {
            setErrorMessage(parsed.payload.message);
            break;
          }
        }
      };

      socket.onclose = () => {
        if (unmounted) return;
        if (modeRef.current === 'detecting') {
          activateStaticMode();
          return;
        }
        if (modeRef.current === 'static') return;

        setStatus('reconnecting');
        const delay = Math.min(1000 * Math.pow(1.6, reconnectAttemptRef.current), 8000);
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
      };
    };

    connect();

    return () => {
      unmounted = true;
      window.removeEventListener('storage', handleStorageEvent);
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (broadcastRef.current) {
        broadcastRef.current.close();
        broadcastRef.current = null;
      }
    };
  }, [activateStaticMode, applyStaticStore]);

  const mutateStaticStore = useCallback(
    (updater: (store: PersistedStore) => void) => {
      const current = staticStoreRef.current ?? loadStaticStore(userRef.current);
      const clone: PersistedStore = {
        channels: [...current.channels],
        messages: current.messages.map((m) => ({
          ...m,
          reactions: m.reactions.map((r) => ({ ...r, userIds: [...r.userIds] })),
        })),
        users: { ...current.users },
      };
      updater(clone);
      applyStaticStore(clone, true);
    },
    [applyStaticStore]
  );

  const clearError = useCallback(() => setErrorMessage(null), []);

  const sendMessage = useCallback(
    (
      channelId: string,
      content: string,
      options?: { replyToId?: string; attachment?: MessageAttachment }
    ) => {
      const trimmed = content.trim();
      if (!trimmed && !options?.attachment) return;

      const id = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const me = userRef.current;

      if (modeRef.current === 'static') {
        const created: ChatMessage = {
          id,
          channelId,
          senderId: me.id,
          senderName: me.name,
          senderAvatarUrl: me.avatarUrl,
          senderAvatarColor: me.avatarColor,
          content: trimmed,
          replyToId: options?.replyToId,
          attachment: options?.attachment,
          reactions: [],
          pinned: false,
          createdAt: Date.now(),
        };
        mutateStaticStore((store) => {
          store.messages.push(created);
        });
        return;
      }

      const optimisticMessage: ChatMessage = {
        id,
        channelId,
        senderId: me.id,
        senderName: me.name,
        senderAvatarUrl: me.avatarUrl,
        senderAvatarColor: me.avatarColor,
        content: trimmed,
        replyToId: options?.replyToId,
        attachment: options?.attachment,
        reactions: [],
        pinned: false,
        createdAt: Date.now(),
        pending: true,
      };

      setMessages((prev) => [...prev, optimisticMessage]);

      sendEvent(
        {
          type: 'message:send',
          payload: {
            id,
            channelId,
            content: trimmed,
            replyToId: options?.replyToId,
            attachment: options?.attachment,
          },
        },
        true
      );
    },
    [mutateStaticStore, sendEvent]
  );

  const editMessage = useCallback(
    (messageId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      if (modeRef.current === 'static') {
        mutateStaticStore((store) => {
          const msg = store.messages.find((m) => m.id === messageId);
          if (msg && msg.senderId === userRef.current.id) {
            msg.content = trimmed;
            msg.editedAt = Date.now();
          }
        });
        return;
      }
      sendEvent({ type: 'message:edit', payload: { messageId, content: trimmed } }, true);
    },
    [mutateStaticStore, sendEvent]
  );

  const deleteMessage = useCallback(
    (messageId: string) => {
      if (modeRef.current === 'static') {
        mutateStaticStore((store) => {
          store.messages = store.messages.filter(
            (m) => !(m.id === messageId && m.senderId === userRef.current.id)
          );
        });
        return;
      }
      sendEvent({ type: 'message:delete', payload: { messageId } }, true);
    },
    [mutateStaticStore, sendEvent]
  );

  const toggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      if (modeRef.current === 'static') {
        const uid = userRef.current.id;
        mutateStaticStore((store) => {
          const msg = store.messages.find((m) => m.id === messageId);
          if (!msg) return;
          const existing = msg.reactions.find((r) => r.emoji === emoji);
          if (existing) {
            if (existing.userIds.includes(uid)) {
              existing.userIds = existing.userIds.filter((id) => id !== uid);
              if (existing.userIds.length === 0) {
                msg.reactions = msg.reactions.filter((r) => r.emoji !== emoji);
              }
            } else {
              existing.userIds.push(uid);
            }
          } else {
            msg.reactions.push({ emoji, userIds: [uid] });
          }
        });
        return;
      }
      sendEvent({ type: 'message:react', payload: { messageId, emoji } }, true);
    },
    [mutateStaticStore, sendEvent]
  );

  const togglePin = useCallback(
    (messageId: string) => {
      if (modeRef.current === 'static') {
        mutateStaticStore((store) => {
          const msg = store.messages.find((m) => m.id === messageId);
          if (msg) msg.pinned = !msg.pinned;
        });
        return;
      }
      sendEvent({ type: 'message:pin', payload: { messageId } }, true);
    },
    [mutateStaticStore, sendEvent]
  );

  const createChannel = useCallback(
    (name: string, description: string) => {
      if (modeRef.current === 'static') {
        const slug = sanitizeChannelSlug(name);
        if (!slug) {
          setErrorMessage('Channel name must contain letters or numbers.');
          return;
        }
        let createdChannel: Channel | null = null;
        mutateStaticStore((store) => {
          if (store.channels.some((c) => c.type === 'channel' && c.id === slug)) {
            setErrorMessage(`Channel #${slug} already exists.`);
            return;
          }
          createdChannel = {
            id: slug,
            name: slug,
            description: description.trim().slice(0, 160),
            type: 'channel',
            createdBy: userRef.current.id,
            createdAt: Date.now(),
          };
          store.channels.push(createdChannel);
        });
        if (createdChannel) {
          onChannelCreatedRef.current?.(createdChannel);
        }
        return;
      }

      sendEvent(
        {
          type: 'channel:create',
          payload: { name, description, type: 'channel' },
        },
        true
      );
    },
    [mutateStaticStore, sendEvent]
  );

  const startDirectMessage = useCallback(
    (targetUserId: string) => {
      if (modeRef.current === 'static') {
        const me = userRef.current;
        if (!targetUserId || targetUserId === me.id) return;
        const pair = [me.id, targetUserId].sort();
        let targetChannel: Channel | null = null;
        mutateStaticStore((store) => {
          const existing = store.channels.find(
            (c) =>
              c.type === 'dm' &&
              c.memberIds &&
              c.memberIds[0] === pair[0] &&
              c.memberIds[1] === pair[1]
          );
          if (existing) {
            targetChannel = existing;
            return;
          }
          const peerName = store.users[targetUserId]?.name || 'Teammate';
          targetChannel = {
            id: `dm-${pair[0]}-${pair[1]}`,
            name: `${me.name} & ${peerName}`,
            description: 'Direct conversation',
            type: 'dm',
            memberIds: pair,
            createdBy: me.id,
            createdAt: Date.now(),
          };
          store.channels.push(targetChannel);
        });
        if (targetChannel) {
          onChannelCreatedRef.current?.(targetChannel);
        }
        return;
      }

      sendEvent(
        {
          type: 'channel:create',
          payload: { name: '', description: '', type: 'dm', targetUserId },
        },
        true
      );
    },
    [mutateStaticStore, sendEvent]
  );

  const updateProfile = useCallback(
    (profile: LocalUserProfile) => {
      userRef.current = profile;
      if (modeRef.current === 'static') {
        mutateStaticStore((store) => {
          store.users[profile.id] = {
            ...profile,
            lastSeenAt: Date.now(),
            online: true,
          };
          for (const msg of store.messages) {
            if (msg.senderId === profile.id) {
              msg.senderName = profile.name;
              msg.senderAvatarColor = profile.avatarColor;
              msg.senderAvatarUrl = profile.avatarUrl;
            }
          }
        });
        return;
      }

      sendEvent(
        {
          type: 'user:profile',
          payload: {
            name: profile.name,
            role: profile.role,
            avatarUrl: profile.avatarUrl,
            avatarColor: profile.avatarColor,
            statusText: profile.statusText,
          },
        },
        true
      );
    },
    [mutateStaticStore, sendEvent]
  );

  const notifyTyping = useCallback(
    (channelId: string, isTyping: boolean) => {
      if (modeRef.current === 'static') {
        if (broadcastRef.current) {
          try {
            broadcastRef.current.postMessage({
              type: 'typing',
              channelId,
              userId: userRef.current.id,
              userName: userRef.current.name,
              isTyping,
            } satisfies StaticBusMessage);
          } catch {
            // ignore
          }
        }
        return;
      }

      if (!isTyping) {
        lastTypingEmitRef.current[channelId] = 0;
        sendEvent({ type: 'typing:stop', payload: { channelId } });
        return;
      }
      const now = Date.now();
      const last = lastTypingEmitRef.current[channelId] || 0;
      if (now - last > 1800) {
        lastTypingEmitRef.current[channelId] = now;
        sendEvent({ type: 'typing:start', payload: { channelId } });
      }
    },
    [sendEvent]
  );

  return {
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
  };
}
