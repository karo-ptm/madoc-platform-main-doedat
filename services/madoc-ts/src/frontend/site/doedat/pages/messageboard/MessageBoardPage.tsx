import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from '../../components/navbar/Navbar';
import { NewMessageForm, NewMessageData } from '../../components/messageform/NewMessageForm';
import { useUser } from '../../../../shared/hooks/use-site';
import { useTranslation } from 'react-i18next';
import '../../components/messageform/messageform.css';
import './messageboard.css';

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

const MB_STORAGE_KEY = 'doedat_messages';
const MB_SEEN_KEY = 'mb_seen_cards';
const MB_UNREAD_KEY = 'mb_unread_count';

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

export const MessageBoardPage: React.FC = () => {
  const { t } = useTranslation();
  const user = useUser();
  const authorName = user?.name || t('doedat.forum_meta_author');

   const doedat = t('doedat', { returnObjects: true }) as any || {};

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

  const handleSubmitMessage = (data: NewMessageData) => {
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
    <div className="mb-page-wrapper">
      <Navbar />
      <div className="mb-page">
        <div className="mb-header">
          <h1>{doedat.forum_title}</h1>
          <button className="mb-btn-primary" onClick={() => setShowNewForm(v => !v)}>
            {showNewForm ? doedat.forum_btn_cancel : doedat.forum_btn_new_message}
          </button>
        </div>

        <input
          className="mb-search"
          type="search"
          placeholder={doedat.forum_search_placeholder}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />

        <div className="mb-filters">
          {(['mine', 'unread', 'unanswered'] as const).map(f => (
            <button
              key={f}
              className={`mb-filter-btn${activeFilter === f ? ' active' : ''}`}
              onClick={() => setActiveFilter((cur: typeof activeFilter) => cur === f ? null : f)}
            >
              {f === 'mine' ? doedat.forum_filter_mine : f === 'unread' ? doedat.forum_filter_unread : doedat.forum_filter_unanswered}
            </button>
          ))}
        </div>

        {showNewForm && (
          <NewMessageForm
            onSubmit={handleSubmitMessage}
            onCancel={() => setShowNewForm(false)}
          />
        )}

        {displayMessages.length === 0 && !showNewForm && (
          <p className="mb-empty">
            {activeFilter || searchQuery.trim()
              ? doedat.forum_empty_search_or_filter
              : doedat.forum_empty_start}
          </p>
        )}

        <div className="mb-list">
          {displayMessages.map((msg: Message) => {
            const unread = isUnread(msg);
            return (
              <div key={msg.id} className={`mb-card${unread ? ' mb-card--unread' : ''}`}>
                <div className="mb-card-header">
                  <div className="mb-card-title-block">
                    <h3>
                      {unread && <span className="mb-unread-dot" aria-label="nieuw" />}
                      {msg.title}
                    </h3>
                    <span className="mb-meta">{msg.author} · {formatDate(msg.createdAt)}</span>
                  </div>
                  <button
                    className="mb-btn-ghost"
                    onClick={() => handleToggleExpand(msg.id)}
                  >
                    {msg.replies.length > 0
                      ? msg.replies.length === 1 
                       ? `${msg.replies.length} ${doedat.forum_btn_replies_one}`
                       : `${msg.replies.length} ${doedat.forum_btn_replies_many}`
                      : doedat.forum_btn_reply}
                    {expandedId === msg.id ? ' ▲' : ' ▼'}
                  </button>
                </div>

                <p className="mb-body">{msg.body}</p>

                {msg.taskUrl && (
                  <a href={msg.taskUrl} className="mb-task-link" target="_blank" rel="noopener noreferrer">
                    {doedat.forum_view_task}
                  </a>
                )}

                {expandedId === msg.id && (
                  <div className="mb-replies">
                    {msg.replies.length > 0 && (
                      <div className="mb-replies-list">
                        {msg.replies.map(reply => (
                          <div key={reply.id} className="mb-reply">
                            <span className="mb-meta">{reply.author} · {formatDate(reply.createdAt)}</span>
                            <p>{reply.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form className="mb-form mb-reply-form" onSubmit={e => handleSubmitReply(e, msg.id)}>
                      <textarea
                        value={replyDrafts[msg.id] || ''}
                        onChange={e => setReplyDrafts(prev => ({ ...prev, [msg.id]: e.target.value }))}
                        placeholder={doedat.forum_form_placeholder_reply}
                        rows={2}
                        required
                      />
                      <button type="submit" className="mb-btn-primary">{doedat.forum_form_submit_reply}</button>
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