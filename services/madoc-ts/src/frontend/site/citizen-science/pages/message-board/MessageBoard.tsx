import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from '../../components/navbar/Navbar';
import { MessageForm, MessageFormData } from '../../components/messageform/MessageForm';
import { useUser } from '../../../../shared/hooks/use-site';
import { useTranslation } from 'react-i18next';

type Reply = { id: string; author: string; body: string; createdAt: string; };
type Message = {
  id: string;
  title: string;
  taskUrl: string;
  body: string;
  author: string;
  createdAt: string;
  lastActivity: string;
  replies: Reply[];
};

const MB_STORAGE_KEY = 'cs_messages';
const MB_SEEN_KEY = 'cs_seen_cards';
const MB_UNREAD_KEY = 'cs_unread_count';

const loadMessages = (): Message[] => {
  try { return JSON.parse(localStorage.getItem(MB_STORAGE_KEY) || '[]'); }
  catch { return []; }
};

const loadSeenCards = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(MB_SEEN_KEY) || '{}'); }
  catch { return {}; }
};

const persistMessages = (msgs: Message[]) =>
  localStorage.setItem(MB_STORAGE_KEY, JSON.stringify(msgs));

const syncUnread = (msgs: Message[], seen: Record<string, number>) => {
  const count = msgs.filter(m => !(m.id in seen) || m.replies.length > seen[m.id]).length;
  localStorage.setItem(MB_UNREAD_KEY, count.toString());
  window.dispatchEvent(new Event('mb_updated'));
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' });

const btnPrimary = 'bg-[var(--cs-primary)] text-white border-none px-[18px] py-[10px] rounded text-[0.95rem] font-medium cursor-pointer transition-colors duration-200 hover:bg-[var(--cs-dark)]';
const btnGhost = 'bg-transparent border border-gray-300 px-3 py-1.5 rounded text-[0.85rem] text-gray-600 cursor-pointer whitespace-nowrap transition-[border-color,color] duration-200 hover:border-[var(--cs-primary)] hover:text-[var(--cs-primary)]';

const filterBtnClass = (isActive: boolean) =>
  'border rounded-full px-[14px] py-[5px] text-[0.85rem] cursor-pointer transition-[border-color,background-color,color] duration-200 ' +
  (isActive
    ? 'bg-[var(--cs-primary)] border-[var(--cs-primary)] text-white'
    : 'bg-transparent border-gray-300 text-gray-600 hover:border-[var(--cs-primary)] hover:text-[var(--cs-primary)]');

const inputClass = 'py-[9px] px-3 border border-gray-300 rounded text-[0.95rem] font-[inherit] resize-y transition-colors duration-200 focus:outline-none focus:border-[var(--cs-primary)]';

export const MessageBoard: React.FC = () => {
  const { t } = useTranslation('citizen-science');
  const user = useUser();
  const authorName = user?.name || t('forum_meta_author');

  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [seenCards, setSeenCards] = useState<Record<string, number>>(loadSeenCards);
  const [showNewForm, setShowNewForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'mine' | 'unread' | 'unanswered' | null>(null);

  useEffect(() => {
    syncUnread(messages, seenCards);
  }, [messages, seenCards]);

  const isUnread = (msg: Message) =>
    !(msg.id in seenCards) || msg.replies.length > seenCards[msg.id];

  const sortedMessages = useMemo(() =>
    [...messages].sort((a, b) =>
      new Date(b.lastActivity || b.createdAt).getTime() -
      new Date(a.lastActivity || a.createdAt).getTime()
    ), [messages]);

  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return sortedMessages;
    const q = searchQuery.toLowerCase();
    return sortedMessages.filter(m =>
      m.title.toLowerCase().includes(q) ||
      m.body.toLowerCase().includes(q) ||
      m.author.toLowerCase().includes(q)
    );
  }, [sortedMessages, searchQuery]);

  const displayMessages = useMemo(() => {
    if (!activeFilter) return filteredMessages;
    if (activeFilter === 'mine') return filteredMessages.filter((m: Message) => m.author === authorName);
    if (activeFilter === 'unread') return filteredMessages.filter((m: Message) => !(m.id in seenCards) || m.replies.length > seenCards[m.id]);
    if (activeFilter === 'unanswered') return filteredMessages.filter((m: Message) => m.replies.length === 0);
    return filteredMessages;
  }, [filteredMessages, activeFilter, authorName, seenCards]);

  const handleToggleExpand = (msgId: string) => {
    if (expandedId === msgId) {
      setExpandedId(null);
    } else {
      setExpandedId(msgId);
      const msg = messages.find((m: Message) => m.id === msgId);
      if (msg) {
        const updated = { ...seenCards, [msgId]: msg.replies.length };
        setSeenCards(updated);
        localStorage.setItem(MB_SEEN_KEY, JSON.stringify(updated));
      }
    }
  };

  const handleSubmitMessage = (data: MessageFormData) => {
    const now = new Date().toISOString();
    const msg: Message = {
      id: Date.now().toString(),
      author: authorName,
      ...data,
      createdAt: now,
      lastActivity: now,
      replies: [],
    };
    const updated = [msg, ...messages];
    setMessages(updated);
    persistMessages(updated);
    setShowNewForm(false);
  };

  const handleSubmitReply = (e: React.FormEvent, msgId: string) => {
    e.preventDefault();
    const body = replyDrafts[msgId] || '';
    if (!body.trim()) return;
    const now = new Date().toISOString();
    const reply: Reply = { id: Date.now().toString(), author: authorName, body, createdAt: now };
    const updated = messages.map((m: Message) =>
      m.id === msgId ? { ...m, replies: [...m.replies, reply], lastActivity: now } : m
    );
    setMessages(updated);
    persistMessages(updated);
    const newReplyCount = updated.find((m: Message) => m.id === msgId)?.replies.length ?? 0;
    const updatedSeen = { ...seenCards, [msgId]: newReplyCount };
    setSeenCards(updatedSeen);
    localStorage.setItem(MB_SEEN_KEY, JSON.stringify(updatedSeen));
    setReplyDrafts((prev: Record<string, string>) => ({ ...prev, [msgId]: '' }));
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <Navbar />
      <div className="max-w-[800px] mx-auto px-5 pt-10 pb-16">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-[32px] text-[var(--cs-primary)] m-0">{t('forum_title')}</h1>
          <button className={btnPrimary} onClick={() => setShowNewForm(v => !v)}>
            {showNewForm ? t('forum_btn_cancel') : t('forum_btn_new_message')}
          </button>
        </div>

        <input
          className={`${inputClass} w-full mb-5 box-border`}
          type="search"
          placeholder={t('forum_search_placeholder')}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />

        <div className="flex gap-2 mb-5 flex-wrap">
          {(['mine', 'unread', 'unanswered'] as const).map(f => (
            <button
              key={f}
              className={filterBtnClass(activeFilter === f)}
              onClick={() => setActiveFilter((cur: typeof activeFilter) => cur === f ? null : f)}
            >
              {f === 'mine' ? t('forum_filter_mine') : f === 'unread' ? t('forum_filter_unread') : t('forum_filter_unanswered')}
            </button>
          ))}
        </div>

        {showNewForm && (
          <MessageForm
            onSubmit={handleSubmitMessage}
            onCancel={() => setShowNewForm(false)}
          />
        )}

        {displayMessages.length === 0 && !showNewForm && (
          <p className="text-gray-500 text-[0.95rem] text-center py-10">
            {activeFilter || searchQuery.trim()
              ? t('forum_empty_search_or_filter')
              : t('forum_empty_start')}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {displayMessages.map((msg: Message) => {
            const unread = isUnread(msg);
            return (
              <div key={msg.id} className="border border-gray-200 rounded-lg px-4 py-3 bg-white">
                <div className="flex justify-between items-center gap-3 mb-1">
                  <div>
                    <h3 className={`m-0 mb-[2px] text-[0.95rem] text-[var(--cs-primary)] flex items-center gap-[6px] ${unread ? 'font-bold' : 'font-medium'}`}>
                      {unread && <span className="inline-block w-2 h-2 rounded-full bg-green-500 flex-shrink-0" aria-label="nieuw" />}
                      {msg.title}
                    </h3>
                    <span className="text-xs text-gray-400">{msg.author} · {formatDate(msg.createdAt)}</span>
                  </div>
                  <button className={btnGhost} onClick={() => handleToggleExpand(msg.id)}>
                    {msg.replies.length > 0
                      ? msg.replies.length === 1
                        ? `${msg.replies.length} ${t('forum_btn_replies_one')}`
                        : `${msg.replies.length} ${t('forum_btn_replies_many')}`
                      : t('forum_btn_reply')}
                    {expandedId === msg.id ? ' ▲' : ' ▼'}
                  </button>
                </div>

                <p className="text-[0.9rem] text-[#555] leading-[1.4] my-1 mb-[6px] line-clamp-2">{msg.body}</p>

                {msg.taskUrl && (
                  <a href={msg.taskUrl} className="inline-block text-[0.85rem] text-[var(--cs-primary)] no-underline mb-1 hover:underline" target="_blank" rel="noopener noreferrer">
                    {t('forum_view_task')}
                  </a>
                )}

                {expandedId === msg.id && (
                  <div className="mt-3 border-t border-gray-100 pt-3 flex flex-col gap-2">
                    {msg.replies.length > 0 && (
                      <div className="flex flex-col gap-[6px]">
                        {msg.replies.map(reply => (
                          <div key={reply.id} className="bg-gray-50 border-l-[3px] border-[var(--cs-primary)] rounded-r-[6px] py-2 px-3 ml-2">
                            <span className="text-xs text-gray-400">{reply.author} · {formatDate(reply.createdAt)}</span>
                            <p className="m-0 mt-1 text-[0.9rem] text-gray-800 leading-[1.5]">{reply.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form className="flex flex-col gap-[14px] mt-1" onSubmit={e => handleSubmitReply(e, msg.id)}>
                      <textarea
                        className={inputClass}
                        value={replyDrafts[msg.id] || ''}
                        onChange={e => setReplyDrafts(prev => ({ ...prev, [msg.id]: e.target.value }))}
                        placeholder={t('forum_form_placeholder_reply')}
                        rows={2}
                        required
                      />
                      <button type="submit" className={btnPrimary}>{t('forum_form_submit_reply')}</button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
