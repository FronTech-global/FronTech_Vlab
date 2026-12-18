-- FronTech VLab database (MySQL 5.7+ / MariaDB 10.3+)
-- Import this once in cPanel > phpMyAdmin > your database > Import.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NULL,              -- NULL for Google-only accounts
  google_sub    VARCHAR(64)  NULL,              -- Google account id
  role          ENUM('student','teacher','admin') NULL, -- NULL until a new Google user picks one
  institution   VARCHAR(190) NULL,
  student_no    VARCHAR(60)  NULL,              -- university / school roll or ID
  avatar_url    VARCHAR(400) NULL,
  lang          CHAR(2) NOT NULL DEFAULT 'bn',
  consent_at    DATETIME NULL,                  -- accepted the privacy notice
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_email (email),
  UNIQUE KEY uq_google (google_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS classrooms (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  teacher_id  INT UNSIGNED NOT NULL,
  name        VARCHAR(150) NOT NULL,
  section     VARCHAR(80)  NULL,
  subject     VARCHAR(120) NULL,
  institution VARCHAR(190) NULL,
  join_code   CHAR(7) NOT NULL,
  archived    TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_join (join_code),
  KEY ix_teacher (teacher_id),
  CONSTRAINT fk_class_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS class_members (
  class_id  INT UNSIGNED NOT NULL,
  user_id   INT UNSIGNED NOT NULL,
  role      ENUM('student','co_teacher') NOT NULL DEFAULT 'student',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (class_id, user_id),
  KEY ix_member_user (user_id),
  CONSTRAINT fk_mem_class FOREIGN KEY (class_id) REFERENCES classrooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_mem_user  FOREIGN KEY (user_id)  REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id      INT UNSIGNED NOT NULL,
  title         VARCHAR(200) NOT NULL,
  kind          ENUM('experiment','robot') NOT NULL DEFAULT 'experiment',
  experiment_id VARCHAR(20) NULL,               -- e1..e7 for guided experiments
  instructions  TEXT NULL,
  mode          ENUM('practice','exam') NOT NULL DEFAULT 'practice',
  seed          CHAR(10) NOT NULL,              -- per-assignment seed: each student gets own values
  opens_at      DATETIME NULL,
  due_at        DATETIME NULL,
  closed        TINYINT(1) NOT NULL DEFAULT 0,
  created_by    INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_asg_class (class_id),
  CONSTRAINT fk_asg_class FOREIGN KEY (class_id) REFERENCES classrooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_asg_user  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS submissions (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id  INT UNSIGNED NOT NULL,
  user_id        INT UNSIGNED NOT NULL,
  values_json    TEXT NULL,                     -- the student's readings
  circuit_json   MEDIUMTEXT NULL,               -- the circuit or robot code at submission
  attempts       INT UNSIGNED NOT NULL DEFAULT 0,
  client_score   TINYINT UNSIGNED NULL,         -- what the student's browser calculated
  verified_score TINYINT UNSIGNED NULL,         -- recalculated when the teacher opens the grades
  teacher_score  TINYINT UNSIGNED NULL,         -- manual override
  feedback       TEXT NULL,
  tab_switches   INT UNSIGNED NOT NULL DEFAULT 0,
  status         ENUM('started','submitted','graded') NOT NULL DEFAULT 'started',
  started_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at   DATETIME NULL,
  graded_at      DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sub (assignment_id, user_id),
  KEY ix_sub_user (user_id),
  CONSTRAINT fk_sub_asg  FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- students' own saved circuits and robot programs
CREATE TABLE IF NOT EXISTS projects (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  kind       ENUM('circuit','robot') NOT NULL,
  title      VARCHAR(150) NOT NULL,
  data       MEDIUMTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_proj_user (user_id),
  CONSTRAINT fk_proj_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- every action in the lab, for analytics and future model training
CREATE TABLE IF NOT EXISTS activity_log (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NULL,
  class_id      INT UNSIGNED NULL,
  assignment_id INT UNSIGNED NULL,
  session_key   CHAR(16) NOT NULL,              -- one browser visit
  event         VARCHAR(40) NOT NULL,           -- e.g. part_place, wire_add, sim_run, check, robot_run
  data          TEXT NULL,                      -- JSON details
  client_ts     BIGINT NULL,                    -- ms timestamp from the browser
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_log_user (user_id, created_at),
  KEY ix_log_asg (assignment_id),
  KEY ix_log_event (event, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- simple login rate limiting
CREATE TABLE IF NOT EXISTS login_attempts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip_hash    CHAR(64) NOT NULL,
  email      VARCHAR(190) NULL,
  ok         TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_la (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
