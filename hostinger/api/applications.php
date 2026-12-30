<?php
// Job applications from the careers page. HandyHyr is the only place they are stored: this script passes the form and
// the CV file on to HandyHyr's intake function, which keeps one application per person per role.
require __DIR__ . '/_lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Not allowed.', 405);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && strcasecmp(parse_url($origin, PHP_URL_HOST) ?? '', $_SERVER['HTTP_HOST'] ?? '') !== 0) fail('Not allowed.', 403);

$s = fn($k) => is_string($_POST[$k] ?? null) ? mb_substr(trim($_POST[$k]), 0, 2000) : '';
$row = [];
foreach (['type', 'fname', 'lname', 'email', 'phone', 'exp', 'salary', 'current_ctc', 'hear', 'location', 'dob', 'gender'] as $k) $row[$k] = $s($k);
if ($row['type'] === '' || !filter_var($row['email'], FILTER_VALIDATE_EMAIL)) fail('Please check your details and try again.', 400);
$extra = is_string($_POST['extra'] ?? null) ? $_POST['extra'] : '[]';
if (strlen($extra) > 100000) fail('Your answers are too long.', 400);

$cv = $_FILES['attachment'] ?? null;
if (!is_array($cv) || ($cv['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($cv['tmp_name'])) fail('Please attach your CV (PDF, DOC or DOCX, up to 10 MB).', 400);
$cvName = basename((string)$cv['name']);
if (!preg_match('/\.(pdf|docx?)$/i', $cvName) || $cv['size'] > 10 * 1024 * 1024) fail('Please attach your CV (PDF, DOC or DOCX, up to 10 MB).', 400);
if (too_many('apply', 20)) fail('You have sent several applications already. Please try again later.', 429);

$url = cfg('handyhyr_ingest_url');
$secret = cfg('handyhyr_ingest_secret');
if ($url === '' || $secret === '') { error_log('Applications: HandyHyr is not configured'); fail('We could not send that just now. Please try again later.', 500); }

// Test applications (first name starts with "Test") go to the HandyHyr demo workspace when one is configured.
$demo = cfg('handyhyr_demo_tenant_subdomain');
$isTest = $demo !== '' && preg_match('/^\s*test/i', $row['fname']) === 1;

$ch = curl_init($url);
curl_setopt_array($ch, [
  CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 45,
  CURLOPT_HTTPHEADER => ["x-ingest-secret: $secret"],
  CURLOPT_POSTFIELDS => $row + [
    'extra' => $extra,
    'source' => 'handysolver.com',
    'tenantSubdomain' => $isTest ? $demo : cfg('handyhyr_tenant_subdomain'),
    'cv' => new CURLFile($cv['tmp_name'], 'application/octet-stream', $cvName),
  ],
]);
$res = curl_exec($ch);
$code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
$reply = json_decode((string)$res, true);
if ($code < 200 || $code >= 300 || empty($reply['ok'])) {
  error_log("Applications: HandyHyr returned $code");
  fail('We could not send that just now. Please try again in a few minutes.', 502);
}
$duplicate = !empty($reply['duplicate']);

// Tell the hiring inbox. A mail problem never fails the application, which is already saved.
$smtpUser = cfg('smtp_user');
$smtpPass = preg_replace('/\s+/', '', cfg('smtp_pass'));
if (!$duplicate && !$isTest && $smtpUser !== '' && $smtpPass !== '') {
  require __DIR__ . '/_smtp.php';
  $name = one_line($row['fname'] . ' ' . $row['lname'], 120);
  $role = one_line($row['type'], 120);
  $body = implode("\n", ['New job application from handysolver.com', '', "Role: $role", "Name: $name", 'Email: ' . $row['email'], 'Phone: ' . one_line($row['phone'], 40), '', 'The CV and full details are in HandyHyr, under Aspirants.']);
  $sent = smtp_send('smtp.gmail.com', 465, $smtpUser, $smtpPass, cfg('applications_to', 'hr@handysolver.com'), 'HandySolver careers', $name, $row['email'], "Job application: $role ($name)", $body);
  if ($sent !== true) error_log('Application email failed: ' . $sent);
}
out(['ok' => true, 'duplicate' => $duplicate]);
