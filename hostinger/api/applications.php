<?php
// Silent copy of a job application into Supabase (the recruitment portal is the primary store).
// The site ignores failures here, so applicants never see an error from this script.
require __DIR__ . '/_lib.php';
$data = only_post_from_this_site();

$s = fn($v) => is_string($v) ? mb_substr(trim($v), 0, 2000) : '';
$type = $s($data['type'] ?? '');
$email = $s($data['email'] ?? '');
if ($type === '' || strpos($email, '@') === false) fail('type and a valid email are required', 400);
if (too_many('apply', 20)) fail('rate limited', 429);

$extra = [];
foreach (array_slice(is_array($data['extra'] ?? null) ? $data['extra'] : [], 0, 40) as $item) {
  $label = mb_substr($s($item['label'] ?? ''), 0, 200);
  if ($label !== '') $extra[] = ['label' => $label, 'value' => $s($item['value'] ?? '')];
}
$row = [
  'type' => $type, 'fname' => $s($data['fname'] ?? ''), 'lname' => $s($data['lname'] ?? ''), 'email' => $email,
  'phone' => $s($data['phone'] ?? ''), 'exp' => $s($data['exp'] ?? ''), 'salary' => $s($data['salary'] ?? ''),
  'current_ctc' => $s($data['current_ctc'] ?? ''), 'hear' => $s($data['hear'] ?? ''), 'location' => $s($data['location'] ?? ''),
  'dob' => $s($data['dob'] ?? ''), 'gender' => $s($data['gender'] ?? ''),
  'cv_filename' => $s($data['cv_filename'] ?? ''), 'cv_path' => $s($data['cv_path'] ?? ''),
];

function http_json(string $url, array $headers, array $body): array {
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers),
    CURLOPT_POSTFIELDS => json_encode($body),
  ]);
  $res = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return [$code, (string)$res];
}

$base = rtrim(cfg('supabase_url'), '/');
$key = cfg('supabase_service_key');
if ($base === '' || $key === '') fail('store failed', 500);
// New-style secret keys (sb_secret_...) go in the apikey header only; old service_role keys are JWTs and also go in Authorization.
$auth = ["apikey: $key", 'Prefer: return=minimal'];
if (strpos($key, 'sb_') !== 0) $auth[] = "Authorization: Bearer $key";
[$code] = http_json("$base/rest/v1/job_applications", $auth, $extra ? $row + ['extra' => $extra] : $row);
// The `extra` column comes from the form-builder setup; if it is missing, still save the core row.
if ($code >= 300 && $extra) [$code] = http_json("$base/rest/v1/job_applications", $auth, $row);

// Optional second copy to HandyHyr, independent of the first.
$hUrl = cfg('handyhyr_ingest_url');
$hSecret = cfg('handyhyr_ingest_secret');
if ($hUrl !== '' && $hSecret !== '') {
  $cvUrl = '';
  if ($row['cv_path'] !== '') {
    [$c, $res] = http_json("$base/storage/v1/object/sign/application-cvs/" . rawurlencode($row['cv_path']), $auth, ['expiresIn' => 600]);
    $j = json_decode($res, true);
    if ($c < 300 && !empty($j['signedURL'])) $cvUrl = $base . '/storage/v1' . $j['signedURL'];
  }
  $payload = $row;
  unset($payload['cv_path']);
  http_json($hUrl, ["x-ingest-secret: $hSecret"], $payload + ['cvUrl' => $cvUrl, 'extra' => $extra, 'source' => 'handysolver.com', 'tenantSubdomain' => cfg('handyhyr_tenant_subdomain')]);
}
if ($code >= 300) fail('store failed', 500);
out(['ok' => true]);
