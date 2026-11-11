-- coLearn-Code initial schema.
-- Migrations are the schema: a fresh install runs every file in order
-- (migrations/run-all.sh records each one in schema_migrations).

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  -- admin: manages accounts and every study. researcher: creates and joins studies.
  role          ENUM('admin', 'researcher') NOT NULL DEFAULT 'researcher',
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME NULL,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS studies (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(200) NOT NULL,
  description TEXT NULL,
  irb_number  VARCHAR(80) NULL,
  status      ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_studies_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- lead: manages the codebook, datasets, and members. coder: codes units.
CREATE TABLE IF NOT EXISTS study_members (
  study_id INT UNSIGNED NOT NULL,
  user_id  INT UNSIGNED NOT NULL,
  role     ENUM('lead', 'coder') NOT NULL DEFAULT 'coder',
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (study_id, user_id),
  CONSTRAINT fk_members_study FOREIGN KEY (study_id) REFERENCES studies (id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS codebooks (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  study_id    INT UNSIGNED NOT NULL,
  name        VARCHAR(200) NOT NULL,
  description TEXT NULL,
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_codebooks_study FOREIGN KEY (study_id) REFERENCES studies (id) ON DELETE CASCADE,
  CONSTRAINT fk_codebooks_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A draft version can be edited; a published version is frozen. Every coding
-- records the version it used.
CREATE TABLE IF NOT EXISTS codebook_versions (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  codebook_id    INT UNSIGNED NOT NULL,
  version_number INT UNSIGNED NOT NULL,
  status         ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  notes          TEXT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at   DATETIME NULL,
  published_by   INT UNSIGNED NULL,
  UNIQUE KEY uq_version (codebook_id, version_number),
  CONSTRAINT fk_versions_codebook FOREIGN KEY (codebook_id) REFERENCES codebooks (id) ON DELETE CASCADE,
  CONSTRAINT fk_versions_publisher FOREIGN KEY (published_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- type: single (pick one), multi (pick several), boolean (yes/no), text.
-- options: JSON array of {value, label, description} for single/multi.
CREATE TABLE IF NOT EXISTS codes (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version_id   INT UNSIGNED NOT NULL,
  code_key     VARCHAR(60) NOT NULL,
  label        VARCHAR(200) NOT NULL,
  type         ENUM('single', 'multi', 'boolean', 'text') NOT NULL,
  definition   TEXT NULL,
  examples     TEXT NULL,
  non_examples TEXT NULL,
  options      JSON NULL,
  required     TINYINT(1) NOT NULL DEFAULT 0,
  sort_order   INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_code_key (version_id, code_key),
  CONSTRAINT fk_codes_version FOREIGN KEY (version_id) REFERENCES codebook_versions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One imported file. unit_kind: question (one unit per question history) or
-- rejection_step (one unit per answer the AI sent back).
CREATE TABLE IF NOT EXISTS datasets (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  study_id      INT UNSIGNED NOT NULL,
  name          VARCHAR(200) NOT NULL,
  source_format VARCHAR(60) NOT NULL,
  unit_kind     ENUM('question', 'rejection_step') NOT NULL,
  file_name     VARCHAR(255) NULL,
  file_sha256   CHAR(64) NULL,
  record_count  INT UNSIGNED NOT NULL DEFAULT 0,
  unit_count    INT UNSIGNED NOT NULL DEFAULT 0,
  warnings      JSON NULL,
  imported_by   INT UNSIGNED NULL,
  imported_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_datasets_study FOREIGN KEY (study_id) REFERENCES studies (id) ON DELETE CASCADE,
  CONSTRAINT fk_datasets_importer FOREIGN KEY (imported_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Shared context for units (e.g. an activity's full markup), stored once.
CREATE TABLE IF NOT EXISTS dataset_contexts (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dataset_id  INT UNSIGNED NOT NULL,
  context_key VARCHAR(190) NOT NULL,
  title       VARCHAR(255) NULL,
  markup      LONGTEXT NULL,
  UNIQUE KEY uq_context (dataset_id, context_key),
  CONSTRAINT fk_contexts_dataset FOREIGN KEY (dataset_id) REFERENCES datasets (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One thing to code. record is the source record as imported (JSON);
-- focus_step is the history step a rejection_step unit is about.
CREATE TABLE IF NOT EXISTS units (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dataset_id     INT UNSIGNED NOT NULL,
  source_key     VARCHAR(190) NOT NULL,
  unit_kind      ENUM('question', 'rejection_step') NOT NULL,
  sequence       INT UNSIGNED NOT NULL,
  context_key    VARCHAR(190) NULL,
  activity_title VARCHAR(255) NULL,
  question_id    VARCHAR(40) NULL,
  group_ref      VARCHAR(60) NULL,
  focus_step     INT UNSIGNED NULL,
  record         JSON NOT NULL,
  UNIQUE KEY uq_unit_source (dataset_id, source_key),
  KEY ix_units_order (dataset_id, sequence),
  CONSTRAINT fk_units_dataset FOREIGN KEY (dataset_id) REFERENCES datasets (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who codes: a person (user_id) or an AI (model + prompt_version).
CREATE TABLE IF NOT EXISTS coders (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  study_id       INT UNSIGNED NOT NULL,
  kind           ENUM('human', 'ai') NOT NULL,
  user_id        INT UNSIGNED NULL,
  label          VARCHAR(120) NOT NULL,
  model          VARCHAR(80) NULL,
  prompt_version VARCHAR(40) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_human_coder (study_id, user_id),
  CONSTRAINT fk_coders_study FOREIGN KEY (study_id) REFERENCES studies (id) ON DELETE CASCADE,
  CONSTRAINT fk_coders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS codings (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  unit_id             INT UNSIGNED NOT NULL,
  coder_id            INT UNSIGNED NOT NULL,
  codebook_version_id INT UNSIGNED NOT NULL,
  code_values         JSON NOT NULL,
  memo                TEXT NULL,
  flagged             TINYINT(1) NOT NULL DEFAULT 0,
  rationale           TEXT NULL, -- AI coders: the model's stated reasoning
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_coding (unit_id, coder_id, codebook_version_id),
  CONSTRAINT fk_codings_unit FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE,
  CONSTRAINT fk_codings_coder FOREIGN KEY (coder_id) REFERENCES coders (id) ON DELETE CASCADE,
  CONSTRAINT fk_codings_version FOREIGN KEY (codebook_version_id) REFERENCES codebook_versions (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NULL,
  action     VARCHAR(60) NOT NULL,
  entity     VARCHAR(60) NULL,
  entity_id  VARCHAR(60) NULL,
  details    JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_audit_entity (entity, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
