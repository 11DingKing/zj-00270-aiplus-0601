const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const STATUS = {
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
  DISBANDED: "DISBANDED",
};

const MEMBER_STATUS = {
  ACTIVE: "ACTIVE",
  REPLACED: "REPLACED",
  WITHDRAWN: "WITHDRAWN",
};

const REPLACEMENT_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
};

const findByBillboard = (billboardId) => {
  return db
    .prepare(
      `
    SELECT * FROM consortiums
    WHERE billboard_id = ?
    ORDER BY created_at DESC
  `,
    )
    .all(billboardId);
};

const findByApplication = (applicationId) => {
  return db
    .prepare(
      `
    SELECT * FROM consortiums
    WHERE application_id = ?
    ORDER BY created_at DESC
  `,
    )
    .all(applicationId);
};

const findById = (id) => {
  return db.prepare("SELECT * FROM consortiums WHERE id = ?").get(id);
};

const create = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO consortiums (
      id, billboard_id, application_id, name, leader_team_id,
      agreement, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.billboard_id,
    data.application_id,
    data.name,
    data.leader_team_id,
    data.agreement || "",
    STATUS.ACTIVE,
    now,
    now,
  );
  return findById(id);
};

const update = (id, data) => {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const fields = ["updated_at = ?"];
  const params = [now];

  ["name", "agreement", "status"].forEach((k) => {
    if (data[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(data[k]);
    }
  });

  params.push(id);
  db.prepare(`UPDATE consortiums SET ${fields.join(", ")} WHERE id = ?`).run(
    ...params,
  );
  return findById(id);
};

const addMember = (consortiumId, memberData) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO consortium_members (
      id, consortium_id, team_name, team_leader, contact_phone,
      organization, reward_share_ratio, is_leader, status, joined_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    consortiumId,
    memberData.team_name,
    memberData.team_leader,
    memberData.contact_phone,
    memberData.organization || "",
    Number(memberData.reward_share_ratio) || 0,
    memberData.is_leader ? 1 : 0,
    MEMBER_STATUS.ACTIVE,
    now,
  );
  return findMemberById(id);
};

const findMemberById = (id) => {
  return db.prepare("SELECT * FROM consortium_members WHERE id = ?").get(id);
};

const findMembersByConsortium = (consortiumId) => {
  return db
    .prepare(
      `
    SELECT * FROM consortium_members
    WHERE consortium_id = ?
    ORDER BY is_leader DESC, joined_at ASC
  `,
    )
    .all(consortiumId);
};

const updateMember = (id, data) => {
  const fields = [];
  const params = [];

  [
    "team_name",
    "team_leader",
    "contact_phone",
    "organization",
    "reward_share_ratio",
    "status",
  ].forEach((k) => {
    if (data[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(data[k]);
    }
  });

  if (data.status !== undefined && data.status !== MEMBER_STATUS.ACTIVE) {
    fields.push("left_at = ?");
    params.push(dayjs().format("YYYY-MM-DD HH:mm:ss"));
  }

  if (fields.length === 0) return findMemberById(id);
  params.push(id);
  db.prepare(
    `UPDATE consortium_members SET ${fields.join(", ")} WHERE id = ?`,
  ).run(...params);
  return findMemberById(id);
};

const getMemberPaymentSummary = (memberId) => {
  return db
    .prepare(
      `
    SELECT
      COUNT(*) AS payment_count,
      SUM(amount) AS total_received
    FROM milestone_payments
    WHERE member_id = ?
  `,
    )
    .get(memberId);
};

const getConsortiumStats = (consortiumId) => {
  const members = findMembersByConsortium(consortiumId);
  const activeMembers = members.filter((m) => m.status === MEMBER_STATUS.ACTIVE);

  const subtaskStats = db
    .prepare(
      `
    SELECT
      COUNT(*) AS total_subtasks,
      SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_subtasks,
      SUM(reward_amount) AS total_reward
    FROM subtasks
    WHERE consortium_id = ?
  `,
    )
    .get(consortiumId);

  const milestoneStats = db
    .prepare(
      `
    SELECT
      COUNT(*) AS total_milestones,
      SUM(CASE WHEN sm.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_milestones
    FROM subtask_milestones sm
    JOIN subtasks s ON sm.subtask_id = s.id
    WHERE s.consortium_id = ?
  `,
    )
    .get(consortiumId);

  const paymentStats = db
    .prepare(
      `
    SELECT
      COUNT(*) AS total_payments,
      SUM(amount) AS total_paid
    FROM milestone_payments
    WHERE consortium_id = ?
  `,
    )
    .get(consortiumId);

  const totalMilestones = milestoneStats.total_milestones || 0;
  const completedMilestones = milestoneStats.completed_milestones || 0;

  return {
    member_count: members.length,
    active_member_count: activeMembers.length,
    total_subtasks: subtaskStats.total_subtasks || 0,
    completed_subtasks: subtaskStats.completed_subtasks || 0,
    total_reward: Number(subtaskStats.total_reward || 0),
    total_milestones: totalMilestones,
    completed_milestones: completedMilestones,
    performance_rate:
      totalMilestones > 0
        ? Number(((completedMilestones / totalMilestones) * 100).toFixed(2))
        : 0,
    total_payments: paymentStats.total_payments || 0,
    total_paid: Number(paymentStats.total_paid || 0),
  };
};

const createReplacement = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO member_replacements (
      id, consortium_id, old_member_id, new_member_id, subtask_id,
      reason, operator, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.consortium_id,
    data.old_member_id,
    data.new_member_id,
    data.subtask_id || null,
    data.reason || "",
    data.operator,
    REPLACEMENT_STATUS.PENDING,
    now,
  );
  return findReplacementById(id);
};

