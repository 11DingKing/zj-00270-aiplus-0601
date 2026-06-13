const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const STATUS = {
  PENDING: "PENDING",
  REVIEWING: "REVIEWING",
  SELECTED: "SELECTED",
  REJECTED: "REJECTED",
};

const findByBillboard = (billboardId) => {
  return db
    .prepare(
      `
    SELECT a.*,
      (SELECT COUNT(*) FROM reviews r WHERE r.application_id = a.id) AS review_count,
      (SELECT AVG(score) FROM reviews r WHERE r.application_id = a.id) AS avg_score
    FROM applications a
    WHERE a.billboard_id = ?
    ORDER BY a.submitted_at ASC
  `,
    )
    .all(billboardId);
};

const findById = (id) => {
  return db.prepare("SELECT * FROM applications WHERE id = ?").get(id);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    INSERT INTO applications (
      id, billboard_id, team_name, team_leader, contact_phone, organization,
      solution, past_cases, status, submitted_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    data.billboard_id,
    data.team_name,
    data.team_leader,
    data.contact_phone,
    data.organization || "",
    data.solution,
    data.past_cases || "",
    STATUS.PENDING,
    now,
    now,
  );
  return findById(id);
};

const updateStatus = (id, status) => {
  db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(status, id);
  return findById(id);
};

const updateScore = (id, score) => {
  db.prepare("UPDATE applications SET total_score = ? WHERE id = ?").run(
    score,
    id,
  );
  return findById(id);
};

const recalcAvgScore = (id) => {
  const row = db
    .prepare(
      `
    SELECT AVG(score) AS avg_score, COUNT(*) AS cnt
    FROM reviews WHERE application_id = ?
  `,
    )
    .get(id);
  if (row && row.cnt > 0) {
    updateScore(id, Number(row.avg_score.toFixed(2)));
  }
  return findById(id);
};

module.exports = {
  STATUS,
  findByBillboard,
  findById,
  create,
  updateStatus,
  updateScore,
  recalcAvgScore,
};
