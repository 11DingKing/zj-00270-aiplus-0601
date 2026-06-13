const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const STATUS = {
  COLLECTING: "COLLECTING",
  AWARDED: "AWARDED",
  IN_PROGRESS: "IN_PROGRESS",
  FINISHED: "FINISHED",
};

const all = (filters = {}) => {
  let sql = "SELECT * FROM billboards WHERE 1=1";
  const params = [];

  if (filters.status) {
    sql += " AND status = ?";
    params.push(filters.status);
  }
  if (filters.industry) {
    sql += " AND industry = ?";
    params.push(filters.industry);
  }
  if (filters.keyword) {
    sql += " AND (title LIKE ? OR business_pain LIKE ? OR publisher LIKE ?)";
    const kw = `%${filters.keyword}%`;
    params.push(kw, kw, kw);
  }

  sql += " ORDER BY created_at DESC";
  return db.prepare(sql).all(...params);
};

const findById = (id) => {
  return db.prepare("SELECT * FROM billboards WHERE id = ?").get(id);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO billboards (
      id, title, industry, publisher, publisher_type, contact_person, contact_phone,
      business_pain, expected_result, reward_amount, deadline, status,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.title,
    data.industry,
    data.publisher,
    data.publisher_type || "整车厂",
    data.contact_person || "",
    data.contact_phone || "",
    data.business_pain,
    data.expected_result,
    data.reward_amount || 0,
    data.deadline,
    STATUS.COLLECTING,
    now,
    now,
  );
  return findById(id);
};

const updateStatus = (id, status, extra = {}) => {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const fields = ["status = ?", "updated_at = ?"];
  const params = [status, now];

  if (extra.selected_application_id !== undefined) {
    fields.push("selected_application_id = ?");
    params.push(extra.selected_application_id);
  }
  if (extra.final_result !== undefined) {
    fields.push("final_result = ?");
    params.push(extra.final_result);
  }
  if (extra.reward_paid !== undefined) {
    fields.push("reward_paid = ?");
    params.push(extra.reward_paid);
  }
  if (extra.paid_amount !== undefined) {
    fields.push("paid_amount = ?");
    params.push(extra.paid_amount);
  }
  if (extra.remark !== undefined) {
    fields.push("remark = ?");
    params.push(extra.remark);
  }
  if (extra.deadline !== undefined) {
    fields.push("deadline = ?");
    params.push(extra.deadline);
  }

  params.push(id);
  db.prepare(`UPDATE billboards SET ${fields.join(", ")} WHERE id = ?`).run(
    ...params,
  );
  return findById(id);
};

const getIndustryStats = () => {
  const rows = db
    .prepare(
      `
    SELECT
      industry,
      COUNT(*) AS total_count,
      SUM(CASE WHEN status = 'FINISHED' AND final_result = 'SUCCESS' THEN 1 ELSE 0 END) AS success_count,
      SUM(CASE WHEN selected_application_id IS NOT NULL THEN 1 ELSE 0 END) AS awarded_count,
      SUM(paid_amount) AS total_paid,
      SUM(reward_amount) AS total_reward
    FROM billboards
    GROUP BY industry
    ORDER BY total_count DESC
  `,
    )
    .all();

  return rows.map((r) => ({
    industry: r.industry,
    total_count: r.total_count,
    awarded_count: r.awarded_count,
    success_count: r.success_count,
    success_rate:
      r.awarded_count > 0
        ? Number(((r.success_count / r.awarded_count) * 100).toFixed(2))
        : 0,
    total_paid: Number(r.total_paid || 0),
    total_reward: Number(r.total_reward || 0),
  }));
};

const getSummaryStats = () => {
  return db
    .prepare(
      `
    SELECT
      COUNT(*) AS total_billboards,
      SUM(CASE WHEN status = 'COLLECTING' THEN 1 ELSE 0 END) AS collecting_count,
      SUM(CASE WHEN status = 'AWARDED' THEN 1 ELSE 0 END) AS awarded_count,
      SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS in_progress_count,
      SUM(CASE WHEN status = 'FINISHED' THEN 1 ELSE 0 END) AS finished_count,
      SUM(CASE WHEN final_result = 'SUCCESS' THEN 1 ELSE 0 END) AS success_count,
      SUM(CASE WHEN final_result = 'FAILED' THEN 1 ELSE 0 END) AS failed_count,
      SUM(CASE WHEN selected_application_id IS NOT NULL THEN 1 ELSE 0 END) AS total_awarded,
      SUM(paid_amount) AS total_paid_amount,
      SUM(reward_amount) AS total_reward_amount
    FROM billboards
  `,
    )
    .get();
};

module.exports = {
  STATUS,
  all,
  findById,
  create,
  updateStatus,
  getIndustryStats,
  getSummaryStats,
};
