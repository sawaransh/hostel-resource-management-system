// server.js - Express REST API for Hostel Resource Management System
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { getDb, initDb, bookResource, releaseResource } = require('./db');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../frontend/public')));

// Initialize DB on startup
initDb();

// ─── Helper ───────────────────────────────────────────────────────────────────
function withDb(handler) {
  return (req, res) => {
    const db = getDb();
    try {
      handler(req, res, db);
    } catch (err) {
      res.status(500).json({ error: err.message });
    } finally {
      db.close();
    }
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  STUDENTS
// ══════════════════════════════════════════════════════════════════════════════

// GET all students
app.get('/api/students', withDb((req, res, db) => {
  const students = db.prepare('SELECT * FROM STUDENT ORDER BY student_id').all();
  res.json(students);
}));

// GET single student
app.get('/api/students/:id', withDb((req, res, db) => {
  const student = db.prepare('SELECT * FROM STUDENT WHERE student_id = ?').get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json(student);
}));

// POST create student
app.post('/api/students', withDb((req, res, db) => {
  const { student_id, name, hostel_block, room_no, phone_no } = req.body;
  if (!student_id || !name || !hostel_block || !room_no || !phone_no)
    return res.status(400).json({ error: 'All fields required' });

  db.prepare(`
    INSERT INTO STUDENT (student_id, name, hostel_block, room_no, phone_no, penalty_due)
    VALUES (?, ?, ?, ?, ?, 0)
  `).run(student_id, name, hostel_block, room_no, phone_no);

  res.status(201).json({ message: 'Student added', student_id });
}));

// PUT update student
app.put('/api/students/:id', withDb((req, res, db) => {
  const { name, hostel_block, room_no, phone_no } = req.body;
  db.prepare(`
    UPDATE STUDENT SET name=?, hostel_block=?, room_no=?, phone_no=? WHERE student_id=?
  `).run(name, hostel_block, room_no, phone_no, req.params.id);
  res.json({ message: 'Student updated' });
}));

// DELETE student
app.delete('/api/students/:id', withDb((req, res, db) => {
  db.prepare('DELETE FROM STUDENT WHERE student_id = ?').run(req.params.id);
  res.json({ message: 'Student removed' });
}));

// ══════════════════════════════════════════════════════════════════════════════
//  RESOURCES
// ══════════════════════════════════════════════════════════════════════════════

// GET all resources
app.get('/api/resources', withDb((req, res, db) => {
  const resources = db.prepare('SELECT * FROM RESOURCES ORDER BY resource_id').all();
  res.json(resources);
}));

// POST create resource
app.post('/api/resources', withDb((req, res, db) => {
  const { resource_id, resource_name, category, maxuse_limit } = req.body;
  if (!resource_id || !resource_name || !category || !maxuse_limit)
    return res.status(400).json({ error: 'All fields required' });

  db.prepare(`
    INSERT INTO RESOURCES (resource_id, resource_name, category, status, maxuse_limit)
    VALUES (?, ?, ?, 'Available', ?)
  `).run(resource_id, resource_name, category, maxuse_limit);

  res.status(201).json({ message: 'Resource added', resource_id });
}));

// PUT update resource
app.put('/api/resources/:id', withDb((req, res, db) => {
  const { resource_name, category, status, maxuse_limit } = req.body;
  db.prepare(`
    UPDATE RESOURCES SET resource_name=?, category=?, status=?, maxuse_limit=?
    WHERE resource_id=?
  `).run(resource_name, category, status, maxuse_limit, req.params.id);
  res.json({ message: 'Resource updated' });
}));

// DELETE resource
app.delete('/api/resources/:id', withDb((req, res, db) => {
  db.prepare('DELETE FROM RESOURCES WHERE resource_id = ?').run(req.params.id);
  res.json({ message: 'Resource removed' });
}));

// ══════════════════════════════════════════════════════════════════════════════
//  BOOKINGS
// ══════════════════════════════════════════════════════════════════════════════

// GET all bookings (with JOIN — mirrors your SELECT query)
app.get('/api/bookings', withDb((req, res, db) => {
  const bookings = db.prepare(`
    SELECT b.*, s.name as student_name, r.resource_name, a.username as admin_name
    FROM BOOKING b
    JOIN STUDENT  s ON b.student_id  = s.student_id
    JOIN RESOURCES r ON b.resource_id = r.resource_id
    JOIN ADMIN     a ON b.admin_id    = a.admin_id
    ORDER BY b.booking_id DESC
  `).all();
  res.json(bookings);
}));

// GET active bookings (mirrors ACTIVE_BOOKINGS view)
app.get('/api/bookings/active', withDb((req, res, db) => {
  const bookings = db.prepare(`
    SELECT b.*, s.name as student_name, r.resource_name, a.username as admin_name
    FROM BOOKING b
    JOIN STUDENT  s ON b.student_id  = s.student_id
    JOIN RESOURCES r ON b.resource_id = r.resource_id
    JOIN ADMIN     a ON b.admin_id    = a.admin_id
    WHERE b.status = 'Active'
    ORDER BY b.start_time DESC
  `).all();
  res.json(bookings);
}));

// POST book a resource (mirrors book_resource procedure + prevent_double_booking trigger)
app.post('/api/bookings', withDb((req, res, db) => {
  const { student_id, resource_id, admin_id, start_time, expected_end_time } = req.body;
  if (!student_id || !resource_id || !admin_id || !start_time || !expected_end_time)
    return res.status(400).json({ error: 'All fields required' });

  const booking_id = bookResource(db, { student_id, resource_id, admin_id, start_time, expected_end_time });
  res.status(201).json({ message: 'Resource booked successfully', booking_id });
}));

// POST release a resource (mirrors release_resource procedure)
app.post('/api/bookings/:id/release', withDb((req, res, db) => {
  const actual_end_time = req.body.actual_end_time || new Date().toISOString();
  const result = releaseResource(db, { booking_id: Number(req.params.id), actual_end_time });
  res.json({ message: 'Resource released', ...result });
}));

// ══════════════════════════════════════════════════════════════════════════════
//  USAGE LOGS
// ══════════════════════════════════════════════════════════════════════════════

// GET all usage logs (with JOIN)
app.get('/api/logs', withDb((req, res, db) => {
  const logs = db.prepare(`
    SELECT ul.*, b.student_id, b.resource_id, s.name as student_name, r.resource_name
    FROM USAGE_LOG ul
    JOIN BOOKING   b ON ul.booking_id  = b.booking_id
    JOIN STUDENT   s ON b.student_id   = s.student_id
    JOIN RESOURCES r ON b.resource_id  = r.resource_id
    ORDER BY ul.log_id DESC
  `).all();
  res.json(logs);
}));

// ══════════════════════════════════════════════════════════════════════════════
//  ANALYTICS (mirrors GROUP BY / HAVING / aggregate queries)
// ══════════════════════════════════════════════════════════════════════════════

app.get('/api/analytics', withDb((req, res, db) => {
  // Resource usage counts
  const usageCounts = db.prepare(`
    SELECT r.resource_name, r.category, COUNT(b.booking_id) as total_bookings
    FROM RESOURCES r
    LEFT JOIN BOOKING b ON r.resource_id = b.resource_id
    GROUP BY r.resource_id
    ORDER BY total_bookings DESC
  `).all();

  // Students with penalties
  const penalties = db.prepare(`
    SELECT name, hostel_block, room_no, penalty_due
    FROM STUDENT
    WHERE penalty_due > 0
    ORDER BY penalty_due DESC
  `).all();

  // Summary stats
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM STUDENT)                        as total_students,
      (SELECT COUNT(*) FROM RESOURCES)                      as total_resources,
      (SELECT COUNT(*) FROM RESOURCES WHERE status='Available') as available_resources,
      (SELECT COUNT(*) FROM BOOKING WHERE status='Active')  as active_bookings,
      (SELECT COUNT(*) FROM BOOKING)                        as total_bookings,
      (SELECT COALESCE(SUM(fine_amount),0) FROM USAGE_LOG)  as total_fines_collected
  `).get();

  // Most used resources (HAVING COUNT > 1, mirrors your query)
  const hotResources = db.prepare(`
    SELECT r.resource_name, COUNT(*) as usage_count
    FROM BOOKING b
    JOIN RESOURCES r ON b.resource_id = r.resource_id
    GROUP BY b.resource_id
    HAVING COUNT(*) > 1
    ORDER BY usage_count DESC
  `).all();

  res.json({ usageCounts, penalties, stats, hotResources });
}));

// ══════════════════════════════════════════════════════════════════════════════
//  ADMIN AUTH (simple)
// ══════════════════════════════════════════════════════════════════════════════

app.post('/api/admin/login', withDb((req, res, db) => {
  const { username, password } = req.body;
  const admin = db.prepare(
    `SELECT admin_id, username FROM ADMIN WHERE username=? AND password=?`
  ).get(username, password);
  if (!admin) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ message: 'Login successful', admin });
}));

// Catch-all: serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 Hostel RMS running at http://localhost:${PORT}`);
});
