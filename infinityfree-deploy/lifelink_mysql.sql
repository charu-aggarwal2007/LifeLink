-- =====================================================================
-- LifeLink | Blood Bank & Emergency Response
-- InfinityFree MySQL schema and seed data
-- Import this file once inside phpMyAdmin for your InfinityFree database.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  phone VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  role ENUM('donor','patient','admin') NOT NULL DEFAULT 'donor',
  password_hash VARCHAR(255) NOT NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  phone_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  age INT NULL,
  blood_group VARCHAR(5) NULL,
  city VARCHAR(80) NULL,
  location VARCHAR(191) NULL,
  lat DOUBLE NULL,
  lng DOUBLE NULL,
  availability ENUM('available','unavailable') NOT NULL DEFAULT 'available',
  last_donation_date DATE NULL,
  total_donations INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hospitals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  type VARCHAR(100) NOT NULL DEFAULT 'Blood Bank',
  city VARCHAR(80) NOT NULL,
  address VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(191) NULL,
  hours VARCHAR(100) NOT NULL DEFAULT 'Open 24/7',
  verified TINYINT(1) NOT NULL DEFAULT 1,
  lat DOUBLE NOT NULL,
  lng DOUBLE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS blood_inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  blood_group VARCHAR(5) NOT NULL,
  units INT NOT NULL DEFAULT 0,
  batch_code VARCHAR(60) NOT NULL UNIQUE,
  collection_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  status ENUM('active','reserved','expired','used') NOT NULL DEFAULT 'active',
  notes VARCHAR(255) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS blood_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_code VARCHAR(40) NOT NULL UNIQUE,
  requester_id INT NULL,
  patient_name VARCHAR(150) NOT NULL,
  patient_age INT NULL,
  patient_gender VARCHAR(20) NULL,
  blood_group VARCHAR(5) NOT NULL,
  units INT NOT NULL,
  emergency_level ENUM('normal','urgent','critical') NOT NULL DEFAULT 'normal',
  hospital_id INT NULL,
  hospital_name VARCHAR(191) NOT NULL,
  city VARCHAR(80) NOT NULL,
  location VARCHAR(255) NOT NULL,
  contact_name VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(50) NOT NULL,
  contact_email VARCHAR(191) NULL,
  required_date DATE NOT NULL,
  notes TEXT NULL,
  status ENUM('pending','approved','donor_found','completed','cancelled') NOT NULL DEFAULT 'pending',
  assigned_donor_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_req_user FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_req_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL,
  CONSTRAINT fk_req_donor FOREIGN KEY (assigned_donor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS donation_matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  donor_id INT NOT NULL,
  response ENUM('accepted','rejected') NOT NULL,
  message TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_req_donor (request_id, donor_id),
  CONSTRAINT fk_match_req FOREIGN KEY (request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_match_donor FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS donation_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  certificate_code VARCHAR(50) NOT NULL UNIQUE,
  donor_id INT NOT NULL,
  hospital_id INT NULL,
  hospital_name VARCHAR(191) NOT NULL,
  blood_group VARCHAR(5) NOT NULL,
  units INT NOT NULL DEFAULT 1,
  donation_date DATE NOT NULL,
  recipient_ref VARCHAR(80) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'completed',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_hist_donor FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_hist_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  role_target VARCHAR(20) NULL,
  title VARCHAR(191) NOT NULL,
  message TEXT NOT NULL,
  category ENUM('emergency','request','inventory','donation','info') NOT NULL DEFAULT 'info',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  link_tab VARCHAR(40) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS otp_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  target VARCHAR(191) NOT NULL,
  purpose ENUM('email_verify','phone_verify','password_reset') NOT NULL,
  code VARCHAR(10) NOT NULL,
  expires_at DATETIME NOT NULL,
  used TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sender_id INT NULL,
  sender_name VARCHAR(150) NOT NULL,
  sender_contact VARCHAR(150) NOT NULL,
  target_type ENUM('donor','hospital') NOT NULL,
  target_id INT NOT NULL,
  target_name VARCHAR(191) NOT NULL,
  subject VARCHAR(191) NULL,
  body TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL,
  phone VARCHAR(50) NULL,
  topic VARCHAR(120) NOT NULL DEFAULT 'General Inquiry',
  message TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ambulance_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dispatch_code VARCHAR(40) NOT NULL UNIQUE,
  requester_id INT NULL,
  patient_name VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(50) NOT NULL,
  ambulance_type ENUM('ALS','BLS','Cardiac','BloodCourier') NOT NULL DEFAULT 'ALS',
  emergency_reason VARCHAR(150) NOT NULL,
  pickup_address VARCHAR(255) NOT NULL,
  city VARCHAR(80) NOT NULL,
  destination_hospital VARCHAR(191) NULL,
  blood_needed VARCHAR(5) NULL,
  eta_minutes INT NOT NULL DEFAULT 10,
  assigned_unit VARCHAR(40) NULL,
  status ENUM('dispatched','en_route','arrived','completed','cancelled') NOT NULL DEFAULT 'dispatched',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_amb_user FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================================
-- SEED DATA (Demo passwords:
--   admin@lifelink.org   -> Admin@123
--   donor@lifelink.org   -> Donor@123
--   patient@lifelink.org -> Patient@123 )
-- =====================================================================

DELETE FROM ambulance_requests;
DELETE FROM contact_messages;
DELETE FROM messages;
DELETE FROM otp_codes;
DELETE FROM notifications;
DELETE FROM donation_history;
DELETE FROM donation_matches;
DELETE FROM blood_requests;
DELETE FROM blood_inventory;
DELETE FROM hospitals;
DELETE FROM users;

ALTER TABLE ambulance_requests AUTO_INCREMENT = 1;
ALTER TABLE contact_messages AUTO_INCREMENT = 1;
ALTER TABLE messages AUTO_INCREMENT = 1;
ALTER TABLE otp_codes AUTO_INCREMENT = 1;
ALTER TABLE notifications AUTO_INCREMENT = 1;
ALTER TABLE donation_history AUTO_INCREMENT = 1;
ALTER TABLE donation_matches AUTO_INCREMENT = 1;
ALTER TABLE blood_requests AUTO_INCREMENT = 1;
ALTER TABLE blood_inventory AUTO_INCREMENT = 1;
ALTER TABLE hospitals AUTO_INCREMENT = 1;
ALTER TABLE users AUTO_INCREMENT = 1;

INSERT INTO users (id, email, phone, name, role, password_hash, email_verified, phone_verified, is_verified, age, blood_group, city, location, lat, lng, availability, last_donation_date, total_donations) VALUES
(1, 'admin@lifelink.org', '+91 98200 10001', 'Dr. Sunita Kulkarni', 'admin', 'pbkdf2:c60178953b79dd0f64b9564007b8402b:f1a32119ce3354163dbd0a950d134770a4e1d15bc99eae8fcf77ab5c504b0492', 1, 1, 1, 38, 'O+', 'Mumbai', 'Parel Medical Hub', 19.0008, 72.8421, 'available', DATE_SUB(CURDATE(), INTERVAL 120 DAY), 6),
(2, 'donor@lifelink.org', '+91 98201 44512', 'Harshvardhan Patil', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 29, 'O+', 'Mumbai', 'Bandra West', 19.0596, 72.8295, 'available', DATE_SUB(CURDATE(), INTERVAL 105 DAY), 8),
(3, 'patient@lifelink.org', '+91 98110 77821', 'Nisha Menon', 'patient', 'pbkdf2:7ef732b80d07b7da9fe30ad55e43e6e4:21c6b9e6d1a6844496b456f921e989649ec69f768dbf54e4ec9d3522ee8f6330', 1, 1, 1, 34, 'A-', 'Mumbai', 'Andheri East', 19.1136, 72.8697, 'available', NULL, 0),
(4, 'pooja.bansal@example.com', '+91 98101 23411', 'Pooja Bansal', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 26, 'A+', 'Delhi', 'Saket', 28.5245, 77.2066, 'available', DATE_SUB(CURDATE(), INTERVAL 140 DAY), 5),
(5, 'karthik.naidu@example.com', '+91 99490 88210', 'Karthik Naidu', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 31, 'B+', 'Hyderabad', 'Banjara Hills', 17.4156, 78.4347, 'available', DATE_SUB(CURDATE(), INTERVAL 112 DAY), 11),
(6, 'divya.hegde@example.com', '+91 98450 31902', 'Divya Hegde', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 24, 'O-', 'Bengaluru', 'Indiranagar', 12.9719, 77.6412, 'available', DATE_SUB(CURDATE(), INTERVAL 98 DAY), 4),
(7, 'nikhil.sawant@example.com', '+91 98220 55401', 'Nikhil Sawant', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 0, 0, 28, 'AB+', 'Pune', 'Koregaon Park', 18.5362, 73.8939, 'available', DATE_SUB(CURDATE(), INTERVAL 190 DAY), 2),
(8, 'radhika.sub@example.com', '+91 98400 71234', 'Radhika Subramanian', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 32, 'A-', 'Chennai', 'Adyar', 13.0012, 80.2565, 'available', DATE_SUB(CURDATE(), INTERVAL 150 DAY), 7),
(9, 'gaurav.bhatia@example.com', '+91 98118 66301', 'Gaurav Bhatia', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 35, 'B-', 'Delhi', 'Rohini Sector 7', 28.7041, 77.1025, 'available', DATE_SUB(CURDATE(), INTERVAL 115 DAY), 9),
(10, 'shruti.shetty@example.com', '+91 98452 10945', 'Shruti Shetty', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 0, 1, 0, 22, 'AB-', 'Bengaluru', 'Koramangala', 12.9352, 77.6245, 'available', NULL, 1),
(11, 'manish.tiwari@example.com', '+91 98204 88123', 'Manish Tiwari', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 27, 'A+', 'Mumbai', 'Powai', 19.1176, 72.9060, 'available', DATE_SUB(CURDATE(), INTERVAL 130 DAY), 6),
(12, 'bhavna.mehta@example.com', '+91 98207 34520', 'Bhavna Mehta', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 30, 'O-', 'Mumbai', 'Dadar East', 19.0178, 72.8478, 'unavailable', DATE_SUB(CURDATE(), INTERVAL 22 DAY), 12),
(13, 'sandeep.goud@example.com', '+91 98492 40112', 'Sandeep Goud', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 0, 0, 29, 'B+', 'Hyderabad', 'Gachibowli', 17.4401, 78.3489, 'available', DATE_SUB(CURDATE(), INTERVAL 175 DAY), 3),
(14, 'pallavi.joshi@example.com', '+91 98230 91233', 'Pallavi Joshi', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 25, 'AB+', 'Pune', 'Baner', 18.5590, 73.7868, 'available', DATE_SUB(CURDATE(), INTERVAL 95 DAY), 4),
(15, 'tushar.arora@example.com', '+91 98109 11223', 'Tushar Arora', 'donor', 'pbkdf2:b38f52060806f36151d55d2d41d9a54b:ead98b5aab3afca92ff8b791681e7742b3157d9a0334d8570d48071a6a122da2', 1, 1, 1, 33, 'O+', 'Delhi', 'Dwarka Sector 10', 28.5823, 77.0500, 'available', DATE_SUB(CURDATE(), INTERVAL 108 DAY), 10),
(16, 'suresh.babu@example.com', '+91 98401 44500', 'Suresh Babu', 'patient', 'pbkdf2:7ef732b80d07b7da9fe30ad55e43e6e4:21c6b9e6d1a6844496b456f921e989649ec69f768dbf54e4ec9d3522ee8f6330', 1, 1, 1, 46, 'B-', 'Chennai', 'T. Nagar', 13.0418, 80.2341, 'available', NULL, 0),
(17, 'fatima.khan@example.com', '+91 99491 22198', 'Fatima Khan', 'patient', 'pbkdf2:7ef732b80d07b7da9fe30ad55e43e6e4:21c6b9e6d1a6844496b456f921e989649ec69f768dbf54e4ec9d3522ee8f6330', 1, 1, 1, 29, 'O-', 'Hyderabad', 'Jubilee Hills', 17.4319, 78.4073, 'available', NULL, 0),
(18, 'amit.singh@example.com', '+91 98112 90876', 'Amit Singh', 'patient', 'pbkdf2:7ef732b80d07b7da9fe30ad55e43e6e4:21c6b9e6d1a6844496b456f921e989649ec69f768dbf54e4ec9d3522ee8f6330', 1, 1, 1, 41, 'AB-', 'Delhi', 'Connaught Place', 28.6315, 77.2167, 'available', NULL, 0);

INSERT INTO hospitals (id, name, type, city, address, phone, email, hours, verified, lat, lng) VALUES
(1, 'KEM Regional Blood Centre', 'Government Blood Bank', 'Mumbai', 'Acharya Donde Marg, Parel, Mumbai 400012', '+91 22 2410 7000', 'bloodbank@kemmumbai.org', 'Open 24/7', 1, 19.0025, 72.8424),
(2, 'Lilavati Hospital Blood Bank', 'Hospital Blood Bank', 'Mumbai', 'A-791 Bandra Reclamation, Bandra West, Mumbai 400050', '+91 22 2675 1000', 'transfusion@lilavati.org', 'Open 24/7', 1, 19.0511, 72.8286),
(3, 'Kokilaben Dhirubhai Ambani Bank', 'Hospital Blood Bank', 'Mumbai', 'Rao Saheb Achutrao Patwardhan Marg, Andheri West, Mumbai 400053', '+91 22 4269 6969', 'blood@kokilabenhospital.com', 'Open 24/7', 1, 19.1313, 72.8256),
(4, 'AIIMS Central Blood Bank', 'National Blood Centre', 'Delhi', 'Sri Aurobindo Marg, Ansari Nagar, New Delhi 110029', '+91 11 2658 8500', 'bloodbank@aiims.edu', 'Open 24/7', 1, 28.5672, 77.2100),
(5, 'Max Super Speciality Blood Hub', 'Hospital Blood Bank', 'Delhi', '1, 2 Press Enclave Road, Saket, New Delhi 110017', '+91 11 2651 5050', 'bloodcare@maxhealthcare.com', 'Open 24/7', 1, 28.5276, 77.2116),
(6, 'Manipal Blood Transfusion Centre', 'Hospital Blood Bank', 'Bengaluru', '98 HAL Old Airport Road, Bengaluru 560017', '+91 80 2502 4444', 'bloodbank@manipalhospitals.com', 'Open 24/7', 1, 12.9592, 77.6480),
(7, 'Red Cross Society Blood Centre', 'Charitable Blood Bank', 'Bengaluru', 'No. 26 Race Course Road, Bengaluru 560001', '+91 80 2226 4205', 'info@indianredcrosskar.org', '8:00 AM - 10:00 PM', 1, 12.9826, 77.5844),
(8, 'Apollo Hospitals Blood Centre', 'Hospital Blood Bank', 'Hyderabad', 'Road No. 72, Jubilee Hills, Hyderabad 500033', '+91 40 2360 7777', 'bloodbank@apollohyd.com', 'Open 24/7', 1, 17.4158, 78.4131),
(9, 'Sahyadri Regional Blood Bank', 'Hospital Blood Bank', 'Pune', 'Plot 30-C, Erandwane, Karve Road, Pune 411004', '+91 20 6721 3000', 'blood@sahyadrihospitals.com', 'Open 24/7', 1, 18.5089, 73.8313),
(10, 'Stanley Medical Blood Centre', 'Government Blood Bank', 'Chennai', 'No. 1 Old Jail Road, Royapuram, Chennai 600001', '+91 44 2528 1347', 'bloodcentre@stanley.tn.gov.in', 'Open 24/7', 1, 13.1067, 80.2869);

INSERT INTO blood_inventory (hospital_id, blood_group, units, batch_code, collection_date, expiry_date, status, notes) VALUES
(1, 'O+', 24, 'LL-MUM-1001', DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 34 DAY), 'active', 'Whole blood screened'),
(1, 'A+', 18, 'LL-MUM-1002', DATE_SUB(CURDATE(), INTERVAL 12 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'active', 'Packed RBC'),
(1, 'B+', 22, 'LL-MUM-1003', DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_ADD(CURDATE(), INTERVAL 36 DAY), 'active', 'Whole blood'),
(1, 'O-', 4, 'LL-MUM-1004', DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_ADD(CURDATE(), INTERVAL 27 DAY), 'active', 'Critical universal reserve'),
(1, 'AB-', 3, 'LL-MUM-1005', DATE_SUB(CURDATE(), INTERVAL 38 DAY), DATE_ADD(CURDATE(), INTERVAL 4 DAY), 'active', 'Expiring soon - prioritize'),
(1, 'A-', 7, 'LL-MUM-1006', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 32 DAY), 'active', 'Packed RBC'),
(2, 'O+', 16, 'LL-LIL-2001', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 37 DAY), 'active', 'Ready for issue'),
(2, 'B+', 14, 'LL-LIL-2002', DATE_SUB(CURDATE(), INTERVAL 9 DAY), DATE_ADD(CURDATE(), INTERVAL 33 DAY), 'active', 'Component separated'),
(2, 'AB+', 11, 'LL-LIL-2003', DATE_SUB(CURDATE(), INTERVAL 14 DAY), DATE_ADD(CURDATE(), INTERVAL 28 DAY), 'active', 'Fresh frozen plasma available'),
(2, 'B-', 4, 'LL-LIL-2004', DATE_SUB(CURDATE(), INTERVAL 11 DAY), DATE_ADD(CURDATE(), INTERVAL 31 DAY), 'active', 'Low stock'),
(2, 'A-', 2, 'LL-LIL-2005', DATE_SUB(CURDATE(), INTERVAL 44 DAY), DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'expired', 'Quarantined - past expiry'),
(3, 'A+', 19, 'LL-KOK-3001', DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 35 DAY), 'active', 'Leukoreduced RBC'),
(3, 'O-', 5, 'LL-KOK-3002', DATE_SUB(CURDATE(), INTERVAL 18 DAY), DATE_ADD(CURDATE(), INTERVAL 24 DAY), 'active', 'Reserved partial for ER'),
(3, 'AB+', 9, 'LL-KOK-3003', DATE_SUB(CURDATE(), INTERVAL 4 DAY), DATE_ADD(CURDATE(), INTERVAL 38 DAY), 'active', 'Platelets + RBC'),
(4, 'O+', 28, 'LL-DEL-4001', DATE_SUB(CURDATE(), INTERVAL 4 DAY), DATE_ADD(CURDATE(), INTERVAL 38 DAY), 'active', 'Central reserve'),
(4, 'A+', 21, 'LL-DEL-4002', DATE_SUB(CURDATE(), INTERVAL 9 DAY), DATE_ADD(CURDATE(), INTERVAL 33 DAY), 'active', 'Screened & cleared'),
(4, 'B+', 19, 'LL-DEL-4003', DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 35 DAY), 'active', 'Whole blood'),
(4, 'B-', 5, 'LL-DEL-4004', DATE_SUB(CURDATE(), INTERVAL 37 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), 'active', 'Expiring soon'),
(4, 'AB-', 2, 'LL-DEL-4005', DATE_SUB(CURDATE(), INTERVAL 45 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), 'expired', 'Pending disposal protocol'),
(5, 'A-', 6, 'LL-MAX-5001', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 32 DAY), 'active', 'Packed cells'),
(5, 'O+', 15, 'LL-MAX-5002', DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_ADD(CURDATE(), INTERVAL 36 DAY), 'active', 'Ready'),
(6, 'O+', 20, 'LL-BLR-6001', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 37 DAY), 'active', 'Screened'),
(6, 'O-', 3, 'LL-BLR-6002', DATE_SUB(CURDATE(), INTERVAL 12 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'active', 'Universal donor stock low'),
(6, 'AB+', 12, 'LL-BLR-6003', DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 34 DAY), 'active', 'Whole blood'),
(6, 'A+', 17, 'LL-BLR-6004', DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 35 DAY), 'active', 'Ready'),
(7, 'B+', 16, 'LL-RCB-7001', DATE_SUB(CURDATE(), INTERVAL 11 DAY), DATE_ADD(CURDATE(), INTERVAL 31 DAY), 'active', 'Community camp collection'),
(7, 'AB-', 3, 'LL-RCB-7002', DATE_SUB(CURDATE(), INTERVAL 13 DAY), DATE_ADD(CURDATE(), INTERVAL 29 DAY), 'active', 'Rare blood unit'),
(8, 'B+', 25, 'LL-HYD-8001', DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 39 DAY), 'active', 'Fresh stock'),
(8, 'A+', 15, 'LL-HYD-8002', DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 34 DAY), 'active', 'Packed RBC'),
(8, 'B-', 4, 'LL-HYD-8003', DATE_SUB(CURDATE(), INTERVAL 39 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY), 'active', 'Expiring within 72h'),
(9, 'AB+', 14, 'LL-PUN-9001', DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_ADD(CURDATE(), INTERVAL 36 DAY), 'active', 'Ready'),
(9, 'O+', 18, 'LL-PUN-9002', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 32 DAY), 'active', 'Camp drive batch'),
(10, 'A-', 6, 'LL-CHN-1001', DATE_SUB(CURDATE(), INTERVAL 9 DAY), DATE_ADD(CURDATE(), INTERVAL 33 DAY), 'active', 'Packed RBC'),
(10, 'O-', 2, 'LL-CHN-1002', DATE_SUB(CURDATE(), INTERVAL 16 DAY), DATE_ADD(CURDATE(), INTERVAL 26 DAY), 'active', 'Critical shortage'),
(10, 'B+', 15, 'LL-CHN-1003', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 37 DAY), 'active', 'Screened');

