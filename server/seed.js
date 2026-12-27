import { getDb, queryOne, saveDb, resetDbFile } from './db.js';
import { hashPassword } from './auth.js';

function daysFromNow(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function seedIfEmpty(force = false) {
  if (force) {
    resetDbFile();
  }
  const db = await getDb();
  const existing = queryOne(db, 'SELECT COUNT(*) as cnt FROM users');
  if (!force && existing && existing.cnt > 0) {
    return false;
  }

  console.log('Seeding LifeLink database...');

  const adminPass = hashPassword('Admin@123');
  const donorPass = hashPassword('Donor@123');
  const patientPass = hashPassword('Patient@123');

  const insertUser = db.prepare(`
    INSERT INTO users (email, phone, name, role, password_hash, email_verified, phone_verified, is_verified, age, blood_group, city, location, lat, lng, availability, last_donation_date, total_donations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const users = [
    // Admin
    ['admin@lifelink.org', '+91 98200 10001', 'Dr. Sunita Kulkarni', 'admin', adminPass, 1, 1, 1, 38, 'O+', 'Mumbai', 'Parel Medical Hub', 19.0008, 72.8421, 'available', daysFromNow(-120), 6],
    // Demo Donor (Primary)
    ['donor@lifelink.org', '+91 98201 44512', 'Harshvardhan Patil', 'donor', donorPass, 1, 1, 1, 29, 'O+', 'Mumbai', 'Bandra West', 19.0596, 72.8295, 'available', daysFromNow(-105), 8],
    // Demo Patient (Primary)
    ['patient@lifelink.org', '+91 98110 77821', 'Nisha Menon', 'patient', patientPass, 1, 1, 1, 34, 'A-', 'Mumbai', 'Andheri East', 19.1136, 72.8697, 'available', null, 0],
    // More Donors across cities (mix of verified & unverified, available & unavailable)
    ['pooja.bansal@example.com', '+91 98101 23411', 'Pooja Bansal', 'donor', donorPass, 1, 1, 1, 26, 'A+', 'Delhi', 'Saket', 28.5245, 77.2066, 'available', daysFromNow(-140), 5],
    ['karthik.naidu@example.com', '+91 99490 88210', 'Karthik Naidu', 'donor', donorPass, 1, 1, 1, 31, 'B+', 'Hyderabad', 'Banjara Hills', 17.4156, 78.4347, 'available', daysFromNow(-112), 11],
    ['divya.hegde@example.com', '+91 98450 31902', 'Divya Hegde', 'donor', donorPass, 1, 1, 1, 24, 'O-', 'Bengaluru', 'Indiranagar', 12.9719, 77.6412, 'available', daysFromNow(-98), 4],
    ['nikhil.sawant@example.com', '+91 98220 55401', 'Nikhil Sawant', 'donor', donorPass, 1, 0, 0, 28, 'AB+', 'Pune', 'Koregaon Park', 18.5362, 73.8939, 'available', daysFromNow(-190), 2],
    ['radhika.sub@example.com', '+91 98400 71234', 'Radhika Subramanian', 'donor', donorPass, 1, 1, 1, 32, 'A-', 'Chennai', 'Adyar', 13.0012, 80.2565, 'available', daysFromNow(-150), 7],
    ['gaurav.bhatia@example.com', '+91 98118 66301', 'Gaurav Bhatia', 'donor', donorPass, 1, 1, 1, 35, 'B-', 'Delhi', 'Rohini Sector 7', 28.7041, 77.1025, 'available', daysFromNow(-115), 9],
    ['shruti.shetty@example.com', '+91 98452 10945', 'Shruti Shetty', 'donor', donorPass, 0, 1, 0, 22, 'AB-', 'Bengaluru', 'Koramangala', 12.9352, 77.6245, 'available', null, 1],
    ['manish.tiwari@example.com', '+91 98204 88123', 'Manish Tiwari', 'donor', donorPass, 1, 1, 1, 27, 'A+', 'Mumbai', 'Powai', 19.1176, 72.906, 'available', daysFromNow(-130), 6],
    ['bhavna.mehta@example.com', '+91 98207 34520', 'Bhavna Mehta', 'donor', donorPass, 1, 1, 1, 30, 'O-', 'Mumbai', 'Dadar East', 19.0178, 72.8478, 'unavailable', daysFromNow(-22), 12],
    ['sandeep.goud@example.com', '+91 98492 40112', 'Sandeep Goud', 'donor', donorPass, 1, 0, 0, 29, 'B+', 'Hyderabad', 'Gachibowli', 17.4401, 78.3489, 'available', daysFromNow(-175), 3],
    ['pallavi.joshi@example.com', '+91 98230 91233', 'Pallavi Joshi', 'donor', donorPass, 1, 1, 1, 25, 'AB+', 'Pune', 'Baner', 18.559, 73.7868, 'available', daysFromNow(-95), 4],
    ['tushar.arora@example.com', '+91 98109 11223', 'Tushar Arora', 'donor', donorPass, 1, 1, 1, 33, 'O+', 'Delhi', 'Dwarka Sector 10', 28.5823, 77.05, 'available', daysFromNow(-108), 10],
    // Additional patients
    ['suresh.babu@example.com', '+91 98401 44500', 'Suresh Babu', 'patient', patientPass, 1, 1, 1, 46, 'B-', 'Chennai', 'T. Nagar', 13.0418, 80.2341, 'available', null, 0],
    ['fatima.khan@example.com', '+91 99491 22198', 'Fatima Khan', 'patient', patientPass, 1, 1, 1, 29, 'O-', 'Hyderabad', 'Jubilee Hills', 17.4319, 78.4073, 'available', null, 0],
    ['amit.singh@example.com', '+91 98112 90876', 'Amit Singh', 'patient', patientPass, 1, 1, 1, 41, 'AB-', 'Delhi', 'Connaught Place', 28.6315, 77.2167, 'available', null, 0],
  ];

  for (const u of users) {
    insertUser.run(u);
  }
  insertUser.free();

  // Partner Hospitals & Blood Banks
  const insertHospital = db.prepare(`
    INSERT INTO hospitals (name, type, city, address, phone, email, hours, verified, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const hospitals = [
    ['KEM Regional Blood Centre', 'Government Blood Bank', 'Mumbai', 'Acharya Donde Marg, Parel, Mumbai 400012', '+91 22 2410 7000', 'bloodbank@kemmumbai.org', 'Open 24/7', 1, 19.0025, 72.8424],
    ['Lilavati Hospital Blood Bank', 'Hospital Blood Bank', 'Mumbai', 'A-791 Bandra Reclamation, Bandra West, Mumbai 400050', '+91 22 2675 1000', 'transfusion@lilavati.org', 'Open 24/7', 1, 19.0511, 72.8286],
    ['Kokilaben Dhirubhai Ambani Bank', 'Hospital Blood Bank', 'Mumbai', 'Rao Saheb Achutrao Patwardhan Marg, Andheri West, Mumbai 400053', '+91 22 4269 6969', 'blood@kokilabenhospital.com', 'Open 24/7', 1, 19.1313, 72.8256],
    ['AIIMS Central Blood Bank', 'National Blood Centre', 'Delhi', 'Sri Aurobindo Marg, Ansari Nagar, New Delhi 110029', '+91 11 2658 8500', 'bloodbank@aiims.edu', 'Open 24/7', 1, 28.5672, 77.21],
    ['Max Super Speciality Blood Hub', 'Hospital Blood Bank', 'Delhi', '1, 2 Press Enclave Road, Saket, New Delhi 110017', '+91 11 2651 5050', 'bloodcare@maxhealthcare.com', 'Open 24/7', 1, 28.5276, 77.2116],
    ['Manipal Blood Transfusion Centre', 'Hospital Blood Bank', 'Bengaluru', '98 HAL Old Airport Road, Bengaluru 560017', '+91 80 2502 4444', 'bloodbank@manipalhospitals.com', 'Open 24/7', 1, 12.9592, 77.648],
    ['Red Cross Society Blood Centre', 'Charitable Blood Bank', 'Bengaluru', 'No. 26 Race Course Road, Bengaluru 560001', '+91 80 2226 4205', 'info@indianredcrosskar.org', '8:00 AM – 10:00 PM', 1, 12.9826, 77.5844],
    ['Apollo Hospitals Blood Centre', 'Hospital Blood Bank', 'Hyderabad', 'Road No. 72, Jubilee Hills, Hyderabad 500033', '+91 40 2360 7777', 'bloodbank@apollohyd.com', 'Open 24/7', 1, 17.4158, 78.4131],
    ['Sahyadri Regional Blood Bank', 'Hospital Blood Bank', 'Pune', 'Plot 30-C, Erandwane, Karve Road, Pune 411004', '+91 20 6721 3000', 'blood@sahyadrihospitals.com', 'Open 24/7', 1, 18.5089, 73.8313],
    ['Stanley Medical Blood Centre', 'Government Blood Bank', 'Chennai', 'No. 1 Old Jail Road, Royapuram, Chennai 600001', '+91 44 2528 1347', 'bloodcentre@stanley.tn.gov.in', 'Open 24/7', 1, 13.1067, 80.2869],
  ];

  for (const h of hospitals) {
    insertHospital.run(h);
  }
  insertHospital.free();

  // Blood Inventory Batches (with active, low-stock, expiring soon, and expired batches)
  const insertBatch = db.prepare(`
    INSERT INTO blood_inventory (hospital_id, blood_group, units, batch_code, collection_date, expiry_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const batches = [
    // Mumbai - KEM (1)
    [1, 'O+', 24, 'LL-MUM-1001', daysFromNow(-8), daysFromNow(34), 'active', 'Whole blood screened'],
    [1, 'A+', 18, 'LL-MUM-1002', daysFromNow(-12), daysFromNow(30), 'active', 'Packed RBC'],
    [1, 'B+', 22, 'LL-MUM-1003', daysFromNow(-6), daysFromNow(36), 'active', 'Whole blood'],
    [1, 'O-', 4, 'LL-MUM-1004', daysFromNow(-15), daysFromNow(27), 'active', 'Critical universal reserve'],
    [1, 'AB-', 3, 'LL-MUM-1005', daysFromNow(-38), daysFromNow(4), 'active', 'Expiring soon — prioritize'],
    [1, 'A-', 7, 'LL-MUM-1006', daysFromNow(-10), daysFromNow(32), 'active', 'Packed RBC'],
    // Mumbai - Lilavati (2)
    [2, 'O+', 16, 'LL-LIL-2001', daysFromNow(-5), daysFromNow(37), 'active', 'Ready for issue'],
    [2, 'B+', 14, 'LL-LIL-2002', daysFromNow(-9), daysFromNow(33), 'active', 'Component separated'],
    [2, 'AB+', 11, 'LL-LIL-2003', daysFromNow(-14), daysFromNow(28), 'active', 'Fresh frozen plasma available'],
    [2, 'B-', 4, 'LL-LIL-2004', daysFromNow(-11), daysFromNow(31), 'active', 'Low stock'],
    [2, 'A-', 2, 'LL-LIL-2005', daysFromNow(-44), daysFromNow(-2), 'expired', 'Quarantined — past expiry'],
    // Mumbai - Kokilaben (3)
    [3, 'A+', 19, 'LL-KOK-3001', daysFromNow(-7), daysFromNow(35), 'active', 'Leukoreduced RBC'],
    [3, 'O-', 5, 'LL-KOK-3002', daysFromNow(-18), daysFromNow(24), 'active', 'Reserved partial for ER'],
    [3, 'AB+', 9, 'LL-KOK-3003', daysFromNow(-4), daysFromNow(38), 'active', 'Platelets + RBC'],
    // Delhi - AIIMS (4)
    [4, 'O+', 28, 'LL-DEL-4001', daysFromNow(-4), daysFromNow(38), 'active', 'Central reserve'],
    [4, 'A+', 21, 'LL-DEL-4002', daysFromNow(-9), daysFromNow(33), 'active', 'Screened & cleared'],
    [4, 'B+', 19, 'LL-DEL-4003', daysFromNow(-7), daysFromNow(35), 'active', 'Whole blood'],
    [4, 'B-', 5, 'LL-DEL-4004', daysFromNow(-37), daysFromNow(5), 'active', 'Expiring soon'],
    [4, 'AB-', 2, 'LL-DEL-4005', daysFromNow(-45), daysFromNow(-3), 'expired', 'Pending disposal protocol'],
    // Delhi - Max (5)
    [5, 'A-', 6, 'LL-MAX-5001', daysFromNow(-10), daysFromNow(32), 'active', 'Packed cells'],
    [5, 'O+', 15, 'LL-MAX-5002', daysFromNow(-6), daysFromNow(36), 'active', 'Ready'],
    // Bengaluru - Manipal (6)
    [6, 'O+', 20, 'LL-BLR-6001', daysFromNow(-5), daysFromNow(37), 'active', 'Screened'],
    [6, 'O-', 3, 'LL-BLR-6002', daysFromNow(-12), daysFromNow(30), 'active', 'Universal donor stock low'],
    [6, 'AB+', 12, 'LL-BLR-6003', daysFromNow(-8), daysFromNow(34), 'active', 'Whole blood'],
    [6, 'A+', 17, 'LL-BLR-6004', daysFromNow(-7), daysFromNow(35), 'active', 'Ready'],
    // Bengaluru - Red Cross (7)
    [7, 'B+', 16, 'LL-RCB-7001', daysFromNow(-11), daysFromNow(31), 'active', 'Community camp collection'],
    [7, 'AB-', 3, 'LL-RCB-7002', daysFromNow(-13), daysFromNow(29), 'active', 'Rare blood unit'],
    // Hyderabad - Apollo (8)
    [8, 'B+', 25, 'LL-HYD-8001', daysFromNow(-3), daysFromNow(39), 'active', 'Fresh stock'],
    [8, 'A+', 15, 'LL-HYD-8002', daysFromNow(-8), daysFromNow(34), 'active', 'Packed RBC'],
    [8, 'B-', 4, 'LL-HYD-8003', daysFromNow(-39), daysFromNow(3), 'active', 'Expiring within 72h'],
    // Pune - Sahyadri (9)
    [9, 'AB+', 14, 'LL-PUN-9001', daysFromNow(-6), daysFromNow(36), 'active', 'Ready'],
    [9, 'O+', 18, 'LL-PUN-9002', daysFromNow(-10), daysFromNow(32), 'active', 'Camp drive batch'],
    // Chennai - Stanley (10)
    [10, 'A-', 6, 'LL-CHN-1001', daysFromNow(-9), daysFromNow(33), 'active', 'Packed RBC'],
    [10, 'O-', 2, 'LL-CHN-1002', daysFromNow(-16), daysFromNow(26), 'active', 'Critical shortage'],
    [10, 'B+', 15, 'LL-CHN-1003', daysFromNow(-5), daysFromNow(37), 'active', 'Screened'],
  ];

  for (const b of batches) {
    insertBatch.run(b);
  }
  insertBatch.free();

  // Blood Requests (across all 5 statuses & 3 emergency levels)
  const insertReq = db.prepare(`
    INSERT INTO blood_requests (request_code, requester_id, patient_name, patient_age, patient_gender, blood_group, units, emergency_level, hospital_id, hospital_name, city, location, contact_name, contact_phone, contact_email, required_date, notes, status, assigned_donor_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const requests = [
    ['REQ-2026-1041', 3, 'Vihaan Menon', 8, 'Male', 'O-', 2, 'critical', 2, 'Lilavati Hospital Blood Bank', 'Mumbai', 'Bandra West', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', daysFromNow(0), 'Emergency pediatric cardiac surgery scheduled tonight.', 'pending', null],
    ['REQ-2026-1042', 16, 'Lakshmi Narayanan', 62, 'Female', 'B-', 3, 'critical', 10, 'Stanley Medical Blood Centre', 'Chennai', 'Royapuram', 'Suresh Babu', '+91 98401 44500', 'suresh.babu@example.com', daysFromNow(0), 'ICU trauma case, immediate transfusion required.', 'approved', null],
    ['REQ-2026-1043', 17, 'Zoya Khan', 28, 'Female', 'AB-', 2, 'urgent', 8, 'Apollo Hospitals Blood Centre', 'Hyderabad', 'Jubilee Hills', 'Fatima Khan', '+91 99491 22198', 'fatima.khan@example.com', daysFromNow(1), 'Post-operative hemoglobin support.', 'donor_found', 10],
    ['REQ-2026-1044', 18, 'Rajesh Singh', 54, 'Male', 'O+', 2, 'urgent', 4, 'AIIMS Central Blood Bank', 'Delhi', 'Ansari Nagar', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', daysFromNow(1), 'Scheduled bypass surgery.', 'pending', null],
    ['REQ-2026-1045', 3, 'Nisha Menon', 34, 'Female', 'A-', 1, 'normal', 3, 'Kokilaben Dhirubhai Ambani Bank', 'Mumbai', 'Andheri West', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', daysFromNow(4), 'Routine outpatient transfusion support.', 'approved', null],
    ['REQ-2026-1046', 16, 'Karthik Rajan', 41, 'Male', 'A+', 2, 'normal', 6, 'Manipal Blood Transfusion Centre', 'Bengaluru', 'HAL Old Airport Rd', 'Suresh Babu', '+91 98401 44500', 'suresh.babu@example.com', daysFromNow(-6), 'Orthopedic procedure completed successfully.', 'completed', 11],
    ['REQ-2026-1047', 17, 'Imran Siddiqui', 37, 'Male', 'B+', 3, 'urgent', 8, 'Apollo Hospitals Blood Centre', 'Hyderabad', 'Banjara Hills', 'Fatima Khan', '+91 99491 22198', 'fatima.khan@example.com', daysFromNow(-12), 'Dengue platelet & blood recovery.', 'completed', 5],
    ['REQ-2026-1048', 18, 'Pooja Verma', 29, 'Female', 'O+', 2, 'normal', 1, 'KEM Regional Blood Centre', 'Mumbai', 'Parel', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', daysFromNow(-18), 'Met with local donor directly.', 'completed', 2],
    ['REQ-2026-1049', 18, 'Rakesh Pandey', 49, 'Male', 'AB+', 1, 'normal', 9, 'Sahyadri Regional Blood Bank', 'Pune', 'Erandwane', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', daysFromNow(-9), 'Procedure postponed by attending physician.', 'cancelled', null],
    ['REQ-2026-1050', 3, 'Nandini Rao', 31, 'Female', 'O+', 1, 'urgent', 1, 'KEM Regional Blood Centre', 'Mumbai', 'Parel', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', daysFromNow(1), 'Maternity ward standby units requested.', 'pending', null],
  ];

  for (const r of requests) {
    insertReq.run(r);
  }
  insertReq.free();

  // Donation History (for Certificates & Activity Chart)
  const insertDonation = db.prepare(`
    INSERT INTO donation_history (certificate_code, donor_id, hospital_id, hospital_name, blood_group, units, donation_date, recipient_ref, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const donations = [
    ['CERT-LL-2026-8801', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, daysFromNow(-105), 'REQ-2026-0982', 'completed'],
    ['CERT-LL-2026-8744', 2, 2, 'Lilavati Hospital Blood Bank', 'O+', 1, daysFromNow(-198), 'Hospital Reserve', 'completed'],
    ['CERT-LL-2025-8612', 2, 3, 'Kokilaben Dhirubhai Ambani Bank', 'O+', 1, daysFromNow(-295), 'Community Camp', 'completed'],
    ['CERT-LL-2025-8490', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, daysFromNow(-380), 'REQ-2025-0711', 'completed'],
    ['CERT-LL-2026-8815', 4, 4, 'AIIMS Central Blood Bank', 'A+', 1, daysFromNow(-24), 'Hospital Reserve', 'completed'],
    ['CERT-LL-2026-8819', 5, 8, 'Apollo Hospitals Blood Centre', 'B+', 1, daysFromNow(-12), 'REQ-2026-1047', 'completed'],
    ['CERT-LL-2026-8824', 6, 6, 'Manipal Blood Transfusion Centre', 'O-', 1, daysFromNow(-38), 'Emergency ER', 'completed'],
    ['CERT-LL-2026-8829', 8, 10, 'Stanley Medical Blood Centre', 'A-', 1, daysFromNow(-51), 'Hospital Reserve', 'completed'],
    ['CERT-LL-2026-8833', 9, 5, 'Max Super Speciality Blood Hub', 'B-', 1, daysFromNow(-19), 'Surgical Ward', 'completed'],
    ['CERT-LL-2026-8840', 11, 6, 'Manipal Blood Transfusion Centre', 'A+', 1, daysFromNow(-6), 'REQ-2026-1046', 'completed'],
    ['CERT-LL-2026-8844', 12, 1, 'KEM Regional Blood Centre', 'O-', 1, daysFromNow(-22), 'ICU Trauma', 'completed'],
    ['CERT-LL-2026-8851', 14, 9, 'Sahyadri Regional Blood Bank', 'AB+', 1, daysFromNow(-45), 'Blood Camp', 'completed'],
    ['CERT-LL-2026-8855', 15, 4, 'AIIMS Central Blood Bank', 'O+', 1, daysFromNow(-72), 'Hospital Reserve', 'completed'],
    ['CERT-LL-2026-8861', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, daysFromNow(-18), 'REQ-2026-1048', 'completed'],
  ];

  for (const d of donations) {
    insertDonation.run(d);
  }
  insertDonation.free();

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, role_target, title, message, category, is_read, link_tab)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const notifications = [
    [null, 'all', 'Critical O- Blood Request in Mumbai', 'Lilavati Hospital urgently requires 2 units of O- for pediatric surgery (REQ-2026-1041).', 'emergency', 0, 'requests'],
    [null, 'all', 'Critical B- Alert — Stanley Medical Centre', '3 units of B- needed immediately in Chennai ICU (REQ-2026-1042).', 'emergency', 0, 'requests'],
    [null, 'admin', 'Low Inventory Warning: AB- & O-', 'AB- stock has dropped to 8 active units across all banks. O- reserve is below safe threshold.', 'inventory', 0, 'inventory'],
    [null, 'admin', 'Expired Batch Quarantine Alert', 'Batch LL-LIL-2005 (A-) and LL-DEL-4005 (AB-) have passed expiry and need disposal review.', 'inventory', 0, 'inventory'],
    [null, 'admin', '3 Donor Profiles Awaiting Verification', 'Nikhil Sawant, Shruti Shetty, and Sandeep Goud have submitted verification requests.', 'info', 0, 'admin'],
    [2, 'donor', 'You are eligible to donate again', 'It has been over 90 days since your scheduled cycle. Nearby Mumbai requests match O+.', 'donation', 0, 'requests'],
    [2, 'donor', 'Thank you for saving lives!', 'Your donation certificate CERT-LL-2026-8861 from KEM Regional Blood Centre is ready.', 'donation', 1, 'history'],
    [3, 'patient', 'Request REQ-2026-1045 Approved', 'Your normal blood request for 1 unit of A- has been verified by the admin team.', 'request', 0, 'requests'],
    [3, 'patient', 'Emergency Dispatch Active', 'Your critical request REQ-2026-1041 has been broadcasted to 14 verified O- donors in Mumbai.', 'emergency', 0, 'requests'],
    [1, 'admin', 'Monthly Report Ready', 'December 2026 blood collection and fulfillment report is available for CSV export.', 'info', 1, 'admin'],
  ];

  for (const n of notifications) {
    insertNotif.run(n);
  }
  insertNotif.free();

  // Sample Ambulance Dispatches
  const insertAmb = db.prepare(`
    INSERT INTO ambulance_requests (dispatch_code, requester_id, patient_name, contact_phone, ambulance_type, emergency_reason, pickup_address, city, destination_hospital, blood_needed, eta_minutes, assigned_unit, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const dispatches = [
    ['AMB-2026-4401', 3, 'Vihaan Menon', '+91 98110 77821', 'Cardiac', 'Emergency cardiac transfer', 'Hill Road, Bandra West', 'Mumbai', 'Lilavati Hospital Blood Bank', 'O-', 7, 'MH-01-EM-1084', 'en_route'],
    ['AMB-2026-4402', 16, 'Lakshmi Narayanan', '+91 98401 44500', 'ALS', 'Critical ICU trauma', 'Pondy Bazaar, T. Nagar', 'Chennai', 'Stanley Medical Blood Centre', 'B-', 11, 'TN-01-EM-2041', 'dispatched'],
    ['AMB-2026-4398', 17, 'Zoya Khan', '+91 99491 22198', 'BloodCourier', 'Emergency blood courier', 'Apollo Blood Centre Hub', 'Hyderabad', 'Jubilee Hills Care Wing', 'AB-', 0, 'TS-09-LL-3112', 'completed'],
  ];
  for (const a of dispatches) {
    insertAmb.run(a);
  }
  insertAmb.free();

  saveDb();
  console.log('LifeLink database seeded successfully.');
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedIfEmpty(process.argv.includes('--force')).then(() => process.exit(0));
}
