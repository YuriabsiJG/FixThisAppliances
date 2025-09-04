const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs'); // Import fs module
let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch (e) { console.log('nodemailer not installed; email notifications disabled.'); }
try { require('dotenv').config(); } catch (e) { console.log('dotenv not installed; proceeding without .env'); }

const app = express();
const port = 3000;

let mailTransporter = null;
try {
  if (nodemailer && process.env.SMTP_HOST) {
    mailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    mailTransporter.verify().then(() => {
      console.log('Mail transporter is configured.');
    }).catch(err => {
      console.warn('Mail transporter configuration issue:', err?.message || err);
    });
  } else {
    console.log('SMTP not configured; contact emails will be skipped.');
  }
} catch (e) {
  console.warn('Failed to initialize mail transporter:', e?.message || e);
}

// Middleware
app.use(cors()); // Allow frontend requests
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Serve static frontend from the 'raw' directory
const staticDir = path.join(__dirname, '..');
app.use(express.static(staticDir));

// Serve files from the 'uploads' directory which is expected to be in the project root
const uploadsDir = path.join(__dirname, '..', 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Set up SQLite database
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Error opening database', err.message);
  else console.log('Connected to the SQLite database.');
});

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS blogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT,
    image_path TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS memes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    image_path TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// Multer for image uploads
const uploadPath = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadPath),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/ /g, '_'))
});
const upload = multer({ storage });

// Helper to delete a file from the filesystem
const deleteFile = (filePath) => {
  if (!filePath) return;
  // File path from DB is /uploads/filename.ext. We need the root-relative path.
  const diskPath = path.join(__dirname, '..', filePath);
  fs.unlink(diskPath, (err) => {
    if (err && err.code !== 'ENOENT') { // Ignore if file doesn't exist
        console.error(`Failed to delete file: ${diskPath}`, err);
    }
  });
};

// --- Blog CRUD Routes ---

app.get('/api/blogs', (req, res) => {
  db.all('SELECT * FROM blogs ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/blogs/:id', (req, res) => {
  db.get('SELECT * FROM blogs WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Blog not found.' });
    res.json(row);
  });
});

app.post('/api/blogs', upload.single('image'), (req, res) => {
  const { title, content, category } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required.' });
  }
  const image_path = req.file ? `/uploads/${req.file.filename}` : null;
  db.run('INSERT INTO blogs (title, content, category, image_path) VALUES (?, ?, ?, ?)', 
    [title, content, category, image_path], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID });
    });
});

app.put('/api/blogs/:id', upload.single('image'), (req, res) => {
  const { id } = req.params;
  const { title, content, category } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required.' });
  }

  // If a new image is uploaded, delete the old one first.
  if (req.file) {
    db.get('SELECT image_path FROM blogs WHERE id = ?', [id], (err, row) => {
      if (err) console.error("Error fetching old blog image path:", err.message);
      if (row && row.image_path) {
        deleteFile(row.image_path);
      }
    });
  }

  let query = 'UPDATE blogs SET title = ?, content = ?, category = ?';
  const params = [title, content, category];
  if (req.file) {
    query += ', image_path = ?';
    params.push(`/uploads/${req.file.filename}`);
  }
  query += ' WHERE id = ?';
  params.push(id);

  db.run(query, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Blog not found.' });
    res.json({ success: true });
  });
});

app.delete('/api/blogs/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT image_path FROM blogs WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    
    if (row && row.image_path) {
      deleteFile(row.image_path);
    }

    db.run('DELETE FROM blogs WHERE id = ?', [id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Blog not found.' });
      res.json({ success: true });
    });
  });
});

// --- Meme CRUD Routes ---

app.get('/api/memes', (req, res) => {
  db.all('SELECT * FROM memes ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/memes', upload.single('image'), (req, res) => {
  const { title } = req.body;
  if (!req.file) {
    return res.status(400).json({ error: 'Image is required for a meme.' });
  }
  if (!title) {
    return res.status(400).json({ error: 'Title is required.' });
  }
  const image_path = `/uploads/${req.file.filename}`;
  db.run('INSERT INTO memes (title, image_path) VALUES (?, ?)', [title, image_path], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, image_path });
  });
});

app.put('/api/memes/:id', upload.single('image'), (req, res) => {
  const { id } = req.params;
  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Title is required.' });
  }

  if (req.file) {
    db.get('SELECT image_path FROM memes WHERE id = ?', [id], (err, row) => {
      if (err) console.error("Error fetching old meme image path:", err.message);
      if (row && row.image_path) {
        deleteFile(row.image_path);
      }
    });
  }

  let query = 'UPDATE memes SET title = ?';
  const params = [title];
  if (req.file) {
    query += ', image_path = ?';
    params.push(`/uploads/${req.file.filename}`);
  }
  query += ' WHERE id = ?';
  params.push(id);

  db.run(query, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Meme not found.' });
    res.json({ success: true });
  });
});

app.delete('/api/memes/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT image_path FROM memes WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    
    if (row && row.image_path) {
      deleteFile(row.image_path);
    }

    db.run('DELETE FROM memes WHERE id = ?', [id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Meme not found.' });
      res.json({ success: true });
    });
  });
});

// Contact form route
app.post('/api/contact', (req, res) => {
  const { firstName, lastName, email, message } = req.body || {};
  const isNonEmptyString = (s) => typeof s === 'string' && s.trim().length > 0;
  if (!isNonEmptyString(firstName) || !isNonEmptyString(lastName) || !isNonEmptyString(email) || !isNonEmptyString(message)) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(email).trim())) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }
  const values = [String(firstName).trim(), String(lastName).trim(), String(email).trim(), String(message).trim()];
  db.run('INSERT INTO contacts (first_name, last_name, email, message) VALUES (?, ?, ?, ?)', values, function(err) {
    if (err) {
      console.error('Failed to save contact message:', err);
      return res.status(500).json({ error: 'Failed to save message.' });
    }
    const contactId = this.lastID;

    if (mailTransporter && process.env.ADMIN_EMAIL) {
      const mailOptions = {
        from: process.env.FROM_EMAIL || process.env.SMTP_USER || 'no-reply@localhost',
        to: process.env.ADMIN_EMAIL,
        subject: `New contact message from ${values[0]} ${values[1]}`,
        text: `You have received a new contact message.\n\nName: ${values[0]} ${values[1]}\nEmail: ${values[2]}\n\nMessage:\n${values[3]}\n\nContact ID: ${contactId}\nDate: ${new Date().toISOString()}`,
      };
      mailTransporter.sendMail(mailOptions).catch(err => {
        console.warn('Failed to send contact email:', err?.message || err);
      });
    }

    res.status(201).json({ success: true, id: contactId });
  });
});

// Optional: Admin list contacts
app.get('/api/contacts', (req, res) => {
  db.all('SELECT id, first_name, last_name, email, message, created_at FROM contacts ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Delete a contact message
app.delete('/api/contacts/:id', (req, res) => {
  let { id } = req.params;
  const idNum = parseInt(id, 10);
  if (Number.isNaN(idNum) || idNum < 1) {
    return res.status(400).json({ error: 'Invalid contact id.' });
  }
  db.run('DELETE FROM contacts WHERE id = ?', [idNum], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.json({ success: true, message: 'Contact already removed or not found.' });
    res.json({ success: true });
  });
});

// Frontend routes for blog pages (clean URLs)
app.get(['/blogs', '/blogs/'], (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'blog.html'));
});

app.get('/blogs/:id', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'blog-post.html'));
});

// Start server
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});