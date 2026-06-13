const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const STAGE_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
};

const findByBillboard = (billboardId) => {
  return db
    .prepare(
      `
    SELECT * FROM project_stages
    WHERE billboard_id = ?
    ORDER BY stage_order ASC
  `,
    )
    .all(billboardId);
};

const findById = (id) => {
  return db.prepare("SELECT * FROM project_stages WHERE id = ?").get(id);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    INSERT INTO project_stages (
      id, billboard_id, stage_name, stage_order, description,
      planned_date, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    data.billboard_id,
    data.stage_name,
    data.stage_order,
    data.description || "",
    data.planned_date || "",
    STAGE_STATUS.PENDING,
    now,
  );
  return findById(id);
};

const bulkCreate = (billboardId, stages) => {
  return stages.map((s, idx) =>
    create({
      billboard_id: billboardId,
      stage_name: s.stage_name,
      stage_order: idx + 1,
      description: s.description,
      planned_date: s.planned_date,
    }),
  );
};

const update = (id, data) => {
  const fields = [];
  const params = [];

  [
    "stage_name",
    "description",
    "planned_date",
    "actual_date",
    "deliverable",
    "status",
    "acceptance_result",
    "acceptance_comment",
    "accepted_at",
  ].forEach((k) => {
    if (data[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(data[k]);
    }
  });

  if (fields.length === 0) return findById(id);
  params.push(id);
  db.prepare(`UPDATE project_stages SET ${fields.join(", ")} WHERE id = ?`).run(
    ...params,
  );
  return findById(id);
};

const updateStatus = (id, status) => {
  db.prepare("UPDATE project_stages SET status = ? WHERE id = ?").run(
    status,
    id,
  );
  return findById(id);
};

const deleteByBillboard = (billboardId) => {
  db.prepare("DELETE FROM project_stages WHERE billboard_id = ?").run(
    billboardId,
  );
};

module.exports = {
  STAGE_STATUS,
  findByBillboard,
  findById,
  create,
  bulkCreate,
  update,
  updateStatus,
  deleteByBillboard,
};
