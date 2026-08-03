/**
 * Aplica as migrações no banco configurado por DATABASE_URL.
 *
 *   npm run db:migrate
 *
 * Em desenvolvimento não é necessário — o app aplica sozinho no primeiro
 * acesso. Serve para preparar o banco de produção (Turso) antes do deploy.
 *
 * O schema vem de src/server/migrations.ts, que é a fonte única de verdade.
 * Este script depende do type stripping nativo do Node (>= 22.18) para
 * importar TypeScript direto — por isso o `engines` no package.json.
 */

import { createClient } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const { MIGRATIONS } = await import(
  new URL('../src/server/migrations.ts', import.meta.url).href
)

const url = process.env.DATABASE_URL?.trim() || 'file:./data/dgv.db'
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined

if (url.startsWith('file:')) {
  mkdirSync(dirname(resolve(fileURLToPath(new URL('..', import.meta.url)), url.slice(5))), {
    recursive: true,
  })
}

const client = createClient({ url, authToken })

try {
  await client.execute('PRAGMA foreign_keys = ON')
  await client.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name       TEXT PRIMARY KEY,
       applied_at TEXT NOT NULL
     )`,
  )

  const applied = await client.execute('SELECT name FROM schema_migrations')
  const alreadyApplied = new Set(applied.rows.map((row) => String(row.name)))

  let count = 0
  for (const migration of MIGRATIONS) {
    if (alreadyApplied.has(migration.name)) {
      console.log(`· ${migration.name} (já aplicada)`)
      continue
    }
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
    console.log(`✓ ${migration.name}`)
    count++
  }

  console.log(
    count === 0
      ? `Banco já estava atualizado (${url}).`
      : `${count} migração(ões) aplicada(s) em ${url}.`,
  )
} catch (error) {
  console.error('Falha ao migrar:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  client.close()
}
