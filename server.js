const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
require('dotenv').config();
const { pool, initializeDatabase, isDatabaseReady } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const uploadsDir = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});
const upload = multer({ storage });
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const memoryUsers = [
  {
    id: 1,
    name: 'Ava Nkosi',
    email: 'ava@campusfind.test',
    password: bcrypt.hashSync('Password123!', 10),
    role: 'student',
    verified: true,
    reputation: 142,
    faculty: 'Engineering'
  },
  {
    id: 2,
    name: 'Lwazi Dlamini',
    email: 'lwazi@campusfind.test',
    password: bcrypt.hashSync('Password123!', 10),
    role: 'admin',
    verified: true,
    reputation: 260,
    faculty: 'IT'
  },
  {
    id: 3,
    name: 'Mina Patel',
    email: 'mina@campusfind.test',
    password: bcrypt.hashSync('Password123!', 10),
    role: 'student',
    verified: true,
    reputation: 98,
    faculty: 'Business'
  }
];

const memoryListings = [
  {
    id: 1,
    type: 'lost',
    title: 'Black HP Laptop',
    category: 'Laptops',
    description: '13-inch HP laptop with a small dent on the lid and a red sticker.',
    brand: 'HP',
    color: 'Black',
    location: 'ICT Building',
    faculty: 'Engineering',
    date: '2026-07-10',
    reward: 'R500',
    status: 'Lost',
    images: ['/uploads/laptop1.jpg'],
    ownerId: 1,
    views: 43,
    createdAt: '2026-07-11T09:00:00Z'
  },
  {
    id: 2,
    type: 'found',
    title: 'Blue Backpack',
    category: 'Bags',
    description: 'Found near the library stairs, contains a calculator and charger.',
    brand: 'Nike',
    color: 'Blue',
    location: 'Main Library',
    faculty: 'Humanities',
    date: '2026-07-12',
    reward: '',
    status: 'Found',
    images: ['/uploads/backpack1.jpg'],
    ownerId: 2,
    views: 27,
    createdAt: '2026-07-12T07:30:00Z'
  },
  {
    id: 3,
    type: 'lost',
    title: 'Student Card',
    category: 'Student Cards',
    description: 'Campus card with a silver metro card attached.',
    brand: '',
    color: 'White',
    location: 'Student Centre',
    faculty: 'Business',
    date: '2026-07-09',
    reward: 'R20',
    status: 'Lost',
    images: ['/uploads/card1.jpg'],
    ownerId: 3,
    views: 15,
    createdAt: '2026-07-10T16:20:00Z'
  }
];

const memoryMessages = [];
const memoryNotifications = [];
const memoryClaims = [];

async function ensureDatabaseReady() {
  if (isDatabaseReady()) return true;
  try {
    return await initializeDatabase();
  } catch (error) {
    return false;
  }
}

function normalizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    password: row.password,
    role: row.role,
    verified: row.verified,
    reputation: row.reputation,
    faculty: row.faculty
  };
}

function normalizeListing(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    category: row.category,
    description: row.description,
    brand: row.brand || '',
    color: row.color || '',
    location: row.location,
    faculty: row.faculty,
    date: row.date,
    reward: row.reward || '',
    status: row.status,
    images: row.images || [],
    ownerId: row.owner_id,
    views: row.views,
    createdAt: row.created_at
  };
}

function normalizeMessage(row) {
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    content: row.content,
    createdAt: row.created_at
  };
}

function normalizeNotification(row) {
  return {
    id: row.id,
    userId: row.user_id,
    message: row.message,
    createdAt: row.created_at
  };
}

function normalizeClaim(row) {
  return {
    id: row.id,
    listingId: row.listing_id,
    userId: row.user_id,
    reason: row.reason,
    status: row.status,
    createdAt: row.created_at
  };
}

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

app.get('/api/health', async (req, res) => {
  const ready = await ensureDatabaseReady();
  res.json({ status: 'ok', database: ready ? 'connected' : 'memory-fallback' });
});

