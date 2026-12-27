import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'lifelink.sqlite');

let SQL = null;
let db = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function saveDb() {
  if (!db) return;
  ensureDir();
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

export async function getDb() {
  if (db) return db;
  if (!SQL) {
    SQL = await initSqlJs();
  }
  ensureDir();
  if (fs.existsSync(DB_PATH)) {
    const buf = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
  }
  initSchema(db);
  return db;
}

export function initSchema(database) {
  database.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('donor','patient','admin')),
      password_hash TEXT NOT NULL,
      email_verified INTEGER DEFAULT 0,
      phone_verified INTEGER DEFAULT 0,
      is_verified INTEGER DEFAULT 0,
      age INTEGER,
      blood_group TEXT,
      city TEXT,
      location TEXT,
      lat REAL,
      lng REAL,
      availability TEXT DEFAULT 'available' CHECK (availability IN ('available','unavailable')),
      last_donation_date TEXT,
      total_donations INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT DEFAULT 'Blood Bank',
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      hours TEXT DEFAULT 'Open 24/7',
      verified INTEGER DEFAULT 1,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blood_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL,
      blood_group TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 0,
      batch_code TEXT UNIQUE NOT NULL,
      collection_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      status TEXT DEFAULT 'active' CHECK (status IN ('active','reserved','expired','used')),
      notes TEXT,
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blood_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT UNIQUE NOT NULL,
      requester_id INTEGER,
      patient_name TEXT NOT NULL,
      patient_age INTEGER,
      patient_gender TEXT,
      blood_group TEXT NOT NULL,
      units INTEGER NOT NULL,
      emergency_level TEXT NOT NULL CHECK (emergency_level IN ('normal','urgent','critical')),
      hospital_id INTEGER,
      hospital_name TEXT NOT NULL,
      city TEXT NOT NULL,
      location TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_email TEXT,
      required_date TEXT NOT NULL,
      notes TEXT,
      status TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','donor_found','completed','cancelled')),
      assigned_donor_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_donor_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS donation_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      donor_id INTEGER NOT NULL,
      response TEXT NOT NULL CHECK (response IN ('accepted','rejected')),
      message TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE (request_id, donor_id),
      FOREIGN KEY (request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS donation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      certificate_code TEXT UNIQUE NOT NULL,
      donor_id INTEGER NOT NULL,
      hospital_id INTEGER,
      hospital_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      units INTEGER DEFAULT 1,
      donation_date TEXT NOT NULL,
      recipient_ref TEXT,
      status TEXT DEFAULT 'completed',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      role_target TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT DEFAULT 'info' CHECK (category IN ('emergency','request','inventory','donation','info')),
      is_read INTEGER DEFAULT 0,
      link_tab TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      target TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('email_verify','phone_verify','password_reset')),
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER,
      sender_name TEXT NOT NULL,
      sender_contact TEXT NOT NULL,
      target_type TEXT NOT NULL CHECK (target_type IN ('donor','hospital')),
      target_id INTEGER NOT NULL,
      target_name TEXT NOT NULL,
      subject TEXT,
      body TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      topic TEXT DEFAULT 'General Inquiry',
      message TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ambulance_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispatch_code TEXT UNIQUE NOT NULL,
      requester_id INTEGER,
      patient_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      ambulance_type TEXT NOT NULL DEFAULT 'ALS',
      emergency_reason TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      city TEXT NOT NULL,
      destination_hospital TEXT,
      blood_needed TEXT,
      eta_minutes INTEGER DEFAULT 10,
      assigned_unit TEXT,
      status TEXT DEFAULT 'dispatched' CHECK (status IN ('dispatched','en_route','arrived','completed','cancelled')),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);
}

// Helper utilities to make sql.js ergonomic and clean
export function queryAll(database, sql, params = []) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

export function queryOne(database, sql, params = []) {
  const rows = queryAll(database, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runSql(database, sql, params = []) {
  database.run(sql, params);
  const lastIdRow = queryOne(database, 'SELECT last_insert_rowid() as id');
  const changesRow = queryOne(database, 'SELECT changes() as changes');
  saveDb();
  return {
    lastInsertRowid: lastIdRow ? lastIdRow.id : null,
    changes: changesRow ? changesRow.changes : 0,
  };
}

export function resetDbFile() {
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
  db = null;
}
