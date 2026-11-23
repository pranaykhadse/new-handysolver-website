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
  // Supabase (for the job-application copy). Service key = Supabase > Project settings > API > service_role.
  'supabase_url' => 'https://szgcvfmvxdazxtlepxqg.supabase.co',
  'supabase_service_key' => '',
  // Optional second copy to HandyHyr. Leave empty to skip.
  'handyhyr_ingest_url' => '',
  'handyhyr_ingest_secret' => '',
  'handyhyr_tenant_subdomain' => '',
];
