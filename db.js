const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

let dbReady = false;
let dbError = null;

async function initializeDatabase() {
  if (dbReady) return true;
  if (!process.env.DATABASE_URL) {
    dbError = new Error('DATABASE_URL is not configured');
    return false;
  }

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        verified BOOLEAN NOT NULL DEFAULT false,
        reputation INTEGER NOT NULL DEFAULT 0,
        faculty TEXT NOT NULL DEFAULT 'General',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS listings (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        brand TEXT,
        color TEXT,
        location TEXT NOT NULL,
        faculty TEXT NOT NULL,
        date TEXT NOT NULL,
        reward TEXT,
        status TEXT NOT NULL DEFAULT 'Lost',
        images TEXT[] DEFAULT '{}',
        owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        views INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS claims (
        id SERIAL PRIMARY KEY,
        listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const userCount = await pool.query('SELECT COUNT(*)::int AS count FROM users;');
    if (userCount.rows[0].count === 0) {
      const password = bcrypt.hashSync('Password123!', 10);
      await pool.query(`
        INSERT INTO users (name, email, password, role, verified, reputation, faculty)
        VALUES
          ('Ava Nkosi', 'ava@campusfind.test', $1, 'student', true, 142, 'Engineering'),
          ('Lwazi Dlamini', 'lwazi@campusfind.test', $1, 'admin', true, 260, 'IT'),
          ('Mina Patel', 'mina@campusfind.test', $1, 'student', true, 98, 'Business');
      `, [password]);
    }

    const listingCount = await pool.query('SELECT COUNT(*)::int AS count FROM listings;');
    if (listingCount.rows[0].count === 0) {
      await pool.query(`
        INSERT INTO listings (type, title, category, description, brand, color, location, faculty, date, reward, status, images, owner_id, views, created_at)
        VALUES
          ('lost', 'Black HP Laptop', 'Laptops', '13-inch HP laptop with a small dent on the lid and a red sticker.', 'HP', 'Black', 'ICT Building', 'Engineering', '2026-07-10', 'R500', 'Lost', ARRAY['/uploads/laptop1.jpg'], 1, 43, NOW()),
          ('found', 'Blue Backpack', 'Bags', 'Found near the library stairs, contains a calculator and charger.', 'Nike', 'Blue', 'Main Library', 'Humanities', '2026-07-12', '', 'Found', ARRAY['/uploads/backpack1.jpg'], 2, 27, NOW()),
          ('lost', 'Student Card', 'Student Cards', 'Campus card with a silver metro card attached.', '', 'White', 'Student Centre', 'Business', '2026-07-09', 'R20', 'Lost', ARRAY['/uploads/card1.jpg'], 3, 15, NOW());
      `);
    }

    dbReady = true;
    return true;
  } catch (error) {
    dbError = error;
    console.warn('PostgreSQL is unavailable. The app will fall back to memory until DATABASE_URL is configured.', error.message);
    return false;
  }
}

module.exports = {
  pool,
  initializeDatabase,
  isDatabaseReady: () => dbReady,
  getDbError: () => dbError
};
