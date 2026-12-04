require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const eventKeys = 'id title description category date location total_seats available_seats price organizer_id created_at updated_at';
const bookingKeys = 'id event_id attendee_id tickets_booked total_price status created_at updated_at';
const userKeys = 'id name email role';
const password = 'eventhive-test-password';

function keys(value, names) {
  assert.deepEqual(Object.keys(value).sort(), names.split(' ').sort());
}

test('EventHive API against PostgreSQL', async (t) => {
  const testUrl = process.env.TEST_DATABASE_URL;
  assert.ok(testUrl, 'Set TEST_DATABASE_URL to a PostgreSQL test database');
  const admin = new Pool({ connectionString: testUrl });
  const schema = 'eventhive_test_' + randomUUID().replaceAll('-', '');
  const isolated = new URL(testUrl);
  isolated.searchParams.set('options', '-c search_path=' + schema);
  process.env.DATABASE_URL = isolated.toString();
  process.env.JWT_SECRET = randomUUID();
  process.env.JWT_EXPIRES_IN = '1h';

  await admin.query('CREATE SCHEMA ' + schema);
  const { app } = require('../dist/app.js');
  const { pool } = require('../dist/config/db.js');
  let server;
  t.after(async () => {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await pool.end();
    try {
      await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
    } finally {
      await admin.end();
    }
  });
  await pool.query(await readFile(require.resolve('../db/001_initial.sql'), 'utf8'));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';

  async function request(method, path, status, { body, token, raw = false, message } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = raw ? token : 'Bearer ' + token;
    const response = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
    const json = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ' returned ' + JSON.stringify(json));
    assert.equal(json.success, status < 400);
    assert.equal(typeof json.message, 'string');
    if (message) assert.equal(json.message, message);
    if (status < 400) keys(json, 'success message data');
    else assert.equal('data' in json, false);
    return json;
  }

  async function signup(name, role) {
    const email = name.toLowerCase() + '@example.com';
    const { data } = await request('POST', '/auth/signup', 201, {
      body: { name, email, password, role }, message: 'User registered successfully',
    });
    keys(data, userKeys + ' created_at updated_at');
    assert.equal(data.role, role ?? 'attendee');
    const { data: session } = await request('POST', '/auth/login', 200, {
      body: { email, password }, message: 'Login successful',
    });
    keys(session, 'token user');
    keys(session.user, userKeys);
    assert.equal(session.user.id, data.id);
    return { ...data, token: session.token };
  }

  let organizer;
  let attendee;
  let other;
  let event;
  let booking;
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const eventInput = {
    title: 'TypeScript in Dhaka',
    description: 'A hands-on Workshop',
    category: 'tech',
    date: future,
    location: 'Dhaka',
    total_seats: 3,
    price: 19.95,
  };

  await t.test('signup, login, validation and token rules', async () => {
    organizer = await signup('Organizer', 'organizer');
    attendee = await signup('Attendee');
    other = await signup('Other', 'organizer');
    const duplicate = { name: attendee.name, email: attendee.email, password };
    await request('POST', '/auth/signup', 409, { body: duplicate });
    const invalid = await request('POST', '/auth/signup', 400, { body: { ...duplicate, role: 'admin' } });
    assert.ok(invalid.errors.some(({ field }) => field === 'role'));
    await request('POST', '/auth/login', 400, { body: { email: 'invalid' } });
    const wrong = await request('POST', '/auth/login', 401, { body: { email: attendee.email, password: 'wrong' } });
    await request('POST', '/auth/login', 401, {
      body: { email: 'missing@example.com', password }, message: wrong.message,
    });
    await request('GET', '/bookings', 401);
    await request('GET', '/bookings', 401, { token: 'not-a-jwt' });
    const expired = jwt.sign({ id: attendee.id, role: attendee.role }, process.env.JWT_SECRET, { expiresIn: -1 });
    await request('GET', '/bookings', 401, { token: expired });
    const { data } = await request('GET', '/bookings', 200, { token: attendee.token, raw: true });
    assert.deepEqual(data, []);
    const user = await pool.query('SELECT password FROM users WHERE id = $1', [attendee.id]);
    assert.match(user.rows[0].password, /^\$2b\$10\$/);
  });

  await t.test('create, list, search and retrieve events', async () => {
    assert.deepEqual((await request('GET', '/events', 200)).data, []);
    await request('POST', '/events', 401, { body: eventInput });
    await request('POST', '/events', 403, { body: eventInput, token: attendee.token });
    await request('POST', '/events', 400, { body: { ...eventInput, total_seats: 0 }, token: organizer.token });
    const result = await request('POST', '/events', 201, {
      body: eventInput, token: organizer.token, raw: true, message: 'Event created successfully',
    });
    event = result.data;
    keys(event, eventKeys);
    assert.equal(event.organizer_id, organizer.id);
    assert.equal(event.available_seats, 3);
    assert.equal(event.price, '19.95');
    assert.equal(event.date, future);
    const second = (await request('POST', '/events', 201, {
      body: { ...eventInput, title: 'Music', description: 'Live music', price: 0 },
      token: other.token,
    })).data;
    assert.equal(second.price, '0.00');
    const { data } = await request('GET', '/events', 200, { message: 'Events retrieved successfully' });
    assert.deepEqual(data.map(({ id }) => id), [second.id, event.id]);
    for (const search of ['typescript', 'WORKshop']) {
      const result = await request('GET', '/events?search=' + search, 200);
      assert.deepEqual(result.data.map(({ id }) => id), [event.id]);
    }
    assert.deepEqual((await request('GET', '/events?search=missing', 200)).data, []);
    await request('GET', '/events/abc', 400);
    await request('GET', '/events/999999', 404);
    const detail = (await request('GET', '/events/' + event.id, 200, { message: 'Event retrieved successfully' })).data;
    keys(detail, eventKeys + ' organizer');
    assert.deepEqual(detail.organizer, { id: organizer.id, name: organizer.name, email: organizer.email });
  });

  await t.test('booking rules, seat count, and history shape', async () => {
    const book = { event_id: event.id, tickets_booked: 2 };
    await request('POST', '/bookings', 401, { body: book });
    await request('POST', '/bookings', 400, { body: { ...book, tickets_booked: 0 }, token: attendee.token });
    await request('POST', '/bookings', 404, { body: { ...book, event_id: 999999 }, token: attendee.token });
    await request('POST', '/bookings', 403, { body: book, token: organizer.token });
    booking = (await request('POST', '/bookings', 201, {
      body: book, token: attendee.token, message: 'Tickets booked successfully',
    })).data;
    keys(booking, bookingKeys);
    assert.equal(booking.attendee_id, attendee.id);
    assert.equal(booking.total_price, '39.90');
    assert.equal(booking.status, 'confirmed');
    await request('POST', '/bookings', 400, { body: book, token: other.token });
    const { data } = await request('GET', '/bookings', 200, {
      token: attendee.token, message: 'Bookings retrieved successfully',
    });
    keys(data[0], 'id event tickets_booked total_price status created_at');
    assert.deepEqual(data[0].event, { id: event.id, title: event.title, date: future, location: event.location });
    assert.deepEqual((await request('GET', '/bookings', 200, { token: other.token })).data, []);
    const current = (await request('GET', '/events/' + event.id, 200)).data;
    assert.equal(current.available_seats, 1);
    assert.ok(current.updated_at > event.updated_at);
  });

  await t.test('event management authorization and capacity/price updates', async () => {
    const path = '/events/' + event.id;
    await request('PATCH', path, 401, { body: { price: 5 } });
    await request('PATCH', path, 403, { body: { price: 5 }, token: other.token });
    await request('PATCH', '/events/999999', 404, { body: { price: 5 }, token: attendee.token });
    await request('PATCH', path, 400, { body: {}, token: organizer.token });
    await request('PATCH', path, 400, { body: { total_seats: 1 }, token: organizer.token });
    const changed = (await request('PATCH', path, 200, {
      body: { price: 5 }, token: organizer.token, message: 'Event updated successfully',
    })).data;
    keys(changed, eventKeys);
    assert.equal(changed.available_seats, 1);
    assert.equal(changed.price, '5.00');
    const expanded = (await request('PATCH', path, 200, {
      body: { total_seats: 4 }, token: organizer.token,
    })).data;
    assert.equal(expanded.available_seats, 2);
    const after = (await request('POST', '/bookings', 201, {
      body: { event_id: event.id, tickets_booked: 2 }, token: other.token,
    })).data;
    assert.equal(after.total_price, '10.00');
    assert.equal((await request('GET', '/bookings', 200, { token: attendee.token })).data[0].total_price, '39.90');
    await request('DELETE', path, 401);
    await request('DELETE', path, 403, { token: other.token });
    await request('DELETE', '/events/999999', 404, { token: attendee.token });
    await request('DELETE', path, 400, { token: organizer.token });
    await request('PATCH', '/bookings/' + after.id + '/cancel', 200, { token: other.token });
  });

  await t.test('cancellation, cascade deletion, and past events', async () => {
    const cancel = '/bookings/' + booking.id + '/cancel';
    await request('PATCH', cancel, 401);
    await request('PATCH', cancel, 403, { token: other.token });
    await request('PATCH', '/bookings/invalid/cancel', 400, { token: attendee.token });
    await request('PATCH', '/bookings/999999/cancel', 404, { token: attendee.token });

    const eventPath = '/events/' + event.id;
    await request('PATCH', eventPath, 200, { body: { date: past }, token: organizer.token });
    await request('POST', '/bookings', 400, {
      body: { event_id: event.id, tickets_booked: 1 }, token: attendee.token,
    });
    await request('PATCH', cancel, 400, { token: attendee.token });
    await request('PATCH', eventPath, 200, { body: { date: future }, token: organizer.token });
    const result = (await request('PATCH', cancel, 200, {
      token: attendee.token, message: 'Booking cancelled successfully',
    })).data;
    keys(result, bookingKeys);
    assert.equal(result.status, 'cancelled');
    assert.ok(result.updated_at > booking.updated_at);
    await request('PATCH', cancel, 409, { token: attendee.token });
    assert.equal((await request('GET', eventPath, 200)).data.available_seats, 4);
    const deleted = await request('DELETE', eventPath, 200, {
      token: organizer.token, message: 'Event deleted successfully',
    });
    assert.equal(deleted.data, null);
    await request('GET', eventPath, 404);
    assert.deepEqual((await request('GET', '/bookings', 200, { token: attendee.token })).data, []);
    await request('PATCH', cancel, 404, { token: attendee.token });
  });

  await t.test('parallel booking and cancellation preserve the last seat', async () => {
    const { data } = await request('POST', '/events', 201, {
      body: { ...eventInput, total_seats: 1 }, token: organizer.token,
    });
    const tokens = [attendee.token, other.token];
    const reservations = await Promise.all(tokens.map((token) => fetch(base + '/bookings', {
      method: 'POST',
      headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_id: data.id, tickets_booked: 1 }),
    })));
    assert.deepEqual(reservations.map(({ status }) => status).sort(), [201, 400]);
    const winner = reservations.findIndex(({ status }) => status === 201);
    const [first, second] = await Promise.all(reservations.map((response) => response.json()));
    const bookingId = [first, second][winner].data.id;
    assert.equal((await request('GET', '/events/' + data.id, 200)).data.available_seats, 0);
    const cancellations = await Promise.all(tokens.map(() => fetch(base + '/bookings/' + bookingId + '/cancel', {
      method: 'PATCH', headers: { Authorization: tokens[winner] },
    })));
    assert.deepEqual(cancellations.map(({ status }) => status).sort(), [200, 409]);
    await Promise.all(cancellations.map((response) => response.json()));
    assert.equal((await request('GET', '/events/' + data.id, 200)).data.available_seats, 1);
  });

  await t.test('a failed booking insert rolls back the seat change', async () => {
    const { data } = await request('POST', '/events', 201, {
      body: eventInput, token: organizer.token,
    });
    // The HTTP request passes validation, then PostgreSQL rejects the booking write.
    await pool.query('ALTER TABLE bookings ADD CHECK (tickets_booked <> 3)');
    const result = await request('POST', '/bookings', 500, {
      body: { event_id: data.id, tickets_booked: 3 },
      token: attendee.token,
      message: 'Internal server error',
    });
    keys(result, 'success message');
    const current = (await request('GET', '/events/' + data.id, 200)).data;
    assert.equal(current.available_seats, data.available_seats);
    assert.equal(current.updated_at, data.updated_at);
    const { rows } = await pool.query('SELECT id FROM bookings WHERE event_id = $1', [data.id]);
    assert.deepEqual(rows, []);
  });
});
