import cookies from 'browser-cookies';

function getSiteSlug(): string | undefined {
  const match = window.location.pathname.match(/s\/([^/]*)/);
  return match ? match[1] : undefined;
}

function getJwt(): string | undefined {
  const slug = getSiteSlug();
  return slug ? cookies.get(`madoc/${slug}`) || undefined : undefined;
}

async function csFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const jwt = getJwt();

  const response = await fetch(`/api/citizen-science${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Citizen science API request failed: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export type ForumTopic = {
  id: string;
  site_id: number;
  author_user_id: number;
  author_name: string;
  title: string;
  task_url: string | null;
  body: string;
  created_at: string;
  last_activity: string;
};

export type ForumTopicWithReplyCount = ForumTopic & { reply_count: number };

export type ForumReply = {
  id: string;
  topic_id: string;
  site_id: number;
  author_user_id: number;
  author_name: string;
  body: string;
  created_at: string;
};

export type ForumTopicWithReplies = ForumTopic & { replies: ForumReply[] };

export const forumApi = {
  listTopics: () => csFetch<{ topics: ForumTopicWithReplyCount[] }>('/forum/topics'),

  createTopic: (data: { title: string; taskUrl: string; body: string }) =>
    csFetch<ForumTopic>('/forum/topics', { method: 'POST', body: JSON.stringify(data) }),

  getTopic: (topicId: string) => csFetch<ForumTopicWithReplies>(`/forum/topics/${topicId}`),

  createReply: (topicId: string, body: string) =>
    csFetch<ForumReply>(`/forum/topics/${topicId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};
