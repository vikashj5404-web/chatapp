import type { Channel, ChatMessage, PersistedStore, UserProfile } from '../types/chat';
import type { LocalUserProfile } from './chatUtils';

const STATIC_STORE_KEY = 'relay_static_store_v1';

export function createStaticSeedStore(currentUser: LocalUserProfile): PersistedStore {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const minute = 60 * 1000;

  const maya: UserProfile = {
    id: 'member-maya',
    name: 'Maya Lin',
    role: 'Product Design',
    avatarUrl: './src/assets/images/avatar_studio_maya_1797170930661.jpg',
    avatarColor: '#2563EB',
    statusText: 'Reviewing typography specs',
    lastSeenAt: now - 18 * minute,
    online: false,
  };

  const david: UserProfile = {
    id: 'member-david',
    name: 'David Okafor',
    role: 'Staff Architect',
    avatarUrl: './src/assets/images/avatar_studio_david_1797170931974.jpg',
    avatarColor: '#0F766E',
    statusText: 'Working on sync reliability',
    lastSeenAt: now - 34 * minute,
    online: false,
  };

  const elena: UserProfile = {
    id: 'member-elena',
    name: 'Elena Rostova',
    role: 'Engineering Lead',
    avatarUrl: './src/assets/images/avatar_studio_elena_1797170931892.jpg',
    avatarColor: '#4F46E5',
    statusText: 'Planning Q4 roadmap',
    lastSeenAt: now - 42 * minute,
    online: false,
  };

  const arjun: UserProfile = {
    id: 'member-arjun',
    name: 'Arjun Patel',
    role: 'Systems Engineer',
    avatarUrl: './src/assets/images/avatar_studio_arjun_1797170935066.jpg',
    avatarColor: '#B45309',
    statusText: 'Benchmarking WebSocket fan-out',
    lastSeenAt: now - 55 * minute,
    online: false,
  };

  const me: UserProfile = {
    ...currentUser,
    lastSeenAt: now,
    online: true,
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
        'Welcome to Relay. Send messages, create channels, pin notes, react, or open a second tab to see live cross-tab sync.',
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
        'Quick tip: format inline code with `backticks`, attach images from your device, or click any teammate in the sidebar to open a direct message.',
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
        'Relay runs with a live WebSocket server when hosted on Node and automatically persists locally with cross-tab sync on static hosts like GitHub Pages.',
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
      [me.id]: me,
      [maya.id]: maya,
      [david.id]: david,
      [elena.id]: elena,
      [arjun.id]: arjun,
    },
  };
}

export function loadStaticStore(currentUser: LocalUserProfile): PersistedStore {
  try {
    const raw = localStorage.getItem(STATIC_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedStore;
      if (parsed && Array.isArray(parsed.channels) && Array.isArray(parsed.messages) && parsed.users) {
        parsed.users[currentUser.id] = {
          ...currentUser,
          lastSeenAt: Date.now(),
          online: true,
        };
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  const seed = createStaticSeedStore(currentUser);
  saveStaticStore(seed);
  return seed;
}

export function saveStaticStore(store: PersistedStore): void {
  try {
    localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}
