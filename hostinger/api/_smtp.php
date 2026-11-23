<?php
// Minimal SMTP sender (Gmail, SSL on port 465, AUTH LOGIN). No libraries needed.
// Returns true on success, or an error string for the server log.
function smtp_send(string $host, int $port, string $user, string $pass, string $to, string $fromName, string $replyName, string $replyEmail, string $subject, string $body) {
  $fp = @stream_socket_client("ssl://$host:$port", $errno, $errstr, 15);
  if (!$fp) return "connect failed: $errstr";
  stream_set_timeout($fp, 15);
  $read = function () use ($fp) {
    $out = '';
    while (($line = fgets($fp, 515)) !== false) { $out .= $line; if (strlen($line) < 4 || $line[3] === ' ') break; }
    return $out;
  };
  $cmd = function (string $c, string $expect) use ($fp, $read) {
    fwrite($fp, $c . "\r\n");
    $r = $read();
    return strpos($r, $expect) === 0 ? true : trim($r);
  };
  if (strpos($read(), '220') !== 0) { fclose($fp); return 'bad greeting'; }
  $steps = [
    ['EHLO handysolver.com', '250'],
    ['AUTH LOGIN', '334'],
    [base64_encode($user), '334'],
    [base64_encode($pass), '235'],
    ["MAIL FROM:<$user>", '250'],
    ["RCPT TO:<$to>", '250'],
    ['DATA', '354'],
  ];
  foreach ($steps as [$c, $expect]) {
    $ok = $cmd($c, $expect);
    if ($ok !== true) { fclose($fp); return "smtp step failed ($expect): $ok"; }
  }
  $enc = fn(string $s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
  $headers = [
    'Date: ' . date('r'),
    'From: ' . $enc($fromName) . " <$user>",
    "To: <$to>",
    'Reply-To: ' . $enc($replyName) . " <$replyEmail>",
    'Subject: ' . $enc($subject),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];
  $message = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($body), 76, "\r\n");
  fwrite($fp, $message . "\r\n.\r\n");
  $r = $read();
  $cmd('QUIT', '221');
  fclose($fp);
  return strpos($r, '250') === 0 ? true : 'message rejected: ' . trim($r);
}
