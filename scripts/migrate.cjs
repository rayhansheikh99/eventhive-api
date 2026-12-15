require('dotenv').config({ quiet: true });
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

async function migrate() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const sql = await readFile(path.join(__dirname, '../db/001_initial.sql'), 'utf8');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  console.log(pool, "pool")
  try {
    await pool.query('BEGIN;\n' + sql + '\nCOMMIT;');
    console.log('EventHive schema is ready.');
  } finally {
    await pool.end();
  }
}

migrate().catch(() => {
  console.error('Migration failed. Check DATABASE_URL and database permissions.');
  process.exitCode = 1;
});
