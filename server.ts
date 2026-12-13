import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  Channel,
  ChatMessage,
  ClientEvent,
  PersistedStore,
  ServerEvent,
  TypingMap,
  UserProfile,
} from './src/types/chat.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'relay-store.json');

const MAX_MESSAGE_LENGTH = 4000;
const MAX_CHANNEL_NAME = 48;
const MAX_DESCRIPTION_LENGTH = 160;
const MAX_ATTACHMENT_BYTES = 450_000;

function createSeedStore(): PersistedStore {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const minute = 60 * 1000;

  const maya: UserProfile = {
    id: 'member-maya',
    name: 'Maya Lin',
    role: 'Product Design',
    avatarUrl: '/src/assets/images/avatar_studio_maya_1797170930661.jpg',
    avatarColor: '#2563EB',
    statusText: 'Reviewing typography specs',
    lastSeenAt: now - 18 * minute,
  };

  const david: UserProfile = {
    id: 'member-david',
    name: 'David Okafor',
    role: 'Staff Architect',
    avatarUrl: '/src/assets/images/avatar_studio_david_1797170931974.jpg',
    avatarColor: '#0F766E',
    statusText: 'Working on sync reliability',
    lastSeenAt: now - 34 * minute,
  };

  const elena: UserProfile = {
    id: 'member-elena',
    name: 'Elena Rostova',
    role: 'Engineering Lead',
    avatarUrl: '/src/assets/images/avatar_studio_elena_1797170931892.jpg',
    avatarColor: '#4F46E5',
    statusText: 'Planning Q4 roadmap',
    lastSeenAt: now - 42 * minute,
  };

  const arjun: UserProfile = {
    id: 'member-arjun',
    name: 'Arjun Patel',
    role: 'Systems Engineer',
    avatarUrl: '/src/assets/images/avatar_studio_arjun_1797170935066.jpg',
    avatarColor: '#B45309',
    statusText: 'Benchmarking WebSocket fan-out',
    lastSeenAt: now - 55 * minute,
  };

  const channels: Channel[] = [
    {
      id: 'general',
      name: 'general',
      description: 'Workspace announcements, daily alignment, and open team discussion.',
      type: 'channel',
      createdBy: elena.id,
      createdAt: now - 72 * hour,
    },
    {
      id: 'design',
      name: 'design',
      description: 'Interface reviews, visual hierarchy, typography, and component craft.',
      type: 'channel',
      createdBy: maya.id,
      createdAt: now - 70 * hour,
    },
    {
      id: 'engineering',
      name: 'engineering',
      description: 'Architecture decisions, transport reliability, and release notes.',
      type: 'channel',
      createdBy: david.id,
      createdAt: now - 68 * hour,
    },
    {
      id: 'random',
      name: 'random',
      description: 'Reading links, coffee spots, playlists, and weekend finds.',
      type: 'channel',
      createdBy: arjun.id,
      createdAt: now - 60 * hour,
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: 'seed-msg-1',
      channelId: 'general',
      senderId: elena.id,
      senderName: elena.name,
      senderAvatarUrl: elena.avatarUrl,
      senderAvatarColor: elena.avatarColor,
      content:
        'Welcome to Relay. All channels and direct messages sync live over WebSockets—open this app in a second window or share the URL to message in real time.',
      reactions: [
        { emoji: '👋', userIds: [maya.id, david.id, arjun.id] },
        { emoji: '⚡', userIds: [david.id] },
      ],
      pinned: true,
      createdAt: now - 4 * hour,
    },
    {
      id: 'seed-msg-2',
      channelId: 'general',
      senderId: maya.id,
      senderName: maya.name,
      senderAvatarUrl: maya.avatarUrl,
      senderAvatarColor: maya.avatarColor,
      content:
        'Updated the workspace spacing and contrast specs this morning. Feel free to drop feedback in #design or reply directly to a message thread.',
      reactions: [{ emoji: '🙌', userIds: [elena.id] }],
      pinned: false,
      createdAt: now - 2 * hour - 15 * minute,
    },
    {
      id: 'seed-msg-3',
      channelId: 'general',
      senderId: david.id,
      senderName: david.name,
      senderAvatarUrl: david.avatarUrl,
      senderAvatarColor: david.avatarColor,
      content:
        'Quick tip: you can format inline code with `backticks`, attach images from your device, or click any teammate in the sidebar to open a direct message.',
      replyToId: 'seed-msg-1',
      reactions: [{ emoji: '👍', userIds: [elena.id, arjun.id] }],
      pinned: false,
      createdAt: now - 48 * minute,
    },
    {
      id: 'seed-msg-4',
      channelId: 'design',
      senderId: maya.id,
      senderName: maya.name,
      senderAvatarUrl: maya.avatarUrl,
      senderAvatarColor: maya.avatarColor,
      content:
        'Paired Plus Jakarta Sans for channel headings with DM Sans for message readability and JetBrains Mono for timestamps so numbers align cleanly.',
      reactions: [{ emoji: '✨', userIds: [elena.id, david.id] }],
      pinned: true,
      createdAt: now - 3 * hour,
    },
    {
      id: 'seed-msg-5',
      channelId: 'engineering',
      senderId: arjun.id,
      senderName: arjun.name,
      senderAvatarUrl: arjun.avatarUrl,
      senderAvatarColor: arjun.avatarColor,
      content:
        'WebSocket server handles automatic reconnection, idempotent message IDs, typing expiration, and atomic state persistence on disk.',
      reactions: [{ emoji: '🚀', userIds: [david.id, elena.id] }],
      pinned: true,
      createdAt: now - 95 * minute,
    },
    {
      id: 'seed-msg-6',
      channelId: 'random',
      senderId: david.id,
      senderName: david.name,
      senderAvatarUrl: david.avatarUrl,
      senderAvatarColor: david.avatarColor,
      content:
        'Found a great pour-over spot two blocks from the studio. Drop your afternoon coffee recommendations here.',
      reactions: [{ emoji: '☕', userIds: [maya.id, arjun.id] }],
      pinned: false,
      createdAt: now - 5 * hour,
    },
  ];

  return {
    channels,
    messages,
    users: {
      [maya.id]: maya,
      [david.id]: david,
      [elena.id]: elena,
      [arjun.id]: arjun,
    },
  };
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedStore;
      if (
        parsed &&
        Array.isArray(parsed.channels) &&
        Array.isArray(parsed.messages) &&
        parsed.users &&
        typeof parsed.users === 'object'
      ) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read chat store, recreating seed store:', err);
  }
  const seed = createSeedStore();
  persistStore(seed);
  return seed;
}

