import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Channel,
  ChatMessage,
  ClientEvent,
  MessageAttachment,
  ServerEvent,
  TypingMap,
  UserProfile,
} from '../types/chat';
import type { LocalUserProfile } from '../lib/chatUtils';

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

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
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

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      setStatus(reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting');
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        if (unmounted) {
          socket.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setStatus('connected');

        const joinEvent: ClientEvent = {
          type: 'user:join',
          payload: { user: userRef.current },
        };
        socket.send(JSON.stringify(joinEvent));

        // Flush queued events sent while temporarily disconnected
        if (pendingQueueRef.current.length > 0) {
          const queued = [...pendingQueueRef.current];
          pendingQueueRef.current = [];
          for (const evt of queued) {
            socket.send(JSON.stringify(evt));
          }
        }
      };

      socket.onmessage = (event) => {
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
        setStatus('reconnecting');
        const delay = Math.min(1000 * Math.pow(1.6, reconnectAttemptRef.current), 8000);
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        // Close triggers reconnect handler
        if (socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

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
    [sendEvent]
  );

  const editMessage = useCallback(
    (messageId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      sendEvent({ type: 'message:edit', payload: { messageId, content: trimmed } }, true);
    },
    [sendEvent]
  );

  const deleteMessage = useCallback(
    (messageId: string) => {
      sendEvent({ type: 'message:delete', payload: { messageId } }, true);
    },
    [sendEvent]
  );

  const toggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      sendEvent({ type: 'message:react', payload: { messageId, emoji } }, true);
    },
    [sendEvent]
  );

  const togglePin = useCallback(
    (messageId: string) => {
      sendEvent({ type: 'message:pin', payload: { messageId } }, true);
    },
    [sendEvent]
  );

  const createChannel = useCallback(
    (name: string, description: string) => {
      sendEvent(
        {
          type: 'channel:create',
          payload: { name, description, type: 'channel' },
        },
        true
      );
    },
    [sendEvent]
  );

  const startDirectMessage = useCallback(
    (targetUserId: string) => {
      sendEvent(
        {
          type: 'channel:create',
          payload: { name: '', description: '', type: 'dm', targetUserId },
        },
        true
      );
    },
    [sendEvent]
  );

  const updateProfile = useCallback(
    (profile: LocalUserProfile) => {
      userRef.current = profile;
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
    [sendEvent]
  );

  const notifyTyping = useCallback(
    (channelId: string, isTyping: boolean) => {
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
