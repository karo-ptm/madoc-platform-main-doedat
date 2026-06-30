import { Pool, PoolClient } from 'pg';

import { appConfig } from './config.js';

export type ForumTopic = {
  id: number;
  site_id: number;
  author_user_id: number;
  author_name: string;
  title: string;
  task_url: string | null;
  body: string;
  created_at: Date;
  last_activity: Date;
};

export type ForumTopicWithReplyCount = ForumTopic & { reply_count: number; last_seen_reply_count: number | null };

export type ForumReply = {
  id: number;
  topic_id: number;
  site_id: number;
  author_user_id: number;
  author_name: string;
  body: string;
  created_at: Date;
};

// Order here is the default display order (navbar + page management) for sites that
// haven't customized it yet — see `sort_order` on the `site_pages` table.
export const SITE_PAGE_KEYS = ['institutions', 'forum', 'about', 'help', 'contact'] as const;
export type SitePageKey = (typeof SITE_PAGE_KEYS)[number];

export const SITE_PAGE_CONTENT_KEYS = ['about', 'help', 'contact'] as const;
export type SitePageContentKey = (typeof SITE_PAGE_CONTENT_KEYS)[number];

export const SITE_PAGE_LANGS = ['nl', 'en', 'fr', 'de'] as const;
export type SitePageLang = (typeof SITE_PAGE_LANGS)[number];

export type SitePage = {
  site_id: number;
  page_key: SitePageKey;
  is_active: boolean;
  content: Partial<Record<SitePageLang, string>>;
  contact_email: string | null;
  show_contact_form: boolean;
  sort_order: number;
  //editable: boolean;
  updated_at: Date;
};

export const ANNOUNCEMENT_TARGET_TYPES = ['homepage', 'projects', 'project'] as const;
export type AnnouncementTargetType = (typeof ANNOUNCEMENT_TARGET_TYPES)[number];

export type Announcement = {
  id: string;
  site_id: number;
  title: string;
  description: string;
  target_type: AnnouncementTargetType;
  target_project_slug: string | null;
  is_active: boolean;
  start_date: Date | null;
  end_date: Date | null;
  created_at: Date;
};

export type Institution = {
  id: number;
  site_id: number;
  slug: string;
  name: Partial<Record<SitePageLang, string>>;
  description: Partial<Record<SitePageLang, string>>;
  email: string | null;
  phone: string | null;
  website: string | null;
  logo: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
};

