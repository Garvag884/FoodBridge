import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';

const transactionContext = new AsyncLocalStorage();
const postgres = Boolean(env.databaseUrl);
let sqlite;
let pool;

if (postgres) {
  const { Pool, types } = await import('pg');
  types.setTypeParser(20, Number); // BIGINT IDs stay JSON-friendly within the app's safe integer range.
  pool = new Pool({ connectionString: env.databaseUrl, ssl: env.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false }, max: 5 });
  await pool.query(fs.readFileSync(new URL('./schema.postgres.sql', import.meta.url), 'utf8'));
} else {
  fs.mkdirSync(path.dirname(env.dbFile), { recursive: true });
  sqlite = new DatabaseSync(env.dbFile);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  sqlite.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
}

function placeholders(sql) {
  const portable = sql
    .replace(/date\(completed_at,\s*'weekday 0',\s*'-6 days'\)/gi, "to_char(date_trunc('week', completed_at::timestamptz), 'YYYY-MM-DD')")
    .replace(/strftime\('%Y-%m-01',\s*completed_at\)/gi, "to_char(date_trunc('month', completed_at::timestamptz), 'YYYY-MM-DD')")
    .replace(/date\(completed_at\)/gi, 'completed_at::date')
    .replace(/instr\(/gi, 'strpos(');
  return portable.replace(/\?/g, (_match, offset) => `$${(portable.slice(0, offset).match(/\?/g) ?? []).length + 1}`);
}

async function pgQuery(sql, params = []) {
  const client = transactionContext.getStore();
  return (client ?? pool).query(placeholders(sql), params);
}

export const db = postgres ? {
  prepare(sql) {
    return {
      get: async (...params) => (await pgQuery(sql, params)).rows[0],
      all: async (...params) => (await pgQuery(sql, params)).rows,
      run: async (...params) => {
        const statement = /^\s*INSERT\s+INTO\s+(users|listings|orders)\b/i.test(sql) && !/\bRETURNING\b/i.test(sql) ? `${sql} RETURNING id` : sql;
        const result = await pgQuery(statement, params);
        return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id };
      },
    };
  },
  exec: async (sql) => {
    const client = transactionContext.getStore();
    if (client) return client.query(sql);
    return pool.query(sql);
  },
  close: () => pool.end(),
} : {
  prepare: (sql) => sqlite.prepare(sql),
  exec: (sql) => sqlite.exec(sql),
  close: () => sqlite.close(),
};

/** Run work in a transaction. PostgreSQL transactions are scoped per async request. */
export async function transaction(work) {
  if (!postgres) {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = await work();
      sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }
  const existing = transactionContext.getStore();
  if (existing) return work();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await transactionContext.run(client, work);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
