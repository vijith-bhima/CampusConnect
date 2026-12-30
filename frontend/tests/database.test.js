import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';

let db;
const organizer = '00000000-0000-4000-8000-000000000001';
const student = '00000000-0000-4000-8000-000000000002';
const second = '00000000-0000-4000-8000-000000000003';
const event = '00000000-0000-4000-8000-000000000004';
const insert = (user = student) => db.query('insert into registrations(id,user_id,event_id) values(gen_random_uuid(),$1,$2)', [user, event]);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE users(id uuid PRIMARY KEY, email text, role text);
    CREATE TABLE events(id uuid PRIMARY KEY, organizer_id uuid REFERENCES users(id), title text, capacity integer, status text);
    CREATE TABLE registrations(id uuid PRIMARY KEY, user_id uuid REFERENCES users(id), event_id uuid REFERENCES events(id), created_at timestamptz DEFAULT now());
    INSERT INTO users VALUES ('${organizer}','organizer@test.invalid','organizer'),('${student}','student@test.invalid','attendee'),('${second}','second@test.invalid','attendee');
  `);
  await db.exec(await readFile(new URL('../database/registration_guards.sql', import.meta.url), 'utf8'));
}, 30000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec(`DELETE FROM events; INSERT INTO events VALUES ('${event}','${organizer}','Isolated test event',1,'open');`);
});
describe('actual PostgreSQL registration triggers (isolated PGlite database)', () => {
  it('rejects overbooking and restores capacity after deregistration', async () => {
    await insert();
    await expect(insert(second)).rejects.toMatchObject({ code: 'PT409' });
    await db.exec('DELETE FROM registrations');
    await insert(second);
    expect((await db.query('select count(*)::int as count from registrations')).rows[0].count).toBe(1);
  });
  it('rejects duplicate user/event pairs even when capacity is unlimited', async () => {
    await db.exec('UPDATE events SET capacity = NULL');
    await insert();
    await expect(insert()).rejects.toMatchObject({ code: '23505' });
  });
  it('rejects registrations after closure, but allows cancellation', async () => {
    await insert();
    await db.exec("UPDATE events SET status = 'closed'");
    await expect(insert(second)).rejects.toMatchObject({ code: 'PT409' });
    await db.exec('DELETE FROM registrations');
    expect((await db.query('select count(*)::int as count from registrations')).rows[0].count).toBe(0);
  });
  it('prevents shrinking capacity below occupied seats', async () => {
    await insert();
    await expect(db.exec('UPDATE events SET capacity = 0')).rejects.toMatchObject({ code: 'PT409' });
    expect((await db.query('select capacity from events')).rows[0].capacity).toBe(1);
  });
  it('deletes an event and its registrations atomically', async () => {
    await insert();
    await db.exec('BEGIN; DELETE FROM events; ROLLBACK;');
    expect((await db.query('select count(*)::int as count from registrations')).rows[0].count).toBe(1);
    await db.exec('DELETE FROM events');
    expect((await db.query('select count(*)::int as count from registrations')).rows[0].count).toBe(0);
  });
  it('rejects moving a registration to a closed event', async () => {
    await insert();
    const closed = '00000000-0000-4000-8000-000000000005';
    await db.exec(`INSERT INTO events VALUES('${closed}','${organizer}','Closed',5,'closed')`);
    await expect(db.query('UPDATE registrations SET event_id=$1', [closed])).rejects.toMatchObject({ code: 'PT409' });
  });
  it('admits only one request when multiple writes are queued for the last seat', async () => {
    const results = await Promise.allSettled([insert(), insert(second)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await db.query('select count(*)::int as count from registrations')).rows[0].count).toBe(1);
    // PGlite serializes statements. This validates trigger behavior, not independent-server-session contention.
  });
});
