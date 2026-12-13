CREATE DATABASE IF NOT EXISTS `edulincore_analyser`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `edulincore_analyser`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` CHAR(36) NOT NULL,
  `role` ENUM('admin', 'peo', 'debs', 'teacher') NOT NULL,
  `username` VARCHAR(48) NOT NULL,
  `full_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(120) NOT NULL DEFAULT '',
  `phone_number` VARCHAR(32) NOT NULL DEFAULT '',
  `province` VARCHAR(60) NOT NULL DEFAULT '',
  `district` VARCHAR(60) NOT NULL DEFAULT '',
  `school_name` VARCHAR(140) NOT NULL DEFAULT '',
  `school_center_code` VARCHAR(40) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `secret_code_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `status` ENUM('active', 'pending', 'disabled') NOT NULL DEFAULT 'active',
  `created_by` VARCHAR(64) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  KEY `idx_users_role_status` (`role`, `status`),
  KEY `idx_users_province_district` (`province`, `district`),
  KEY `idx_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `submissions` (
  `id` CHAR(36) NOT NULL,
  `submitted_by_user_id` CHAR(36) NOT NULL,
  `submitted_by_username` VARCHAR(48) NOT NULL,
  `school_name` VARCHAR(140) NOT NULL,
  `school_center_code` VARCHAR(40) NOT NULL,
  `province` VARCHAR(60) NOT NULL,
  `district` VARCHAR(60) NOT NULL,
  `exam_level` VARCHAR(60) NOT NULL,
  `academic_year` VARCHAR(16) NOT NULL,
  `term` VARCHAR(40) NOT NULL,
  `file_name` VARCHAR(160) NOT NULL,
  `total_candidates` INT UNSIGNED NOT NULL DEFAULT 0,
  `entered_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `entered_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `entered_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `female_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `male_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `pass_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `quality_pass_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `pass_1_3_m` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `pass_1_3_f` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `pass_1_3_t` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `mean_score` DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  `summary_json` LONGTEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_submissions_scope` (`province`, `district`, `exam_level`),
  KEY `idx_submissions_school` (`school_center_code`, `created_at`),
  KEY `idx_submissions_user` (`submitted_by_user_id`),
  CONSTRAINT `fk_submissions_user`
    FOREIGN KEY (`submitted_by_user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `submission_subjects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `submission_id` CHAR(36) NOT NULL,
  `subject_name` VARCHAR(80) NOT NULL,
  `entered_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `entered_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `entered_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `sat_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `absent_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `div1_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `div1_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `div1_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `div2_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `div2_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `div2_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `div3_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `div3_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `div3_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `div4_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `div4_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `div4_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `fail_m` INT UNSIGNED NOT NULL DEFAULT 0,
  `fail_f` INT UNSIGNED NOT NULL DEFAULT 0,
  `fail_t` INT UNSIGNED NOT NULL DEFAULT 0,
  `pass_1_3_m` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `pass_1_3_f` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `pass_1_3_t` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `overall_pass_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `quality_pass_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `mean_score` DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_sub_subjects_submission` (`submission_id`),
  KEY `idx_sub_subjects_name` (`subject_name`),
  CONSTRAINT `fk_sub_subjects_submission`
    FOREIGN KEY (`submission_id`) REFERENCES `submissions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `submission_candidates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `submission_id` CHAR(36) NOT NULL,
  `school_code` VARCHAR(40) NOT NULL DEFAULT '',
  `exam_number` VARCHAR(60) NOT NULL,
  `candidate_name` VARCHAR(140) NOT NULL,
  `sex` ENUM('F', 'M', 'Unknown') NOT NULL DEFAULT 'Unknown',
  `is_absent` TINYINT(1) NOT NULL DEFAULT 0,
  `best_four_total` DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  `cats_total` DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  `grand_total` DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  `mean_score` DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  `division` ENUM('ONE', 'TWO', 'THREE', 'FOUR', 'FAIL') NOT NULL DEFAULT 'FAIL',
  `passed` TINYINT(1) NOT NULL DEFAULT 0,
  `quality_pass` TINYINT(1) NOT NULL DEFAULT 0,
  `subjects_json` TEXT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sub_candidates_submission` (`submission_id`),
  KEY `idx_sub_candidates_exam` (`exam_number`),
  CONSTRAINT `fk_sub_candidates_submission`
    FOREIGN KEY (`submission_id`) REFERENCES `submissions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `branding_settings` (
  `id` TINYINT UNSIGNED NOT NULL,
  `organization_name` VARCHAR(120) NOT NULL,
  `sub_header` VARCHAR(180) NOT NULL,
  `primary_color` CHAR(7) NOT NULL DEFAULT '#143284',
  `accent_color` CHAR(7) NOT NULL DEFAULT '#15803D',
  `footer_text` VARCHAR(200) NOT NULL,
  `logo_data_url` MEDIUMTEXT NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `branding_settings` (
  `id`, `organization_name`, `sub_header`, `primary_color`, `accent_color`, `footer_text`, `logo_data_url`
) VALUES (
  1,
  'Edulincore Result Analyser',
  'Ministry of Education · Academic Performance & Guidance Analytics',
  '#143284',
  '#15803D',
  'Generated via Edulincore Result Analyser (analyser.edulincore.site)',
  ''
) ON DUPLICATE KEY UPDATE `id` = `id`;
