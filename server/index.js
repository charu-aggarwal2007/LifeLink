import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getDb, queryAll, queryOne, runSql } from './db.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  sanitizeUser,
  optionalAuth,
  requireAuth,
  requireRole,
  generateOtpCode,
} from './auth.js';
import { seedIfEmpty } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const CITY_COORDS = {
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Bengaluru: [12.9716, 77.5946],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Chennai: [13.0827, 80.2707],
};

function haversineKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v == null || Number.isNaN(Number(v)))) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function createNotification(db, { user_id = null, role_target = 'all', title, message, category = 'info', link_tab = null }) {
  runSql(
    db,
    `INSERT INTO notifications (user_id, role_target, title, message, category, link_tab)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [user_id, role_target, title, message, category, link_tab]
  );
}

function daysBetweenToday(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
}

function buildInventorySummary(db) {
  const rows = queryAll(
    db,
    `SELECT bi.*, h.name as hospital_name, h.city as hospital_city
     FROM blood_inventory bi
     JOIN hospitals h ON h.id = bi.hospital_id
     ORDER BY bi.expiry_date ASC`
  );

  const summary = BLOOD_GROUPS.map((group) => {
    const groupBatches = rows.filter((r) => r.blood_group === group);
    let availableUnits = 0;
    let expiringSoonUnits = 0;
    let expiredUnits = 0;
    let nearestExpiry = null;
    let lastUpdated = null;

    for (const b of groupBatches) {
      const daysLeft = daysBetweenToday(b.expiry_date);
      if (b.status === 'expired' || daysLeft < 0) {
        expiredUnits += Number(b.units || 0);
      } else if (b.status === 'active') {
        availableUnits += Number(b.units || 0);
        if (daysLeft <= 7) expiringSoonUnits += Number(b.units || 0);
        if (!nearestExpiry || b.expiry_date < nearestExpiry) nearestExpiry = b.expiry_date;
      }
      if (!lastUpdated || b.updated_at > lastUpdated) lastUpdated = b.updated_at;
    }

    const stockStatus =
      availableUnits <= 10 ? 'critical' : availableUnits <= 22 ? 'low' : 'healthy';

    return {
      blood_group: group,
      units: availableUnits,
      expiring_soon_units: expiringSoonUnits,
      expired_units: expiredUnits,
      batch_count: groupBatches.filter((b) => b.status === 'active' && daysBetweenToday(b.expiry_date) >= 0).length,
      nearest_expiry: nearestExpiry,
      last_updated: lastUpdated || new Date().toISOString(),
      stock_status: stockStatus,
      capacity_pct: Math.min(100, Math.round((availableUnits / 75) * 100)),
    };
  });

  const batches = rows.map((b) => {
    const daysLeft = daysBetweenToday(b.expiry_date);
    const derivedStatus =
      b.status === 'used'
        ? 'used'
        : b.status === 'expired' || daysLeft < 0
          ? 'expired'
          : daysLeft <= 7
            ? 'expiring_soon'
            : b.status;
    return { ...b, days_to_expiry: daysLeft, derived_status: derivedStatus };
  });

  const alerts = [];
  for (const s of summary) {
    if (s.stock_status === 'critical') {
      alerts.push({
        type: 'critical_stock',
        severity: 'critical',
        blood_group: s.blood_group,
        message: `${s.blood_group} blood stock is critically low (${s.units} units remaining).`,
      });
    } else if (s.stock_status === 'low') {
      alerts.push({
        type: 'low_stock',
        severity: 'warning',
        blood_group: s.blood_group,
        message: `${s.blood_group} stock is running low (${s.units} units available).`,
      });
    }
  }
  const expiringBatches = batches.filter((b) => b.derived_status === 'expiring_soon');
  const expiredBatches = batches.filter((b) => b.derived_status === 'expired');
  if (expiringBatches.length > 0) {
    alerts.push({
      type: 'expiring',
      severity: 'warning',
      message: `${expiringBatches.length} active batch(es) will expire within 7 days.`,
    });
  }
  if (expiredBatches.length > 0) {
    alerts.push({
      type: 'expired',
      severity: 'critical',
      message: `${expiredBatches.length} batch(es) are past expiry date and flagged for quarantine.`,
    });
  }

  return { summary, batches, alerts };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(optionalAuth);

// --- Health & Public Overview ---
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'LifeLink API', time: new Date().toISOString() });
});

app.get('/api/public/stats', async (_req, res) => {
  const db = await getDb();
  const donors = queryOne(db, "SELECT COUNT(*) as cnt FROM users WHERE role = 'donor'")?.cnt || 0;
  const completedRequests =
    queryOne(db, "SELECT COUNT(*) as cnt FROM blood_requests WHERE status = 'completed'")?.cnt || 0;
  const totalDonations =
    queryOne(db, 'SELECT COALESCE(SUM(units),0) as cnt FROM donation_history')?.cnt || 0;
  const banks = queryOne(db, 'SELECT COUNT(*) as cnt FROM hospitals')?.cnt || 0;
  const { summary } = buildInventorySummary(db);
  const totalUnits = summary.reduce((acc, s) => acc + s.units, 0);

  res.json({
    registered_donors: donors,
    requests_fulfilled: completedRequests,
    partner_blood_banks: banks,
    lives_supported: (totalDonations + completedRequests) * 3,
    total_units_available: totalUnits,
    // Display figures combine live database records + realistic network totals for landing page storytelling
    network_metrics: {
      donors_display: 14820 + donors,
      requests_fulfilled_display: 9412 + completedRequests,
      blood_banks_display: 118 + banks,
      lives_supported_display: 28640 + (totalDonations + completedRequests) * 3,
    },
    inventory_summary: summary,
  });
});

app.post('/api/contact', async (req, res) => {
  const { name, email, phone, topic, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  const db = await getDb();
  runSql(
    db,
    'INSERT INTO contact_messages (name, email, phone, topic, message) VALUES (?, ?, ?, ?, ?)',
    [name.trim(), email.trim(), phone || '', topic || 'General Inquiry', message.trim()]
  );
  createNotification(db, {
    role_target: 'admin',
    title: `New Support Message: ${topic || 'General Inquiry'}`,
    message: `${name.trim()} (${email.trim()}) submitted an inquiry.`,
    category: 'info',
    link_tab: 'admin',
  });
  res.status(201).json({ success: true, message: 'Message sent. Our care team will reply shortly.' });
});

// --- Authentication Routes ---
app.post('/api/auth/register', async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = 'donor',
      age,
      blood_group,
      city,
      location,
    } = req.body || {};

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ error: 'Name, email, phone number, and password are required.' });
    }
    if (!['donor', 'patient'].includes(role)) {
      return res.status(400).json({ error: 'Please select Donor or Patient account role.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (role === 'donor') {
      const numericAge = Number(age);
      if (!blood_group || !BLOOD_GROUPS.includes(blood_group)) {
        return res.status(400).json({ error: 'Please select a valid blood group.' });
      }
      if (!numericAge || numericAge < 18 || numericAge > 65) {
        return res.status(400).json({ error: 'Blood donors must be between 18 and 65 years old.' });
      }
    }

    const db = await getDb();
    const existing = queryOne(db, 'SELECT id FROM users WHERE lower(email) = lower(?)', [email.trim()]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const coords = CITY_COORDS[city] || [19.076, 72.8777];
    const jitter = () => (Math.random() - 0.5) * 0.08;
    const passwordHash = hashPassword(password);

    const result = runSql(
      db,
      `INSERT INTO users (email, phone, name, role, password_hash, email_verified, phone_verified, is_verified, age, blood_group, city, location, lat, lng, availability)
       VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?, ?, 'available')`,
      [
        email.trim().toLowerCase(),
        phone.trim(),
        name.trim(),
        role,
        passwordHash,
        age ? Number(age) : null,
        blood_group || null,
        city || 'Mumbai',
        location || city || 'Central',
        coords[0] + jitter(),
        coords[1] + jitter(),
      ]
    );

    const emailCode = generateOtpCode();
    const phoneCode = generateOtpCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    runSql(
      db,
      'INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)',
      [result.lastInsertRowid, email.trim().toLowerCase(), 'email_verify', emailCode, expiresAt]
    );
    runSql(
      db,
      'INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)',
      [result.lastInsertRowid, phone.trim(), 'phone_verify', phoneCode, expiresAt]
    );

    const user = sanitizeUser(queryOne(db, 'SELECT * FROM users WHERE id = ?', [result.lastInsertRowid]));
    const token = signToken({ id: user.id, role: user.role, email: user.email });

    createNotification(db, {
      user_id: user.id,
      role_target: user.role,
      title: 'Welcome to LifeLink',
      message: 'Please verify your email and mobile number to unlock full verified status.',
      category: 'info',
      link_tab: 'settings',
    });
    if (role === 'donor') {
      createNotification(db, {
        role_target: 'admin',
        title: `New Donor Registered: ${user.name}`,
        message: `${user.blood_group} donor in ${user.city} is awaiting profile verification.`,
        category: 'info',
        link_tab: 'admin',
      });
    }

    res.status(201).json({
      token,
      user,
      demo_verification_codes: { email_code: emailCode, phone_code: phoneCode },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const db = await getDb();
  const user = queryOne(db, 'SELECT * FROM users WHERE lower(email) = lower(?)', [email.trim()]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const safeUser = sanitizeUser(user);
  const token = signToken({ id: safeUser.id, role: safeUser.role, email: safeUser.email });
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/send-otp', requireAuth, async (req, res) => {
  const { purpose = 'email_verify' } = req.body || {};
  if (!['email_verify', 'phone_verify'].includes(purpose)) {
    return res.status(400).json({ error: 'Invalid verification purpose.' });
  }
  const db = await getDb();
  const code = generateOtpCode();
  const target = purpose === 'email_verify' ? req.user.email : req.user.phone;
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  runSql(
    db,
    'INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, target, purpose, code, expiresAt]
  );
  res.json({
    sent: true,
    target,
    demo_code: code,
    message: `Verification code generated for ${target}.`,
  });
});

app.post('/api/auth/verify-otp', requireAuth, async (req, res) => {
  const { purpose, code } = req.body || {};
  if (!purpose || !code) {
    return res.status(400).json({ error: 'Verification purpose and 6-digit code are required.' });
  }
  const db = await getDb();
  const otp = queryOne(
    db,
    `SELECT * FROM otp_codes
     WHERE user_id = ? AND purpose = ? AND code = ? AND used = 0
     ORDER BY id DESC LIMIT 1`,
    [req.user.id, purpose, String(code).trim()]
  );
  if (!otp) {
    return res.status(400).json({ error: 'Invalid or expired verification code.' });
  }
  runSql(db, 'UPDATE otp_codes SET used = 1 WHERE id = ?', [otp.id]);
  if (purpose === 'email_verify') {
    runSql(db, "UPDATE users SET email_verified = 1, updated_at = datetime('now') WHERE id = ?", [req.user.id]);
  } else if (purpose === 'phone_verify') {
    runSql(db, "UPDATE users SET phone_verified = 1, updated_at = datetime('now') WHERE id = ?", [req.user.id]);
  }
  const updated = queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (updated.email_verified && updated.phone_verified && updated.role === 'donor') {
    runSql(db, "UPDATE users SET is_verified = 1, updated_at = datetime('now') WHERE id = ?", [req.user.id]);
  }
  const refreshed = sanitizeUser(queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]));
  res.json({ verified: true, user: refreshed });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Please enter your registered email address.' });
  const db = await getDb();
  const user = queryOne(db, 'SELECT id, email FROM users WHERE lower(email) = lower(?)', [email.trim()]);
  if (!user) {
    return res.status(404).json({ error: 'No account found with that email address.' });
  }
  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  runSql(
    db,
    'INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)',
    [user.id, user.email, 'password_reset', code, expiresAt]
  );
  res.json({
    sent: true,
    demo_code: code,
    message: 'Password reset code generated (shown for demo).',
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, code, newPassword } = req.body || {};
  if (!email || !code || !newPassword) {
    return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const db = await getDb();
  const user = queryOne(db, 'SELECT id FROM users WHERE lower(email) = lower(?)', [email.trim()]);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const otp = queryOne(
    db,
    `SELECT * FROM otp_codes
     WHERE user_id = ? AND purpose = 'password_reset' AND code = ? AND used = 0
     ORDER BY id DESC LIMIT 1`,
    [user.id, String(code).trim()]
  );
  if (!otp) return res.status(400).json({ error: 'Invalid or expired reset code.' });
  runSql(db, 'UPDATE otp_codes SET used = 1 WHERE id = ?', [otp.id]);
  runSql(db, "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?", [
    hashPassword(newPassword),
    user.id,
  ]);
  res.json({ success: true, message: 'Password updated successfully. You can now sign in.' });
});

app.put('/api/users/profile', requireAuth, async (req, res) => {
  const { name, phone, age, blood_group, city, location, availability } = req.body || {};
  const db = await getDb();
  const coords = city ? CITY_COORDS[city] : null;
  runSql(
    db,
    `UPDATE users SET
      name = COALESCE(?, name),
      phone = COALESCE(?, phone),
      age = COALESCE(?, age),
      blood_group = COALESCE(?, blood_group),
      city = COALESCE(?, city),
      location = COALESCE(?, location),
      lat = COALESCE(?, lat),
      lng = COALESCE(?, lng),
      availability = COALESCE(?, availability),
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      name?.trim() || null,
      phone?.trim() || null,
      age ? Number(age) : null,
      blood_group && BLOOD_GROUPS.includes(blood_group) ? blood_group : null,
      city || null,
      location?.trim() || null,
      coords ? coords[0] : null,
      coords ? coords[1] : null,
      availability && ['available', 'unavailable'].includes(availability) ? availability : null,
      req.user.id,
    ]
  );
  const updated = sanitizeUser(queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]));
  res.json({ user: updated });
});

