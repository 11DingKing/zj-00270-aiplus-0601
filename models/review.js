const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const findByApplication = (applicationId) => {
  return db
    .prepare(
      "SELECT * FROM reviews WHERE application_id = ? ORDER BY reviewed_at ASC",
    )
    .all(applicationId);
};

const findByBillboard = (billboardId) => {
  return db
    .prepare(
      "SELECT * FROM reviews WHERE billboard_id = ? ORDER BY reviewed_at ASC",
    )
    .all(billboardId);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    INSERT INTO reviews (
      id, application_id, billboard_id, expert_name, expert_org,
      score, comment, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    data.application_id,
    data.billboard_id,
    data.expert_name,
    data.expert_org || "",
    data.score,
    data.comment || "",
    now,
  );
  return db.prepare("SELECT * FROM reviews WHERE id = ?").get(id);
};

const hasReviewed = (billboardId, expertName) => {
  const row = db
    .prepare(
      `
    SELECT COUNT(*) AS cnt FROM reviews
    WHERE billboard_id = ? AND expert_name = ?
    GROUP BY application_id
  `,
    )
    .all(billboardId, expertName);
  return row.length > 0;
};

module.exports = {
  findByApplication,
  findByBillboard,
  create,
  hasReviewed,
};
