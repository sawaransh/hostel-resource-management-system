// seed.js - Populates the database with initial data (mirrors your SQL inserts)
const { getDb, initDb } = require('./db');

initDb();
const db = getDb();

try {
  // Clear existing data (safe for dev re-seeding)
  db.exec(`
    DELETE FROM USAGE_LOG;
    DELETE FROM BOOKING;
    DELETE FROM STUDENT;
    DELETE FROM RESOURCES;
    DELETE FROM ADMIN;
  `);

  // Students
  const addStudent = db.prepare(
    `INSERT OR IGNORE INTO STUDENT VALUES (?, ?, ?, ?, ?, 0)`
  );
  addStudent.run(1, 'Harshit Madhav', 'A', '101', '9876543210');
  addStudent.run(2, 'Rahul Sharma',   'B', '202', '9876500000');
  addStudent.run(3, 'Divya Chaudhary','C', '305', '9123456789');
  addStudent.run(4, 'Sawaransh Mittal','A','108', '9988776655');

  // Admins
  const addAdmin = db.prepare(`INSERT OR IGNORE INTO ADMIN VALUES (?, ?, ?)`);
  addAdmin.run(1, 'admin1', 'pass123');
  addAdmin.run(2, 'admin2', 'pass456');

  // Resources
  const addResource = db.prepare(`INSERT OR IGNORE INTO RESOURCES VALUES (?, ?, ?, ?, ?)`);
  addResource.run(1, 'Washing Machine 1', 'Appliance', 'Available', 60);
  addResource.run(2, 'Washing Machine 2', 'Appliance', 'Available', 60);
  addResource.run(3, 'Microwave 1',       'Appliance', 'Available', 15);
  addResource.run(4, 'Study Room A',      'Room',      'Available', 120);
  addResource.run(5, 'Study Room B',      'Room',      'Available', 120);
  addResource.run(6, 'Table Tennis',      'Sports',    'Available', 45);
  addResource.run(7, 'Football',          'Sports',    'Available', 90);
  addResource.run(8, 'Badminton Court',   'Sports',    'Available', 60);

  db.close();
  console.log('✅ Database seeded successfully!');
} catch (err) {
  console.error('❌ Seed error:', err.message);
  db.close();
}
