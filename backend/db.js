// db.js - Database setup using Node.js 22 built-in sqlite (no extra deps!)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = path.join(__dirname, 'hostel_rms.db');

function getDb() {
  return new DatabaseSync(DB_PATH);
}

function initDb() {
  const db = getDb();
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS STUDENT (
      student_id   INTEGER PRIMARY KEY,
      name         TEXT NOT NULL,
      hostel_block TEXT NOT NULL,
      room_no      TEXT NOT NULL,
      phone_no     TEXT NOT NULL,
      penalty_due  REAL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS RESOURCES (
      resource_id   INTEGER PRIMARY KEY,
      resource_name TEXT NOT NULL,
      category      TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'Available',
      maxuse_limit  INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ADMIN (
      admin_id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS BOOKING (
      booking_id        INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id        INTEGER NOT NULL,
      resource_id       INTEGER NOT NULL,
      admin_id          INTEGER NOT NULL,
      start_time        TEXT NOT NULL,
      expected_end_time TEXT NOT NULL,
      actual_end_time   TEXT,
      status            TEXT NOT NULL DEFAULT 'Active',
      FOREIGN KEY (student_id)  REFERENCES STUDENT(student_id),
      FOREIGN KEY (resource_id) REFERENCES RESOURCES(resource_id),
      FOREIGN KEY (admin_id)    REFERENCES ADMIN(admin_id)
    );
    CREATE TABLE IF NOT EXISTS USAGE_LOG (
      log_id         INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id     INTEGER NOT NULL,
      usage_duration REAL,
      fine_amount    REAL DEFAULT 0,
      FOREIGN KEY (booking_id) REFERENCES BOOKING(booking_id)
    );
  `);
  db.close();
  console.log('✅ Database initialized');
}

function calculateFine(expectedTime, actualTime) {
  const diffMins = (new Date(actualTime) - new Date(expectedTime)) / 60000;
  return diffMins > 0 ? diffMins * 2 : 0; // Rs 2 per extra minute
}

function bookResource(db, { student_id, resource_id, admin_id, start_time, expected_end_time }) {
  // Mirrors: prevent_double_booking trigger
  const active = db.prepare(
    `SELECT COUNT(*) as cnt FROM BOOKING WHERE resource_id = ? AND status = 'Active'`
  ).get(resource_id);
  if (active.cnt > 0) throw new Error('Resource already booked! (double-booking prevented)');

  // Mirrors: book_resource procedure
  const result = db.prepare(`
    INSERT INTO BOOKING (student_id, resource_id, admin_id, start_time, expected_end_time, status)
    VALUES (?, ?, ?, ?, ?, 'Active')
  `).run(student_id, resource_id, admin_id, start_time, expected_end_time);

  db.prepare(`UPDATE RESOURCES SET status = 'InUse' WHERE resource_id = ?`).run(resource_id);
  return result.lastInsertRowid;
}

function releaseResource(db, { booking_id, actual_end_time }) {
  const booking = db.prepare(`SELECT * FROM BOOKING WHERE booking_id = ?`).get(booking_id);
  if (!booking) throw new Error('Booking not found');
  if (booking.status !== 'Active') throw new Error('Booking is not active');

  const durationMins = (new Date(actual_end_time) - new Date(booking.start_time)) / 60000;
  const fine = calculateFine(booking.expected_end_time, actual_end_time);

  // Mirrors: release_resource procedure
  db.prepare(`UPDATE BOOKING SET actual_end_time = ?, status = 'Completed' WHERE booking_id = ?`)
    .run(actual_end_time, booking_id);
  db.prepare(`UPDATE RESOURCES SET status = 'Available' WHERE resource_id = ?`)
    .run(booking.resource_id);
  db.prepare(`INSERT INTO USAGE_LOG (booking_id, usage_duration, fine_amount) VALUES (?, ?, ?)`)
    .run(booking_id, durationMins, fine);
  if (fine > 0) {
    db.prepare(`UPDATE STUDENT SET penalty_due = penalty_due + ? WHERE student_id = ?`)
      .run(fine, booking.student_id);
  }
  return { duration: durationMins, fine };
}

module.exports = { getDb, initDb, bookResource, releaseResource, calculateFine };
