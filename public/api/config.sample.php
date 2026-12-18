<?php
/* Copy this file to config.php and fill in your own values.
   config.php is never served to the public (see .htaccess). */
return [
  // cPanel > MySQL Databases: the database, user and password you created
  'db_host' => 'localhost',
  'db_name' => 'frontech_vlab',
  'db_user' => 'frontech_vlabuser',
  'db_pass' => 'CHANGE-ME',

  // Google sign-in: Google Cloud Console > APIs & Services > Credentials > OAuth client ID (Web)
  // Leave empty to hide the Google button.
  'google_client_id' => '',

  // The address where the lab lives, without a trailing slash
  'app_url' => 'https://lab.frontech.global',

  // Any long random text; used to hash IP addresses in the log
  'secret' => 'CHANGE-ME-TO-A-LONG-RANDOM-STRING',

  'timezone' => 'Asia/Dhaka',

  // Email for password resets. Create a mailbox in cPanel > Email Accounts (e.g. no-reply@frontech.global)
  // and use its "Connect Devices" settings: usually the server name, port 465 (SSL), full address as user.
  // Leave smtp_host empty to fall back to PHP mail().
  'mail_from'      => 'no-reply@frontech.global',
  'mail_from_name' => 'LabGhor',
  'smtp_host'      => 'mail.frontech.global',
  'smtp_port'      => 465,
  'smtp_user'      => 'no-reply@frontech.global',
  'smtp_pass'      => 'CHANGE-ME',

  // Secret used by the deploy pipeline to run database migrations (at least 24 random characters).
  // Put the same value in GitHub > Settings > Secrets > DEPLOY_KEY.
  'deploy_key' => 'CHANGE-ME-TO-ANOTHER-LONG-RANDOM-STRING',

  // Where camera snapshots and feedback screenshots are kept. Outside public_html is safest,
  // e.g. '/home/CPANELUSER/labghor-storage'. The default is protected by .htaccess.
  'storage_dir' => __DIR__ . '/storage',
];