let saveTimer: NodeJS.Timeout | null = null;
function persistStore(store: PersistedStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist chat store:', err);
  }
}

function schedulePersist(store: PersistedStore): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistStore(store);
  }, 150);
}

function sanitizeChannelSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, MAX_CHANNEL_NAME);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const store = loadStore();

  interface ConnectedClient {
    ws: WebSocket;
    userId: string | null;
    isAlive: boolean;
  }

  const clients = new Map<WebSocket, ConnectedClient>();
  // channelId -> Map<userId, { userName, timeout }>
  const typingState = new Map<string, Map<string, { userName: string; timeout: NodeJS.Timeout }>>();

  function getOnlineUserIds(): Set<string> {
    const ids = new Set<string>();
    for (const client of clients.values()) {
      if (client.userId && client.ws.readyState === WebSocket.OPEN) {
        ids.add(client.userId);
      }
    }
    return ids;
  }

  function getSerializedUsers(): UserProfile[] {
    const onlineIds = getOnlineUserIds();
    return Object.values(store.users)
      .map((u) => ({
        ...u,
        online: onlineIds.has(u.id),
      }))
      .sort((a, b) => {
        if (Boolean(a.online) !== Boolean(b.online)) {
          return a.online ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
  }

  function getSerializedTyping(): TypingMap {
    const result: TypingMap = {};
    for (const [channelId, usersMap] of typingState.entries()) {
      const list = Array.from(usersMap.entries()).map(([userId, info]) => ({
        userId,
        userName: info.userName,
      }));
      if (list.length > 0) {
        result[channelId] = list;
      }
    }
    return result;
  }

  function sendToSocket(ws: WebSocket, event: ServerEvent): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }

  function canAccessChannel(channel: Channel, userId: string | null): boolean {
    if (channel.type === 'channel') return true;
    if (!userId || !channel.memberIds) return false;
    return channel.memberIds.includes(userId);
  }

  function broadcastAll(event: ServerEvent): void {
    const raw = JSON.stringify(event);
    for (const client of clients.values()) {
      if (client.ws.readyState === WebSocket.OPEN && client.userId) {
        client.ws.send(raw);
      }
    }
  }

  function broadcastForChannel(channel: Channel, event: ServerEvent): void {
    const raw = JSON.stringify(event);
    for (const client of clients.values()) {
      if (
        client.ws.readyState === WebSocket.OPEN &&
        client.userId &&
        canAccessChannel(channel, client.userId)
      ) {
        client.ws.send(raw);
      }
    }
  }

  function clearUserTyping(userId: string, specificChannelId?: string): void {
    const channelsToCheck = specificChannelId
      ? [specificChannelId]
      : Array.from(typingState.keys());

    for (const channelId of channelsToCheck) {
      const channelTyping = typingState.get(channelId);
      if (!channelTyping) continue;
      const entry = channelTyping.get(userId);
      if (!entry) continue;
      clearTimeout(entry.timeout);
      channelTyping.delete(userId);
      const channel = store.channels.find((c) => c.id === channelId);
      if (channel) {
        broadcastForChannel(channel, {
          type: 'typing:update',
          payload: {
            channelId,
            users: Array.from(channelTyping.entries()).map(([uid, info]) => ({
              userId: uid,
              userName: info.userName,
            })),
          },
        });
      }
    }
  }

  function sendInitialState(ws: WebSocket, userId: string): void {
    const visibleChannels = store.channels.filter((c) => canAccessChannel(c, userId));
    const visibleChannelIds = new Set(visibleChannels.map((c) => c.id));
    const visibleMessages = store.messages.filter((m) => visibleChannelIds.has(m.channelId));
    const allTyping = getSerializedTyping();
    const visibleTyping: TypingMap = {};
    for (const [cid, list] of Object.entries(allTyping)) {
      if (visibleChannelIds.has(cid)) {
        visibleTyping[cid] = list;
      }
    }

    sendToSocket(ws, {
      type: 'state:init',
      payload: {
        channels: visibleChannels,
        messages: visibleMessages,
        users: getSerializedUsers(),
        typing: visibleTyping,
      },
    });
  }

  // REST health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      channels: store.channels.length,
      messages: store.messages.length,
      onlineUsers: getOnlineUserIds().size,
    });
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientState: ConnectedClient = {
      ws,
      userId: null,
      isAlive: true,
    };
    clients.set(ws, clientState);

    ws.on('pong', () => {
      clientState.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let event: ClientEvent;
      try {
        event = JSON.parse(rawData.toString()) as ClientEvent;
      } catch {
        sendToSocket(ws, { type: 'error', payload: { message: 'Malformed JSON payload.' } });
        return;
      }

      if (!event || typeof event.type !== 'string') return;

      if (event.type === 'user:join') {
        const incoming = event.payload?.user;
        if (!incoming || typeof incoming.id !== 'string' || !incoming.id.trim()) {
          sendToSocket(ws, { type: 'error', payload: { message: 'Valid user ID required.' } });
          return;
        }
        const safeId = incoming.id.trim().slice(0, 64);
        const safeName = (incoming.name || 'Guest').trim().slice(0, 48) || 'Guest';
        const safeRole = (incoming.role || 'Workspace Member').trim().slice(0, 48);
        const safeColor =
          typeof incoming.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(incoming.avatarColor)
            ? incoming.avatarColor
            : '#2563EB';
        const safeAvatarUrl =
          typeof incoming.avatarUrl === 'string' &&
          (incoming.avatarUrl.startsWith('/src/assets/images/') ||
            incoming.avatarUrl.startsWith('./src/assets/images/') ||
            incoming.avatarUrl === '')
            ? incoming.avatarUrl || undefined
            : undefined;
        const safeStatus =
          typeof incoming.statusText === 'string' ? incoming.statusText.trim().slice(0, 80) : '';

        clientState.userId = safeId;
        store.users[safeId] = {
          id: safeId,
          name: safeName,
          role: safeRole,
          avatarUrl: safeAvatarUrl,
          avatarColor: safeColor,
          statusText: safeStatus,
          lastSeenAt: Date.now(),
        };
        schedulePersist(store);

        sendInitialState(ws, safeId);
        broadcastAll({
          type: 'presence:update',
          payload: { users: getSerializedUsers() },
        });
        return;
      }

      const userId = clientState.userId;
      if (!userId || !store.users[userId]) {
        sendToSocket(ws, { type: 'error', payload: { message: 'Please join before sending events.' } });
        return;
      }

      const currentUser = store.users[userId];
      currentUser.lastSeenAt = Date.now();

      switch (event.type) {
        case 'user:profile': {
          const nextName = (event.payload.name || '').trim().slice(0, 48);
          if (!nextName) return;
          currentUser.name = nextName;
          currentUser.role = (event.payload.role || 'Workspace Member').trim().slice(0, 48);
          currentUser.statusText = (event.payload.statusText || '').trim().slice(0, 80);
          if (
            typeof event.payload.avatarColor === 'string' &&
            /^#[0-9a-fA-F]{6}$/.test(event.payload.avatarColor)
          ) {
            currentUser.avatarColor = event.payload.avatarColor;
          }
          if (
            typeof event.payload.avatarUrl === 'string' &&
            (event.payload.avatarUrl.startsWith('/src/assets/images/') ||
              event.payload.avatarUrl.startsWith('./src/assets/images/'))
          ) {
            currentUser.avatarUrl = event.payload.avatarUrl;
          } else if (event.payload.avatarUrl === undefined || event.payload.avatarUrl === '') {
            currentUser.avatarUrl = undefined;
          }

          // Update sender metadata on user's past messages for consistency
          for (const msg of store.messages) {
            if (msg.senderId === userId) {
              msg.senderName = currentUser.name;
              msg.senderAvatarColor = currentUser.avatarColor;
              msg.senderAvatarUrl = currentUser.avatarUrl;
            }
          }

          schedulePersist(store);
          broadcastAll({
            type: 'presence:update',
            payload: { users: getSerializedUsers() },
          });
          // Re-sync messages to reflect updated sender display names cleanly
          for (const client of clients.values()) {
            if (client.userId && client.ws.readyState === WebSocket.OPEN) {
              sendInitialState(client.ws, client.userId);
            }
          }
          break;
        }

        case 'channel:create': {
          const { type, targetUserId } = event.payload;
          if (type === 'dm') {
            if (!targetUserId || targetUserId === userId || !store.users[targetUserId]) {
              sendToSocket(ws, {
                type: 'error',
                payload: { message: 'Select a valid teammate to start a direct message.' },
              });
              return;
            }
            const pair = [userId, targetUserId].sort();
            const existing = store.channels.find(
              (c) =>
                c.type === 'dm' &&
                c.memberIds &&
                c.memberIds.length === 2 &&
                c.memberIds[0] === pair[0] &&
                c.memberIds[1] === pair[1]
            );
            if (existing) {
              sendToSocket(ws, { type: 'channel:created', payload: { channel: existing } });
              return;
            }

            const dmChannel: Channel = {
              id: `dm-${pair[0]}-${pair[1]}`,
              name: `${store.users[pair[0]].name} & ${store.users[pair[1]].name}`,
              description: 'Direct conversation',
              type: 'dm',
              memberIds: pair,
              createdBy: userId,
              createdAt: Date.now(),
            };
            store.channels.push(dmChannel);
            schedulePersist(store);
            broadcastForChannel(dmChannel, {
              type: 'channel:created',
              payload: { channel: dmChannel },
            });
            return;
          }

          const slug = sanitizeChannelSlug(event.payload.name || '');
          if (!slug) {
            sendToSocket(ws, {
              type: 'error',
              payload: { message: 'Channel name must contain letters or numbers.' },
            });
            return;
          }
          const existingChannel = store.channels.find(
            (c) => c.type === 'channel' && c.id === slug
          );
          if (existingChannel) {
            sendToSocket(ws, {
              type: 'error',
              payload: { message: `Channel #${slug} already exists.` },
            });
            return;
          }

          const newChannel: Channel = {
            id: slug,
            name: slug,
            description: (event.payload.description || '').trim().slice(0, MAX_DESCRIPTION_LENGTH),
            type: 'channel',
            createdBy: userId,
            createdAt: Date.now(),
          };
          store.channels.push(newChannel);
          schedulePersist(store);
          broadcastAll({
            type: 'channel:created',
            payload: { channel: newChannel },
          });
          break;
        }

        case 'message:send': {
          const { id, channelId, content, replyToId, attachment } = event.payload;
          const channel = store.channels.find((c) => c.id === channelId);
          if (!channel || !canAccessChannel(channel, userId)) {
            sendToSocket(ws, { type: 'error', payload: { message: 'Channel not accessible.' } });
            return;
          }

          const trimmed = (content || '').trim().slice(0, MAX_MESSAGE_LENGTH);
          let validAttachment = undefined;
          if (attachment) {
            if (
              attachment.type === 'image' &&
              typeof attachment.dataUrl === 'string' &&
              attachment.dataUrl.startsWith('data:image/') &&
              attachment.dataUrl.length <= MAX_ATTACHMENT_BYTES
            ) {
              validAttachment = {
                type: 'image' as const,
                name: (attachment.name || 'image').slice(0, 100),
                dataUrl: attachment.dataUrl,
                size: Number(attachment.size) || attachment.dataUrl.length,
              };
            } else {
              sendToSocket(ws, {
                type: 'error',
                payload: { message: 'Attachment must be a valid image under 320 KB.' },
              });
              return;
            }
          }

          if (!trimmed && !validAttachment) return;

          const messageId =
            typeof id === 'string' && id.trim() ? id.trim().slice(0, 80) : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

          // Idempotency guard: prevent duplicate creation on reconnect retries
          const existingMessage = store.messages.find((m) => m.id === messageId);
          if (existingMessage) {
            sendToSocket(ws, {
              type: 'message:created',
              payload: { message: existingMessage },
            });
            return;
          }

          const validReplyId =
            replyToId &&
            store.messages.some((m) => m.id === replyToId && m.channelId === channelId)
              ? replyToId
              : undefined;

          const created: ChatMessage = {
            id: messageId,
            channelId,
            senderId: currentUser.id,
            senderName: currentUser.name,
            senderAvatarUrl: currentUser.avatarUrl,
            senderAvatarColor: currentUser.avatarColor,
            content: trimmed,
            replyToId: validReplyId,
            attachment: validAttachment,
            reactions: [],
            pinned: false,
            createdAt: Date.now(),
          };

          store.messages.push(created);
          // Cap total stored messages to keep disk store fast and bounded
          if (store.messages.length > 2000) {
            store.messages.splice(0, store.messages.length - 2000);
          }
          schedulePersist(store);

          clearUserTyping(userId, channelId);

          broadcastForChannel(channel, {
            type: 'message:created',
            payload: { message: created },
          });
          break;
        }

        case 'message:edit': {
          const msg = store.messages.find((m) => m.id === event.payload.messageId);
          if (!msg || msg.senderId !== userId) return;
          const nextContent = (event.payload.content || '').trim().slice(0, MAX_MESSAGE_LENGTH);
          if (!nextContent && !msg.attachment) return;
          msg.content = nextContent;
          msg.editedAt = Date.now();
          schedulePersist(store);

          const channel = store.channels.find((c) => c.id === msg.channelId);
          if (channel) {
            broadcastForChannel(channel, {
              type: 'message:updated',
              payload: { message: msg },
            });
          }
          break;
        }

        case 'message:delete': {
          const idx = store.messages.findIndex((m) => m.id === event.payload.messageId);
          if (idx === -1) return;
          const msg = store.messages[idx];
          if (msg.senderId !== userId) return;
          store.messages.splice(idx, 1);
          schedulePersist(store);

          const channel = store.channels.find((c) => c.id === msg.channelId);
          if (channel) {
            broadcastForChannel(channel, {
              type: 'message:deleted',
              payload: { messageId: msg.id, channelId: msg.channelId },
            });
          }
          break;
        }

        case 'message:react': {
          const msg = store.messages.find((m) => m.id === event.payload.messageId);
          if (!msg) return;
          const channel = store.channels.find((c) => c.id === msg.channelId);
          if (!channel || !canAccessChannel(channel, userId)) return;

          const emoji = (event.payload.emoji || '').trim().slice(0, 12);
          if (!emoji) return;

          const existing = msg.reactions.find((r) => r.emoji === emoji);
          if (existing) {
            if (existing.userIds.includes(userId)) {
              existing.userIds = existing.userIds.filter((uid) => uid !== userId);
              if (existing.userIds.length === 0) {
                msg.reactions = msg.reactions.filter((r) => r.emoji !== emoji);
              }
            } else {
              existing.userIds.push(userId);
            }
          } else {
            msg.reactions.push({ emoji, userIds: [userId] });
          }

          schedulePersist(store);
          broadcastForChannel(channel, {
            type: 'message:updated',
            payload: { message: msg },
          });
          break;
        }

        case 'message:pin': {
          const msg = store.messages.find((m) => m.id === event.payload.messageId);
          if (!msg) return;
          const channel = store.channels.find((c) => c.id === msg.channelId);
          if (!channel || !canAccessChannel(channel, userId)) return;

          msg.pinned = !msg.pinned;
          schedulePersist(store);
          broadcastForChannel(channel, {
            type: 'message:updated',
            payload: { message: msg },
          });
          break;
        }

        case 'typing:start': {
          const { channelId } = event.payload;
          const channel = store.channels.find((c) => c.id === channelId);
          if (!channel || !canAccessChannel(channel, userId)) return;

          let channelTyping = typingState.get(channelId);
          if (!channelTyping) {
            channelTyping = new Map();
            typingState.set(channelId, channelTyping);
          }

          const existing = channelTyping.get(userId);
          if (existing) {
            clearTimeout(existing.timeout);
          }

          const timeout = setTimeout(() => {
            clearUserTyping(userId, channelId);
          }, 4000);

          channelTyping.set(userId, { userName: currentUser.name, timeout });

          broadcastForChannel(channel, {
            type: 'typing:update',
            payload: {
              channelId,
              users: Array.from(channelTyping.entries()).map(([uid, info]) => ({
                userId: uid,
                userName: info.userName,
              })),
            },
          });
          break;
        }

        case 'typing:stop': {
          clearUserTyping(userId, event.payload.channelId);
          break;
        }
      }
    });

    ws.on('close', () => {
      const disconnectedUserId = clientState.userId;
      clients.delete(ws);
      if (disconnectedUserId) {
        clearUserTyping(disconnectedUserId);
        if (store.users[disconnectedUserId]) {
          store.users[disconnectedUserId].lastSeenAt = Date.now();
          schedulePersist(store);
        }
        broadcastAll({
          type: 'presence:update',
          payload: { users: getSerializedUsers() },
        });
      }
    });
  });

  // Heartbeat interval to terminate stale connections
  const heartbeat = setInterval(() => {
    for (const [ws, client] of clients.entries()) {
      if (!client.isAlive) {
        ws.terminate();
        continue;
      }
      client.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Relay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Relay server:', err);
  process.exit(1);
});
