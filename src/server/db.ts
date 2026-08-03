/**
 * Conexão com o banco (ADR-003).
 *
 * Um driver só, `@libsql/client`, com a URL decidindo o destino:
 *   dev      → file:./data/dgv.db  (arquivo SQLite local, criado sozinho)
 *   produção → libsql://…turso.io
 *
 * O mesmo SQL roda nos dois.
 */

import { createClient, type Client } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { MIGRATIONS } from './migrations'

let clientPromise: Promise<Client> | null = null

function readConfig() {
  const url = process.env.DATABASE_URL?.trim() || 'file:./data/dgv.db'
  const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined
  return { url, authToken }
}

/** libSQL não cria o diretório do arquivo sozinho. */
function ensureLocalDirectory(url: string) {
  if (!url.startsWith('file:')) return
  const filePath = resolve(url.slice('file:'.length))
  mkdirSync(dirname(filePath), { recursive: true })
}

async function applyMigrations(client: Client) {
  // Sem isso, o SQLite ignora as foreign keys silenciosamente.
  await client.execute('PRAGMA foreign_keys = ON')

  await client.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name       TEXT PRIMARY KEY,
       applied_at TEXT NOT NULL
     )`,
  )

  const applied = await client.execute('SELECT name FROM schema_migrations')
  const alreadyApplied = new Set(applied.rows.map((row) => String(row.name)))

  for (const migration of MIGRATIONS) {
    if (alreadyApplied.has(migration.name)) continue
    await client.batch(
      [
        ...migration.statements,
        {
          sql: 'INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)',
          args: [migration.name, new Date().toISOString()],
        },
      ],
      'write',
    )
  }
}

/**
 * Cliente pronto para uso, com o schema já aplicado.
 *
 * A promessa é memoizada por instância: em serverless, cada cold start paga o
 * custo uma vez só. As migrações são idempotentes (`IF NOT EXISTS` + tabela de
 * controle), então dois cold starts simultâneos não se atrapalham.
 */
export function getDb(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const { url, authToken } = readConfig()
      ensureLocalDirectory(url)
      const client = createClient({ url, authToken })
      try {
        await applyMigrations(client)
      } catch (error) {
        // Não deixa uma promessa rejeitada em cache: a próxima requisição
        // tenta de novo em vez de falhar para sempre.
        clientPromise = null
        client.close()
        throw error
      }
      return client
    })()
  }
  return clientPromise
}

/** Aplica as migrações sem manter o cliente aberto (usado pelo script de CLI). */
export async function migrateOnly(): Promise<void> {
  const { url, authToken } = readConfig()
  ensureLocalDirectory(url)
  const client = createClient({ url, authToken })
  try {
    await applyMigrations(client)
  } finally {
    client.close()
  }
}