// --- Dashboard Overview ---
app.get('/api/dashboard/overview', requireAuth, async (req, res) => {
  const db = await getDb();
  const { summary, alerts } = buildInventorySummary(db);
  const totalUnits = summary.reduce((s, x) => s + x.units, 0);
  const totalDonors = queryOne(db, "SELECT COUNT(*) as cnt FROM users WHERE role = 'donor'")?.cnt || 0;
  const availableDonors =
    queryOne(db, "SELECT COUNT(*) as cnt FROM users WHERE role = 'donor' AND availability = 'available'")?.cnt || 0;
  const totalRequests = queryOne(db, 'SELECT COUNT(*) as cnt FROM blood_requests')?.cnt || 0;
  const pendingRequests =
    queryOne(db, "SELECT COUNT(*) as cnt FROM blood_requests WHERE status = 'pending'")?.cnt || 0;
  const completedDonations = queryOne(db, 'SELECT COUNT(*) as cnt FROM donation_history')?.cnt || 0;
  const partnerBanks = queryOne(db, 'SELECT COUNT(*) as cnt FROM hospitals')?.cnt || 0;

  const recentRequests = queryAll(
    db,
    `SELECT * FROM blood_requests ORDER BY
      CASE emergency_level WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
      created_at DESC
     LIMIT 6`
  );

  const emergencyRequests = queryAll(
    db,
    `SELECT * FROM blood_requests
     WHERE emergency_level IN ('critical','urgent') AND status IN ('pending','approved','donor_found')
     ORDER BY CASE emergency_level WHEN 'critical' THEN 1 ELSE 2 END, required_date ASC
     LIMIT 5`
  );

  // Activity chart (6 months realistic trend blended with real DB donations count)
  const monthlyActivity = [
    { month: 'Jul', donations: 42, requests: 38, fulfilled: 35 },
    { month: 'Aug', donations: 58, requests: 49, fulfilled: 46 },
    { month: 'Sep', donations: 51, requests: 44, fulfilled: 41 },
    { month: 'Oct', donations: 67, requests: 58, fulfilled: 54 },
    { month: 'Nov', donations: 74, requests: 61, fulfilled: 59 },
    { month: 'Dec', donations: 72 + completedDonations, requests: 56 + totalRequests, fulfilled: 61 + completedDonations },
  ];

  // Donor-specific nearby requests
  let myMatches = [];
  let myDonationsCount = 0;
  if (req.user.role === 'donor') {
    myDonationsCount =
      queryOne(db, 'SELECT COUNT(*) as cnt FROM donation_history WHERE donor_id = ?', [req.user.id])?.cnt || 0;
    const rawNearby = queryAll(
      db,
      `SELECT br.*, dm.response as my_response
       FROM blood_requests br
       LEFT JOIN donation_matches dm ON dm.request_id = br.id AND dm.donor_id = ?
       WHERE br.status IN ('pending','approved')
       ORDER BY CASE WHEN br.blood_group = ? THEN 0 ELSE 1 END,
                CASE WHEN lower(br.city) = lower(?) THEN 0 ELSE 1 END,
                CASE br.emergency_level WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END
       LIMIT 5`,
      [req.user.id, req.user.blood_group || '', req.user.city || '']
    );
    myMatches = rawNearby;
  }

  let myRequestsCount = 0;
  if (req.user.role === 'patient') {
    myRequestsCount =
      queryOne(db, 'SELECT COUNT(*) as cnt FROM blood_requests WHERE requester_id = ?', [req.user.id])?.cnt || 0;
  }

  res.json({
    kpis: {
      total_donors: totalDonors,
      available_donors: availableDonors,
      total_requests: totalRequests,
      pending_requests: pendingRequests,
      total_units_available: totalUnits,
      completed_donations: completedDonations,
      partner_banks: partnerBanks,
      my_donations: myDonationsCount,
      my_requests: myRequestsCount,
    },
    inventory_summary: summary,
    alerts,
    recent_requests: recentRequests,
    emergency_requests: emergencyRequests,
    monthly_activity: monthlyActivity,
    my_matches: myMatches,
  });
});

