<?php
// Shared helpers for the form endpoints.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function cfg(string $key, string $default = ''): string {
  static $c = null;
  if ($c === null) { $c = is_file(__DIR__ . '/config.php') ? (include __DIR__ . '/config.php') : []; if (!is_array($c)) $c = []; }
  return isset($c[$key]) && is_string($c[$key]) && $c[$key] !== '' ? $c[$key] : $default;
}
function out(array $body, int $status = 200): void { http_response_code($status); echo json_encode($body); exit; }
function fail(string $error, int $status): void { out(['error' => $error], $status); }
function one_line($v, int $max): string { return mb_substr(trim(preg_replace('/[\r\n\t]+/', ' ', (string)($v ?? ''))), 0, $max); }

function only_post_from_this_site(): array {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Not allowed.', 405);
  $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
  if ($origin !== '' && strcasecmp(parse_url($origin, PHP_URL_HOST) ?? '', $_SERVER['HTTP_HOST'] ?? '') !== 0) fail('Not allowed.', 403);
  $data = json_decode(file_get_contents('php://input') ?: '', true);
  if (!is_array($data)) fail('That did not look right. Please try again.', 400);
  return $data;
}

// At most $max requests per visitor per hour, remembered in a small temp file.
function too_many(string $bucket, int $max): bool {
  $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
  $file = sys_get_temp_dir() . '/hs_' . $bucket . '_' . md5($ip);
  $now = time();
  $hits = is_file($file) ? array_filter(array_map('intval', explode(',', (string)file_get_contents($file))), fn($t) => $now - $t < 3600) : [];
  $blocked = count($hits) >= $max;
  if (!$blocked) $hits[] = $now;
  @file_put_contents($file, implode(',', $hits));
  return $blocked;
}
