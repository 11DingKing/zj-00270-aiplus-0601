const express = require("express");
const router = express.Router();
const Consortium = require("../models/consortium");
const Subtask = require("../models/subtask");

router.get("/overview", (req, res) => {
  const stats = Consortium.getOverallStats();

  res.json({
    code: 0,
    message: "ok",
    data: {
      ...stats,
      total_paid_amount_wan: Number(
        (stats.total_paid_amount / 10000).toFixed(2),
      ),
    },
  });
});

router.get("/consortiums", (req, res) => {
  const { status, industry } = req.query;
  const filters = {};
  if (status) filters.status = status;
  if (industry) filters.industry = industry;

  const consortiums = Consortium.getConsortiumsWithStats(filters);

  const enriched = consortiums.map((c) => ({
    ...c,
    stats: {
      ...c.stats,
      total_reward_wan: Number((c.stats.total_reward / 10000).toFixed(2)),
      total_paid_wan: Number((c.stats.total_paid / 10000).toFixed(2)),
    },
  }));

  res.json({
    code: 0,
    message: "ok",
    data: {
      total: enriched.length,
      list: enriched,
    },
  });
});

router.get("/consortiums/:consortiumId", (req, res) => {
  const { consortiumId } = req.params;
  const detail = Subtask.getFullConsortiumDetail(consortiumId);
  if (!detail)
    return res.status(404).json({ code: 404, message: "联合体不存在" });

  res.json({
    code: 0,
    message: "ok",
    data: detail,
  });
});

router.get("/members/ranking", (req, res) => {
  const { limit } = req.query;
  const ranking = Consortium.getMemberEarningsRanking(
    Number(limit) || 10,
  );

  const enriched = ranking.map((r) => ({
    ...r,
    total_earnings_wan: Number((r.total_earnings / 10000).toFixed(2)),
  }));

  res.json({
    code: 0,
    message: "ok",
    data: {
      total: enriched.length,
      list: enriched,
    },
  });
});

router.get("/members/:memberId", (req, res) => {
  const { memberId } = req.params;
  const member = Consortium.findMemberById(memberId);
  if (!member)
    return res.status(404).json({ code: 404, message: "成员不存在" });

  const payments = Subtask.findPaymentsByMember(memberId);
  const subtasks = Subtask.findByMember(memberId);
  const summary = Consortium.getMemberPaymentSummary(memberId);

  const consortium = Consortium.findById(member.consortium_id);

  const subtaskDetails = subtasks.map((s) => {
    const milestones = Subtask.findMilestonesBySubtask(s.id);
    const completed = milestones.filter(
      (m) => m.status === Subtask.MILESTONE_STATUS.COMPLETED,
    ).length;
    return {
      ...s,
      milestones,
      progress:
        milestones.length > 0
          ? Number(((completed / milestones.length) * 100).toFixed(2))
          : 0,
      reward_amount_wan: Number((s.reward_amount / 10000).toFixed(2)),
    };
  });

  res.json({
    code: 0,
    message: "ok",
    data: {
      member: {
        ...member,
        reward_share_ratio_display: `${(member.reward_share_ratio * 100).toFixed(1)}%`,
        total_received: Number(summary.total_received || 0),
        total_received_wan: Number(
          ((summary.total_received || 0) / 10000).toFixed(2),
        ),
        payment_count: summary.payment_count || 0,
      },
      consortium,
      subtasks: subtaskDetails,
      payments,
    },
  });
});

router.get("/industry", (req, res) => {
  const db = require("../config/database");
  const stats = db
    .prepare(
      `
    SELECT
      b.industry,
      COUNT(DISTINCT c.id) AS consortium_count,
      COUNT(DISTINCT cm.id) AS member_count,
      SUM(CASE WHEN sm.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_milestones,
      COUNT(DISTINCT sm.id) AS total_milestones,
      SUM(mp.amount) AS total_paid
    FROM consortiums c
    JOIN billboards b ON c.billboard_id = b.id
    LEFT JOIN consortium_members cm ON c.id = cm.consortium_id
    LEFT JOIN subtasks s ON c.id = s.consortium_id
    LEFT JOIN subtask_milestones sm ON s.id = sm.subtask_id
    LEFT JOIN milestone_payments mp ON sm.id = mp.milestone_id
    GROUP BY b.industry
    ORDER BY consortium_count DESC
  `,
    )
    .all();

  const enriched = stats.map((s) => ({
    industry: s.industry,
    consortium_count: s.consortium_count || 0,
    member_count: s.member_count || 0,
    total_milestones: s.total_milestones || 0,
    completed_milestones: s.completed_milestones || 0,
    performance_rate:
      (s.total_milestones || 0) > 0
        ? Number(
            (
              ((s.completed_milestones || 0) / (s.total_milestones || 1)) *
              100
            ).toFixed(2),
          )
        : 0,
    total_paid: Number(s.total_paid || 0),
    total_paid_wan: Number(((s.total_paid || 0) / 10000).toFixed(2)),
  }));

  res.json({
    code: 0,
    message: "ok",
    data: enriched,
  });
});

module.exports = router;