// --- Find Blood (Combined Verified Blood Banks + Individual Donors) ---
app.get('/api/find-blood', async (req, res) => {
  const { blood_group, city, hospital_id, source = 'all', q } = req.query;
  const db = await getDb();
  const refCity = city && CITY_COORDS[city] ? city : req.user?.city || 'Mumbai';
  const [refLat, refLng] = CITY_COORDS[refCity] || [19.076, 72.8777];

  const results = [];

  if (source === 'all' || source === 'banks') {
    let bankSql = `
      SELECT h.*, bi.blood_group, SUM(bi.units) as units_available, MIN(bi.expiry_date) as nearest_expiry,
             MAX(bi.updated_at) as last_updated
      FROM hospitals h
      JOIN blood_inventory bi ON bi.hospital_id = h.id
      WHERE bi.status = 'active' AND date(bi.expiry_date) >= date('now')
    `;
    const params = [];
    if (blood_group && blood_group !== 'ALL') {
      bankSql += ' AND bi.blood_group = ?';
      params.push(blood_group);
    }
    if (city && city !== 'ALL') {
      bankSql += ' AND (lower(h.city) LIKE ? OR lower(h.address) LIKE ?)';
      params.push(`%${city.toLowerCase()}%`, `%${city.toLowerCase()}%`);
    }
    if (hospital_id && hospital_id !== 'ALL') {
      bankSql += ' AND h.id = ?';
      params.push(Number(hospital_id));
    }
    if (q) {
      bankSql += ' AND (lower(h.name) LIKE ? OR lower(h.city) LIKE ? OR lower(h.address) LIKE ?)';
      params.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    }
    bankSql += ' GROUP BY h.id, bi.blood_group ORDER BY units_available DESC';

    const bankRows = queryAll(db, bankSql, params);
    for (const r of bankRows) {
      results.push({
        id: `bank-${r.id}-${r.blood_group}`,
        source_type: 'blood_bank',
        target_id: r.id,
        name: r.name,
        subtitle: r.type,
        blood_group: r.blood_group,
        units_available: Number(r.units_available),
        verified: Boolean(r.verified),
        availability: Number(r.units_available) <= 4 ? 'low_stock' : 'in_stock',
        city: r.city,
        location: r.address,
        phone: r.phone,
        email: r.email,
        hours: r.hours,
        nearest_expiry: r.nearest_expiry,
        last_updated: r.last_updated,
        distance_km: haversineKm(refLat, refLng, r.lat, r.lng),
        lat: r.lat,
        lng: r.lng,
      });
    }
  }

  if (source === 'all' || source === 'donors') {
    let donorSql = `
      SELECT id, name, age, blood_group, city, location, phone, email, lat, lng,
             availability, is_verified, last_donation_date, total_donations, updated_at
      FROM users
      WHERE role = 'donor'
    `;
    const params = [];
    if (blood_group && blood_group !== 'ALL') {
      donorSql += ' AND blood_group = ?';
      params.push(blood_group);
    }
    if (city && city !== 'ALL') {
      donorSql += ' AND (lower(city) LIKE ? OR lower(location) LIKE ?)';
      params.push(`%${city.toLowerCase()}%`, `%${city.toLowerCase()}%`);
    }
    if (q) {
      donorSql += ' AND (lower(name) LIKE ? OR lower(city) LIKE ? OR lower(location) LIKE ?)';
      params.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    }
    donorSql += " ORDER BY CASE WHEN availability = 'available' THEN 0 ELSE 1 END, is_verified DESC";

    const donorRows = queryAll(db, donorSql, params);
    for (const d of donorRows) {
      results.push({
        id: `donor-${d.id}`,
        source_type: 'donor',
        target_id: d.id,
        name: d.name,
        subtitle: `Individual Donor • ${d.age || 28} yrs`,
        blood_group: d.blood_group,
        units_available: 1,
        verified: Boolean(d.is_verified),
        availability: d.availability,
        city: d.city,
        location: d.location,
        phone: d.phone,
        email: d.email,
        last_donation_date: d.last_donation_date,
        total_donations: d.total_donations,
        last_updated: d.updated_at,
        distance_km: haversineKm(refLat, refLng, d.lat, d.lng),
        lat: d.lat,
        lng: d.lng,
      });
    }
  }

  results.sort((a, b) => {
    // Verified blood banks first, then available donors, then distance
    if (a.source_type !== b.source_type) return a.source_type === 'blood_bank' ? -1 : 1;
    if (a.verified !== b.verified) return a.verified ? -1 : 1;
    return (a.distance_km ?? 9999) - (b.distance_km ?? 9999);
  });

  res.json({ results, count: results.length });
});