export type InstitutionInput = {
  name: Partial<Record<SitePageLang, string>>;
  description: Partial<Record<SitePageLang, string>>;
  email: string | null;
  phone: string | null;
  website: string | null;
  logo: string | null;
  isActive: boolean;
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class CitizenScienceRepository {
  private readonly pool: Pool;
  private readonly schemaRef: string;

  constructor() {
    this.schemaRef = `"${appConfig.postgresSchema}"`;

    this.pool = new Pool({
      host: appConfig.postgresHost,
      port: appConfig.postgresPort,
      user: appConfig.postgresUser,
      password: appConfig.postgresPassword,
      database: appConfig.postgresDatabase,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    this.pool.on('connect', client => {
      void client.query(`SET search_path TO ${this.schemaRef}, public`);
    });
  }

  private table(name: string): string {
    return `${this.schemaRef}.${name}`;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async waitUntilReady(retries: number, retryDelayMs: number): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await this.pool.query('SELECT 1');
        return;
      } catch (error) {
        lastError = error;
        await new Promise(resolve => setTimeout(resolve, retryDelayMs));
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Database connection failed');
  }

  async migrate(): Promise<void> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${this.schemaRef}`);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('forum_topics')} (
          id BIGSERIAL PRIMARY KEY,
          site_id INTEGER NOT NULL,
          author_user_id INTEGER NOT NULL,
          author_name TEXT NOT NULL,
          title TEXT NOT NULL,
          task_url TEXT,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_activity TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS forum_topics_site_idx
        ON ${this.table('forum_topics')} (site_id, last_activity DESC)
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('forum_replies')} (
          id BIGSERIAL PRIMARY KEY,
          topic_id BIGINT NOT NULL REFERENCES ${this.table('forum_topics')} (id) ON DELETE CASCADE,
          site_id INTEGER NOT NULL,
          author_user_id INTEGER NOT NULL,
          author_name TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS forum_replies_topic_idx
        ON ${this.table('forum_replies')} (topic_id, created_at ASC)
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('forum_read_state')} (
          user_id INTEGER NOT NULL,
          topic_id BIGINT NOT NULL REFERENCES ${this.table('forum_topics')} (id) ON DELETE CASCADE,
          last_seen_reply_count INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, topic_id)
        )
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('site_pages')} (
          site_id INTEGER NOT NULL,
          page_key TEXT NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          content JSONB NOT NULL DEFAULT '{}'::jsonb,
          contact_email TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (site_id, page_key)
        )
      `);

      await client.query(`
        ALTER TABLE ${this.table('site_pages')} ADD COLUMN IF NOT EXISTS contact_email TEXT
      `);

      await client.query(`
        ALTER TABLE ${this.table('site_pages')} ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0
      `);

      await client.query(`
        ALTER TABLE ${this.table('site_pages')} ADD COLUMN IF NOT EXISTS show_contact_form BOOLEAN NOT NULL DEFAULT TRUE
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('announcements')} (
          id BIGSERIAL PRIMARY KEY,
          site_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          target_type TEXT NOT NULL,
          target_project_slug TEXT,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          start_date TIMESTAMPTZ,
          end_date TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS announcements_site_target_idx
        ON ${this.table('announcements')} (site_id, target_type, target_project_slug)
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.table('institutions')} (
          id BIGSERIAL PRIMARY KEY,
          site_id INTEGER NOT NULL,
          slug TEXT NOT NULL,
          name JSONB NOT NULL DEFAULT '{}'::jsonb,
          description JSONB NOT NULL DEFAULT '{}'::jsonb,
          email TEXT,
          phone TEXT,
          website TEXT,
          logo TEXT,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS institutions_site_slug_idx
        ON ${this.table('institutions')} (site_id, slug)
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS institutions_site_order_idx
        ON ${this.table('institutions')} (site_id, sort_order)
      `);

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listTopics(siteId: number, userId: number): Promise<ForumTopicWithReplyCount[]> {
    const result = await this.pool.query<ForumTopicWithReplyCount>(
      `
      SELECT t.*, COUNT(r.id)::int AS reply_count,
        rs.last_seen_reply_count AS last_seen_reply_count
      FROM ${this.table('forum_topics')} t
      LEFT JOIN ${this.table('forum_replies')} r ON r.topic_id = t.id
      LEFT JOIN ${this.table('forum_read_state')} rs ON rs.topic_id = t.id AND rs.user_id = $2
      WHERE t.site_id = $1
      GROUP BY t.id, rs.last_seen_reply_count
      ORDER BY t.last_activity DESC
    `,
      [siteId, userId]
    );

    return result.rows;
  }

  async createTopic(input: {
    siteId: number;
    authorUserId: number;
    authorName: string;
    title: string;
    taskUrl: string | null;
    body: string;
  }): Promise<ForumTopic> {
    const result = await this.pool.query<ForumTopic>(
      `
      INSERT INTO ${this.table('forum_topics')} (
        site_id, author_user_id, author_name, title, task_url, body
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `,
      [input.siteId, input.authorUserId, input.authorName, input.title, input.taskUrl, input.body]
    );

    return result.rows[0];
  }

  async getTopic(siteId: number, topicId: number): Promise<ForumTopic | null> {
    const result = await this.pool.query<ForumTopic>(
      `SELECT * FROM ${this.table('forum_topics')} WHERE id = $1 AND site_id = $2`,
      [topicId, siteId]
    );

    return result.rows[0] ?? null;
  }

  async listReplies(siteId: number, topicId: number): Promise<ForumReply[]> {
    const result = await this.pool.query<ForumReply>(
      `
      SELECT * FROM ${this.table('forum_replies')}
      WHERE topic_id = $1 AND site_id = $2
      ORDER BY created_at ASC
    `,
      [topicId, siteId]
    );

    return result.rows;
  }

  async createReply(input: {
    siteId: number;
    topicId: number;
    authorUserId: number;
    authorName: string;
    body: string;
  }): Promise<ForumReply | null> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const topic = await client.query(
        `SELECT id FROM ${this.table('forum_topics')} WHERE id = $1 AND site_id = $2`,
        [input.topicId, input.siteId]
      );

      if (topic.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const reply = await client.query<ForumReply>(
        `
        INSERT INTO ${this.table('forum_replies')} (
          topic_id, site_id, author_user_id, author_name, body
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `,
        [input.topicId, input.siteId, input.authorUserId, input.authorName, input.body]
      );

      await client.query(
        `UPDATE ${this.table('forum_topics')} SET last_activity = NOW() WHERE id = $1`,
        [input.topicId]
      );

      await client.query('COMMIT');
      return reply.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteTopic(siteId: number, topicId: number): Promise<boolean> {
    const result = await this.pool.query(
      `DELETE FROM ${this.table('forum_topics')} WHERE id = $1 AND site_id = $2`,
      [topicId, siteId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async markAllEmptyTopicsSeen(siteId: number, userId: number): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('forum_read_state')} (user_id, topic_id, last_seen_reply_count)
      SELECT $2, t.id, 0
      FROM ${this.table('forum_topics')} t
      LEFT JOIN ${this.table('forum_replies')} r ON r.topic_id = t.id
      WHERE t.site_id = $1
      GROUP BY t.id
      HAVING COUNT(r.id) = 0
      ON CONFLICT (user_id, topic_id) DO NOTHING
    `,
      [siteId, userId]
    );
  }

  async markTopicSeen(userId: number, topicId: number, replyCount: number): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('forum_read_state')} (user_id, topic_id, last_seen_reply_count)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id, topic_id) DO UPDATE
      SET last_seen_reply_count = EXCLUDED.last_seen_reply_count, updated_at = NOW()
      WHERE ${this.table('forum_read_state')}.last_seen_reply_count < EXCLUDED.last_seen_reply_count
    `,
      [userId, topicId, replyCount]
    );
  }

  async getSitePages(siteId: number): Promise<SitePage[]> {
    const result = await this.pool.query<SitePage>(
      `SELECT * FROM ${this.table('site_pages')} WHERE site_id = $1`,
      [siteId]
    );

    const byKey = new Map(result.rows.map(row => [row.page_key, row]));

    // Always return every known page key, even ones that have never been toggled/edited
    // (and so have no row yet), so navbar and page management always see the full set —
    // defaulting to active with the configured default display order.
    const pages: SitePage[] = SITE_PAGE_KEYS.map((key, defaultIndex) => {
      const existing = byKey.get(key);
      if (existing) {
        return existing;
      }
      return {
        site_id: siteId,
        page_key: key,
        is_active: true,
        content: {},
        contact_email: null,
        show_contact_form: true,
        sort_order: defaultIndex,
        updated_at: new Date(),
      };
    });

    return pages.sort((a, b) => {
      if (a.sort_order !== b.sort_order) {
        return a.sort_order - b.sort_order;
      }
      return SITE_PAGE_KEYS.indexOf(a.page_key) - SITE_PAGE_KEYS.indexOf(b.page_key);
    });
  }

  async setPagesOrder(siteId: number, orderedKeys: SitePageKey[]): Promise<void> {
    await this.runOrderedUpdate(orderedKeys, (client, pageKey, sortOrder) =>
      client.query(
        `
        INSERT INTO ${this.table('site_pages')} (site_id, page_key, sort_order)
        VALUES ($1, $2, $3)
        ON CONFLICT (site_id, page_key) DO UPDATE
        SET sort_order = EXCLUDED.sort_order, updated_at = NOW()
      `,
        [siteId, pageKey, sortOrder]
      )
    );
  }

  async setPageActive(siteId: number, pageKey: SitePageKey, isActive: boolean): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('site_pages')} (site_id, page_key, is_active)
      VALUES ($1, $2, $3)
      ON CONFLICT (site_id, page_key) DO UPDATE
      SET is_active = EXCLUDED.is_active, updated_at = NOW()
    `,
      [siteId, pageKey, isActive]
    );
  }

  async upsertPageContent(
    siteId: number,
    pageKey: SitePageContentKey,
    lang: SitePageLang,
    contentMd: string
  ): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('site_pages')} (site_id, page_key, content)
      VALUES ($1, $2, jsonb_build_object($3::text, $4::text))
      ON CONFLICT (site_id, page_key) DO UPDATE
      SET content = jsonb_set(${this.table('site_pages')}.content, ARRAY[$3::text], to_jsonb($4::text)),
          updated_at = NOW()
    `,
      [siteId, pageKey, lang, contentMd]
    );
  }

  async setContactEmail(siteId: number, email: string): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('site_pages')} (site_id, page_key, contact_email)
      VALUES ($1, 'contact', $2)
      ON CONFLICT (site_id, page_key) DO UPDATE
      SET contact_email = EXCLUDED.contact_email, updated_at = NOW()
    `,
      [siteId, email]
    );
  }

  async setShowContactForm(siteId: number, showForm: boolean): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table('site_pages')} (site_id, page_key, show_contact_form)
      VALUES ($1, 'contact', $2)
      ON CONFLICT (site_id, page_key) DO UPDATE
      SET show_contact_form = EXCLUDED.show_contact_form, updated_at = NOW()
    `,
      [siteId, showForm]
    );
  }

  async getContactEmail(siteId: number): Promise<string | null> {
    const result = await this.pool.query<{ contact_email: string | null; is_active: boolean }>(
      `SELECT contact_email, is_active FROM ${this.table('site_pages')} WHERE site_id = $1 AND page_key = 'contact'`,
      [siteId]
    );

    const row = result.rows[0];
    if (!row || !row.is_active) {
      return null;
    }

    return row.contact_email;
  }

  async listAnnouncements(siteId: number): Promise<Announcement[]> {
    const result = await this.pool.query<Announcement>(
      `SELECT * FROM ${this.table('announcements')} WHERE site_id = $1 ORDER BY created_at DESC`,
      [siteId]
    );

    return result.rows;
  }

  async listActiveAnnouncements(
    siteId: number,
    targetType: AnnouncementTargetType,
    targetProjectSlug: string | null
  ): Promise<Announcement[]> {
    const result = await this.pool.query<Announcement>(
      `
      SELECT * FROM ${this.table('announcements')}
      WHERE site_id = $1
        AND is_active = TRUE
        AND target_type = $2
        AND (target_project_slug = $3 OR ($3 IS NULL AND target_project_slug IS NULL))
        AND (start_date IS NULL OR start_date <= NOW())
        AND (end_date IS NULL OR end_date >= NOW())
      ORDER BY created_at DESC
    `,
      [siteId, targetType, targetProjectSlug]
    );

    return result.rows;
  }

  async createAnnouncement(input: {
    siteId: number;
    title: string;
    description: string;
    targetType: AnnouncementTargetType;
    targetProjectSlug: string | null;
    isActive: boolean;
    startDate: string | null;
    endDate: string | null;
  }): Promise<Announcement> {
    const result = await this.pool.query<Announcement>(
      `
      INSERT INTO ${this.table('announcements')} (
        site_id, title, description, target_type, target_project_slug, is_active, start_date, end_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `,
      [
        input.siteId,
        input.title,
        input.description,
        input.targetType,
        input.targetProjectSlug,
        input.isActive,
        input.startDate,
        input.endDate,
      ]
    );

    return result.rows[0];
  }

  async updateAnnouncement(
    siteId: number,
    id: number,
    input: {
      title: string;
      description: string;
      targetType: AnnouncementTargetType;
      targetProjectSlug: string | null;
      isActive: boolean;
      startDate: string | null;
      endDate: string | null;
    }
  ): Promise<Announcement | null> {
    const result = await this.pool.query<Announcement>(
      `
      UPDATE ${this.table('announcements')}
      SET title = $3, description = $4, target_type = $5, target_project_slug = $6,
          is_active = $7, start_date = $8, end_date = $9
      WHERE id = $1 AND site_id = $2
      RETURNING *
    `,
      [
        id,
        siteId,
        input.title,
        input.description,
        input.targetType,
        input.targetProjectSlug,
        input.isActive,
        input.startDate,
        input.endDate,
      ]
    );

    return result.rows[0] ?? null;
  }

  async deleteAnnouncement(siteId: number, id: number): Promise<boolean> {
    const result = await this.pool.query(
      `DELETE FROM ${this.table('announcements')} WHERE id = $1 AND site_id = $2`,
      [id, siteId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async listInstitutions(siteId: number): Promise<Institution[]> {
    const result = await this.pool.query<Institution>(
      `SELECT * FROM ${this.table('institutions')} WHERE site_id = $1 ORDER BY sort_order ASC, id ASC`,
      [siteId]
    );

    return result.rows;
  }

  async listActiveInstitutions(siteId: number): Promise<Institution[]> {
    const result = await this.pool.query<Institution>(
      `SELECT * FROM ${this.table('institutions')} WHERE site_id = $1 AND is_active = TRUE ORDER BY sort_order ASC, id ASC`,
      [siteId]
    );

    return result.rows;
  }

  async getActiveInstitutionBySlug(siteId: number, slug: string): Promise<Institution | null> {
    const result = await this.pool.query<Institution>(
      `SELECT * FROM ${this.table('institutions')} WHERE site_id = $1 AND slug = $2 AND is_active = TRUE`,
      [siteId, slug]
    );

    return result.rows[0] ?? null;
  }

  private async uniqueInstitutionSlug(siteId: number, baseName: string, excludeId: number | null): Promise<string> {
    const base = slugify(baseName) || 'instituut';
    let candidate = base;
    let suffix = 2;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const result = await this.pool.query(
        `SELECT id FROM ${this.table('institutions')} WHERE site_id = $1 AND slug = $2 AND id <> $3`,
        [siteId, candidate, excludeId ?? 0]
      );

      if (result.rows.length === 0) {
        return candidate;
      }

      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
  }

  async createInstitution(siteId: number, input: InstitutionInput): Promise<Institution> {
    const baseName = input.name.nl || input.name.en || input.name.fr || input.name.de || 'instituut';
    const slug = await this.uniqueInstitutionSlug(siteId, baseName, null);

    const result = await this.pool.query<Institution>(
      `
      INSERT INTO ${this.table('institutions')} (
        site_id, slug, name, description, email, phone, website, logo, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `,
      [
        siteId,
        slug,
        JSON.stringify(input.name),
        JSON.stringify(input.description),
        input.email,
        input.phone,
        input.website,
        input.logo,
        input.isActive,
      ]
    );

    return result.rows[0];
  }

  async updateInstitution(siteId: number, id: number, input: InstitutionInput): Promise<Institution | null> {
    const existing = await this.pool.query<Institution>(
      `SELECT * FROM ${this.table('institutions')} WHERE id = $1 AND site_id = $2`,
      [id, siteId]
    );

    if (existing.rows.length === 0) {
      return null;
    }

    const baseName = input.name.nl || input.name.en || input.name.fr || input.name.de || 'instituut';
    const slug = await this.uniqueInstitutionSlug(siteId, baseName, id);

    const result = await this.pool.query<Institution>(
      `
      UPDATE ${this.table('institutions')}
      SET slug = $3, name = $4, description = $5, email = $6, phone = $7, website = $8, logo = $9,
          is_active = $10, updated_at = NOW()
      WHERE id = $1 AND site_id = $2
      RETURNING *
    `,
      [
        id,
        siteId,
        slug,
        JSON.stringify(input.name),
        JSON.stringify(input.description),
        input.email,
        input.phone,
        input.website,
        input.logo,
        input.isActive,
      ]
    );

    return result.rows[0] ?? null;
  }

  async deleteInstitution(siteId: number, id: number): Promise<boolean> {
    const result = await this.pool.query(
      `DELETE FROM ${this.table('institutions')} WHERE id = $1 AND site_id = $2`,
      [id, siteId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async setInstitutionsOrder(siteId: number, orderedIds: number[]): Promise<void> {
    await this.runOrderedUpdate(orderedIds, (client, id, sortOrder) =>
      client.query(
        `UPDATE ${this.table('institutions')} SET sort_order = $3, updated_at = NOW() WHERE id = $1 AND site_id = $2`,
        [id, siteId, sortOrder]
      )
    );
  }

  /**
   * Runs one query per item, in index order, inside a single transaction.
   * Used by the various `set*Order` methods to persist a new sort order.
   */
  private async runOrderedUpdate<T>(
    items: T[],
    queryFor: (client: PoolClient, item: T, index: number) => Promise<unknown>
  ): Promise<void> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      for (let i = 0; i < items.length; i++) {
        await queryFor(client, items[i], i);
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
