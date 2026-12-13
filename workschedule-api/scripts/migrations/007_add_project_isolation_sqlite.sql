-- 平滑迁移脚本：将旧的单项目数据结构迁移到项目隔离结构
-- 适用场景：已有生产/测试数据，但数据库还没有 project_id 字段
-- 执行方式：sqlite3 data/workschedule.db < scripts/migrate-to-project-isolation.sql

PRAGMA foreign_keys = OFF;

BEGIN TRANSACTION;

-- ============================================================================
-- 1. 创建 projects 表并插入默认项目
-- ============================================================================
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(128) NOT NULL,
  code VARCHAR(64) UNIQUE,
  remark VARCHAR(255),
  status INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 如果还没有任何项目，则创建一个默认项目，并把现有数据都归属到它
INSERT INTO projects (name, code, remark, status)
SELECT '默认项目', 'default', '迁移时自动创建的默认项目', 1
WHERE NOT EXISTS (SELECT 1 FROM projects);

-- 用临时表保存默认项目 id，供后续 UPDATE 使用
CREATE TEMP TABLE IF NOT EXISTS _default_project (
  default_project_id INTEGER PRIMARY KEY
);

INSERT INTO _default_project (default_project_id)
SELECT id FROM projects
WHERE code = 'default'
ORDER BY id
LIMIT 1;

-- 如果 'default' 项目不存在（比如手动删除过），取第一个项目
INSERT INTO _default_project (default_project_id)
SELECT id FROM projects
WHERE NOT EXISTS (SELECT 1 FROM _default_project)
ORDER BY id
LIMIT 1;

-- ============================================================================
-- 2. users 表：添加 project_id / is_project_admin
-- ============================================================================
ALTER TABLE users ADD COLUMN project_id INTEGER;
ALTER TABLE users ADD COLUMN is_project_admin INTEGER DEFAULT 0;

UPDATE users SET project_id = (SELECT default_project_id FROM _default_project);

CREATE INDEX IF NOT EXISTS idx_users_project ON users(project_id);

-- ============================================================================
-- 3. roles 表：重建，增加 project_id 并把 UNIQUE(name) 改为 UNIQUE(project_id, name)
-- ============================================================================
CREATE TABLE IF NOT EXISTS _roles_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  name VARCHAR(64) NOT NULL,
  remark VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, name)
);

INSERT INTO _roles_new (id, project_id, name, remark, created_at, updated_at)
SELECT id, (SELECT default_project_id FROM _default_project), name, remark, created_at, updated_at
FROM roles;

DROP TABLE roles;
ALTER TABLE _roles_new RENAME TO roles;

CREATE INDEX IF NOT EXISTS idx_roles_project ON roles(project_id);

-- ============================================================================
-- 4. shift_types 表：重建，增加 project_id 并把 UNIQUE(code) 改为 UNIQUE(project_id, code)
-- ============================================================================
CREATE TABLE IF NOT EXISTS _shift_types_new (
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

INSERT INTO _shift_types_new (
  id, project_id, name, code, color, time_range, remark, status, attendance_type, created_at, updated_at
)
SELECT
  id, (SELECT default_project_id FROM _default_project), name, code, color, time_range, remark, status, attendance_type, created_at, updated_at
FROM shift_types;

DROP TABLE shift_types;
ALTER TABLE _shift_types_new RENAME TO shift_types;

CREATE INDEX IF NOT EXISTS idx_shift_types_project ON shift_types(project_id);

-- ============================================================================
-- 5. schedule_templates 表：添加 project_id
-- ============================================================================
ALTER TABLE schedule_templates ADD COLUMN project_id INTEGER;

UPDATE schedule_templates SET project_id = (SELECT default_project_id FROM _default_project);

CREATE INDEX IF NOT EXISTS idx_schedule_templates_project ON schedule_templates(project_id);

-- ============================================================================
-- 6. schedule_rules 表：添加 project_id
-- ============================================================================
ALTER TABLE schedule_rules ADD COLUMN project_id INTEGER;

UPDATE schedule_rules SET project_id = (SELECT default_project_id FROM _default_project);

CREATE INDEX IF NOT EXISTS idx_schedule_rules_project ON schedule_rules(project_id);

-- ============================================================================
-- 7. schedule_windows 表：重建，增加 project_id 并把 UNIQUE(month_key) 改为 UNIQUE(project_id, month_key)
-- ============================================================================
CREATE TABLE IF NOT EXISTS _schedule_windows_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER,
  month_key VARCHAR(7) NOT NULL,
  start_at DATETIME,
  end_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, month_key)
);

INSERT INTO _schedule_windows_new (id, project_id, month_key, start_at, end_at, created_at, updated_at)
SELECT id, (SELECT default_project_id FROM _default_project), month_key, start_at, end_at, created_at, updated_at
FROM schedule_windows;

DROP TABLE schedule_windows;
ALTER TABLE _schedule_windows_new RENAME TO schedule_windows;

CREATE INDEX IF NOT EXISTS idx_schedule_windows_project ON schedule_windows(project_id);

-- ============================================================================
-- 8. schedules 表：添加 project_id
-- ============================================================================
ALTER TABLE schedules ADD COLUMN project_id INTEGER;

UPDATE schedules
SET project_id = COALESCE(
  (SELECT project_id FROM users WHERE users.id = schedules.user_id),
  (SELECT default_project_id FROM _default_project)
);

CREATE INDEX IF NOT EXISTS idx_schedules_project ON schedules(project_id);

-- ============================================================================
-- 9. shift_swaps 表：添加 project_id
-- ============================================================================
ALTER TABLE shift_swaps ADD COLUMN project_id INTEGER;

UPDATE shift_swaps
SET project_id = COALESCE(
  (SELECT project_id FROM users WHERE users.id = shift_swaps.applicant_id),
  (SELECT default_project_id FROM _default_project)
);

CREATE INDEX IF NOT EXISTS idx_shift_swaps_project ON shift_swaps(project_id);

-- ============================================================================
-- 10. settings 表：添加 project_id，并把 UNIQUE(setting_key) 改为 UNIQUE(project_id, setting_key)
-- ============================================================================
ALTER TABLE settings ADD COLUMN project_id INTEGER;

UPDATE settings SET project_id = NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_settings_project_key ON settings(project_id, setting_key);

-- 清理旧的可能存在的单独 UNIQUE(setting_key) 索引（如果之前有的话）
-- SQLite 不支持直接删除约束，若旧索引存在会与新索引冲突，这里用 IF NOT EXISTS 避免报错

-- ============================================================================
-- 11. 清理临时表
-- ============================================================================
DROP TABLE _default_project;

COMMIT;

PRAGMA foreign_keys = ON;
