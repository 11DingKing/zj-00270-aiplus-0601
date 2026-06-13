const db = require("../config/database");

const createTables = () => {
  const statements = [
    `CREATE TABLE IF NOT EXISTS billboards (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      industry TEXT NOT NULL,
      publisher TEXT NOT NULL,
      publisher_type TEXT NOT NULL,
      contact_person TEXT,
      contact_phone TEXT,
      business_pain TEXT NOT NULL,
      expected_result TEXT NOT NULL,
      reward_amount REAL NOT NULL DEFAULT 0,
      deadline TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'COLLECTING',
      selected_application_id TEXT,
      final_result TEXT,
      reward_paid INTEGER DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      remark TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      billboard_id TEXT NOT NULL,
      team_name TEXT NOT NULL,
      team_leader TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      organization TEXT,
      solution TEXT NOT NULL,
      past_cases TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      total_score REAL DEFAULT 0,
      submitted_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (billboard_id) REFERENCES billboards(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      billboard_id TEXT NOT NULL,
      expert_name TEXT NOT NULL,
      expert_org TEXT,
      score REAL NOT NULL DEFAULT 0,
      comment TEXT,
      reviewed_at TEXT NOT NULL,
      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
      FOREIGN KEY (billboard_id) REFERENCES billboards(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS project_stages (
      id TEXT PRIMARY KEY,
      billboard_id TEXT NOT NULL,
      stage_name TEXT NOT NULL,
      stage_order INTEGER NOT NULL,
      description TEXT,
      planned_date TEXT,
      actual_date TEXT,
      deliverable TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      acceptance_result TEXT,
      acceptance_comment TEXT,
      accepted_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (billboard_id) REFERENCES billboards(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS timelines (
      id TEXT PRIMARY KEY,
      billboard_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      operator TEXT NOT NULL,
      description TEXT NOT NULL,
      extra TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (billboard_id) REFERENCES billboards(id) ON DELETE CASCADE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_billboards_industry ON billboards(industry)`,
    `CREATE INDEX IF NOT EXISTS idx_billboards_status ON billboards(status)`,
    `CREATE INDEX IF NOT EXISTS idx_applications_billboard ON applications(billboard_id)`,
    `CREATE INDEX IF NOT EXISTS idx_reviews_application ON reviews(application_id)`,
    `CREATE INDEX IF NOT EXISTS idx_stages_billboard ON project_stages(billboard_id)`,
    `CREATE INDEX IF NOT EXISTS idx_timelines_billboard ON timelines(billboard_id)`,
  ];

  const tx = db.transaction(() => {
    for (const sql of statements) {
      db.prepare(sql).run();
    }
  });
  tx();
};

module.exports = { createTables };
