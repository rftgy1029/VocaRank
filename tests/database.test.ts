import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { it, expect } from 'vitest'
import { initialProgress } from '../src/domain/model'
import { answer, startRound } from '../src/domain/quiz'

// Supply the small Auth interface that the migration expects from Supabase.
// All application SQL, row policies and transaction checks run in PostgreSQL.
it('isolates users, retries atomically and rejects stale revisions', async () => {
  const db = new PGlite()
  const owner = crypto.randomUUID()
  const second = crypto.randomUUID()
  const version = crypto.randomUUID()
  const state = initialProgress()
  const { log, progress } = answer({ ...state, round: startRound(state) }, 1)!
  const save = (uid: string, base: string | null, revision: string, logs = [log]) =>
    db
      .query<{ saved: boolean }>('select public.save_study($1,$2,$3,$4,$5) as saved', [
        uid,
        base,
        revision,
        JSON.stringify(progress),
        JSON.stringify(logs),
      ])
      .then((r) => r.rows[0].saved)
  try {
    await db.exec(
      'create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key, deleted_at timestamptz);',
    )
    await db.exec(
      "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$; grant usage on schema auth to authenticated;",
    )
    await db.query('insert into auth.users(id) values ($1), ($2)', [owner, second])
    await db.exec(readFileSync('supabase/migrations/20261216233711_study.sql', 'utf8'))

    await db.exec('set role anon')
    await expect(db.query('select * from public.user_progress')).rejects.toMatchObject({
      code: '42501',
    })
    await expect(save(owner, null, version)).rejects.toMatchObject({ code: '42501' })
    await db.exec('set role authenticated')
    await db.query("select set_config('test.uid',$1,false)", [owner])
    expect(await save(owner, null, version)).toBe(true)
    expect(await save(owner, null, version)).toBe(true)
    expect(await save(owner, null, crypto.randomUUID())).toBe(false)

    const next = crypto.randomUUID()
    await expect(
      save(owner, version, next, [{ ...log, id: crypto.randomUUID(), word_id: -1 }]),
    ).rejects.toMatchObject({ code: '23514' })
    // A failed answer write must also have rolled back the progress update.
    expect(await save(owner, version, next)).toBe(true)
    expect(
      await save(owner, version, crypto.randomUUID(), [{ ...log, id: crypto.randomUUID() }]),
    ).toBe(false)
    expect((await db.query('select * from public.answer_logs')).rows).toHaveLength(1)
    expect((await db.query('select revision from public.user_progress')).rows).toEqual([
      { revision: next },
    ])

    await db.query("select set_config('test.uid',$1,false)", [second])
    expect((await db.query('select * from public.user_progress')).rows).toEqual([])
    expect((await db.query('select * from public.answer_logs')).rows).toEqual([])
    await expect(save(owner, next, crypto.randomUUID())).rejects.toMatchObject({ code: '42501' })
    expect(await save(second, null, version)).toBe(true)
    expect((await db.query('select user_id from public.answer_logs')).rows).toEqual([
      { user_id: second },
    ])
    await expect(db.query('delete from public.answer_logs')).rejects.toMatchObject({
      code: '42501',
    })

    // Only one active Auth account may be chosen. Re-activating another
    // account later must not give it access, even to its own earlier rows.
    await db.exec('reset role')
    const ownerPolicy = readFileSync(
      'supabase/migrations/20261216233840_restrict_study_to_owner.sql',
      'utf8',
    )
    await expect(db.exec(ownerPolicy)).rejects.toMatchObject({ code: 'P0003' })
    await db.query('update auth.users set deleted_at=now() where id=$1', [second])
    await db.exec(ownerPolicy)
    await db.query('update auth.users set deleted_at=null where id=$1', [second])
    await db.exec('set role authenticated')
    await db.query("select set_config('test.uid',$1,false)", [second])
    expect((await db.query('select * from public.user_progress')).rows).toEqual([])
    expect((await db.query('select * from public.answer_logs')).rows).toEqual([])
    expect(await save(second, version, crypto.randomUUID())).toBe(false)
    await expect(
      db.query(
        "insert into public.answer_logs(user_id,id,word_id,mode,picked,correct,answered_at) values($1,$2,0,0,'answer',true,now())",
        [second, crypto.randomUUID()],
      ),
    ).rejects.toMatchObject({ code: '42501' })
    await db.query("select set_config('test.uid',$1,false)", [owner])
    expect(await save(owner, next, crypto.randomUUID())).toBe(true)
    expect((await db.query('select user_id from public.answer_logs')).rows).toEqual([
      { user_id: owner },
    ])
  } finally {
    await db.close()
  }
}, 30000)
