<?php
declare(strict_types=1);

/**
 * LifeLink — Donate Blood, Save Lives
 * Complete PHP 8 + MySQL (PDO) REST API for InfinityFree shared hosting.
 * Zero Composer dependencies required.
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$config = require __DIR__ . '/config.php';
$JWT_SECRET = $config['jwt_secret'] ?? 'lifelink-fallback-secret';
$BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
$CITY_COORDS = [
    'Mumbai'    => [19.0760, 72.8777],
    'Delhi'     => [28.6139, 77.2090],
    'Bengaluru' => [12.9716, 77.5946],
    'Hyderabad' => [17.3850, 78.4867],
    'Pune'      => [18.5204, 73.8567],
    'Chennai'   => [13.0827, 80.2707],
];

// ---------- Helpers ----------
function respond(array $data, int $code = 200): never {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function getDb(array $cfg): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    try {
        $dsn = "mysql:host={$cfg['db_host']};dbname={$cfg['db_name']};charset=utf8mb4";
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        return $pdo;
    } catch (Throwable $e) {
        respond(['error' => 'Database connection failed. Check api/config.php MySQL credentials.'], 500);
    }
}

function b64urlEncode(string $s): string {
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64urlDecode(string $s): string {
    $pad = strlen($s) % 4;
    if ($pad) $s .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($s, '-_', '+/')) ?: '';
}

function signToken(array $payload, string $secret, int $hours = 72): string {
    $header = b64urlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload['exp'] = time() + $hours * 3600;
    $body = b64urlEncode(json_encode($payload));
    $sig = b64urlEncode(hash_hmac('sha256', "$header.$body", $secret, true));
    return "$header.$body.$sig";
}

function verifyToken(?string $token, string $secret): ?array {
    if (!$token) return null;
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$header, $body, $sig] = $parts;
    $expected = b64urlEncode(hash_hmac('sha256', "$header.$body", $secret, true));
    if (!hash_equals($expected, $sig)) return null;
    $data = json_decode(b64urlDecode($body), true);
    if (!is_array($data) || (($data['exp'] ?? 0) < time())) return null;
    return $data;
}

function hashPasswordValue(string $password): string {
    return password_hash($password, PASSWORD_BCRYPT);
}

function verifyPasswordValue(string $password, string $stored): bool {
    if (str_starts_with($stored, 'pbkdf2:')) {
        $parts = explode(':', $stored, 3);
        if (count($parts) !== 3) return false;
        [, $salt, $hexHash] = $parts;
        $calc = hash_pbkdf2('sha256', $password, $salt, 100000, 64, false);
        return hash_equals($hexHash, $calc);
    }
    return password_verify($password, $stored);
}

function sanitizeUser(?array $u): ?array {
    if (!$u) return null;
    unset($u['password_hash']);
    $u['id'] = (int)$u['id'];
    $u['email_verified'] = (bool)$u['email_verified'];
    $u['phone_verified'] = (bool)$u['phone_verified'];
    $u['is_verified'] = (bool)$u['is_verified'];
    $u['total_donations'] = (int)($u['total_donations'] ?? 0);
    return $u;
}

function getAuthHeader(): string {
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) return $_SERVER['HTTP_AUTHORIZATION'];
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) return $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    if (function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') return (string)$v;
        }
    }
    return '';
}

function getCurrentUser(PDO $db, string $secret): ?array {
    $hdr = getAuthHeader();
    if (!str_starts_with($hdr, 'Bearer ')) return null;
    $decoded = verifyToken(trim(substr($hdr, 7)), $secret);
    if (!$decoded || empty($decoded['id'])) return null;
    $st = $db->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $st->execute([(int)$decoded['id']]);
    $user = $st->fetch();
    return $user ? sanitizeUser($user) : null;
}

function requireAuth(?array $user): array {
    if (!$user) respond(['error' => 'Authentication required. Please sign in.'], 401);
    return $user;
}

function requireRole(?array $user, array $roles): array {
    $user = requireAuth($user);
    if (!in_array($user['role'], $roles, true)) {
        respond(['error' => 'You do not have permission to perform this action.'], 403);
    }
    return $user;
}

function haversineKm($lat1, $lng1, $lat2, $lng2): ?float {
    if ($lat1 === null || $lng1 === null || $lat2 === null || $lng2 === null) return null;
    $R = 6371.0;
    $dLat = deg2rad((float)$lat2 - (float)$lat1);
    $dLng = deg2rad((float)$lng2 - (float)$lng1);
    $a = sin($dLat / 2) ** 2 + cos(deg2rad((float)$lat1)) * cos(deg2rad((float)$lat2)) * sin($dLng / 2) ** 2;
    return round($R * 2 * atan2(sqrt($a), sqrt(1 - $a)), 1);
}

function daysBetweenToday(string $dateStr): int {
    $today = new DateTimeImmutable('today');
    $target = new DateTimeImmutable(substr($dateStr, 0, 10));
    return (int)$today->diff($target)->format('%r%a');
}

function createNotification(PDO $db, ?int $userId, string $roleTarget, string $title, string $message, string $category = 'info', ?string $linkTab = null): void {
    $st = $db->prepare('INSERT INTO notifications (user_id, role_target, title, message, category, link_tab) VALUES (?, ?, ?, ?, ?, ?)');
    $st->execute([$userId, $roleTarget, $title, $message, $category, $linkTab]);
}

function buildInventorySummary(PDO $db, array $bloodGroups): array {
    $rows = $db->query("
        SELECT bi.*, h.name AS hospital_name, h.city AS hospital_city
        FROM blood_inventory bi
        JOIN hospitals h ON h.id = bi.hospital_id
        ORDER BY bi.expiry_date ASC
    ")->fetchAll();

    $summary = [];
    foreach ($bloodGroups as $group) {
        $available = 0; $expiringSoon = 0; $expired = 0; $batchCount = 0;
        $nearestExpiry = null; $lastUpdated = null;
        foreach ($rows as $b) {
            if ($b['blood_group'] !== $group) continue;
            $daysLeft = daysBetweenToday($b['expiry_date']);
            $units = (int)$b['units'];
            if ($b['status'] === 'expired' || $daysLeft < 0) {
                $expired += $units;
            } elseif ($b['status'] === 'active') {
                $available += $units;
                $batchCount++;
                if ($daysLeft <= 7) $expiringSoon += $units;
                if (!$nearestExpiry || $b['expiry_date'] < $nearestExpiry) $nearestExpiry = $b['expiry_date'];
            }
            if (!$lastUpdated || $b['updated_at'] > $lastUpdated) $lastUpdated = $b['updated_at'];
        }
        $stockStatus = $available <= 10 ? 'critical' : ($available <= 22 ? 'low' : 'healthy');
        $summary[] = [
            'blood_group'         => $group,
            'units'               => $available,
            'expiring_soon_units' => $expiringSoon,
            'expired_units'       => $expired,
            'batch_count'         => $batchCount,
            'nearest_expiry'      => $nearestExpiry,
            'last_updated'        => $lastUpdated ?: date('Y-m-d H:i:s'),
            'stock_status'        => $stockStatus,
            'capacity_pct'        => min(100, (int)round(($available / 75) * 100)),
        ];
    }

    $batches = [];
    foreach ($rows as $b) {
        $daysLeft = daysBetweenToday($b['expiry_date']);
        $derived = $b['status'] === 'used' ? 'used'
            : (($b['status'] === 'expired' || $daysLeft < 0) ? 'expired'
            : ($daysLeft <= 7 ? 'expiring_soon' : $b['status']));
        $b['id'] = (int)$b['id'];
        $b['hospital_id'] = (int)$b['hospital_id'];
        $b['units'] = (int)$b['units'];
        $b['days_to_expiry'] = $daysLeft;
        $b['derived_status'] = $derived;
        $batches[] = $b;
    }

    $alerts = [];
    foreach ($summary as $s) {
        if ($s['stock_status'] === 'critical') {
            $alerts[] = ['type' => 'critical_stock', 'severity' => 'critical', 'blood_group' => $s['blood_group'], 'message' => "{$s['blood_group']} blood stock is critically low ({$s['units']} units remaining)."];
        } elseif ($s['stock_status'] === 'low') {
            $alerts[] = ['type' => 'low_stock', 'severity' => 'warning', 'blood_group' => $s['blood_group'], 'message' => "{$s['blood_group']} stock is running low ({$s['units']} units available)."];
        }
    }
    $expiringCnt = count(array_filter($batches, fn($x) => $x['derived_status'] === 'expiring_soon'));
    $expiredCnt  = count(array_filter($batches, fn($x) => $x['derived_status'] === 'expired'));
    if ($expiringCnt > 0) $alerts[] = ['type' => 'expiring', 'severity' => 'warning', 'message' => "$expiringCnt active batch(es) will expire within 7 days."];
    if ($expiredCnt > 0)  $alerts[] = ['type' => 'expired',  'severity' => 'critical', 'message' => "$expiredCnt batch(es) are past expiry date and flagged for quarantine."];

    return ['summary' => $summary, 'batches' => $batches, 'alerts' => $alerts];
}

// ---------- Parse Route ----------
$method = $_SERVER['REQUEST_METHOD'];
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$route = preg_replace('#^/api#', '', $uriPath);
$route = '/' . trim($route, '/');
if ($route === '/') $route = '/health';

// Health route works without crashing even if DB creds are not filled yet
if ($method === 'GET' && $route === '/health') {
    try {
        getDb($config);
        respond(['status' => 'ok', 'service' => 'LifeLink API (PHP + MySQL)', 'time' => gmdate('c')]);
    } catch (Throwable $e) {
        respond(['status' => 'error', 'service' => 'LifeLink API', 'error' => 'Database connection failed'], 500);
    }
}

$db = getDb($config);
$user = getCurrentUser($db, $JWT_SECRET);
$body = in_array($method, ['POST', 'PUT', 'PATCH'], true) ? getJsonBody() : [];

// ---------- Public Stats ----------
if ($method === 'GET' && $route === '/public/stats') {
    $donors = (int)$db->query("SELECT COUNT(*) FROM users WHERE role='donor'")->fetchColumn();
    $completed = (int)$db->query("SELECT COUNT(*) FROM blood_requests WHERE status='completed'")->fetchColumn();
    $donationsUnits = (int)$db->query("SELECT COALESCE(SUM(units),0) FROM donation_history")->fetchColumn();
    $banks = (int)$db->query("SELECT COUNT(*) FROM hospitals")->fetchColumn();
    $inv = buildInventorySummary($db, $BLOOD_GROUPS);
    $totalUnits = array_sum(array_column($inv['summary'], 'units'));

    respond([
        'registered_donors'    => $donors,
        'requests_fulfilled'   => $completed,
        'partner_blood_banks'  => $banks,
        'lives_supported'      => ($donationsUnits + $completed) * 3,
        'total_units_available'=> $totalUnits,
        'network_metrics'      => [
            'donors_display'              => 14820 + $donors,
            'requests_fulfilled_display'  => 9412 + $completed,
            'blood_banks_display'         => 118 + $banks,
            'lives_supported_display'     => 28640 + ($donationsUnits + $completed) * 3,
        ],
        'inventory_summary'    => $inv['summary'],
    ]);
}

// ---------- Contact Form ----------
if ($method === 'POST' && $route === '/contact') {
    $name = trim((string)($body['name'] ?? ''));
    $email = trim((string)($body['email'] ?? ''));
    $msg = trim((string)($body['message'] ?? ''));
    $topic = trim((string)($body['topic'] ?? 'General Inquiry')) ?: 'General Inquiry';
    $phone = trim((string)($body['phone'] ?? ''));
    if (!$name || !$email || !$msg) respond(['error' => 'Name, email, and message are required.'], 400);
    $db->prepare('INSERT INTO contact_messages (name, email, phone, topic, message) VALUES (?, ?, ?, ?, ?)')
       ->execute([$name, $email, $phone, $topic, $msg]);
    createNotification($db, null, 'admin', "New Support Message: $topic", "$name ($email) submitted an inquiry.", 'info', 'admin');
    respond(['success' => true, 'message' => 'Message sent. Our care team will reply shortly.'], 201);
}

// ---------- Auth Routes ----------
if ($method === 'POST' && $route === '/auth/register') {
    $name = trim((string)($body['name'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $phone = trim((string)($body['phone'] ?? ''));
    $password = (string)($body['password'] ?? '');
    $role = (string)($body['role'] ?? 'donor');
    $age = isset($body['age']) && $body['age'] !== '' ? (int)$body['age'] : null;
    $bg = $body['blood_group'] ?? null;
    $city = (string)($body['city'] ?? 'Mumbai');
    $location = trim((string)($body['location'] ?? $city)) ?: $city;

    if (!$name || !$email || !$phone || !$password) respond(['error' => 'Name, email, phone number, and password are required.'], 400);
    if (!in_array($role, ['donor', 'patient'], true)) respond(['error' => 'Please select Donor or Patient role.'], 400);
    if (strlen($password) < 6) respond(['error' => 'Password must be at least 6 characters long.'], 400);
    if ($role === 'donor') {
        if (!$bg || !in_array($bg, $BLOOD_GROUPS, true)) respond(['error' => 'Please select a valid blood group.'], 400);
        if (!$age || $age < 18 || $age > 65) respond(['error' => 'Blood donors must be between 18 and 65 years old.'], 400);
    }

    $chk = $db->prepare('SELECT id FROM users WHERE LOWER(email) = ?');
    $chk->execute([$email]);
    if ($chk->fetch()) respond(['error' => 'An account with this email already exists.'], 409);

    $coords = $CITY_COORDS[$city] ?? [19.0760, 72.8777];
    $lat = $coords[0] + (mt_rand(-400, 400) / 10000.0);
    $lng = $coords[1] + (mt_rand(-400, 400) / 10000.0);

    $db->prepare('INSERT INTO users (email, phone, name, role, password_hash, age, blood_group, city, location, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
       ->execute([$email, $phone, $name, $role, hashPasswordValue($password), $age, $bg, $city, $location, $lat, $lng]);
    $newId = (int)$db->lastInsertId();

    $emailCode = (string)random_int(100000, 999999);
    $phoneCode = (string)random_int(100000, 999999);
    $exp = date('Y-m-d H:i:s', time() + 900);
    $db->prepare('INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)')
       ->execute([$newId, $email, 'email_verify', $emailCode, $exp]);
    $db->prepare('INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)')
       ->execute([$newId, $phone, 'phone_verify', $phoneCode, $exp]);

    $st = $db->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$newId]);
    $newUser = sanitizeUser($st->fetch());
    $token = signToken(['id' => $newUser['id'], 'role' => $newUser['role'], 'email' => $newUser['email']], $JWT_SECRET);

    createNotification($db, $newUser['id'], $newUser['role'], 'Welcome to LifeLink', 'Please verify your email and mobile number to unlock full verified status.', 'info', 'settings');
    if ($role === 'donor') {
        createNotification($db, null, 'admin', "New Donor Registered: $name", "$bg donor in $city is awaiting profile verification.", 'info', 'admin');
    }
    respond(['token' => $token, 'user' => $newUser, 'demo_verification_codes' => ['email_code' => $emailCode, 'phone_code' => $phoneCode]], 201);
}

if ($method === 'POST' && $route === '/auth/login') {
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    if (!$email || !$password) respond(['error' => 'Email and password are required.'], 400);
    $st = $db->prepare('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1');
    $st->execute([$email]);
    $row = $st->fetch();
    if (!$row || !verifyPasswordValue($password, $row['password_hash'])) {
        respond(['error' => 'Invalid email or password.'], 401);
    }
    $safe = sanitizeUser($row);
    $token = signToken(['id' => $safe['id'], 'role' => $safe['role'], 'email' => $safe['email']], $JWT_SECRET);
    respond(['token' => $token, 'user' => $safe]);
}

if ($method === 'GET' && $route === '/auth/me') {
    respond(['user' => requireAuth($user)]);
}

if ($method === 'POST' && $route === '/auth/send-otp') {
    $u = requireAuth($user);
    $purpose = (string)($body['purpose'] ?? 'email_verify');
    if (!in_array($purpose, ['email_verify', 'phone_verify'], true)) respond(['error' => 'Invalid purpose.'], 400);
    $code = (string)random_int(100000, 999999);
    $target = $purpose === 'email_verify' ? $u['email'] : $u['phone'];
    $db->prepare('INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)')
       ->execute([$u['id'], $target, $purpose, $code, date('Y-m-d H:i:s', time() + 900)]);
    respond(['sent' => true, 'target' => $target, 'demo_code' => $code, 'message' => "Verification code generated for $target."]);
}

if ($method === 'POST' && $route === '/auth/verify-otp') {
    $u = requireAuth($user);
    $purpose = (string)($body['purpose'] ?? '');
    $code = trim((string)($body['code'] ?? ''));
    $st = $db->prepare('SELECT * FROM otp_codes WHERE user_id = ? AND purpose = ? AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1');
    $st->execute([$u['id'], $purpose, $code]);
    $otp = $st->fetch();
    if (!$otp) respond(['error' => 'Invalid or expired verification code.'], 400);
    $db->prepare('UPDATE otp_codes SET used = 1 WHERE id = ?')->execute([$otp['id']]);
    if ($purpose === 'email_verify') $db->prepare('UPDATE users SET email_verified = 1 WHERE id = ?')->execute([$u['id']]);
    if ($purpose === 'phone_verify') $db->prepare('UPDATE users SET phone_verified = 1 WHERE id = ?')->execute([$u['id']]);
    $st2 = $db->prepare('SELECT * FROM users WHERE id = ?');
    $st2->execute([$u['id']]);
    $ref = $st2->fetch();
    if ($ref['email_verified'] && $ref['phone_verified'] && $ref['role'] === 'donor') {
        $db->prepare('UPDATE users SET is_verified = 1 WHERE id = ?')->execute([$u['id']]);
        $st2->execute([$u['id']]);
        $ref = $st2->fetch();
    }
    respond(['verified' => true, 'user' => sanitizeUser($ref)]);
}

if ($method === 'POST' && $route === '/auth/forgot-password') {
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $st = $db->prepare('SELECT id, email FROM users WHERE LOWER(email) = ?');
    $st->execute([$email]);
    $row = $st->fetch();
    if (!$row) respond(['error' => 'No account found with that email address.'], 404);
    $code = (string)random_int(100000, 999999);
    $db->prepare('INSERT INTO otp_codes (user_id, target, purpose, code, expires_at) VALUES (?, ?, ?, ?, ?)')
       ->execute([$row['id'], $row['email'], 'password_reset', $code, date('Y-m-d H:i:s', time() + 900)]);
    respond(['sent' => true, 'demo_code' => $code, 'message' => 'Password reset code generated (shown for demo).']);
}

if ($method === 'POST' && $route === '/auth/reset-password') {
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $code = trim((string)($body['code'] ?? ''));
    $newPw = (string)($body['newPassword'] ?? '');
    if (strlen($newPw) < 6) respond(['error' => 'New password must be at least 6 characters.'], 400);
    $st = $db->prepare('SELECT id FROM users WHERE LOWER(email) = ?');
    $st->execute([$email]);
    $row = $st->fetch();
    if (!$row) respond(['error' => 'Account not found.'], 404);
    $st2 = $db->prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'password_reset' AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1");
    $st2->execute([$row['id'], $code]);
    $otp = $st2->fetch();
    if (!$otp) respond(['error' => 'Invalid or expired reset code.'], 400);
    $db->prepare('UPDATE otp_codes SET used = 1 WHERE id = ?')->execute([$otp['id']]);
    $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([hashPasswordValue($newPw), $row['id']]);
    respond(['success' => true, 'message' => 'Password updated successfully.']);
}

if ($method === 'PUT' && $route === '/users/profile') {
    $u = requireAuth($user);
    $city = $body['city'] ?? null;
    $coords = ($city && isset($CITY_COORDS[$city])) ? $CITY_COORDS[$city] : null;
    $db->prepare('UPDATE users SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        age = COALESCE(?, age),
        blood_group = COALESCE(?, blood_group),
        city = COALESCE(?, city),
        location = COALESCE(?, location),
        lat = COALESCE(?, lat),
        lng = COALESCE(?, lng),
        availability = COALESCE(?, availability)
        WHERE id = ?')
       ->execute([
           !empty($body['name']) ? trim($body['name']) : null,
           !empty($body['phone']) ? trim($body['phone']) : null,
           !empty($body['age']) ? (int)$body['age'] : null,
           (!empty($body['blood_group']) && in_array($body['blood_group'], $BLOOD_GROUPS, true)) ? $body['blood_group'] : null,
           $city ?: null,
           !empty($body['location']) ? trim($body['location']) : null,
           $coords ? $coords[0] : null,
           $coords ? $coords[1] : null,
           (!empty($body['availability']) && in_array($body['availability'], ['available', 'unavailable'], true)) ? $body['availability'] : null,
           $u['id'],
       ]);
    $st = $db->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$u['id']]);
    respond(['user' => sanitizeUser($st->fetch())]);
}

// ---------- Dashboard Overview ----------
if ($method === 'GET' && $route === '/dashboard/overview') {
    $u = requireAuth($user);
    $inv = buildInventorySummary($db, $BLOOD_GROUPS);
    $totalUnits = array_sum(array_column($inv['summary'], 'units'));
    $totalDonors = (int)$db->query("SELECT COUNT(*) FROM users WHERE role='donor'")->fetchColumn();
    $availDonors = (int)$db->query("SELECT COUNT(*) FROM users WHERE role='donor' AND availability='available'")->fetchColumn();
    $totalReq = (int)$db->query("SELECT COUNT(*) FROM blood_requests")->fetchColumn();
    $pendingReq = (int)$db->query("SELECT COUNT(*) FROM blood_requests WHERE status='pending'")->fetchColumn();
    $completedDon = (int)$db->query("SELECT COUNT(*) FROM donation_history")->fetchColumn();
    $partnerBanks = (int)$db->query("SELECT COUNT(*) FROM hospitals")->fetchColumn();

    $recent = $db->query("SELECT * FROM blood_requests ORDER BY FIELD(emergency_level,'critical','urgent','normal'), created_at DESC LIMIT 6")->fetchAll();
    $emergency = $db->query("SELECT * FROM blood_requests WHERE emergency_level IN ('critical','urgent') AND status IN ('pending','approved','donor_found') ORDER BY FIELD(emergency_level,'critical','urgent'), required_date ASC LIMIT 5")->fetchAll();

    $myMatches = []; $myDonations = 0; $myRequests = 0;
    if ($u['role'] === 'donor') {
        $s1 = $db->prepare('SELECT COUNT(*) FROM donation_history WHERE donor_id = ?');
        $s1->execute([$u['id']]);
        $myDonations = (int)$s1->fetchColumn();
        $s2 = $db->prepare("SELECT br.*, dm.response AS my_response FROM blood_requests br LEFT JOIN donation_matches dm ON dm.request_id = br.id AND dm.donor_id = ? WHERE br.status IN ('pending','approved') ORDER BY (br.blood_group = ?) DESC, (LOWER(br.city) = LOWER(?)) DESC, FIELD(br.emergency_level,'critical','urgent','normal') LIMIT 5");
        $s2->execute([$u['id'], $u['blood_group'] ?? '', $u['city'] ?? '']);
        $myMatches = $s2->fetchAll();
    }
    if ($u['role'] === 'patient') {
        $s3 = $db->prepare('SELECT COUNT(*) FROM blood_requests WHERE requester_id = ?');
        $s3->execute([$u['id']]);
        $myRequests = (int)$s3->fetchColumn();
    }

    respond([
        'kpis' => [
            'total_donors' => $totalDonors, 'available_donors' => $availDonors,
            'total_requests' => $totalReq, 'pending_requests' => $pendingReq,
            'total_units_available' => $totalUnits, 'completed_donations' => $completedDon,
            'partner_banks' => $partnerBanks, 'my_donations' => $myDonations, 'my_requests' => $myRequests,
        ],
        'inventory_summary' => $inv['summary'],
        'alerts' => $inv['alerts'],
        'recent_requests' => $recent,
        'emergency_requests' => $emergency,
        'monthly_activity' => [
            ['month' => 'Jul', 'donations' => 42, 'requests' => 38, 'fulfilled' => 35],
            ['month' => 'Aug', 'donations' => 58, 'requests' => 49, 'fulfilled' => 46],
            ['month' => 'Sep', 'donations' => 51, 'requests' => 44, 'fulfilled' => 41],
            ['month' => 'Oct', 'donations' => 67, 'requests' => 58, 'fulfilled' => 54],
            ['month' => 'Nov', 'donations' => 74, 'requests' => 61, 'fulfilled' => 59],
            ['month' => 'Dec', 'donations' => 72 + $completedDon, 'requests' => 56 + $totalReq, 'fulfilled' => 61 + $completedDon],
        ],
        'my_matches' => $myMatches,
    ]);
}

// ---------- Find Blood ----------
if ($method === 'GET' && $route === '/find-blood') {
    $bg = $_GET['blood_group'] ?? '';
    $city = $_GET['city'] ?? '';
    $hospId = $_GET['hospital_id'] ?? '';
    $source = $_GET['source'] ?? 'all';
    $q = trim((string)($_GET['q'] ?? ''));

    $refCity = ($city && isset($CITY_COORDS[$city])) ? $city : ($user['city'] ?? 'Mumbai');
    [$refLat, $refLng] = $CITY_COORDS[$refCity] ?? [19.0760, 72.8777];
    $results = [];

    if ($source === 'all' || $source === 'banks') {
        $sql = "SELECT h.*, bi.blood_group, SUM(bi.units) AS units_available, MIN(bi.expiry_date) AS nearest_expiry, MAX(bi.updated_at) AS last_updated
                FROM hospitals h JOIN blood_inventory bi ON bi.hospital_id = h.id
                WHERE bi.status = 'active' AND bi.expiry_date >= CURDATE()";
        $params = [];
        if ($bg && $bg !== 'ALL') { $sql .= ' AND bi.blood_group = ?'; $params[] = $bg; }
        if ($city && $city !== 'ALL') { $sql .= ' AND (LOWER(h.city) LIKE ? OR LOWER(h.address) LIKE ?)'; $params[] = '%' . strtolower($city) . '%'; $params[] = '%' . strtolower($city) . '%'; }
        if ($hospId && $hospId !== 'ALL') { $sql .= ' AND h.id = ?'; $params[] = (int)$hospId; }
        if ($q !== '') { $like = '%' . strtolower($q) . '%'; $sql .= ' AND (LOWER(h.name) LIKE ? OR LOWER(h.city) LIKE ? OR LOWER(h.address) LIKE ?)'; array_push($params, $like, $like, $like); }
        $sql .= ' GROUP BY h.id, bi.blood_group ORDER BY units_available DESC';
        $st = $db->prepare($sql); $st->execute($params);
        foreach ($st->fetchAll() as $r) {
            $units = (int)$r['units_available'];
            $results[] = [
                'id' => "bank-{$r['id']}-{$r['blood_group']}", 'source_type' => 'blood_bank',
                'target_id' => (int)$r['id'], 'name' => $r['name'], 'subtitle' => $r['type'],
                'blood_group' => $r['blood_group'], 'units_available' => $units,
                'verified' => (bool)$r['verified'], 'availability' => $units <= 4 ? 'low_stock' : 'in_stock',
                'city' => $r['city'], 'location' => $r['address'], 'phone' => $r['phone'], 'email' => $r['email'],
                'hours' => $r['hours'], 'nearest_expiry' => $r['nearest_expiry'], 'last_updated' => $r['last_updated'],
                'distance_km' => haversineKm($refLat, $refLng, $r['lat'], $r['lng']),
                'lat' => (float)$r['lat'], 'lng' => (float)$r['lng'],
            ];
        }
    }

    if ($source === 'all' || $source === 'donors') {
        $sql = "SELECT id, name, age, blood_group, city, location, phone, email, lat, lng, availability, is_verified, last_donation_date, total_donations, updated_at FROM users WHERE role = 'donor'";
        $params = [];
        if ($bg && $bg !== 'ALL') { $sql .= ' AND blood_group = ?'; $params[] = $bg; }
        if ($city && $city !== 'ALL') { $sql .= ' AND (LOWER(city) LIKE ? OR LOWER(location) LIKE ?)'; $params[] = '%' . strtolower($city) . '%'; $params[] = '%' . strtolower($city) . '%'; }
        if ($q !== '') { $like = '%' . strtolower($q) . '%'; $sql .= ' AND (LOWER(name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(location) LIKE ?)'; array_push($params, $like, $like, $like); }
        $sql .= " ORDER BY (availability = 'available') DESC, is_verified DESC";
        $st = $db->prepare($sql); $st->execute($params);
        foreach ($st->fetchAll() as $d) {
            $results[] = [
                'id' => "donor-{$d['id']}", 'source_type' => 'donor', 'target_id' => (int)$d['id'],
                'name' => $d['name'], 'subtitle' => 'Individual Donor • ' . ($d['age'] ?: 28) . ' yrs',
                'blood_group' => $d['blood_group'], 'units_available' => 1, 'verified' => (bool)$d['is_verified'],
                'availability' => $d['availability'], 'city' => $d['city'], 'location' => $d['location'],
                'phone' => $d['phone'], 'email' => $d['email'], 'last_donation_date' => $d['last_donation_date'],
                'total_donations' => (int)$d['total_donations'], 'last_updated' => $d['updated_at'],
                'distance_km' => haversineKm($refLat, $refLng, $d['lat'], $d['lng']),
                'lat' => (float)$d['lat'], 'lng' => (float)$d['lng'],
            ];
        }
    }

    usort($results, function ($a, $b) {
        if ($a['source_type'] !== $b['source_type']) return $a['source_type'] === 'blood_bank' ? -1 : 1;
        if ($a['verified'] !== $b['verified']) return $a['verified'] ? -1 : 1;
        return ($a['distance_km'] ?? 9999) <=> ($b['distance_km'] ?? 9999);
    });
    respond(['results' => $results, 'count' => count($results)]);
}

// ---------- In-App Messages ----------
if ($method === 'POST' && $route === '/messages') {
    $targetType = (string)($body['target_type'] ?? '');
    $targetId = (int)($body['target_id'] ?? 0);
    $msgBody = trim((string)($body['body'] ?? ''));
    if (!$targetType || !$targetId || !$msgBody) respond(['error' => 'Recipient and message body are required.'], 400);
    $sName = trim((string)($body['sender_name'] ?? ($user['name'] ?? 'LifeLink User')));
    $sContact = trim((string)($body['sender_contact'] ?? ($user['phone'] ?? ($user['email'] ?? 'Not provided'))));
    $targetName = (string)($body['target_name'] ?? '');
    $db->prepare('INSERT INTO messages (sender_id, sender_name, sender_contact, target_type, target_id, target_name, subject, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
       ->execute([$user['id'] ?? null, $sName, $sContact, $targetType, $targetId, $targetName, $body['subject'] ?? 'Blood Inquiry', $msgBody]);
    if ($targetType === 'donor') {
        createNotification($db, $targetId, 'donor', "New Blood Inquiry from $sName", substr($msgBody, 0, 110) . " (Contact: $sContact)", 'request', 'notifications');
    } else {
        createNotification($db, null, 'admin', "Blood Bank Inquiry: $targetName", "$sName sent a message: " . substr($msgBody, 0, 100), 'info', 'admin');
    }
    respond(['success' => true, 'message' => 'Message delivered successfully.'], 201);
}

// ---------- Inventory ----------
if ($method === 'GET' && $route === '/inventory') {
    respond(buildInventorySummary($db, $BLOOD_GROUPS));
}

if ($method === 'POST' && $route === '/inventory') {
    requireRole($user, ['admin']);
    $hospId = (int)($body['hospital_id'] ?? 0);
    $bg = (string)($body['blood_group'] ?? '');
    $units = (int)($body['units'] ?? 0);
    $col = (string)($body['collection_date'] ?? '');
    $exp = (string)($body['expiry_date'] ?? '');
    if (!$hospId || !$bg || !$units || !$col || !$exp) respond(['error' => 'All required batch fields must be provided.'], 400);
    $code = trim((string)($body['batch_code'] ?? '')) ?: ('BC-' . random_int(10000, 99999));
    $status = daysBetweenToday($exp) < 0 ? 'expired' : 'active';
    try {
        $db->prepare('INSERT INTO blood_inventory (hospital_id, blood_group, units, batch_code, collection_date, expiry_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
           ->execute([$hospId, $bg, $units, $code, $col, $exp, $status, $body['notes'] ?? '']);
        $id = (int)$db->lastInsertId();
        $st = $db->prepare('SELECT * FROM blood_inventory WHERE id = ?'); $st->execute([$id]);
        respond(['batch' => $st->fetch()], 201);
    } catch (Throwable $e) {
        respond(['error' => 'Batch code must be unique.'], 400);
    }
}

if ($method === 'PUT' && preg_match('#^/inventory/(\d+)$#', $route, $m)) {
    requireRole($user, ['admin']);
    $id = (int)$m[1];
    $db->prepare('UPDATE blood_inventory SET units = COALESCE(?, units), status = COALESCE(?, status), expiry_date = COALESCE(?, expiry_date), notes = COALESCE(?, notes) WHERE id = ?')
       ->execute([isset($body['units']) ? (int)$body['units'] : null, $body['status'] ?? null, $body['expiry_date'] ?? null, $body['notes'] ?? null, $id]);
    $st = $db->prepare('SELECT * FROM blood_inventory WHERE id = ?'); $st->execute([$id]);
    respond(['batch' => $st->fetch()]);
}

if ($method === 'DELETE' && preg_match('#^/inventory/(\d+)$#', $route, $m)) {
    requireRole($user, ['admin']);
    $db->prepare('DELETE FROM blood_inventory WHERE id = ?')->execute([(int)$m[1]]);
    respond(['deleted' => true]);
}

// ---------- Donors ----------
if ($method === 'GET' && $route === '/donors') {
    $sql = "SELECT id, name, email, phone, age, blood_group, city, location, availability, is_verified, email_verified, phone_verified, last_donation_date, total_donations, created_at FROM users WHERE role = 'donor'";
    $params = [];
    if (!empty($_GET['blood_group']) && $_GET['blood_group'] !== 'ALL') { $sql .= ' AND blood_group = ?'; $params[] = $_GET['blood_group']; }
    if (!empty($_GET['city']) && $_GET['city'] !== 'ALL') { $sql .= ' AND LOWER(city) LIKE ?'; $params[] = '%' . strtolower($_GET['city']) . '%'; }
    if (!empty($_GET['availability']) && $_GET['availability'] !== 'ALL') { $sql .= ' AND availability = ?'; $params[] = $_GET['availability']; }
    if (!empty($_GET['q'])) { $like = '%' . strtolower(trim($_GET['q'])) . '%'; $sql .= ' AND (LOWER(name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(location) LIKE ? OR LOWER(blood_group) LIKE ?)'; array_push($params, $like, $like, $like, $like); }
    $sql .= ' ORDER BY is_verified DESC, total_donations DESC';
    $st = $db->prepare($sql); $st->execute($params);
    $rows = array_map(function ($d) {
        $d['id'] = (int)$d['id'];
        $d['is_verified'] = (bool)$d['is_verified'];
        $d['email_verified'] = (bool)$d['email_verified'];
        $d['phone_verified'] = (bool)$d['phone_verified'];
        $d['total_donations'] = (int)$d['total_donations'];
        return $d;
    }, $st->fetchAll());
    respond(['donors' => $rows]);
}

// ---------- Blood Requests ----------
if ($method === 'GET' && $route === '/requests') {
    $sql = 'SELECT br.*, u.name AS assigned_donor_name, u.phone AS assigned_donor_phone FROM blood_requests br LEFT JOIN users u ON u.id = br.assigned_donor_id WHERE 1=1';
    $params = [];
    if (!empty($_GET['status']) && $_GET['status'] !== 'ALL') { $sql .= ' AND br.status = ?'; $params[] = $_GET['status']; }
    if (!empty($_GET['blood_group']) && $_GET['blood_group'] !== 'ALL') { $sql .= ' AND br.blood_group = ?'; $params[] = $_GET['blood_group']; }
    if (!empty($_GET['emergency_level']) && $_GET['emergency_level'] !== 'ALL') { $sql .= ' AND br.emergency_level = ?'; $params[] = $_GET['emergency_level']; }
    if (!empty($_GET['city']) && $_GET['city'] !== 'ALL') { $sql .= ' AND LOWER(br.city) LIKE ?'; $params[] = '%' . strtolower($_GET['city']) . '%'; }
    $sql .= " ORDER BY (br.status IN ('pending','approved','donor_found')) DESC, FIELD(br.emergency_level,'critical','urgent','normal'), br.created_at DESC";
    $st = $db->prepare($sql); $st->execute($params);
    $rows = $st->fetchAll();

    if ($user && $user['role'] === 'donor') {
        $sm = $db->prepare('SELECT request_id, response FROM donation_matches WHERE donor_id = ?');
        $sm->execute([$user['id']]);
        $map = [];
        foreach ($sm->fetchAll() as $mr) $map[(int)$mr['request_id']] = $mr['response'];
        foreach ($rows as &$r) $r['my_response'] = $map[(int)$r['id']] ?? null;
    }
    respond(['requests' => $rows]);
}

if ($method === 'POST' && $route === '/requests') {
    $pName = trim((string)($body['patient_name'] ?? ''));
    $bg = (string)($body['blood_group'] ?? '');
    $units = (int)($body['units'] ?? 0);
    $hospName = trim((string)($body['hospital_name'] ?? ''));
    $city = trim((string)($body['city'] ?? ''));
    $phone = trim((string)($body['contact_phone'] ?? ''));
    $reqDate = (string)($body['required_date'] ?? '');
    $lvl = in_array($body['emergency_level'] ?? 'normal', ['normal', 'urgent', 'critical'], true) ? $body['emergency_level'] : 'normal';
    if (!$pName || !$bg || !$units || !$hospName || !$city || !$phone || !$reqDate) {
        respond(['error' => 'Please complete all required fields.'], 400);
    }
    $code = 'REQ-2026-' . random_int(1051, 9950);
    $db->prepare('INSERT INTO blood_requests (request_code, requester_id, patient_name, patient_age, patient_gender, blood_group, units, emergency_level, hospital_id, hospital_name, city, location, contact_name, contact_phone, contact_email, required_date, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
       ->execute([$code, $user['id'] ?? null, $pName, !empty($body['patient_age']) ? (int)$body['patient_age'] : null, $body['patient_gender'] ?? 'Other', $bg, $units, $lvl, !empty($body['hospital_id']) ? (int)$body['hospital_id'] : null, $hospName, $city, trim((string)($body['location'] ?? $city)), trim((string)($body['contact_name'] ?? $pName)), $phone, $body['contact_email'] ?? ($user['email'] ?? ''), $reqDate, $body['notes'] ?? '', 'pending']);
    $id = (int)$db->lastInsertId();
    createNotification($db, null, 'admin', strtoupper($lvl) . " Request: $bg ($units unit" . ($units > 1 ? 's' : '') . ')', "$pName at $hospName, $city ($code).", $lvl === 'critical' ? 'emergency' : 'request', 'requests');
    if ($lvl !== 'normal') {
        createNotification($db, null, 'donor', ucfirst($lvl) . " $bg Needed in $city", "$hospName requires $units unit(s) by $reqDate.", 'emergency', 'requests');
    }
    $st = $db->prepare('SELECT * FROM blood_requests WHERE id = ?'); $st->execute([$id]);
    respond(['request' => $st->fetch()], 201);
}

if ($method === 'POST' && preg_match('#^/requests/(\d+)/respond$#', $route, $m)) {
    $u = requireRole($user, ['donor', 'admin']);
    $reqId = (int)$m[1];
    $resp = (string)($body['response'] ?? '');
    if (!in_array($resp, ['accepted', 'rejected'], true)) respond(['error' => 'Invalid response.'], 400);
    $st = $db->prepare('SELECT * FROM blood_requests WHERE id = ?'); $st->execute([$reqId]);
    $reqRow = $st->fetch();
    if (!$reqRow) respond(['error' => 'Request not found.'], 404);
    $db->prepare('INSERT INTO donation_matches (request_id, donor_id, response, message) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE response = VALUES(response), message = VALUES(message)')
       ->execute([$reqId, $u['id'], $resp, $body['message'] ?? '']);
    if ($resp === 'accepted') {
        $db->prepare("UPDATE blood_requests SET status = 'donor_found', assigned_donor_id = ? WHERE id = ?")->execute([$u['id'], $reqId]);
        if ($reqRow['requester_id']) {
            createNotification($db, (int)$reqRow['requester_id'], 'patient', "Donor Found for {$reqRow['request_code']}!", "{$u['name']} ({$u['blood_group']}) accepted your request.", 'donation', 'requests');
        }
        createNotification($db, null, 'admin', "Donor Matched: {$reqRow['request_code']}", "{$u['name']} accepted {$reqRow['blood_group']} request.", 'donation', 'requests');
    }
    $st->execute([$reqId]);
    respond(['success' => true, 'request' => $st->fetch()]);
}

if ($method === 'PUT' && preg_match('#^/requests/(\d+)/status$#', $route, $m)) {
    $u = requireAuth($user);
    $reqId = (int)$m[1];
    $status = (string)($body['status'] ?? '');
    if (!in_array($status, ['pending', 'approved', 'donor_found', 'completed', 'cancelled'], true)) respond(['error' => 'Invalid status.'], 400);
    $st = $db->prepare('SELECT * FROM blood_requests WHERE id = ?'); $st->execute([$reqId]);
    $row = $st->fetch();
    if (!$row) respond(['error' => 'Request not found.'], 404);
    if ($u['role'] !== 'admin' && !($status === 'cancelled' && (int)$row['requester_id'] === $u['id'])) {
        respond(['error' => 'Only administrators can change this request status.'], 403);
    }
    $db->prepare('UPDATE blood_requests SET status = ? WHERE id = ?')->execute([$status, $reqId]);
    if ($status === 'completed' && $row['assigned_donor_id']) {
        $chk = $db->prepare('SELECT id FROM donation_history WHERE recipient_ref = ?'); $chk->execute([$row['request_code']]);
        if (!$chk->fetch()) {
            $cert = 'CERT-LL-2026-' . random_int(8900, 9999);
            $today = date('Y-m-d');
            $db->prepare("INSERT INTO donation_history (certificate_code, donor_id, hospital_id, hospital_name, blood_group, units, donation_date, recipient_ref, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')")
               ->execute([$cert, $row['assigned_donor_id'], $row['hospital_id'], $row['hospital_name'], $row['blood_group'], $row['units'], $today, $row['request_code']]);
            $db->prepare('UPDATE users SET total_donations = total_donations + 1, last_donation_date = ? WHERE id = ?')->execute([$today, $row['assigned_donor_id']]);
            createNotification($db, (int)$row['assigned_donor_id'], 'donor', 'Donation Certificate Issued', "Certificate $cert is now ready in Donation History.", 'donation', 'history');
        }
    }
    if ($row['requester_id']) {
        createNotification($db, (int)$row['requester_id'], 'patient', "Request {$row['request_code']} Updated", 'Status changed to ' . strtoupper(str_replace('_', ' ', $status)) . '.', 'request', 'requests');
    }
    $st->execute([$reqId]);
    respond(['request' => $st->fetch()]);
}

// ---------- Hospitals ----------
if ($method === 'GET' && $route === '/hospitals') {
    $sql = 'SELECT * FROM hospitals WHERE 1=1'; $params = [];
    if (!empty($_GET['city']) && $_GET['city'] !== 'ALL') { $sql .= ' AND LOWER(city) LIKE ?'; $params[] = '%' . strtolower($_GET['city']) . '%'; }
    $sql .= ' ORDER BY city ASC, name ASC';
    $st = $db->prepare($sql); $st->execute($params);
    $hospitals = $st->fetchAll();

    $invRows = $db->query("SELECT hospital_id, blood_group, SUM(units) AS units FROM blood_inventory WHERE status='active' AND expiry_date >= CURDATE() GROUP BY hospital_id, blood_group")->fetchAll();
    $invMap = [];
    foreach ($invRows as $ir) $invMap[(int)$ir['hospital_id']][$ir['blood_group']] = (int)$ir['units'];

    $out = [];
    $bgFilter = $_GET['blood_group'] ?? '';
    foreach ($hospitals as $h) {
        $stock = $invMap[(int)$h['id']] ?? [];
        if ($bgFilter && $bgFilter !== 'ALL' && empty($stock[$bgFilter])) continue;
        $h['id'] = (int)$h['id'];
        $h['verified'] = (bool)$h['verified'];
        $h['lat'] = (float)$h['lat'];
        $h['lng'] = (float)$h['lng'];
        $h['stock'] = (object)$stock;
        $h['total_units'] = array_sum($stock);
        $out[] = $h;
    }
    respond(['hospitals' => $out]);
}

if ($method === 'POST' && $route === '/hospitals') {
    requireRole($user, ['admin']);
    $name = trim((string)($body['name'] ?? ''));
    $city = trim((string)($body['city'] ?? ''));
    $addr = trim((string)($body['address'] ?? ''));
    $phone = trim((string)($body['phone'] ?? ''));
    if (!$name || !$city || !$addr || !$phone) respond(['error' => 'Name, city, address, and phone are required.'], 400);
    $coords = $CITY_COORDS[$city] ?? [19.0760, 72.8777];
    $lat = !empty($body['lat']) ? (float)$body['lat'] : ($coords[0] + mt_rand(-200, 200) / 10000.0);
    $lng = !empty($body['lng']) ? (float)$body['lng'] : ($coords[1] + mt_rand(-200, 200) / 10000.0);
    $db->prepare('INSERT INTO hospitals (name, type, city, address, phone, email, hours, verified, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
       ->execute([$name, $body['type'] ?? 'Hospital Blood Bank', $city, $addr, $phone, $body['email'] ?? '', $body['hours'] ?? 'Open 24/7', $lat, $lng]);
    $st = $db->prepare('SELECT * FROM hospitals WHERE id = ?'); $st->execute([(int)$db->lastInsertId()]);
    respond(['hospital' => $st->fetch()], 201);
}

if ($method === 'DELETE' && preg_match('#^/hospitals/(\d+)$#', $route, $m)) {
    requireRole($user, ['admin']);
    $db->prepare('DELETE FROM hospitals WHERE id = ?')->execute([(int)$m[1]]);
    respond(['deleted' => true]);
}

// ---------- Donation History ----------
if ($method === 'GET' && $route === '/donations/history') {
    $u = requireAuth($user);
    if ($u['role'] === 'admin') {
        $rows = $db->query('SELECT dh.*, u.name AS donor_name, u.email AS donor_email, u.city AS donor_city FROM donation_history dh JOIN users u ON u.id = dh.donor_id ORDER BY dh.donation_date DESC')->fetchAll();
    } else {
        $st = $db->prepare('SELECT dh.*, u.name AS donor_name, u.email AS donor_email, u.city AS donor_city FROM donation_history dh JOIN users u ON u.id = dh.donor_id WHERE dh.donor_id = ? ORDER BY dh.donation_date DESC');
        $st->execute([$u['id']]);
        $rows = $st->fetchAll();
    }
    respond(['donations' => $rows]);
}

// ---------- Notifications ----------
if ($method === 'GET' && $route === '/notifications') {
    $u = requireAuth($user);
    $st = $db->prepare("SELECT * FROM notifications WHERE user_id = ? OR (user_id IS NULL AND (role_target = 'all' OR role_target = ?)) ORDER BY created_at DESC LIMIT 40");
    $st->execute([$u['id'], $u['role']]);
    $rows = array_map(function ($n) { $n['id'] = (int)$n['id']; $n['is_read'] = (bool)$n['is_read']; return $n; }, $st->fetchAll());
    $unread = count(array_filter($rows, fn($x) => !$x['is_read']));
    respond(['notifications' => $rows, 'unread_count' => $unread]);
}

if ($method === 'PUT' && $route === '/notifications/read-all') {
    $u = requireAuth($user);
    $db->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? OR (user_id IS NULL AND (role_target = 'all' OR role_target = ?))")->execute([$u['id'], $u['role']]);
    respond(['success' => true]);
}

if ($method === 'PUT' && preg_match('#^/notifications/(\d+)/read$#', $route, $m)) {
    requireAuth($user);
    $db->prepare('UPDATE notifications SET is_read = 1 WHERE id = ?')->execute([(int)$m[1]]);
    respond(['success' => true]);
}

// ---------- Ambulance Dispatch ----------
if ($method === 'GET' && $route === '/ambulance-requests') {
    $rows = $db->query('SELECT * FROM ambulance_requests ORDER BY created_at DESC LIMIT 25')->fetchAll();
    respond(['dispatches' => $rows]);
}

if ($method === 'POST' && $route === '/ambulance-requests') {
    $pName = trim((string)($body['patient_name'] ?? ''));
    $phone = trim((string)($body['contact_phone'] ?? ''));
    $addr = trim((string)($body['pickup_address'] ?? ''));
    $reason = trim((string)($body['emergency_reason'] ?? 'Medical Emergency'));
    $city = (string)($body['city'] ?? 'Mumbai');
    $type = in_array($body['ambulance_type'] ?? 'ALS', ['ALS', 'BLS', 'Cardiac', 'BloodCourier'], true) ? $body['ambulance_type'] : 'ALS';
    if (!$pName || !$phone || !$addr) respond(['error' => 'Patient name, phone number, and pickup address are required.'], 400);

    $prefixMap = ['Mumbai' => 'MH-01', 'Delhi' => 'DL-01', 'Bengaluru' => 'KA-01', 'Hyderabad' => 'TS-09', 'Pune' => 'MH-12', 'Chennai' => 'TN-01'];
    $etaMap = ['BLS' => 8, 'ALS' => 10, 'Cardiac' => 12, 'BloodCourier' => 14];
    $code = 'AMB-2026-' . random_int(4405, 9900);
    $unit = ($prefixMap[$city] ?? 'IN-01') . '-EM-' . random_int(1000, 9999);
    $eta = $etaMap[$type] ?? 10;
    $blood = (string)($body['blood_needed'] ?? '');

    $db->prepare("INSERT INTO ambulance_requests (dispatch_code, requester_id, patient_name, contact_phone, ambulance_type, emergency_reason, pickup_address, city, destination_hospital, blood_needed, eta_minutes, assigned_unit, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dispatched')")
       ->execute([$code, $user['id'] ?? null, $pName, $phone, $type, $reason, $addr, $city, trim((string)($body['destination_hospital'] ?? '')) ?: 'Nearest Emergency Hospital', $blood, $eta, $unit]);
    $id = (int)$db->lastInsertId();
    createNotification($db, null, 'admin', "AMBULANCE DISPATCHED: $code", "$type unit $unit sent to $addr, $city for $pName. ETA $eta min.", 'emergency', 'admin');
    if ($blood && in_array($blood, $BLOOD_GROUPS, true)) {
        createNotification($db, null, 'donor', "Emergency Standby: $blood Needed in $city", "Ambulance $code en route for $pName.", 'emergency', 'requests');
    }
    $st = $db->prepare('SELECT * FROM ambulance_requests WHERE id = ?'); $st->execute([$id]);
    respond(['dispatch' => $st->fetch()], 201);
}

if ($method === 'PUT' && preg_match('#^/ambulance-requests/(\d+)/status$#', $route, $m)) {
    requireRole($user, ['admin']);
    $id = (int)$m[1];
    $status = (string)($body['status'] ?? '');
    if (!in_array($status, ['dispatched', 'en_route', 'arrived', 'completed', 'cancelled'], true)) respond(['error' => 'Invalid status.'], 400);
    $db->prepare('UPDATE ambulance_requests SET status = ? WHERE id = ?')->execute([$status, $id]);
    $st = $db->prepare('SELECT * FROM ambulance_requests WHERE id = ?'); $st->execute([$id]);
    respond(['dispatch' => $st->fetch()]);
}

// ---------- Admin Console ----------
if ($method === 'GET' && $route === '/admin/overview') {
    requireRole($user, ['admin']);
    $users = array_map('sanitizeUser', $db->query('SELECT * FROM users ORDER BY created_at DESC')->fetchAll());
    $donors = array_values(array_filter($users, fn($x) => $x['role'] === 'donor'));
    $patients = array_values(array_filter($users, fn($x) => $x['role'] === 'patient'));
    $requests = $db->query('SELECT * FROM blood_requests ORDER BY created_at DESC')->fetchAll();
    $hospitals = array_map(function ($h) { $h['id'] = (int)$h['id']; $h['verified'] = (bool)$h['verified']; return $h; }, $db->query('SELECT * FROM hospitals ORDER BY city ASC, name ASC')->fetchAll());
    $inv = buildInventorySummary($db, $BLOOD_GROUPS);
    $donationsCount = (int)$db->query('SELECT COUNT(*) FROM donation_history')->fetchColumn();

    $statusBreakdown = [];
    foreach (['pending', 'approved', 'donor_found', 'completed', 'cancelled'] as $stKey) {
        $statusBreakdown[] = [
            'name'  => ucwords(str_replace('_', ' ', $stKey)),
            'key'   => $stKey,
            'value' => count(array_filter($requests, fn($r) => $r['status'] === $stKey)),
        ];
    }

    $demandVsSupply = [];
    foreach ($BLOOD_GROUPS as $bg) {
        $supply = 0;
        foreach ($inv['summary'] as $s) if ($s['blood_group'] === $bg) $supply = $s['units'];
        $demand = 0;
        foreach ($requests as $r) if ($r['blood_group'] === $bg && $r['status'] !== 'cancelled') $demand += (int)$r['units'];
        $demandVsSupply[] = ['blood_group' => $bg, 'supply' => $supply, 'demand' => $demand];
    }

    respond([
        'metrics' => [
            'total_donors'        => count($donors),
            'total_patients'      => count($patients),
            'total_requests'      => count($requests),
            'pending_approvals'   => count(array_filter($requests, fn($r) => $r['status'] === 'pending')),
            'unverified_donors'   => count(array_filter($donors, fn($d) => !$d['is_verified'])),
            'available_units'     => array_sum(array_column($inv['summary'], 'units')),
            'completed_donations' => $donationsCount,
            'partner_hospitals'   => count($hospitals),
        ],
        'donors'             => $donors,
        'patients'           => $patients,
        'requests'           => $requests,
        'hospitals'          => $hospitals,
        'inventory_summary'  => $inv['summary'],
        'inventory_batches'  => $inv['batches'],
        'alerts'             => $inv['alerts'],
        'status_breakdown'   => $statusBreakdown,
        'demand_vs_supply'   => $demandVsSupply,
        'contact_messages'   => $db->query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 20')->fetchAll(),
        'ambulance_requests' => $db->query('SELECT * FROM ambulance_requests ORDER BY created_at DESC LIMIT 30')->fetchAll(),
    ]);
}

if ($method === 'PUT' && preg_match('#^/admin/users/(\d+)/verify$#', $route, $m)) {
    requireRole($user, ['admin']);
    $uid = (int)$m[1];
    $val = !empty($body['is_verified']) ? 1 : 0;
    $db->prepare('UPDATE users SET is_verified = ? WHERE id = ?')->execute([$val, $uid]);
    $st = $db->prepare('SELECT * FROM users WHERE id = ?'); $st->execute([$uid]);
    $updated = sanitizeUser($st->fetch());
    if ($val && $updated) createNotification($db, $uid, $updated['role'], 'Profile Verified!', 'Your LifeLink account has been verified by our medical administrator.', 'info', 'settings');
    respond(['user' => $updated]);
}

if ($method === 'DELETE' && preg_match('#^/admin/users/(\d+)$#', $route, $m)) {
    $u = requireRole($user, ['admin']);
    $uid = (int)$m[1];
    if ($uid === $u['id']) respond(['error' => 'Cannot delete your own admin account.'], 400);
    $db->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
    respond(['deleted' => true]);
}

respond(['error' => "Endpoint not found: $method $route"], 404);