app.post('/api/auth/register', async (req, res) => {
  await ensureDatabaseReady();
  const { name, email, password, faculty } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  if (isDatabaseReady()) {
    try {
      const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1);', [email]);
      if (existing.rowCount) return res.status(409).json({ error: 'Email already registered' });
      const hashed = bcrypt.hashSync(password, 10);
      const result = await pool.query(
        'INSERT INTO users (name, email, password, role, verified, reputation, faculty) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, email, role, verified, reputation, faculty;',
        [name, email, hashed, 'student', true, 50, faculty || 'General']
      );
      const user = result.rows[0];
      const token = signToken(user);
      return res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  const existing = memoryUsers.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (existing) return res.status(409).json({ error: 'Email already registered' });
  const user = {
    id: memoryUsers.length + 1,
    name,
    email,
    password: bcrypt.hashSync(password, 10),
    role: 'student',
    verified: true,
    reputation: 50,
    faculty: faculty || 'General'
  };
  memoryUsers.push(user);
  const token = signToken(user);
  res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
});

app.post('/api/auth/login', async (req, res) => {
  await ensureDatabaseReady();
  const { email, password } = req.body;
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1);', [email]);
      const user = result.rows[0];
      if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const token = signToken(user);
      return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  const user = memoryUsers.find((entry) => entry.email.toLowerCase() === email.toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM users WHERE id = $1;', [req.user.id]);
      const user = result.rows[0];
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const user = memoryUsers.find((entry) => entry.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, faculty: user.faculty, reputation: user.reputation, verified: user.verified } });
});