const findReplacementById = (id) => {
  return db.prepare("SELECT * FROM member_replacements WHERE id = ?").get(id);
};

const findReplacementsByConsortium = (consortiumId) => {
  return db
    .prepare(
      `
    SELECT * FROM member_replacements
    WHERE consortium_id = ?
    ORDER BY created_at DESC
  `,
    )
    .all(consortiumId);
};

const updateReplacementStatus = (id, status) => {
  const fields = ["status = ?"];
  const params = [status];

  if (status === REPLACEMENT_STATUS.APPROVED) {
    fields.push("approved_at = ?");
    params.push(dayjs().format("YYYY-MM-DD HH:mm:ss"));
  }

  params.push(id);
  db.prepare(
    `UPDATE member_replacements SET ${fields.join(", ")} WHERE id = ?`,
  ).run(...params);
  return findReplacementById(id);
};

const getConsortiumsWithStats = (filters = {}) => {
  let sql = `
    SELECT c.*, b.title as billboard_title, b.industry
    FROM consortiums c
    JOIN billboards b ON c.billboard_id = b.id
    WHERE 1=1
  `;
  const params = [];

  if (filters.status) {
    sql += " AND c.status = ?";
    params.push(filters.status);
  }
  if (filters.industry) {
    sql += " AND b.industry = ?";
    params.push(filters.industry);
  }

  sql += " ORDER BY c.created_at DESC";
  const consortiums = db.prepare(sql).all(...params);

  return consortiums.map((c) => ({
    ...c,
    stats: getConsortiumStats(c.id),
  }));
};

const getOverallStats = () => {
  const totalConsortiums = db
    .prepare("SELECT COUNT(*) AS cnt FROM consortiums")
    .get().cnt;
  const activeConsortiums = db
    .prepare("SELECT COUNT(*) AS cnt FROM consortiums WHERE status = 'ACTIVE'")
    .get().cnt;
  const completedConsortiums = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM consortiums WHERE status = 'COMPLETED'",
    )
    .get().cnt;

  const totalMembers = db
    .prepare("SELECT COUNT(*) AS cnt FROM consortium_members")
    .get().cnt;

  const totalPayments = db
    .prepare(
      `
    SELECT COUNT(*) AS cnt, SUM(amount) AS total
    FROM milestone_payments
  `,
    )
    .get();

  const milestoneStats = db
    .prepare(
      `
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed
    FROM subtask_milestones
  `,
    )
    .get();

  const total = milestoneStats.total || 0;
  const completed = milestoneStats.completed || 0;

  return {
    total_consortiums: totalConsortiums || 0,
    active_consortiums: activeConsortiums || 0,
    completed_consortiums: completedConsortiums || 0,
    total_members: totalMembers || 0,
    total_payments: totalPayments.cnt || 0,
    total_paid_amount: Number(totalPayments.total || 0),
    total_milestones: total,
    completed_milestones: completed,
    overall_performance_rate:
      total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0,
  };
};

const getMemberEarningsRanking = (limit = 10) => {
  return db
    .prepare(
      `
    SELECT
      cm.id,
      cm.team_name,
      cm.organization,
      cm.consortium_id,
      c.name as consortium_name,
      COUNT(mp.id) AS payment_count,
      SUM(mp.amount) AS total_earnings
    FROM consortium_members cm
    LEFT JOIN milestone_payments mp ON cm.id = mp.member_id
    LEFT JOIN consortiums c ON cm.consortium_id = c.id
    GROUP BY cm.id
    HAVING total_earnings > 0
    ORDER BY total_earnings DESC
    LIMIT ?
  `,
    )
    .all(limit);
};

module.exports = {
  STATUS,
  MEMBER_STATUS,
  REPLACEMENT_STATUS,
  findByBillboard,
  findByApplication,
  findById,
  create,
  update,
  addMember,
  findMemberById,
  findMembersByConsortium,
  updateMember,
  getMemberPaymentSummary,
  getConsortiumStats,
  createReplacement,
  findReplacementById,
  findReplacementsByConsortium,
  updateReplacementStatus,
  getConsortiumsWithStats,
  getOverallStats,
  getMemberEarningsRanking,
};
