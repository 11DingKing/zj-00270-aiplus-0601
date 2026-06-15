const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");
const Consortium = require("./consortium");

const SUBTASK_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
};

const MILESTONE_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
};

const findByConsortium = (consortiumId) => {
  return db
    .prepare(
      `
    SELECT s.*, cm.team_name as member_name
    FROM subtasks s
    JOIN consortium_members cm ON s.member_id = cm.id
    WHERE s.consortium_id = ?
    ORDER BY s.created_at ASC
  `,
    )
    .all(consortiumId);
};

const findByMember = (memberId) => {
  return db
    .prepare(
      `
    SELECT * FROM subtasks
    WHERE member_id = ?
    ORDER BY created_at ASC
  `,
    )
    .all(memberId);
};

const findSubtaskById = (id) => {
  return db.prepare("SELECT * FROM subtasks WHERE id = ?").get(id);
};

const createSubtask = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO subtasks (
      id, consortium_id, member_id, name, description,
      reward_amount, total_milestones, completed_milestones,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.consortium_id,
    data.member_id,
    data.name,
    data.description || "",
    Number(data.reward_amount) || 0,
    data.total_milestones || 0,
    0,
    SUBTASK_STATUS.PENDING,
    now,
    now,
  );
  return findSubtaskById(id);
};

const updateSubtask = (id, data) => {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const fields = ["updated_at = ?"];
  const params = [now];

  [
    "name",
    "description",
    "reward_amount",
    "total_milestones",
    "completed_milestones",
    "status",
    "member_id",
  ].forEach((k) => {
    if (data[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(data[k]);
    }
  });

  params.push(id);
  db.prepare(`UPDATE subtasks SET ${fields.join(", ")} WHERE id = ?`).run(
    ...params,
  );
  return findSubtaskById(id);
};

const recalcSubtaskProgress = (subtaskId) => {
  const stats = db
    .prepare(
      `
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed
    FROM subtask_milestones
    WHERE subtask_id = ?
  `,
    )
    .get(subtaskId);

  const total = stats.total || 0;
  const completed = stats.completed || 0;

  let status = SUBTASK_STATUS.PENDING;
  if (completed > 0 && completed < total) {
    status = SUBTASK_STATUS.IN_PROGRESS;
  } else if (completed === total && total > 0) {
    status = SUBTASK_STATUS.COMPLETED;
  }

  return updateSubtask(subtaskId, {
    total_milestones: total,
    completed_milestones: completed,
    status,
  });
};

const findMilestonesBySubtask = (subtaskId) => {
  return db
    .prepare(
      `
    SELECT * FROM subtask_milestones
    WHERE subtask_id = ?
    ORDER BY milestone_order ASC
  `,
    )
    .all(subtaskId);
};

const findMilestoneById = (id) => {
  return db.prepare("SELECT * FROM subtask_milestones WHERE id = ?").get(id);
};

const createMilestone = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO subtask_milestones (
      id, subtask_id, member_id, milestone_name, milestone_order,
      description, planned_date, deliverable, reward_amount,
      status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.subtask_id,
    data.member_id,
    data.milestone_name,
    data.milestone_order,
    data.description || "",
    data.planned_date || "",
    data.deliverable || "",
    Number(data.reward_amount) || 0,
    MILESTONE_STATUS.PENDING,
    now,
  );

  recalcSubtaskProgress(data.subtask_id);
  return findMilestoneById(id);
};

const bulkCreateMilestones = (subtaskId, memberId, milestones) => {
  const result = milestones.map((m, idx) =>
    createMilestone({
      subtask_id: subtaskId,
      member_id: memberId,
      milestone_name: m.milestone_name,
      milestone_order: idx + 1,
      description: m.description,
      planned_date: m.planned_date,
      deliverable: m.deliverable,
      reward_amount: m.reward_amount,
    }),
  );
  return result;
};