app.get('/api/listings', async (req, res) => {
  await ensureDatabaseReady();
  const { type, q, category, faculty, status } = req.query;
  if (isDatabaseReady()) {
    try {
      let query = 'SELECT * FROM listings';
      const values = [];
      const clauses = [];
      if (type) { clauses.push(`type = $${values.length + 1}`); values.push(type); }
      if (category) { clauses.push(`LOWER(category) = LOWER($${values.length + 1})`); values.push(category); }
      if (faculty) { clauses.push(`LOWER(faculty) = LOWER($${values.length + 1})`); values.push(faculty); }
      if (status) { clauses.push(`LOWER(status) = LOWER($${values.length + 1})`); values.push(status); }
      if (q) { clauses.push(`(LOWER(title) LIKE $${values.length + 1} OR LOWER(description) LIKE $${values.length + 1} OR LOWER(brand) LIKE $${values.length + 1} OR LOWER(color) LIKE $${values.length + 1} OR LOWER(location) LIKE $${values.length + 1} OR LOWER(category) LIKE $${values.length + 1})`); values.push(`%${q.toLowerCase()}%`); }
      if (clauses.length) query += ` WHERE ${clauses.join(' AND ')}`;
      query += ' ORDER BY created_at DESC';
      const result = await pool.query(query, values);
      return res.json(result.rows.map(normalizeListing));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  let filtered = [...memoryListings];
  if (type) filtered = filtered.filter((listing) => listing.type === type);
  if (q) {
    const query = q.toLowerCase();
    filtered = filtered.filter((listing) => [listing.title, listing.description, listing.brand, listing.color, listing.location, listing.category].join(' ').toLowerCase().includes(query));
  }
  if (category) filtered = filtered.filter((listing) => listing.category.toLowerCase() === category.toLowerCase());
  if (faculty) filtered = filtered.filter((listing) => listing.faculty.toLowerCase() === faculty.toLowerCase());
  if (status) filtered = filtered.filter((listing) => listing.status.toLowerCase() === status.toLowerCase());
  res.json(filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.get('/api/my-listings', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM listings WHERE owner_id = $1 ORDER BY created_at DESC;', [req.user.id]);
      return res.json(result.rows.map(normalizeListing));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const userListings = memoryListings.filter((listing) => listing.ownerId === req.user.id);
  res.json(userListings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.get('/api/listings/matches/:id', async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const listingResult = await pool.query('SELECT * FROM listings WHERE id = $1;', [req.params.id]);
      const listing = listingResult.rows[0];
      if (!listing) return res.status(404).json({ error: 'Listing not found' });
      const matches = await pool.query('SELECT * FROM listings WHERE id != $1 AND type != $2 ORDER BY created_at DESC;', [listing.id, listing.type]);
      const filtered = matches.rows.filter((entry) => {
        const categoryMatch = entry.category === listing.category;
        const colorMatch = entry.color && listing.color && entry.color.toLowerCase() === listing.color.toLowerCase();
        const brandMatch = entry.brand && listing.brand && entry.brand.toLowerCase() === listing.brand.toLowerCase();
        const locationMatch = entry.location.toLowerCase() === listing.location.toLowerCase();
        return categoryMatch || colorMatch || brandMatch || locationMatch;
      }).slice(0, 3);
      return res.json(filtered.map(normalizeListing));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  const listing = memoryListings.find((entry) => entry.id === Number(req.params.id));
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  const matches = memoryListings.filter((entry) => entry.id !== listing.id && entry.type !== listing.type).filter((entry) => {
    const categoryMatch = entry.category === listing.category;
    const colorMatch = entry.color && listing.color && entry.color.toLowerCase() === listing.color.toLowerCase();
    const brandMatch = entry.brand && listing.brand && entry.brand.toLowerCase() === listing.brand.toLowerCase();
    const locationMatch = entry.location.toLowerCase() === listing.location.toLowerCase();
    return categoryMatch || colorMatch || brandMatch || locationMatch;
  }).slice(0, 3);
  res.json(matches);
});

app.post('/api/listings', authMiddleware, upload.array('images', 5), async (req, res) => {
  await ensureDatabaseReady();
  const { title, type, category, description, brand, color, location, faculty, date, reward, status } = req.body;
  if (isDatabaseReady()) {
    try {
      const result = await pool.query(
        'INSERT INTO listings (type, title, category, description, brand, color, location, faculty, date, reward, status, images, owner_id, views) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *;',
        [type, title, category, description, brand || '', color || '', location, faculty || 'General', date, reward || '', status || 'Lost', (req.files || []).map((file) => `/uploads/${path.basename(file.path)}`), req.user.id, 0]
      );
      return res.status(201).json(normalizeListing(result.rows[0]));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  const listing = {
    id: memoryListings.length + 1,
    type,
    title,
    category,
    description,
    brand: brand || '',
    color: color || '',
    location,
    faculty: faculty || 'General',
    date,
    reward: reward || '',
    status: status || 'Lost',
    images: (req.files || []).map((file) => `/uploads/${path.basename(file.path)}`),
    ownerId: req.user.id,
    views: 0,
    createdAt: new Date().toISOString()
  };
  memoryListings.push(listing);
  res.status(201).json(listing);
});

app.get('/api/listings/:id', async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM listings WHERE id = $1;', [req.params.id]);
      const listing = result.rows[0];
      if (!listing) return res.status(404).json({ error: 'Listing not found' });
      await pool.query('UPDATE listings SET views = views + 1 WHERE id = $1;', [req.params.id]);
      return res.json(normalizeListing({ ...listing, views: listing.views + 1 }));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const listing = memoryListings.find((entry) => entry.id === Number(req.params.id));
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  listing.views += 1;
  res.json(listing);
});

app.post('/api/messages', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  const { recipientId, content } = req.body;
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('INSERT INTO messages (sender_id, recipient_id, content) VALUES ($1, $2, $3) RETURNING *;', [req.user.id, recipientId, content]);
      await pool.query('INSERT INTO notifications (user_id, message) VALUES ($1, $2);', [recipientId, 'You received a new message.']);
      return res.status(201).json(normalizeMessage(result.rows[0]));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const message = { id: memoryMessages.length + 1, senderId: req.user.id, recipientId, content, createdAt: new Date().toISOString() };
  memoryMessages.push(message);
  memoryNotifications.push({ id: memoryNotifications.length + 1, userId: recipientId, message: 'You received a new message.', createdAt: new Date().toISOString() });
  res.status(201).json(message);
});

app.get('/api/messages/:userId', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM messages WHERE (sender_id = $1 AND recipient_id = $2) OR (sender_id = $2 AND recipient_id = $1) ORDER BY created_at ASC;', [req.user.id, req.params.userId]);
      return res.json(result.rows.map(normalizeMessage));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const conversation = memoryMessages.filter((message) => (message.senderId === req.user.id && message.recipientId === Number(req.params.userId)) || (message.senderId === Number(req.params.userId) && message.recipientId === req.user.id));
  res.json(conversation);
});

app.get('/api/notifications', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC;', [req.user.id]);
      return res.json(result.rows.map(normalizeNotification));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const userNotifications = memoryNotifications.filter((notification) => notification.userId === req.user.id);
  res.json(userNotifications);
});

app.post('/api/claims', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  const { listingId, reason } = req.body;
  if (isDatabaseReady()) {
    try {
      const result = await pool.query('INSERT INTO claims (listing_id, user_id, reason, status) VALUES ($1, $2, $3, $4) RETURNING *;', [listingId, req.user.id, reason, 'Pending']);
      await pool.query('INSERT INTO notifications (user_id, message) VALUES ($1, $2);', [req.user.id, 'Your claim is under review.']);
      return res.status(201).json(normalizeClaim(result.rows[0]));
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  const claim = { id: memoryClaims.length + 1, listingId, userId: req.user.id, reason, status: 'Pending', createdAt: new Date().toISOString() };
  memoryClaims.push(claim);
  memoryNotifications.push({ id: memoryNotifications.length + 1, userId: req.user.id, message: 'Your claim is under review.', createdAt: new Date().toISOString() });
  res.status(201).json(claim);
});

app.get('/api/admin/stats', authMiddleware, async (req, res) => {
  await ensureDatabaseReady();
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  if (isDatabaseReady()) {
    try {
      const usersResult = await pool.query('SELECT COUNT(*)::int AS total_users FROM users;');
      const lostResult = await pool.query("SELECT COUNT(*)::int AS total_lost FROM listings WHERE type = 'lost';");
      const foundResult = await pool.query("SELECT COUNT(*)::int AS total_found FROM listings WHERE type = 'found';");
      const returnedResult = await pool.query("SELECT COUNT(*)::int AS returned_items FROM listings WHERE status = 'Returned';");
      const trendingResult = await pool.query('SELECT title, views FROM listings ORDER BY views DESC LIMIT 3;');
      return res.json({
        totalUsers: usersResult.rows[0].total_users,
        totalLost: lostResult.rows[0].total_lost,
        totalFound: foundResult.rows[0].total_found,
        returnedItems: returnedResult.rows[0].returned_items,
        trending: trendingResult.rows.map((item) => ({ title: item.title, views: item.views }))
      });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  res.json({
    totalUsers: memoryUsers.length,
    totalLost: memoryListings.filter((listing) => listing.type === 'lost').length,
    totalFound: memoryListings.filter((listing) => listing.type === 'found').length,
    returnedItems: memoryListings.filter((listing) => listing.status === 'Returned').length,
    trending: memoryListings.slice(0, 3).map((listing) => ({ title: listing.title, views: listing.views }))
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`CampusFind server listening on http://localhost:${port}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      const nextPort = port + 1;
      console.warn(`Port ${port} is already in use. Retrying on ${nextPort}.`);
      server.close(() => startServer(nextPort));
    } else {
      throw error;
    }
  });
}

if (require.main === module) {
  startServer(Number(PORT));
}

module.exports = app;
