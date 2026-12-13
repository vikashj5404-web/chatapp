import React, { useState } from 'react';
import {
  Check,
  CornerUpLeft,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { formatTime, QUICK_EMOJIS, renderFormattedText } from '../lib/chatUtils';
import { Avatar } from './Avatar';

interface MessageItemProps {
  message: ChatMessage;
  replyTarget?: ChatMessage;
  grouped: boolean;
  isOwn: boolean;
  currentUserId: string;
  highlighted: boolean;
  onReply: (message: ChatMessage) => void;
  onEdit: (messageId: string, nextContent: string) => void;
  onDelete: (messageId: string) => void;
  onReact: (messageId: string, emoji: string) => void;
  onTogglePin: (messageId: string) => void;
  onJumpToMessage: (messageId: string) => void;
  onPreviewImage: (src: string, alt: string) => void;
}

export function MessageItem({
  message,
  replyTarget,
  grouped,
  isOwn,
  currentUserId,
  highlighted,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onTogglePin,
  onJumpToMessage,
  onPreviewImage,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleSaveEdit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (cleaned !== message.content) {
      onEdit(message.id, cleaned);
    }
    setEditing(false);
  };

  return (
    <article
      id={`msg-${message.id}`}
      onMouseLeave={() => {
        setShowEmojiMenu(false);
        setConfirmingDelete(false);
      }}
      className={`group relative flex gap-3.5 px-5 transition-colors duration-150 ${
        grouped ? 'py-1' : 'pt-3.5 pb-1.5'
      } ${
        highlighted
          ? 'bg-blue-50/80 dark:bg-blue-950/35'
          : 'hover:bg-slate-50/85 dark:hover:bg-slate-900/50'
      }`}
    >
      {/* Left gutter: Avatar or subtle timestamp on hover when grouped */}
      <div className="w-9 shrink-0 pt-0.5">
        {!grouped ? (
          <Avatar
            name={message.senderName}
            avatarUrl={message.senderAvatarUrl}
            avatarColor={message.senderAvatarColor}
            size="md"
          />
        ) : (
          <span className="block pt-0.5 text-right font-mono text-[11px] tabular-nums text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
            {formatTime(message.createdAt).replace(/\s?[AP]M$/, '')}
          </span>
        )}
      </div>

      {/* Main message column */}
      <div className="min-w-0 flex-1">
        {!grouped && (
          <div className="mb-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold text-slate-950 dark:text-white">
              {message.senderName}
            </span>
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500"
            >
              {formatTime(message.createdAt)}
            </time>
            {message.editedAt && (
              <span className="text-xs text-slate-400 dark:text-slate-500">· Edited</span>
            )}
            {message.pinned && (
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                · Pinned
              </span>
            )}
            {message.pending && (
              <span className="text-xs text-slate-400 dark:text-slate-500">· Sending</span>
            )}
          </div>
        )}

        {/* Quoted reply snippet (subtle hairline surface, no thick left accent border) */}
        {replyTarget && (
          <button
            type="button"
            onClick={() => onJumpToMessage(replyTarget.id)}
            className="mb-1.5 flex max-w-xl items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:border-slate-700"
          >
            <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="font-medium text-slate-700 whitespace-nowrap shrink-0 dark:text-slate-200">
              {replyTarget.senderName}
            </span>
            <span className="truncate">
              {replyTarget.content || (replyTarget.attachment ? `Image: ${replyTarget.attachment.name}` : '')}
            </span>
          </button>
        )}

        {/* Message body or inline edit input */}
        {editing ? (
          <form onSubmit={handleSaveEdit} className="mt-1 max-w-2xl space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSaveEdit();
                } else if (e.key === 'Escape') {
                  setEditing(false);
                  setDraft(message.content);
                }
              }}
              rows={2}
              autoFocus
              className="w-full resize-none rounded-lg border border-blue-600 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.content);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <span className="text-xs text-slate-400">Esc to cancel · Enter to save</span>
            </div>
          </form>
        ) : (
          message.content && (
            <div className="max-w-3xl whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
              {renderFormattedText(message.content)}
              {grouped && message.editedAt && (
                <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">· Edited</span>
              )}
              {grouped && message.pinned && (
                <span className="ml-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                  · Pinned
                </span>
              )}
            </div>
          )
        )}

        {/* Image attachment */}
        {message.attachment && message.attachment.type === 'image' && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => onPreviewImage(message.attachment!.dataUrl, message.attachment!.name)}
              className="group/img block overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <img
                src={message.attachment.dataUrl}
                alt={message.attachment.name}
                referrerPolicy="no-referrer"
                className="max-h-72 max-w-sm object-cover transition-transform duration-200 group-hover/img:scale-[1.01]"
              />
            </button>
          </div>
        )}

        {/* Interactive reactions */}
        {message.reactions.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {message.reactions.map((reaction) => {
              const reactedByMe = reaction.userIds.includes(currentUserId);
              return (
                <button
                  key={reaction.emoji}
                  type="button"
                  onClick={() => onReact(message.id, reaction.emoji)}
                  aria-pressed={reactedByMe}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                    reactedByMe
                      ? 'border-blue-600/40 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span>{reaction.emoji}</span>
                  <span className="font-mono text-[11px] font-medium tabular-nums">
                    {reaction.userIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hover action toolbar */}
      {!editing && !message.pending && (
        <div
          className={`absolute right-4 -top-3 z-10 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm transition-opacity duration-150 dark:border-slate-700 dark:bg-[#111827] ${
            showEmojiMenu || confirmingDelete
              ? 'opacity-100'
              : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100'
          }`}
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiMenu((prev) => !prev)}
              title="Add reaction"
              aria-label="Add reaction"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <SmilePlus className="h-3.5 w-3.5" />
            </button>

            {showEmojiMenu && (
              <div className="absolute right-0 top-9 z-20 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(message.id, emoji);
                      setShowEmojiMenu(false);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-sm transition-transform hover:scale-110 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onReply(message)}
            title="Reply"
            aria-label="Reply to message"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CornerUpLeft className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onTogglePin(message.id)}
            title={message.pinned ? 'Unpin message' : 'Pin message'}
            aria-label={message.pinned ? 'Unpin message' : 'Pin message'}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
              message.pinned
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>

          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
                title="Edit message"
                aria-label="Edit message"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              {confirmingDelete ? (
                <div className="flex items-center gap-1 pl-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(message.id);
                      setConfirmingDelete(false);
                    }}
                    className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="rounded-md px-1.5 py-1 text-[11px] text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  title="Delete message"
                  aria-label="Delete message"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}
