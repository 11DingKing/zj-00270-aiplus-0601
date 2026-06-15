const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const ACTION_TYPES = {
  PUBLISH: "PUBLISH",
  APPLY: "APPLY",
  REVIEW: "REVIEW",
  AWARD: "AWARD",
  STAGE_START: "STAGE_START",
  STAGE_DELIVER: "STAGE_DELIVER",
  STAGE_ACCEPT: "STAGE_ACCEPT",
  STAGE_REJECT: "STAGE_REJECT",
  RECTIFY: "RECTIFY",
  CANCEL: "CANCEL",
  REOPEN: "REOPEN",
  FINISH_SUCCESS: "FINISH_SUCCESS",
  FINISH_FAIL: "FINISH_FAIL",
  PAY_REWARD: "PAY_REWARD",
  CUSTOM: "CUSTOM",
};

const findByBillboard = (billboardId) => {
  return db
    .prepare(
      `
    SELECT * FROM timelines
    WHERE billboard_id = ?
    ORDER BY created_at ASC
  `,
    )
    .all(billboardId);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    INSERT INTO timelines (
      id, billboard_id, action_type, operator, description, extra, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    data.billboard_id,
    data.action_type,
    data.operator,
    data.description,
    data.extra ? JSON.stringify(data.extra) : "",
    now,
  );
  return db.prepare("SELECT * FROM timelines WHERE id = ?").get(id);
};

module.exports = {
  ACTION_TYPES,
  findByBillboard,
  create,
};
