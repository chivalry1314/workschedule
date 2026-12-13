-- SQLite 初始化脚本
-- 在首次启动时会自动执行；已有数据的数据库不会重复创建表（IF NOT EXISTS）

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(128) NOT NULL,
  code VARCHAR(64) UNIQUE,
  remark VARCHAR(255),
  status INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  name VARCHAR(64) NOT NULL,
  remark VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_roles_project ON roles(project_id);

CREATE TABLE IF NOT EXISTS shift_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  name VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#3B82F6',
  time_range VARCHAR(64),
  remark VARCHAR(255),
  status INTEGER DEFAULT 1,
  attendance_type INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, code)
);

CREATE INDEX IF NOT EXISTS idx_shift_types_project ON shift_types(project_id);

CREATE TABLE IF NOT EXISTS role_shift_type (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_id INTEGER NOT NULL,
  shift_type_id INTEGER NOT NULL,
  UNIQUE(role_id, shift_type_id)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  username VARCHAR(64) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  real_name VARCHAR(64) NOT NULL,
  role_id INTEGER NOT NULL,
  phone VARCHAR(20),
  remark VARCHAR(255),
  is_admin INTEGER DEFAULT 0,
  is_project_admin INTEGER DEFAULT 0,
  status INTEGER DEFAULT 1,
  inactive_date DATE,
  first_login INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_project ON users(project_id);

CREATE TABLE IF NOT EXISTS schedule_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  name VARCHAR(128) NOT NULL,
  status INTEGER DEFAULT 1,
  template_type INTEGER DEFAULT 1,
  replace_shift_type_id INTEGER,
  replaced_shift_type_id INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_schedule_templates_project ON schedule_templates(project_id);

CREATE TABLE IF NOT EXISTS schedule_template_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  day_of_week INTEGER NOT NULL,
  shift_type_id INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, user_id, day_of_week)
);

CREATE INDEX IF NOT EXISTS idx_template_items_template ON schedule_template_items(template_id);

CREATE TABLE IF NOT EXISTS schedule_template_target_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_template_target_users_template ON schedule_template_target_users(template_id);

CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  user_id INTEGER NOT NULL,
  shift_type_id INTEGER,
  work_date DATE NOT NULL,
  month_key VARCHAR(7) NOT NULL,
  status INTEGER DEFAULT 0,
  source INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_schedules_project ON schedules(project_id);
CREATE INDEX IF NOT EXISTS idx_schedules_user_month ON schedules(user_id, month_key);
CREATE INDEX IF NOT EXISTS idx_schedules_month_status ON schedules(month_key, status);

CREATE TABLE IF NOT EXISTS shift_swaps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  applicant_id INTEGER NOT NULL,
  applicant_schedule_id INTEGER NOT NULL,
  applicant_shift_type_id INTEGER,
  target_user_id INTEGER,
  target_schedule_id INTEGER,
  target_shift_type_id INTEGER,
  swap_type INTEGER NOT NULL,
  reason VARCHAR(500),
  status INTEGER DEFAULT 0,
  admin_approved INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_shift_swaps_project ON shift_swaps(project_id);
CREATE INDEX IF NOT EXISTS idx_swaps_applicant_status ON shift_swaps(applicant_id, status);
CREATE INDEX IF NOT EXISTS idx_swaps_target_status ON shift_swaps(target_user_id, status);

CREATE TABLE IF NOT EXISTS schedule_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  month_key VARCHAR(7) NOT NULL,
  rule_type INTEGER NOT NULL,
  shift_type_id INTEGER,
  attendance_type INTEGER,
  max_count INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_schedule_rules_project ON schedule_rules(project_id);

CREATE TABLE IF NOT EXISTS schedule_windows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  month_key VARCHAR(7) NOT NULL,
  start_at DATETIME,
  end_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, month_key)
);

CREATE INDEX IF NOT EXISTS idx_schedule_windows_project ON schedule_windows(project_id);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  setting_key VARCHAR(128) NOT NULL,
  setting_value TEXT,
  remark VARCHAR(255),
  UNIQUE(project_id, setting_key)
);

CREATE INDEX IF NOT EXISTS idx_settings_project ON settings(project_id);

-- 插入系统默认班次：休息
-- 默认项目（project_id 为 NULL）的系统级休息班次，兼容未分配项目的数据
INSERT INTO shift_types (project_id, name, code, color, status, attendance_type)
VALUES (NULL, '休息', '休', '#FFD700', 1, 0)
ON CONFLICT (project_id, code) DO NOTHING;
