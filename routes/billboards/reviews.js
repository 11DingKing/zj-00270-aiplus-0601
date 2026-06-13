const express = require("express");
const router = express.Router({ mergeParams: true });
const Billboard = require("../../../models/billboard");
const Application = require("../../../models/application");
const Review = require("../../../models/review");
const Timeline = require("../../../models/timeline");
const dayjs = require("dayjs");

router.get("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const reviews = Review.findByBillboard(billboardId);
  const byApplication = {};
  reviews.forEach((r) => {
    byApplication[r.application_id] = byApplication[r.application_id] || [];
    byApplication[r.application_id].push(r);
  });

  res.json({
    code: 0,
    message: "ok",
    data: {
      total: reviews.length,
      by_application: byApplication,
      list: reviews,
    },
  });
});

router.post("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const { expert_name, expert_org, application_scores } = req.body;
  if (
    !expert_name ||
    !Array.isArray(application_scores) ||
    application_scores.length === 0
  ) {
    return res
      .status(400)
      .json({ code: 400, message: "专家姓名和评分不能为空" });
  }

  const created = [];
  application_scores.forEach((item) => {
    const app = Application.findById(item.application_id);
    if (!app || app.billboard_id !== billboardId) return;
    const review = Review.create({
      application_id: item.application_id,
      billboard_id: billboardId,
      expert_name,
      expert_org: expert_org || "",
      score: Number(item.score) || 0,
      comment: item.comment || "",
    });
    Application.recalcAvgScore(item.application_id);
    created.push(review);
  });

  const apps = Application.findByBillboard(billboardId);
  const allReviewed = apps.every(
    (a) => Review.findByApplication(a.id).length > 0,
  );
  if (allReviewed) {
    apps.forEach((a) => {
      if (a.status === Application.STATUS.PENDING) {
        Application.updateStatus(a.id, Application.STATUS.REVIEWING);
      }
    });
  }

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.REVIEW,
    operator: expert_name,
    description: `专家评审：${expert_name}（${expert_org || "—"}）完成 ${created.length} 份申请打分`,
    extra: { expert_name, expert_org, count: created.length },
  });

  res.json({
    code: 0,
    message: "评审完成",
    data: { created_count: created.length, reviews: created },
  });
});

module.exports = router;
