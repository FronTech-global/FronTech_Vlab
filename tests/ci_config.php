<?php
// Configuration used only by the automated tests (CI and tests/run.sh). Never deployed.
return [
  'db_host' => getenv('DB_HOST') ?: '127.0.0.1', 'db_name' => getenv('DB_NAME') ?: 'lgtest',
  'db_user' => getenv('DB_USER') ?: 'vlab', 'db_pass' => getenv('DB_PASS') ?: 'vlabpass',
  'google_client_id' => '', 'app_url' => 'http://127.0.0.1:8099', 'secret' => 'test-secret-not-for-production-0123456789',
  'timezone' => 'Asia/Dhaka',
  'mail_from' => 'no-reply@test.local', 'mail_from_name' => 'LabGhor', 'smtp_host' => '127.0.0.1', 'smtp_port' => 2525, 'smtp_user' => '', 'smtp_pass' => '',
  'deploy_key' => 'test-deploy-key-123456789012345', 'storage_dir' => sys_get_temp_dir() . '/lgstorage',
];
