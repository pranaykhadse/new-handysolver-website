<?php
// Copy this file to config.php on the server (same folder) and fill in the values.
// config.php is blocked from download by .htaccess. Never commit config.php.
return [
  // Where website enquiries are delivered
  'contact_to'   => 'connect@handysolver.com',
  // Used only if the Gmail settings below are empty (then the server's own mail is used; it may go to spam).
  'mail_from'    => 'website@handysolver.com',
  // Gmail sending (recommended). smtp_user = the Gmail/Google address the App Password belongs to.
  // smtp_pass = a Google App Password (Google Account > Security > 2-Step Verification > App passwords).
  'smtp_user'    => '',
  'smtp_pass'    => '',
  // Cloudflare Turnstile Secret key (Cloudflare > Turnstile > the widget). Leave empty to skip the check.
  'turnstile_secret' => '',
  // Job applications are stored in HandyHyr only, so the URL and secret below are required for the careers form.
  // New applications are emailed to this inbox (sent with the Gmail settings above).
  'applications_to' => 'hr@handysolver.com',
  'handyhyr_ingest_url' => '',
  'handyhyr_ingest_secret' => '',
  'handyhyr_tenant_subdomain' => '',
  // Optional: applicants whose first name starts with "Test" go ONLY to this HandyHyr workspace (e.g. 'demo')
  // and are not saved in this site's database. Leave empty to treat them like everyone else.
  'handyhyr_demo_tenant_subdomain' => '',
];
