const express = require("express");
const router = express.Router();
const Billboard = require("../models/billboard");
const Application = require("../models/application");
const Stage = require("../models/projectStage");

router.get("/", (req, res) => {
  const { industry } = req.query;
  let stats = Billboard.getIndustryStats();
  if (industry) {
    stats = stats.filter((s) => s.industry === industry);
  }

  const enriched = stats.map((s) => {
    const collecting = Billboard.all({
      status: "COLLECTING",
      industry: s.industry,
    }).length;
    const inProgress = Billboard.all({
      status: "IN_PROGRESS",
      industry: s.industry,
    }).length;
    const awarded = Billboard.all({
      status: "AWARDED",
      industry: s.industry,
    }).length;
    const finished = Billboard.all({
      status: "FINISHED",
      industry: s.industry,
    }).length;
    return {
      industry: s.industry,
      counts: {
        total: s.total_count,
        collecting,
        awarded,
        in_progress: inProgress,
        finished,
        success: s.success_count,
      },
      success_rate: s.success_rate,
      reward: {
        total: s.total_reward,
        total_wan: Number((s.total_reward / 10000).toFixed(2)),
        paid: s.total_paid,
        paid_wan: Number((s.total_paid / 10000).toFixed(2)),
      },
    };
  });

  res.json({ code: 0, message: "ok", data: enriched });
});

router.get("/overview", (req, res) => {
  const raw = Billboard.getSummaryStats();
  const industries = Billboard.getIndustryStats();

  res.json({
    code: 0,
    message: "ok",
    data: {
      total_billboards: raw.total_billboards || 0,
      by_status: {
        collecting: raw.collecting_count || 0,
        awarded: raw.awarded_count || 0,
        in_progress: raw.in_progress_count || 0,
        finished: raw.finished_count || 0,
      },
      results: {
        success: raw.success_count || 0,
        failed: raw.failed_count || 0,
      },
      overall_success_rate:
        raw.total_awarded > 0
          ? Number(
              (((raw.success_count || 0) / raw.total_awarded) * 100).toFixed(2),
            )
          : 0,
      reward: {
        total_amount: Number(raw.total_reward_amount || 0),
        total_amount_wan: Number(
          ((raw.total_reward_amount || 0) / 10000).toFixed(2),
        ),
        paid_amount: Number(raw.total_paid_amount || 0),
        paid_amount_wan: Number(
          ((raw.total_paid_amount || 0) / 10000).toFixed(2),
        ),
      },
      industries,
    },
  });
});

module.exports = router;
