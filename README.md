# 🏠 Smart Hostel Resource Management System

> UCS310 — Database Management System | Group 2P13  
> Divya Chaudhary · Harshit Madhav Pachauri · Sawaransh Mittal

A full-stack web application for managing shared hostel resources — built on top of the Oracle PL/SQL schema designed for the DBMS course project.

---

## 📸 Features

| Feature | Description |
|---|---|
| 🔐 Admin Login | Secure admin authentication |
| 📊 Live Dashboard | Real-time stats — active bookings, availability, fines |
| ⬡ Resource Management | Add/remove resources, track status (Available / InUse) |
| 👤 Student Registry | Register students, track penalties |
| 📅 Booking System | Book resources with double-booking prevention (mirrors the Oracle trigger) |
| 🔓 Resource Release | Auto-calculates duration & fine on release (mirrors PL/SQL procedure) |
| 📜 Usage Logs | Full audit trail of all sessions |
| 📈 Analytics | Usage charts, penalty reports, hot resources |

---

## 🏗️ Architecture

```
hostel-resource-management-system/
├── backend/
│   ├── server.js      # Express REST API (all routes)
│   ├── db.js          # SQLite schema + business logic (mirrors Oracle PL/SQL)
│   ├── seed.js        # Initial data population
│   └── package.json
├── frontend/
│   └── public/
│       └── index.html  # Single-page dashboard (vanilla JS)
├── hostel-resource-management.sql   # Original Oracle SQL (for reference)
└── README.md
```

**Stack:**
- **Backend**: Node.js + Express
- **Database**: SQLite via `better-sqlite3` (mirrors the Oracle relational schema)
- **Frontend**: Vanilla HTML/CSS/JS — no framework needed

> **Why SQLite instead of Oracle?**  
> Oracle requires a licensed server installation. SQLite lets anyone clone and run this instantly with zero setup, while keeping the exact same relational schema, constraints, and business logic.

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org) v18 or higher

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/hostel-resource-management-system.git
cd hostel-resource-management-system
```

### 2. Install & seed
```bash
npm run setup
```
This installs dependencies and populates the database with sample data (2 admins, 4 students, 8 resources).

### 3. Start the server
```bash
npm start
```

Open **http://localhost:3000** in your browser.

**Login credentials:**
| Username | Password |
|---|---|
| admin1 | pass123 |
| admin2 | pass456 |

---

## 🔌 API Reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/admin/login` | Admin login |
| GET | `/api/students` | List all students |
| POST | `/api/students` | Add a student |
| DELETE | `/api/students/:id` | Remove a student |
| GET | `/api/resources` | List all resources |
| POST | `/api/resources` | Add a resource |
| DELETE | `/api/resources/:id` | Remove a resource |
| GET | `/api/bookings` | All bookings (with JOINs) |
| GET | `/api/bookings/active` | Active bookings only (mirrors `ACTIVE_BOOKINGS` view) |
| POST | `/api/bookings` | Create booking (mirrors `book_resource` procedure + `prevent_double_booking` trigger) |
| POST | `/api/bookings/:id/release` | Release resource (mirrors `release_resource` procedure) |
| GET | `/api/logs` | Usage log with JOINs |
| GET | `/api/analytics` | Stats, usage counts, penalties |

---

## 🗄️ Database Design

The SQLite schema is a direct translation of the Oracle relational schema from the project report:

```
STUDENT (student_id PK, name, hostel_block, room_no, phone_no, penalty_due)
RESOURCES (resource_id PK, resource_name, category, status, maxuse_limit)
ADMIN (admin_id PK, username, password)
BOOKING (booking_id PK, student_id FK, resource_id FK, admin_id FK,
         start_time, expected_end_time, actual_end_time, status)
USAGE_LOG (log_id PK, booking_id FK, usage_duration, fine_amount)
```

All tables are verified in **3NF** (see project report for normalization proof).

---

## 🔄 PL/SQL → Node.js Mapping

| Oracle PL/SQL | Node.js Implementation |
|---|---|
| `book_resource` procedure | `bookResource()` in `db.js` |
| `release_resource` procedure | `releaseResource()` in `db.js` |
| `calculate_fine` function | `calculateFine()` in `db.js` |
| `prevent_double_booking` trigger | Inline check in `bookResource()` |
| `ACTIVE_BOOKINGS` view | `/api/bookings/active` endpoint |
| COMMIT / ROLLBACK | SQLite transactions |

---

## 📚 References

- Elmasri & Navathe — *Fundamentals of Database Systems*, 7th Ed.
- [Oracle PL/SQL Reference](https://docs.oracle.com/en/database/oracle/oracle-database/21/lnpls/)
- [Original Oracle SQL file](./hostel-resource-management.sql)
