const express = require("express");
const router = express.Router({ mergeParams: true });
const Billboard = require("../../models/billboard");
const Application = require("../../models/application");
const Review = require("../../models/review");
const Stage = require("../../models/projectStage");
const Timeline = require("../../models/timeline");
const StateMachine = require("../../models/stateMachine");
const dayjs = require("dayjs");

router.get("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const list = Application.findByBillboard(billboardId).map((a) => ({
    ...a,
    reviews: Review.findByApplication(a.id),
  }));

  res.json({ code: 0, message: "ok", data: { total: list.length, list } });
});

router.post("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  try {
    StateMachine.checkSubmitApplication(bb, billboardId);
  } catch (err) {
    return res
      .status(err.code || 400)
      .json({ code: err.code || 400, message: err.message });
  }

  const {
    team_name,
    team_leader,
    contact_phone,
    organization,
    solution,
    past_cases,
  } = req.body;
  if (!team_name || !team_leader || !contact_phone || !solution) {
    return res.status(400).json({ code: 400, message: "缺少必填字段" });
  }

  const app = Application.create({
    billboard_id: billboardId,
    team_name,
    team_leader,
    contact_phone,
    organization,
    solution,
    past_cases,
  });

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.APPLY,
    operator: team_name,
    description: `提交揭榜申请：${team_name}（${organization || "—"}）`,
    extra: { application_id: app.id, team_name },
  });

  res.json({ code: 0, message: "申请已提交", data: app });
});

router.post("/:applicationId/award", (req, res) => {
  const { billboardId, applicationId } = req.params;
  const bb = Billboard.findById(billboardId);
  try {
    StateMachine.checkAward(bb, billboardId);
  } catch (err) {
    return res
      .status(err.code || 400)
      .json({ code: err.code || 400, message: err.message });
  }

  const app = Application.findById(applicationId);
  try {
    StateMachine.assertApplicationExists(app, applicationId, billboardId);
  } catch (err) {
    return res
      .status(err.code || 400)
      .json({ code: err.code || 400, message: err.message });
  }

  const others = Application.findByBillboard(billboardId).filter(
    (a) => a.id !== applicationId,
  );
  others.forEach((a) =>
    Application.updateStatus(a.id, Application.STATUS.REJECTED),
  );
  Application.updateStatus(applicationId, Application.STATUS.SELECTED);
  Billboard.updateStatus(billboardId, Billboard.STATUS.AWARDED, {
    selected_application_id: applicationId,
  });

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.AWARD,
    operator: bb.publisher,
    description: `已定标：揭榜团队 ${app.team_name}，综合评分 ${app.total_score || "—"} 分`,
    extra: {
      application_id: app.id,
      team_name: app.team_name,
      score: app.total_score,
    },
  });

  const updated = Billboard.findById(billboardId);
  res.json({ code: 0, message: "定标成功", data: updated });
});

module.exports = router;