INSERT INTO blood_requests (request_code, requester_id, patient_name, patient_age, patient_gender, blood_group, units, emergency_level, hospital_id, hospital_name, city, location, contact_name, contact_phone, contact_email, required_date, notes, status, assigned_donor_id) VALUES
('REQ-2026-1041', 3, 'Vihaan Menon', 8, 'Male', 'O-', 2, 'critical', 2, 'Lilavati Hospital Blood Bank', 'Mumbai', 'Bandra West', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', CURDATE(), 'Emergency pediatric cardiac surgery scheduled tonight.', 'pending', NULL),
('REQ-2026-1042', 16, 'Lakshmi Narayanan', 62, 'Female', 'B-', 3, 'critical', 10, 'Stanley Medical Blood Centre', 'Chennai', 'Royapuram', 'Suresh Babu', '+91 98401 44500', 'suresh.babu@example.com', CURDATE(), 'ICU trauma case, immediate transfusion required.', 'approved', NULL),
('REQ-2026-1043', 17, 'Zoya Khan', 28, 'Female', 'AB-', 2, 'urgent', 8, 'Apollo Hospitals Blood Centre', 'Hyderabad', 'Jubilee Hills', 'Fatima Khan', '+91 99491 22198', 'fatima.khan@example.com', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'Post-operative hemoglobin support.', 'donor_found', 10),
('REQ-2026-1044', 18, 'Rajesh Singh', 54, 'Male', 'O+', 2, 'urgent', 4, 'AIIMS Central Blood Bank', 'Delhi', 'Ansari Nagar', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'Scheduled bypass surgery.', 'pending', NULL),
('REQ-2026-1045', 3, 'Nisha Menon', 34, 'Female', 'A-', 1, 'normal', 3, 'Kokilaben Dhirubhai Ambani Bank', 'Mumbai', 'Andheri West', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', DATE_ADD(CURDATE(), INTERVAL 4 DAY), 'Routine outpatient transfusion support.', 'approved', NULL),
('REQ-2026-1046', 16, 'Karthik Rajan', 41, 'Male', 'A+', 2, 'normal', 6, 'Manipal Blood Transfusion Centre', 'Bengaluru', 'HAL Old Airport Rd', 'Suresh Babu', '+91 98401 44500', 'suresh.babu@example.com', DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'Orthopedic procedure completed successfully.', 'completed', 11),
('REQ-2026-1047', 17, 'Imran Siddiqui', 37, 'Male', 'B+', 3, 'urgent', 8, 'Apollo Hospitals Blood Centre', 'Hyderabad', 'Banjara Hills', 'Fatima Khan', '+91 99491 22198', 'fatima.khan@example.com', DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'Dengue platelet & blood recovery.', 'completed', 5),
('REQ-2026-1048', 18, 'Pooja Verma', 29, 'Female', 'O+', 2, 'normal', 1, 'KEM Regional Blood Centre', 'Mumbai', 'Parel', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', DATE_SUB(CURDATE(), INTERVAL 18 DAY), 'Met with local donor directly.', 'completed', 2),
('REQ-2026-1049', 18, 'Rakesh Pandey', 49, 'Male', 'AB+', 1, 'normal', 9, 'Sahyadri Regional Blood Bank', 'Pune', 'Erandwane', 'Amit Singh', '+91 98112 90876', 'amit.singh@example.com', DATE_SUB(CURDATE(), INTERVAL 9 DAY), 'Procedure postponed by attending physician.', 'cancelled', NULL),
('REQ-2026-1050', 3, 'Nandini Rao', 31, 'Female', 'O+', 1, 'urgent', 1, 'KEM Regional Blood Centre', 'Mumbai', 'Parel', 'Nisha Menon', '+91 98110 77821', 'patient@lifelink.org', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'Maternity ward standby units requested.', 'pending', NULL);

INSERT INTO donation_history (certificate_code, donor_id, hospital_id, hospital_name, blood_group, units, donation_date, recipient_ref, status) VALUES
('CERT-LL-2026-8801', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 105 DAY), 'REQ-2026-0982', 'completed'),
('CERT-LL-2026-8744', 2, 2, 'Lilavati Hospital Blood Bank', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 198 DAY), 'Hospital Reserve', 'completed'),
('CERT-LL-2025-8612', 2, 3, 'Kokilaben Dhirubhai Ambani Bank', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 295 DAY), 'Community Camp', 'completed'),
('CERT-LL-2025-8490', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 380 DAY), 'REQ-2025-0711', 'completed'),
('CERT-LL-2026-8815', 4, 4, 'AIIMS Central Blood Bank', 'A+', 1, DATE_SUB(CURDATE(), INTERVAL 24 DAY), 'Hospital Reserve', 'completed'),
('CERT-LL-2026-8819', 5, 8, 'Apollo Hospitals Blood Centre', 'B+', 1, DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'REQ-2026-1047', 'completed'),
('CERT-LL-2026-8824', 6, 6, 'Manipal Blood Transfusion Centre', 'O-', 1, DATE_SUB(CURDATE(), INTERVAL 38 DAY), 'Emergency ER', 'completed'),
('CERT-LL-2026-8829', 8, 10, 'Stanley Medical Blood Centre', 'A-', 1, DATE_SUB(CURDATE(), INTERVAL 51 DAY), 'Hospital Reserve', 'completed'),
('CERT-LL-2026-8833', 9, 5, 'Max Super Speciality Blood Hub', 'B-', 1, DATE_SUB(CURDATE(), INTERVAL 19 DAY), 'Surgical Ward', 'completed'),
('CERT-LL-2026-8840', 11, 6, 'Manipal Blood Transfusion Centre', 'A+', 1, DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'REQ-2026-1046', 'completed'),
('CERT-LL-2026-8844', 12, 1, 'KEM Regional Blood Centre', 'O-', 1, DATE_SUB(CURDATE(), INTERVAL 22 DAY), 'ICU Trauma', 'completed'),
('CERT-LL-2026-8851', 14, 9, 'Sahyadri Regional Blood Bank', 'AB+', 1, DATE_SUB(CURDATE(), INTERVAL 45 DAY), 'Blood Camp', 'completed'),
('CERT-LL-2026-8855', 15, 4, 'AIIMS Central Blood Bank', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 72 DAY), 'Hospital Reserve', 'completed'),
('CERT-LL-2026-8861', 2, 1, 'KEM Regional Blood Centre', 'O+', 1, DATE_SUB(CURDATE(), INTERVAL 18 DAY), 'REQ-2026-1048', 'completed');

