export interface UserProfile {
  id: string;
  name: string;
  role: string;
  avatarUrl?: string;
  avatarColor: string;
  statusText?: string;
  lastSeenAt: number;
  online?: boolean;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  type: 'channel' | 'dm';
  memberIds?: string[];
  createdBy: string;
  createdAt: number;
}

export interface MessageAttachment {
  type: 'image';
  name: string;
  dataUrl: string;
  size: number;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  senderAvatarColor: string;
  content: string;
  replyToId?: string;
  attachment?: MessageAttachment;
  reactions: MessageReaction[];
  pinned: boolean;
  createdAt: number;
  editedAt?: number;
  pending?: boolean;
}

export interface TypingUser {
  userId: string;
  userName: string;
}

export type TypingMap = Record<string, TypingUser[]>;

export interface PersistedStore {
  channels: Channel[];
  messages: ChatMessage[];
  users: Record<string, UserProfile>;
}

export type ClientEvent =
  | {
      type: 'user:join';
      payload: {
        user: Omit<UserProfile, 'online' | 'lastSeenAt'>;
      };
    }
  | {
      type: 'user:profile';
      payload: {
        name: string;
        role: string;
        avatarUrl?: string;
        avatarColor: string;
        statusText?: string;
      };
    }
  | {
      type: 'channel:create';
      payload: {
        name: string;
        description: string;
        type: 'channel' | 'dm';
        targetUserId?: string;
      };
    }
  | {
      type: 'message:send';
      payload: {
        id: string;
        channelId: string;
        content: string;
        replyToId?: string;
        attachment?: MessageAttachment;
      };
    }
  | {
      type: 'message:edit';
      payload: {
        messageId: string;
        content: string;
      };
    }
  | {
      type: 'message:delete';
      payload: {
        messageId: string;
      };
    }
  | {
      type: 'message:react';
      payload: {
        messageId: string;
        emoji: string;
      };
    }
  | {
      type: 'message:pin';
      payload: {
        messageId: string;
      };
    }
  | {
      type: 'typing:start';
      payload: {
        channelId: string;
      };
    }
  | {
      type: 'typing:stop';
      payload: {
        channelId: string;
      };
    };

export type ServerEvent =
  | {
      type: 'state:init';
      payload: {
        channels: Channel[];
        messages: ChatMessage[];
        users: UserProfile[];
        typing: TypingMap;
      };
    }
  | {
      type: 'channel:created';
      payload: {
        channel: Channel;
      };
    }
  | {
      type: 'message:created';
      payload: {
        message: ChatMessage;
      };
    }
  | {
      type: 'message:updated';
      payload: {
        message: ChatMessage;
      };
    }
  | {
      type: 'message:deleted';
      payload: {
        messageId: string;
        channelId: string;
      };
    }
  | {
      type: 'presence:update';
      payload: {
        users: UserProfile[];
      };
    }
  | {
      type: 'typing:update';
      payload: {
        channelId: string;
        users: TypingUser[];
      };
    }
  | {
      type: 'error';
      payload: {
        message: string;
      };
    };
