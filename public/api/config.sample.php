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

  // Store students' IP address hash with login attempts (for rate limiting)
  'log_ip_hash' => true,
];
