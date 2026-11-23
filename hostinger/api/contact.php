<?php
require __DIR__ . '/_lib.php';
$data = only_post_from_this_site();

// Real visitors never see this hidden field, so anything in it means a bot.
if (is_string($data['website'] ?? null) && trim($data['website']) !== '') out(['ok' => true]);

$topics = ['Connect our systems', 'Build something custom', 'Automate the busywork', 'Still figuring it out'];
$name = one_line($data['name'] ?? '', 100);
$email = one_line($data['email'] ?? '', 200);
$company = one_line($data['company'] ?? '', 150);
$topic = one_line($data['topic'] ?? '', 60);
$message = mb_substr(trim(str_replace("\r\n", "\n", (string)($data['message'] ?? ''))), 0, 1800);
$contact = cfg('contact_to', 'connect@handysolver.com');

if ($name === '') fail('Please tell us your name.', 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please enter a valid email address so we can reply.', 400);
if ($message === '') fail('Please add a short message.', 400);
if (!in_array($topic, $topics, true)) fail('Please pick what you would like to talk about.', 400);
if (too_many('contact', 5)) fail('You have sent a few messages already. Please try again later or use WhatsApp.', 429);

$from = cfg('mail_from', 'website@handysolver.com');
$body = implode("\n", ['New enquiry from the HandySolver website', '', "Topic: $topic", "Name: $name", 'Company: ' . ($company ?: '-'), "Email: $email", '', 'Message:', $message]);
$plainSubject = "Website enquiry: $topic ($name)";
$smtpUser = cfg('smtp_user');
$smtpPass = preg_replace('/\s+/', '', cfg('smtp_pass')); // Google shows App Passwords with spaces
$sent = false;
if ($smtpUser !== '' && $smtpPass !== '') {
  // Gmail: arrives reliably because it is sent from your own Google account.
  require __DIR__ . '/_smtp.php';
  $result = smtp_send('smtp.gmail.com', 465, $smtpUser, $smtpPass, $contact, 'HandySolver website', $name, $email, $plainSubject, $body);
  if ($result === true) $sent = true; else error_log('Contact email (SMTP) failed: ' . $result);
}
if (!$sent) {
  // Fallback: the server's own mail. May be treated as spam until the domain's SPF record is set up.
  $headers = ['From: HandySolver website <' . $from . '>', 'Reply-To: ' . $name . ' <' . $email . '>', 'Content-Type: text/plain; charset=UTF-8'];
  $sent = mail($contact, '=?UTF-8?B?' . base64_encode($plainSubject) . '?=', $body, implode("\r\n", $headers), '-f' . $from);
}
if (!$sent) fail("We could not send that just now. Please try WhatsApp or write to $contact.", 502);
out(['ok' => true]);
