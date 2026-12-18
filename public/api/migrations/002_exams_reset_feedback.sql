-- 002: password reset, timed/live assignments, exam integrity, camera proctoring, feedback

CREATE TABLE IF NOT EXISTS password_resets (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,                 -- sha256 of the emailed token; the token itself is never stored
  ip_hash    CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_token (token_hash),
  KEY ix_reset_user (user_id),
  KEY ix_reset_ip (ip_hash, created_at),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE assignments
  ADD COLUMN delivery     ENUM('deadline','live') NOT NULL DEFAULT 'deadline' AFTER mode,
  ADD COLUMN duration_min SMALLINT UNSIGNED NULL AFTER delivery,          -- time allowed once a student starts
  ADD COLUMN leave_policy ENUM('track','end') NOT NULL DEFAULT 'track' AFTER duration_min,
  ADD COLUMN max_leaves   TINYINT UNSIGNED NOT NULL DEFAULT 2 AFTER leave_policy,
  ADD COLUMN camera       ENUM('off','required') NOT NULL DEFAULT 'off' AFTER max_leaves,
  ADD COLUMN fullscreen   TINYINT(1) NOT NULL DEFAULT 0 AFTER camera;

ALTER TABLE submissions
  ADD COLUMN exam_started_at DATETIME NULL AFTER started_at,
  ADD COLUMN exam_deadline   DATETIME NULL AFTER exam_started_at,
  ADD COLUMN last_seen_at    DATETIME NULL AFTER exam_deadline,
  ADD COLUMN live_state      VARCHAR(16) NULL AFTER last_seen_at,       -- active, away, submitted, ended
  ADD COLUMN leave_count     SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER live_state,
  ADD COLUMN ended_reason    VARCHAR(24) NULL AFTER leave_count,         -- time_up, left_screen, teacher
  ADD COLUMN snapshot_count  SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER ended_reason,
  ADD KEY ix_sub_live (assignment_id, last_seen_at);

CREATE TABLE IF NOT EXISTS proctor_snapshots (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id INT UNSIGNED NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  file          VARCHAR(160) NOT NULL,          -- path under api/storage
  bytes         INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_snap (assignment_id, user_id, created_at),
  CONSTRAINT fk_snap_asg  FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_snap_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NULL,
  email       VARCHAR(190) NULL,
  kind        ENUM('bug','idea','question','other') NOT NULL DEFAULT 'bug',
  message     TEXT NOT NULL,
  page        VARCHAR(255) NULL,
  screenshot  VARCHAR(160) NULL,
  context     TEXT NULL,                          -- browser, screen size, language, view
  ip_hash     CHAR(64) NOT NULL,
  status      ENUM('new','seen','done') NOT NULL DEFAULT 'new',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_fb_status (status, created_at),
  KEY ix_fb_ip (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