INSERT INTO notifications (user_id, role_target, title, message, category, is_read, link_tab) VALUES
(NULL, 'all', 'Critical O- Blood Request in Mumbai', 'Lilavati Hospital urgently requires 2 units of O- for pediatric surgery (REQ-2026-1041).', 'emergency', 0, 'requests'),
(NULL, 'all', 'Critical B- Alert - Stanley Medical Centre', '3 units of B- needed immediately in Chennai ICU (REQ-2026-1042).', 'emergency', 0, 'requests'),
(NULL, 'admin', 'Low Inventory Warning: AB- & O-', 'AB- stock has dropped to 6 active units across all banks. O- reserve is below safe threshold.', 'inventory', 0, 'inventory'),
(NULL, 'admin', 'Expired Batch Quarantine Alert', 'Batch LL-LIL-2005 (A-) and LL-DEL-4005 (AB-) have passed expiry and need disposal review.', 'inventory', 0, 'inventory'),
(NULL, 'admin', '3 Donor Profiles Awaiting Verification', 'Nikhil Sawant, Shruti Shetty, and Sandeep Goud have submitted verification requests.', 'info', 0, 'admin'),
(2, 'donor', 'You are eligible to donate again', 'It has been over 90 days since your scheduled cycle. Nearby Mumbai requests match O+.', 'donation', 0, 'requests'),
(2, 'donor', 'Thank you for saving lives!', 'Your donation certificate CERT-LL-2026-8861 from KEM Regional Blood Centre is ready.', 'donation', 1, 'history'),
(3, 'patient', 'Request REQ-2026-1045 Approved', 'Your normal blood request for 1 unit of A- has been verified by the admin team.', 'request', 0, 'requests'),
(3, 'patient', 'Emergency Dispatch Active', 'Your critical request REQ-2026-1041 has been broadcasted to 14 verified O- donors in Mumbai.', 'emergency', 0, 'requests'),
(1, 'admin', 'Monthly Report Ready', 'Monthly blood collection and fulfillment report is available for CSV export.', 'info', 1, 'admin');

INSERT INTO ambulance_requests (dispatch_code, requester_id, patient_name, contact_phone, ambulance_type, emergency_reason, pickup_address, city, destination_hospital, blood_needed, eta_minutes, assigned_unit, status) VALUES
('AMB-2026-4401', 3, 'Vihaan Menon', '+91 98110 77821', 'Cardiac', 'Emergency cardiac transfer', 'Hill Road, Bandra West', 'Mumbai', 'Lilavati Hospital Blood Bank', 'O-', 7, 'MH-01-EM-1084', 'en_route'),
('AMB-2026-4402', 16, 'Lakshmi Narayanan', '+91 98401 44500', 'ALS', 'Critical ICU trauma', 'Pondy Bazaar, T. Nagar', 'Chennai', 'Stanley Medical Blood Centre', 'B-', 11, 'TN-01-EM-2041', 'dispatched'),
('AMB-2026-4398', 17, 'Zoya Khan', '+91 99491 22198', 'BloodCourier', 'Emergency blood courier', 'Apollo Blood Centre Hub', 'Hyderabad', 'Jubilee Hills Care Wing', 'AB-', 0, 'TS-09-LL-3112', 'completed');

SET FOREIGN_KEY_CHECKS = 1;
