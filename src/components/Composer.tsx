import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code,
  CornerUpLeft,
  ImagePlus,
  Italic,
  SendHorizontal,
  Smile,
  X,
} from 'lucide-react';
import type { ChatMessage, MessageAttachment, TypingUser } from '../types/chat';
import {
  compressImageAttachment,
  formatFileSize,
  PICKER_EMOJIS,
} from '../lib/chatUtils';

interface ComposerProps {
  channelId: string;
  placeholder: string;
  replyingTo: ChatMessage | null;
  typingUsers: TypingUser[];
  onCancelReply: () => void;
  onSend: (content: string, options?: { replyToId?: string; attachment?: MessageAttachment }) => void;
  onTypingChange: (isTyping: boolean) => void;
  onUploadError: (message: string) => void;
}

export function Composer({
  channelId,
  placeholder,
  replyingTo,
  typingUsers,
  onCancelReply,
  onSend,
  onTypingChange,
  onUploadError,
}: ComposerProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const value = drafts[channelId] ?? '';

  const setValue = (next: string) => {
    setDrafts((prev) => ({ ...prev, [channelId]: next }));
  };

  // Focus composer when switching channels or starting a reply
  useEffect(() => {
    textareaRef.current?.focus();
  }, [channelId, replyingTo]);

  // Auto-resize textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed && !attachment) return;

    onSend(trimmed, {
      replyToId: replyingTo?.id,
      attachment: attachment ?? undefined,
    });

    setValue('');
    setAttachment(null);
    setShowEmojiPicker(false);
    onCancelReply();
    onTypingChange(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else if (e.key === 'Escape' && replyingTo) {
      onCancelReply();
    }
  };

  const wrapSelection = (before: string, after: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end);
    const next = `${value.slice(0, start)}${before}${selected || 'text'}${after}${value.slice(end)}`;
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + (selected ? selected.length : 4);
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setValue(`${value}${emoji}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = `${value.slice(0, start)}${emoji}${value.slice(end)}`;
    setValue(next);
    setShowEmojiPicker(false);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await compressImageAttachment(file);
      setAttachment(processed);
    } catch (err) {
      onUploadError(err instanceof Error ? err.message : 'Could not attach image.');
    }
  };

  const canSend = value.trim().length > 0 || attachment !== null;

  const typingText = (() => {
    if (typingUsers.length === 0) return null;
    if (typingUsers.length === 1) return `${typingUsers[0].userName} is typing...`;
    if (typingUsers.length === 2) {
      return `${typingUsers[0].userName} and ${typingUsers[1].userName} are typing...`;
    }
    return `${typingUsers[0].userName} and ${typingUsers.length - 1} others are typing...`;
  })();

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-4 pt-2 pb-4 dark:border-slate-800 dark:bg-[#0B0F17]">
      {/* Live typing indicator row */}
      <div className="mb-1.5 flex h-4 items-center px-1">
        {typingText && (
          <p className="text-xs text-slate-500 dark:text-slate-400">{typingText}</p>
        )}
      </div>

      {/* Main composer box */}
      <div className="relative rounded-xl border border-slate-200 bg-white transition-colors focus-within:border-blue-600/70 focus-within:ring-2 focus-within:ring-blue-600/15 dark:border-slate-800 dark:bg-[#111827] dark:focus-within:border-blue-500/70">
        {/* Reply banner */}
        {replyingTo && (
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2 text-xs dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2 text-slate-600 dark:text-slate-300">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span className="font-medium text-slate-800 whitespace-nowrap shrink-0 dark:text-slate-100">
                Replying to {replyingTo.senderName}
              </span>
              <span className="truncate text-slate-500 dark:text-slate-400">
                {replyingTo.content || (replyingTo.attachment ? replyingTo.attachment.name : '')}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Pending image attachment preview */}
        {attachment && (
          <div className="flex items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <img
              src={attachment.dataUrl}
              alt={attachment.name}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                {attachment.name}
              </p>
              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                {formatFileSize(attachment.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => {
            const next = e.target.value;
            setValue(next);
            onTypingChange(next.trim().length > 0);
          }}
          onBlur={() => onTypingChange(false)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          className="block max-h-40 w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        {/* Toolbar + Primary Send button */}
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="relative flex items-center gap-0.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image"
              aria-label="Attach image"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowEmojiPicker((prev) => !prev)}
              title="Insert emoji"
              aria-label="Insert emoji"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Smile className="h-4 w-4" />
            </button>

            <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />

            <button
              type="button"
              onClick={() => wrapSelection('**', '**')}
              title="Bold"
              aria-label="Bold"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('*', '*')}
              title="Italic"
              aria-label="Italic"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('`', '`')}
              title="Inline code"
              aria-label="Inline code"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Code className="h-3.5 w-3.5" />
            </button>

            {showEmojiPicker && (
              <div className="absolute bottom-10 left-0 z-30 grid w-64 grid-cols-8 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                {PICKER_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insertEmoji(emoji)}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-base transition-transform hover:scale-110 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-400 sm:inline dark:text-slate-500">
              Enter to send
            </span>
            <button
              type="button"
              onClick={handleSend}
              disabled={!canSend}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              <span>Send</span>
              <SendHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
