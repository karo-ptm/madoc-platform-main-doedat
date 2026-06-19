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
}