const updateMilestone = (id, data) => {
  const fields = [];
  const params = [];

  [
    "milestone_name",
    "description",
    "planned_date",
    "deliverable",
    "reward_amount",
    "status",
    "acceptance_result",
    "acceptance_comment",
    "accepted_at",
    "actual_date",
  ].forEach((k) => {
    if (data[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(data[k]);
    }
  });

  if (fields.length === 0) return findMilestoneById(id);
  params.push(id);
  db.prepare(
    `UPDATE subtask_milestones SET ${fields.join(", ")} WHERE id = ?`,
  ).run(...params);

  const milestone = findMilestoneById(id);
  if (milestone) {
    recalcSubtaskProgress(milestone.subtask_id);
  }
  return milestone;
};

const deliverMilestone = (id, deliverable, actualDate) => {
  return updateMilestone(id, {
    deliverable,
    actual_date: actualDate || dayjs().format("YYYY-MM-DD HH:mm:ss"),
    status: MILESTONE_STATUS.IN_PROGRESS,
  });
};

const acceptMilestone = (id, pass, comment) => {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  return updateMilestone(id, {
    status: pass ? MILESTONE_STATUS.COMPLETED : MILESTONE_STATUS.FAILED,
    acceptance_result: pass ? "PASS" : "FAIL",
    acceptance_comment: comment || "",
    accepted_at: now,
  });
};

const createPayment = (data) => {
  const id = uuidv4();
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const stmt = db.prepare(`
    INSERT INTO milestone_payments (
      id, milestone_id, subtask_id, member_id, consortium_id,
      billboard_id, amount, paid_at, operator, remark
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    data.milestone_id,
    data.subtask_id,
    data.member_id,
    data.consortium_id,
    data.billboard_id,
    Number(data.amount) || 0,
    now,
    data.operator,
    data.remark || "",
  );

  const bb = require("./billboard");
  const currentBb = bb.findById(data.billboard_id);
  if (currentBb) {
    const newPaidAmount = Number(currentBb.paid_amount || 0) + Number(data.amount || 0);
    bb.updateStatus(data.billboard_id, currentBb.status, {
      paid_amount: newPaidAmount,
    });
  }

  return findPaymentById(id);
};

const findPaymentById = (id) => {
  return db.prepare("SELECT * FROM milestone_payments WHERE id = ?").get(id);
};

const findPaymentsByMember = (memberId) => {
  return db
    .prepare(
      `
    SELECT mp.*, sm.milestone_name, s.name as subtask_name
    FROM milestone_payments mp
    JOIN subtask_milestones sm ON mp.milestone_id = sm.id
    JOIN subtasks s ON mp.subtask_id = s.id
    WHERE mp.member_id = ?
    ORDER BY mp.paid_at DESC
  `,
    )
    .all(memberId);
};

const findPaymentsByConsortium = (consortiumId) => {
  return db
    .prepare(
      `
    SELECT mp.*, sm.milestone_name, s.name as subtask_name, cm.team_name
    FROM milestone_payments mp
    JOIN subtask_milestones sm ON mp.milestone_id = sm.id
    JOIN subtasks s ON mp.subtask_id = s.id
    JOIN consortium_members cm ON mp.member_id = cm.id
    WHERE mp.consortium_id = ?
    ORDER BY mp.paid_at DESC
  `,
    )
    .all(consortiumId);
};

const getFullConsortiumDetail = (consortiumId) => {
  const consortium = Consortium.findById(consortiumId);
  if (!consortium) return null;

  const members = Consortium.findMembersByConsortium(consortiumId).map((m) => {
    const paymentSummary = Consortium.getMemberPaymentSummary(m.id);
    const payments = findPaymentsByMember(m.id);
    return {
      ...m,
      reward_share_ratio_display: `${(m.reward_share_ratio * 100).toFixed(1)}%`,
      total_received: Number(paymentSummary.total_received || 0),
      total_received_wan: Number(
        ((paymentSummary.total_received || 0) / 10000).toFixed(2),
      ),
      payment_count: paymentSummary.payment_count || 0,
      payments,
    };
  });

  const subtasks = findByConsortium(consortiumId).map((s) => {
    const milestones = findMilestonesBySubtask(s.id);
    const member = members.find((m) => m.id === s.member_id);
    const completedMilestones = milestones.filter(
      (m) => m.status === MILESTONE_STATUS.COMPLETED,
    ).length;
    return {
      ...s,
      milestones,
      member_name: member ? member.team_name : s.member_name,
      progress:
        milestones.length > 0
          ? Number(
              ((completedMilestones / milestones.length) * 100).toFixed(2),
            )
          : 0,
      reward_amount_wan: Number((s.reward_amount / 10000).toFixed(2)),
    };
  });

  const payments = findPaymentsByConsortium(consortiumId);
  const replacements = Consortium.findReplacementsByConsortium(consortiumId);
  const stats = Consortium.getConsortiumStats(consortiumId);
  const leaderMember = members.find((m) => m.is_leader === 1);

  return {
    ...consortium,
    members,
    leader_member: leaderMember || null,
    subtasks,
    payments,
    replacements,
    stats: {
      ...stats,
      total_reward_wan: Number((stats.total_reward / 10000).toFixed(2)),
      total_paid_wan: Number((stats.total_paid / 10000).toFixed(2)),
    },
  };
};

const updateSubtaskMember = (subtaskId, newMemberId) => {
  const subtask = findSubtaskById(subtaskId);
  if (!subtask) return null;

  db.prepare(
    "UPDATE subtask_milestones SET member_id = ? WHERE subtask_id = ?",
  ).run(newMemberId, subtaskId);

  return updateSubtask(subtaskId, { member_id: newMemberId });
};

module.exports = {
  SUBTASK_STATUS,
  MILESTONE_STATUS,
  findByConsortium,
  findByMember,
  findSubtaskById,
  createSubtask,
  updateSubtask,
  recalcSubtaskProgress,
  findMilestonesBySubtask,
  findMilestoneById,
  createMilestone,
  bulkCreateMilestones,
  updateMilestone,
  deliverMilestone,
  acceptMilestone,
  createPayment,
  findPaymentById,
  findPaymentsByMember,
  findPaymentsByConsortium,
  getFullConsortiumDetail,
  updateSubtaskMember,
};
