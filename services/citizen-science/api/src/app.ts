import { Hono } from 'hono';

import {
  CitizenScienceRepository,
  SITE_PAGE_CONTENT_KEYS,
  SITE_PAGE_KEYS,
  SITE_PAGE_LANGS,
  SitePageContentKey,
  SitePageKey,
  SitePageLang,
} from './db.js';
import { requestMadocUserIdentity, resolveSiteId } from './jwt.js';
import { mailer } from './mailer.js';
import { isRateLimited } from './rate-limit.js';

type CreateTopicBody = { title?: unknown; taskUrl?: unknown; body?: unknown };
type CreateReplyBody = { body?: unknown };
type SetPageActiveBody = { isActive?: unknown };
type SetPageContentBody = { lang?: unknown; contentMd?: unknown };
type SetContactEmailBody = { email?: unknown };
type ContactSubmissionBody = { name?: unknown; email?: unknown; message?: unknown; website?: unknown };
type SetPagesOrderBody = { order?: unknown };

function isSitePageKeyPermutation(value: unknown): value is SitePageKey[] {
  if (!Array.isArray(value) || value.length !== SITE_PAGE_KEYS.length) {
    return false;
  }
  const seen = new Set(value);
  return seen.size === SITE_PAGE_KEYS.length && SITE_PAGE_KEYS.every(key => seen.has(key));
}

const CONTACT_RATE_LIMIT = { maxAttempts: 5, windowMs: 10 * 60 * 1000 };

function getClientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  const forwardedFor = c.req.header('x-forwarded-for');
  return c.req.header('x-real-ip') ?? forwardedFor?.split(',')[0]?.trim() ?? 'unknown';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isEmailLike(value: unknown): value is string {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isSitePageKey(value: unknown): value is SitePageKey {
  return typeof value === 'string' && (SITE_PAGE_KEYS as readonly string[]).includes(value);
}

function isSitePageContentKey(value: unknown): value is SitePageContentKey {
  return typeof value === 'string' && (SITE_PAGE_CONTENT_KEYS as readonly string[]).includes(value);
}

function isSitePageLang(value: unknown): value is SitePageLang {
  return typeof value === 'string' && (SITE_PAGE_LANGS as readonly string[]).includes(value);
}

export function createCitizenScienceApp(repository: CitizenScienceRepository): Hono {
  const app = new Hono();

  app.get('/api/citizen-science/health', c => c.text('ok'));

  app.get('/api/citizen-science/forum/topics', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    const topics = await repository.listTopics(identity.siteId, identity.userId);
    return c.json({ topics });
  });

  app.post('/api/citizen-science/forum/topics/visit', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    await repository.markAllEmptyTopicsSeen(identity.siteId, identity.userId);
    return c.body(null, 204);
  });

  app.post('/api/citizen-science/forum/topics', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    const payload = (await c.req.json().catch(() => null)) as CreateTopicBody | null;
    if (!payload || !isNonEmptyString(payload.title) || !isNonEmptyString(payload.body)) {
      return c.text('title and body are required', 400);
    }

    const taskUrl = isNonEmptyString(payload.taskUrl) ? payload.taskUrl : null;

    const topic = await repository.createTopic({
      siteId: identity.siteId,
      authorUserId: identity.userId,
      authorName: identity.name,
      title: payload.title,
      taskUrl,
      body: payload.body,
    });

    await repository.markTopicSeen(identity.userId, topic.id, 0);

    return c.json(topic, 201);
  });

  app.get('/api/citizen-science/forum/topics/:id', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    const topicId = Number(c.req.param('id'));
    if (!Number.isInteger(topicId)) {
      return c.notFound();
    }

    const topic = await repository.getTopic(identity.siteId, topicId);
    if (!topic) {
      return c.notFound();
    }

    const replies = await repository.listReplies(identity.siteId, topicId);
    await repository.markTopicSeen(identity.userId, topicId, replies.length);
    return c.json({ ...topic, replies });
  });

  app.delete('/api/citizen-science/forum/topics/:id', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    if (!identity.scope.includes('site.admin')) {
      return c.text('Forbidden', 403);
    }

    const topicId = Number(c.req.param('id'));
    if (!Number.isInteger(topicId)) {
      return c.notFound();
    }

    const deleted = await repository.deleteTopic(identity.siteId, topicId);
    if (!deleted) {
      return c.notFound();
    }

    return c.body(null, 204);
  });

  app.post('/api/citizen-science/forum/topics/:id/replies', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    const topicId = Number(c.req.param('id'));
    if (!Number.isInteger(topicId)) {
      return c.notFound();
    }

    const payload = (await c.req.json().catch(() => null)) as CreateReplyBody | null;
    if (!payload || !isNonEmptyString(payload.body)) {
      return c.text('body is required', 400);
    }

    const reply = await repository.createReply({
      siteId: identity.siteId,
      topicId,
      authorUserId: identity.userId,
      authorName: identity.name,
      body: payload.body,
    });

    if (!reply) {
      return c.notFound();
    }

    const replies = await repository.listReplies(identity.siteId, topicId);
    await repository.markTopicSeen(identity.userId, topicId, replies.length);

    return c.json(reply, 201);
  });

  app.get('/api/citizen-science/site-pages', async c => {
    const siteId = await resolveSiteId(c);
    if (siteId === null) {
      return c.text('Could not resolve site', 400);
    }

    const pages = await repository.getSitePages(siteId);
    return c.json({ pages });
  });

  app.put('/api/citizen-science/site-pages/order', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    if (!identity.scope.includes('site.admin')) {
      return c.text('Forbidden', 403);
    }

    const payload = (await c.req.json().catch(() => null)) as SetPagesOrderBody | null;
    if (!payload || !isSitePageKeyPermutation(payload.order)) {
      return c.text('order must contain every page key exactly once', 400);
    }

    await repository.setPagesOrder(identity.siteId, payload.order);
    return c.body(null, 204);
  });

  app.put('/api/citizen-science/site-pages/:key', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    if (!identity.scope.includes('site.admin')) {
      return c.text('Forbidden', 403);
    }

    const pageKey = c.req.param('key');
    if (!isSitePageKey(pageKey)) {
      return c.notFound();
    }

    const payload = (await c.req.json().catch(() => null)) as SetPageActiveBody | null;
    if (!payload || typeof payload.isActive !== 'boolean') {
      return c.text('isActive must be a boolean', 400);
    }

    await repository.setPageActive(identity.siteId, pageKey, payload.isActive);
    return c.body(null, 204);
  });

  app.put('/api/citizen-science/site-pages/:key/content', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    if (!identity.scope.includes('site.admin')) {
      return c.text('Forbidden', 403);
    }

    const pageKey = c.req.param('key');
    if (!isSitePageContentKey(pageKey)) {
      return c.notFound();
    }

    const payload = (await c.req.json().catch(() => null)) as SetPageContentBody | null;
    if (!payload || !isSitePageLang(payload.lang) || typeof payload.contentMd !== 'string') {
      return c.text('lang and contentMd are required', 400);
    }

    await repository.upsertPageContent(identity.siteId, pageKey, payload.lang, payload.contentMd);
    return c.body(null, 204);
  });

  app.put('/api/citizen-science/site-pages/contact/email', async c => {
    const identity = requestMadocUserIdentity(c);
    if (!identity) {
      return c.text('Unauthorized', 401);
    }

    if (!identity.scope.includes('site.admin')) {
      return c.text('Forbidden', 403);
    }

    const payload = (await c.req.json().catch(() => null)) as SetContactEmailBody | null;
    if (!payload || !isEmailLike(payload.email)) {
      return c.text('A valid email is required', 400);
    }

    await repository.setContactEmail(identity.siteId, payload.email);
    return c.body(null, 204);
  });

  app.post('/api/citizen-science/contact', async c => {
    const siteId = await resolveSiteId(c);
    if (siteId === null) {
      return c.text('Could not resolve site', 400);
    }

    const payload = (await c.req.json().catch(() => null)) as ContactSubmissionBody | null;
    if (!payload || !isNonEmptyString(payload.name) || !isEmailLike(payload.email) || !isNonEmptyString(payload.message)) {
      return c.text('name, a valid email and message are required', 400);
    }

    // Honeypot: a hidden field real visitors never fill in. If a bot fills it, pretend
    // success without sending anything — no hint that this is what's happening.
    if (isNonEmptyString(payload.website)) {
      return c.body(null, 204);
    }

    if (isRateLimited(`contact:${siteId}:${getClientIp(c)}`, CONTACT_RATE_LIMIT.maxAttempts, CONTACT_RATE_LIMIT.windowMs)) {
      return c.text('Too many requests, please try again later', 429);
    }

    const contactEmail = await repository.getContactEmail(siteId);
    if (!contactEmail) {
      return c.text('Contact form is not configured for this site', 503);
    }

    try {
      await mailer.sendMail(contactEmail, {
        subject: `[Contact] ${payload.name}`,
        text: `From: ${payload.name} <${payload.email}>\n\n${payload.message}`,
      });
    } catch {
      return c.text('Could not send the message, please try again later', 502);
    }

    return c.body(null, 204);
  });

  return app;
}