// --- Contact Donor or Blood Bank ---
app.post('/api/messages', async (req, res) => {
  const { target_type, target_id, target_name, sender_name, sender_contact, subject, body } = req.body || {};
  if (!target_type || !target_id || !body) {
    return res.status(400).json({ error: 'Recipient and message body are required.' });
  }
  const db = await getDb();
  const sName = sender_name || req.user?.name || 'LifeLink User';
  const sContact = sender_contact || req.user?.phone || req.user?.email || 'Not provided';
  runSql(
    db,
    `INSERT INTO messages (sender_id, sender_name, sender_contact, target_type, target_id, target_name, subject, body)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user?.id || null, sName, sContact, target_type, Number(target_id), target_name || '', subject || 'Blood Inquiry', body.trim()]
  );

  if (target_type === 'donor') {
    createNotification(db, {
      user_id: Number(target_id),
      role_target: 'donor',
      title: `New Blood Inquiry from ${sName}`,
      message: `${body.trim().slice(0, 110)} (Contact: ${sContact})`,
      category: 'request',
      link_tab: 'notifications',
    });
  } else {
    createNotification(db, {
      role_target: 'admin',
      title: `Blood Bank Inquiry: ${target_name}`,
      message: `${sName} sent a message: ${body.trim().slice(0, 100)}`,
      category: 'info',
      link_tab: 'admin',
    });
  }
  res.status(201).json({ success: true, message: 'Message delivered successfully.' });
});

// --- Blood Inventory ---
app.get('/api/inventory', async (_req, res) => {
  const db = await getDb();
  res.json(buildInventorySummary(db));
});

app.post('/api/inventory', requireRole('admin'), async (req, res) => {
  const { hospital_id, blood_group, units, batch_code, collection_date, expiry_date, notes } = req.body || {};
  if (!hospital_id || !blood_group || !units || !collection_date || !expiry_date) {
    return res.status(400).json({ error: 'All required batch fields must be provided.' });
  }
  const db = await getDb();
  const code = batch_code?.trim() || `BC-${Math.floor(10000 + Math.random() * 90000)}`;
  const status = daysBetweenToday(expiry_date) < 0 ? 'expired' : 'active';
  try {
    const result = runSql(
      db,
      `INSERT INTO blood_inventory (hospital_id, blood_group, units, batch_code, collection_date, expiry_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [Number(hospital_id), blood_group, Number(units), code, collection_date, expiry_date, status, notes || '']
    );
    const created = queryOne(db, 'SELECT * FROM blood_inventory WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({ batch: created });
  } catch (err) {
    res.status(400).json({ error: 'Batch code must be unique.' });
  }
});

app.put('/api/inventory/:id', requireRole('admin'), async (req, res) => {
  const { units, status, expiry_date, notes } = req.body || {};
  const db = await getDb();
  const existing = queryOne(db, 'SELECT * FROM blood_inventory WHERE id = ?', [Number(req.params.id)]);
  if (!existing) return res.status(404).json({ error: 'Inventory batch not found.' });
  runSql(
    db,
    `UPDATE blood_inventory SET
      units = COALESCE(?, units),
      status = COALESCE(?, status),
      expiry_date = COALESCE(?, expiry_date),
      notes = COALESCE(?, notes),
      updated_at = datetime('now')
     WHERE id = ?`,
    [units != null ? Number(units) : null, status || null, expiry_date || null, notes ?? null, Number(req.params.id)]
  );
  res.json({ batch: queryOne(db, 'SELECT * FROM blood_inventory WHERE id = ?', [Number(req.params.id)]) });
});

app.delete('/api/inventory/:id', requireRole('admin'), async (req, res) => {
  const db = await getDb();
  runSql(db, 'DELETE FROM blood_inventory WHERE id = ?', [Number(req.params.id)]);
  res.json({ deleted: true });
});

// --- Donors Directory ---
app.get('/api/donors', async (req, res) => {
  const { blood_group, city, availability, verified, q } = req.query;
  const db = await getDb();
  let sql = `
    SELECT id, name, email, phone, age, blood_group, city, location, availability,
           is_verified, email_verified, phone_verified, last_donation_date, total_donations, created_at
    FROM users WHERE role = 'donor'
  `;
  const params = [];
  if (blood_group && blood_group !== 'ALL') {
    sql += ' AND blood_group = ?';
    params.push(blood_group);
  }
  if (city && city !== 'ALL') {
    sql += ' AND lower(city) LIKE ?';
    params.push(`%${city.toLowerCase()}%`);
  }
  if (availability && availability !== 'ALL') {
    sql += ' AND availability = ?';
    params.push(availability);
  }
  if (verified === 'true') sql += ' AND is_verified = 1';
  if (verified === 'false') sql += ' AND is_verified = 0';
  if (q) {
    sql += ' AND (lower(name) LIKE ? OR lower(city) LIKE ? OR lower(location) LIKE ? OR lower(blood_group) LIKE ?)';
    const like = `%${q.toLowerCase()}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY is_verified DESC, total_donations DESC';
  const rows = queryAll(db, sql, params).map((d) => ({
    ...d,
    is_verified: Boolean(d.is_verified),
    email_verified: Boolean(d.email_verified),
    phone_verified: Boolean(d.phone_verified),
  }));
  res.json({ donors: rows });
});

// --- Blood Requests ---
app.get('/api/requests', async (req, res) => {
  const { status, blood_group, emergency_level, city, mine } = req.query;
  const db = await getDb();
  let sql = `
    SELECT br.*, u.name as assigned_donor_name, u.phone as assigned_donor_phone
    FROM blood_requests br
    LEFT JOIN users u ON u.id = br.assigned_donor_id
    WHERE 1=1
  `;
  const params = [];
  if (status && status !== 'ALL') {
    sql += ' AND br.status = ?';
    params.push(status);
  }
  if (blood_group && blood_group !== 'ALL') {
    sql += ' AND br.blood_group = ?';
    params.push(blood_group);
  }
  if (emergency_level && emergency_level !== 'ALL') {
    sql += ' AND br.emergency_level = ?';
    params.push(emergency_level);
  }
  if (city && city !== 'ALL') {
    sql += ' AND lower(br.city) LIKE ?';
    params.push(`%${city.toLowerCase()}%`);
  }
  if (mine === 'true' && req.user) {
    sql += ' AND br.requester_id = ?';
    params.push(req.user.id);
  }
  sql += ` ORDER BY
    CASE WHEN br.status IN ('pending','approved','donor_found') THEN 0 ELSE 1 END,
    CASE br.emergency_level WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
    br.created_at DESC`;

  const rows = queryAll(db, sql, params);

  // Annotate donor's own accept/reject response if signed in as donor
  if (req.user?.role === 'donor') {
    const matches = queryAll(db, 'SELECT request_id, response FROM donation_matches WHERE donor_id = ?', [req.user.id]);
    const matchMap = new Map(matches.map((m) => [m.request_id, m.response]));
    for (const r of rows) r.my_response = matchMap.get(r.id) || null;
  }

  res.json({ requests: rows });
});

app.post('/api/requests', async (req, res) => {
  const {
    patient_name,
    patient_age,
    patient_gender,
    blood_group,
    units,
    emergency_level = 'normal',
    hospital_id,
    hospital_name,
    city,
    location,
    contact_name,
    contact_phone,
    contact_email,
    required_date,
    notes,
  } = req.body || {};

  if (!patient_name || !blood_group || !units || !hospital_name || !city || !contact_phone || !required_date) {
    return res.status(400).json({ error: 'Please complete all required patient, blood, hospital, and contact fields.' });
  }
  if (!BLOOD_GROUPS.includes(blood_group)) {
    return res.status(400).json({ error: 'Invalid blood group.' });
  }
  const db = await getDb();
  const code = `REQ-2026-${Math.floor(1051 + Math.random() * 8900)}`;
  const result = runSql(
    db,
    `INSERT INTO blood_requests
      (request_code, requester_id, patient_name, patient_age, patient_gender, blood_group, units, emergency_level,
       hospital_id, hospital_name, city, location, contact_name, contact_phone, contact_email, required_date, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      code,
      req.user?.id || null,
      patient_name.trim(),
      patient_age ? Number(patient_age) : null,
      patient_gender || 'Other',
      blood_group,
      Number(units),
      ['normal', 'urgent', 'critical'].includes(emergency_level) ? emergency_level : 'normal',
      hospital_id ? Number(hospital_id) : null,
      hospital_name.trim(),
      city.trim(),
      (location || city).trim(),
      (contact_name || patient_name).trim(),
      contact_phone.trim(),
      contact_email || req.user?.email || '',
      required_date,
      notes || '',
    ]
  );

  const created = queryOne(db, 'SELECT * FROM blood_requests WHERE id = ?', [result.lastInsertRowid]);

  // Notify admins and matching donors
  createNotification(db, {
    role_target: 'admin',
    title: `${emergency_level === 'critical' ? 'CRITICAL' : emergency_level === 'urgent' ? 'Urgent' : 'New'} Request: ${blood_group} (${units} unit${units > 1 ? 's' : ''})`,
    message: `${patient_name} at ${hospital_name}, ${city} (${code}). Awaiting verification.`,
    category: emergency_level === 'critical' ? 'emergency' : 'request',
    link_tab: 'requests',
  });
  if (emergency_level !== 'normal') {
    createNotification(db, {
      role_target: 'donor',
      title: `${emergency_level === 'critical' ? 'Emergency' : 'Urgent'} ${blood_group} Needed in ${city}`,
      message: `${hospital_name} requires ${units} unit(s) by ${required_date}. Open Blood Requests to respond.`,
      category: 'emergency',
      link_tab: 'requests',
    });
  }

  res.status(201).json({ request: created });
});

app.post('/api/requests/:id/respond', requireRole('donor', 'admin'), async (req, res) => {
  const { response, message } = req.body || {};
  if (!['accepted', 'rejected'].includes(response)) {
    return res.status(400).json({ error: 'Response must be accepted or rejected.' });
  }
  const db = await getDb();
  const requestId = Number(req.params.id);
  const requestRow = queryOne(db, 'SELECT * FROM blood_requests WHERE id = ?', [requestId]);
  if (!requestRow) return res.status(404).json({ error: 'Blood request not found.' });

  const existing = queryOne(db, 'SELECT id FROM donation_matches WHERE request_id = ? AND donor_id = ?', [
    requestId,
    req.user.id,
  ]);
  if (existing) {
    runSql(db, 'UPDATE donation_matches SET response = ?, message = ? WHERE id = ?', [
      response,
      message || '',
      existing.id,
    ]);
  } else {
    runSql(
      db,
      'INSERT INTO donation_matches (request_id, donor_id, response, message) VALUES (?, ?, ?, ?)',
      [requestId, req.user.id, response, message || '']
    );
  }

  if (response === 'accepted') {
    runSql(
      db,
      "UPDATE blood_requests SET status = 'donor_found', assigned_donor_id = ?, updated_at = datetime('now') WHERE id = ?",
      [req.user.id, requestId]
    );
    if (requestRow.requester_id) {
      createNotification(db, {
        user_id: requestRow.requester_id,
        role_target: 'patient',
        title: `Donor Found for ${requestRow.request_code}!`,
        message: `${req.user.name} (${req.user.blood_group}) accepted your request and is ready to coordinate.`,
        category: 'donation',
        link_tab: 'requests',
      });
    }
    createNotification(db, {
      role_target: 'admin',
      title: `Donor Matched: ${requestRow.request_code}`,
      message: `${req.user.name} accepted ${requestRow.blood_group} request for ${requestRow.patient_name}.`,
      category: 'donation',
      link_tab: 'requests',
    });
  }

  res.json({
    success: true,
    request: queryOne(db, 'SELECT * FROM blood_requests WHERE id = ?', [requestId]),
  });
});

app.put('/api/requests/:id/status', requireAuth, async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['pending', 'approved', 'donor_found', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const db = await getDb();
  const row = queryOne(db, 'SELECT * FROM blood_requests WHERE id = ?', [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Request not found.' });

  if (req.user.role !== 'admin') {
    if (status === 'cancelled' && row.requester_id === req.user.id) {
      // Patient can cancel their own request
    } else {
      return res.status(403).json({ error: 'Only administrators can change this request status.' });
    }
  }

  runSql(db, "UPDATE blood_requests SET status = ?, updated_at = datetime('now') WHERE id = ?", [
    status,
    row.id,
  ]);

  // If completed and assigned donor exists, automatically record donation history & certificate
  if (status === 'completed' && row.assigned_donor_id) {
    const existingCert = queryOne(db, 'SELECT id FROM donation_history WHERE recipient_ref = ?', [row.request_code]);
    if (!existingCert) {
      const certCode = `CERT-BC-2026-${Math.floor(8900 + Math.random() * 1000)}`;
      const today = new Date().toISOString().slice(0, 10);
      runSql(
        db,
        `INSERT INTO donation_history (certificate_code, donor_id, hospital_id, hospital_name, blood_group, units, donation_date, recipient_ref, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
        [certCode, row.assigned_donor_id, row.hospital_id, row.hospital_name, row.blood_group, row.units, today, row.request_code]
      );
      runSql(
        db,
        'UPDATE users SET total_donations = total_donations + 1, last_donation_date = ? WHERE id = ?',
        [today, row.assigned_donor_id]
      );
      createNotification(db, {
        user_id: row.assigned_donor_id,
        role_target: 'donor',
        title: 'Donation Certificate Issued',
        message: `Thank you for completing ${row.request_code}! Certificate ${certCode} is now ready in Donation History.`,
        category: 'donation',
        link_tab: 'history',
      });
    }
  }

  if (row.requester_id) {
    createNotification(db, {
      user_id: row.requester_id,
      role_target: 'patient',
      title: `Request ${row.request_code} Updated`,
      message: `Status changed to ${status.replace('_', ' ').toUpperCase()}.`,
      category: 'request',
      link_tab: 'requests',
    });
  }

  res.json({ request: queryOne(db, 'SELECT * FROM blood_requests WHERE id = ?', [row.id]) });
});

// --- Hospitals & Blood Banks ---
app.get('/api/hospitals', async (req, res) => {
  const { city, blood_group } = req.query;
  const db = await getDb();
  let sql = 'SELECT * FROM hospitals WHERE 1=1';
  const params = [];
  if (city && city !== 'ALL') {
    sql += ' AND lower(city) LIKE ?';
    params.push(`%${city.toLowerCase()}%`);
  }
  sql += ' ORDER BY city ASC, name ASC';
  const hospitals = queryAll(db, sql, params);

  const inventoryRows = queryAll(
    db,
    "SELECT hospital_id, blood_group, SUM(units) as units FROM blood_inventory WHERE status = 'active' AND date(expiry_date) >= date('now') GROUP BY hospital_id, blood_group"
  );
  const invMap = new Map();
  for (const r of inventoryRows) {
    if (!invMap.has(r.hospital_id)) invMap.set(r.hospital_id, {});
    invMap.get(r.hospital_id)[r.blood_group] = Number(r.units);
  }

  let enriched = hospitals.map((h) => {
    const stock = invMap.get(h.id) || {};
    const total_units = Object.values(stock).reduce((a, b) => a + b, 0);
    return { ...h, verified: Boolean(h.verified), stock, total_units };
  });

  if (blood_group && blood_group !== 'ALL') {
    enriched = enriched.filter((h) => (h.stock[blood_group] || 0) > 0);
  }

  res.json({ hospitals: enriched });
});

app.post('/api/hospitals', requireRole('admin'), async (req, res) => {
  const { name, type, city, address, phone, email, hours, lat, lng } = req.body || {};
  if (!name || !city || !address || !phone) {
    return res.status(400).json({ error: 'Name, city, address, and phone are required.' });
  }
  const db = await getDb();
  const baseCoords = CITY_COORDS[city] || [19.076, 72.8777];
  const result = runSql(
    db,
    `INSERT INTO hospitals (name, type, city, address, phone, email, hours, verified, lat, lng)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [
      name.trim(),
      type || 'Hospital Blood Bank',
      city.trim(),
      address.trim(),
      phone.trim(),
      email || '',
      hours || 'Open 24/7',
      lat ? Number(lat) : baseCoords[0] + (Math.random() - 0.5) * 0.05,
      lng ? Number(lng) : baseCoords[1] + (Math.random() - 0.5) * 0.05,
    ]
  );
  res.status(201).json({ hospital: queryOne(db, 'SELECT * FROM hospitals WHERE id = ?', [result.lastInsertRowid]) });
});

app.delete('/api/hospitals/:id', requireRole('admin'), async (req, res) => {
  const db = await getDb();
  runSql(db, 'DELETE FROM hospitals WHERE id = ?', [Number(req.params.id)]);
  res.json({ deleted: true });
});

// --- Donation History & Certificates ---
app.get('/api/donations/history', requireAuth, async (req, res) => {
  const db = await getDb();
  let rows;
  if (req.user.role === 'admin') {
    rows = queryAll(
      db,
      `SELECT dh.*, u.name as donor_name, u.email as donor_email, u.city as donor_city
       FROM donation_history dh
       JOIN users u ON u.id = dh.donor_id
       ORDER BY dh.donation_date DESC`
    );
  } else {
    rows = queryAll(
      db,
      `SELECT dh.*, u.name as donor_name, u.email as donor_email, u.city as donor_city
       FROM donation_history dh
       JOIN users u ON u.id = dh.donor_id
       WHERE dh.donor_id = ?
       ORDER BY dh.donation_date DESC`,
      [req.user.id]
    );
  }
  res.json({ donations: rows });
});

// --- Notifications ---
app.get('/api/notifications', requireAuth, async (req, res) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT * FROM notifications
     WHERE user_id = ? OR (user_id IS NULL AND (role_target = 'all' OR role_target = ?))
     ORDER BY created_at DESC LIMIT 40`,
    [req.user.id, req.user.role]
  );
  const unread = rows.filter((n) => !n.is_read).length;
  res.json({
    notifications: rows.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
    unread_count: unread,
  });
});

app.put('/api/notifications/:id/read', requireAuth, async (req, res) => {
  const db = await getDb();
  runSql(db, 'UPDATE notifications SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);
  res.json({ success: true });
});

app.put('/api/notifications/read-all', requireAuth, async (req, res) => {
  const db = await getDb();
  runSql(
    db,
    `UPDATE notifications SET is_read = 1
     WHERE user_id = ? OR (user_id IS NULL AND (role_target = 'all' OR role_target = ?))`,
    [req.user.id, req.user.role]
  );
  res.json({ success: true });
});

// --- Admin Management & Analytics ---
app.get('/api/admin/overview', requireRole('admin'), async (_req, res) => {
  const db = await getDb();
  const users = queryAll(db, 'SELECT * FROM users ORDER BY created_at DESC').map(sanitizeUser);
  const donors = users.filter((u) => u.role === 'donor');
  const patients = users.filter((u) => u.role === 'patient');
  const requests = queryAll(db, 'SELECT * FROM blood_requests ORDER BY created_at DESC');
  const hospitals = queryAll(db, 'SELECT * FROM hospitals ORDER BY city ASC, name ASC');
  const { summary, batches, alerts } = buildInventorySummary(db);
  const donations = queryAll(db, 'SELECT * FROM donation_history ORDER BY donation_date DESC');

  const statusBreakdown = ['pending', 'approved', 'donor_found', 'completed', 'cancelled'].map((st) => ({
    name: st.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    key: st,
    value: requests.filter((r) => r.status === st).length,
  }));

  const demandVsSupply = BLOOD_GROUPS.map((bg) => ({
    blood_group: bg,
    supply: summary.find((s) => s.blood_group === bg)?.units || 0,
    demand: requests
      .filter((r) => r.blood_group === bg && r.status !== 'cancelled')
      .reduce((acc, r) => acc + Number(r.units || 0), 0),
  }));

  res.json({
    metrics: {
      total_donors: donors.length,
      total_patients: patients.length,
      total_requests: requests.length,
      pending_approvals: requests.filter((r) => r.status === 'pending').length,
      unverified_donors: donors.filter((d) => !d.is_verified).length,
      available_units: summary.reduce((s, x) => s + x.units, 0),
      completed_donations: donations.length,
      partner_hospitals: hospitals.length,
    },
    donors,
    patients,
    requests,
    hospitals: hospitals.map((h) => ({ ...h, verified: Boolean(h.verified) })),
    inventory_summary: summary,
    inventory_batches: batches,
    alerts,
    status_breakdown: statusBreakdown,
    demand_vs_supply: demandVsSupply,
    contact_messages: queryAll(db, 'SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 20'),
    ambulance_requests: queryAll(db, 'SELECT * FROM ambulance_requests ORDER BY created_at DESC LIMIT 30'),
  });
});

// --- Ambulance Dispatch & Emergency Response ---
app.get('/api/ambulance-requests', async (_req, res) => {
  const db = await getDb();
  const rows = queryAll(db, 'SELECT * FROM ambulance_requests ORDER BY created_at DESC LIMIT 25');
  res.json({ dispatches: rows });
});

app.post('/api/ambulance-requests', async (req, res) => {
  const {
    patient_name,
    contact_phone,
    ambulance_type = 'ALS',
    emergency_reason,
    pickup_address,
    city = 'Mumbai',
    destination_hospital,
    blood_needed,
  } = req.body || {};

  if (!patient_name || !contact_phone || !pickup_address || !emergency_reason) {
    return res.status(400).json({ error: 'Patient name, phone number, pickup address, and emergency reason are required.' });
  }

  const db = await getDb();
  const cityPrefix = { Mumbai: 'MH-01', Delhi: 'DL-01', Bengaluru: 'KA-01', Hyderabad: 'TS-09', Pune: 'MH-12', Chennai: 'TN-01' }[city] || 'IN-01';
  const dispatchCode = `AMB-2026-${Math.floor(4405 + Math.random() * 5500)}`;
  const etaMinutes = { BLS: 8, ALS: 10, Cardiac: 12, BloodCourier: 14 }[ambulance_type] || 10;
  const assignedUnit = `${cityPrefix}-EM-${Math.floor(1000 + Math.random() * 8999)}`;

  const result = runSql(
    db,
    `INSERT INTO ambulance_requests
      (dispatch_code, requester_id, patient_name, contact_phone, ambulance_type, emergency_reason, pickup_address, city, destination_hospital, blood_needed, eta_minutes, assigned_unit, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dispatched')`,
    [
      dispatchCode,
      req.user?.id || null,
      patient_name.trim(),
      contact_phone.trim(),
      ['ALS', 'BLS', 'Cardiac', 'BloodCourier'].includes(ambulance_type) ? ambulance_type : 'ALS',
      emergency_reason.trim(),
      pickup_address.trim(),
      city,
      destination_hospital?.trim() || 'Nearest Emergency Hospital',
      blood_needed || '',
      etaMinutes,
      assignedUnit,
    ]
  );

  const created = queryOne(db, 'SELECT * FROM ambulance_requests WHERE id = ?', [result.lastInsertRowid]);

  createNotification(db, {
    role_target: 'admin',
    title: `AMBULANCE DISPATCHED: ${dispatchCode}`,
    message: `${ambulance_type} unit ${assignedUnit} sent to ${pickup_address}, ${city} for ${patient_name}. ETA ${etaMinutes} min.`,
    category: 'emergency',
    link_tab: 'admin',
  });

  if (blood_needed && BLOOD_GROUPS.includes(blood_needed)) {
    createNotification(db, {
      role_target: 'donor',
      title: `Emergency Standby: ${blood_needed} Needed in ${city}`,
      message: `Ambulance ${dispatchCode} en route for ${patient_name}. Compatible donors requested on standby.`,
      category: 'emergency',
      link_tab: 'requests',
    });
  }

  res.status(201).json({ dispatch: created });
});

app.put('/api/ambulance-requests/:id/status', requireRole('admin'), async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['dispatched', 'en_route', 'arrived', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid dispatch status.' });
  }
  const db = await getDb();
  const id = Number(req.params.id);
  runSql(db, "UPDATE ambulance_requests SET status = ?, updated_at = datetime('now') WHERE id = ?", [status, id]);
  res.json({ dispatch: queryOne(db, 'SELECT * FROM ambulance_requests WHERE id = ?', [id]) });
});

app.put('/api/admin/users/:id/verify', requireRole('admin'), async (req, res) => {
  const { is_verified } = req.body || {};
  const db = await getDb();
  const userId = Number(req.params.id);
  runSql(db, "UPDATE users SET is_verified = ?, updated_at = datetime('now') WHERE id = ?", [
    is_verified ? 1 : 0,
    userId,
  ]);
  const updated = sanitizeUser(queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId]));
  if (is_verified) {
    createNotification(db, {
      user_id: userId,
      role_target: updated.role,
      title: 'Profile Verified!',
      message: 'Your LifeLink account has been verified by our medical administrator.',
      category: 'info',
      link_tab: 'settings',
    });
  }
  res.json({ user: updated });
});

app.delete('/api/admin/users/:id', requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own admin account.' });
  }
  const db = await getDb();
  runSql(db, 'DELETE FROM users WHERE id = ?', [targetId]);
  res.json({ deleted: true });
});

// --- Serve Built Frontend (SPA) ---
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3001);

async function start() {
  await seedIfEmpty(false);
  app.listen(PORT, () => {
    console.log(`LifeLink server running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
