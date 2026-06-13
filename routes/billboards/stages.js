const express = require("express");
const router = express.Router({ mergeParams: true });
const Billboard = require("../../../models/billboard");
const Application = require("../../../models/application");
const Stage = require("../../../models/projectStage");
const Timeline = require("../../../models/timeline");
const dayjs = require("dayjs");

router.get("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  const stages = Stage.findByBillboard(billboardId);
  res.json({
    code: 0,
    message: "ok",
    data: {
      total: stages.length,
      completed: stages.filter((s) => s.status === Stage.STAGE_STATUS.COMPLETED)
        .length,
      list: stages,
    },
  });
});

router.post("/init", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  if (
    bb.status !== Billboard.STATUS.AWARDED &&
    bb.status !== Billboard.STATUS.IN_PROGRESS
  ) {
    return res
      .status(400)
      .json({ code: 400, message: "只有已定标或攻关中的榜单可以初始化阶段" });
  }

  const { stages } = req.body;
  if (!Array.isArray(stages) || stages.length === 0) {
    return res.status(400).json({ code: 400, message: "阶段不能为空" });
  }

  const existing = Stage.findByBillboard(billboardId);
  if (existing.length > 0) Stage.deleteByBillboard(billboardId);

  const created = Stage.bulkCreate(billboardId, stages);
  if (bb.status === Billboard.STATUS.AWARDED) {
    Billboard.updateStatus(billboardId, Billboard.STATUS.IN_PROGRESS);
  }

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.STAGE_START,
    operator: bb.publisher,
    description: `项目进入攻关阶段，共 ${created.length} 个里程碑`,
    extra: { stage_count: created.length },
  });

  res.json({ code: 0, message: "阶段初始化完成", data: created });
});

router.put("/:stageId/deliver", (req, res) => {
  const { billboardId, stageId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  const s = Stage.findById(stageId);
  if (!s || s.billboard_id !== billboardId) {
    return res.status(404).json({ code: 404, message: "阶段不存在" });
  }

  const { actual_date, deliverable } = req.body;
  Stage.update(stageId, {
    status: Stage.STAGE_STATUS.IN_PROGRESS,
    actual_date: actual_date || dayjs().format("YYYY-MM-DD"),
    deliverable: deliverable || s.deliverable,
  });

  const updated = Stage.findById(stageId);
  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.STAGE_DELIVER,
    operator: bb.publisher,
    description: `【${s.stage_name}】提交阶段交付物`,
    extra: { stage_id: stageId, deliverable: deliverable || "" },
  });

  res.json({ code: 0, message: "交付物已提交", data: updated });
});

router.put("/:stageId/accept", (req, res) => {
  const { billboardId, stageId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  const s = Stage.findById(stageId);
  if (!s || s.billboard_id !== billboardId) {
    return res.status(404).json({ code: 404, message: "阶段不存在" });
  }

  const { pass, comment } = req.body;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");

  if (pass) {
    Stage.update(stageId, {
      status: Stage.STAGE_STATUS.COMPLETED,
      acceptance_result: "PASS",
      acceptance_comment: comment || "验收通过",
      accepted_at: now,
    });

    Timeline.create({
      billboard_id: billboardId,
      action_type: Timeline.ACTION_TYPES.STAGE_ACCEPT,
      operator: bb.publisher,
      description: `阶段验收通过：【${s.stage_name}】`,
      extra: { stage_id: stageId, comment: comment || "" },
    });

    const allStages = Stage.findByBillboard(billboardId);
    const allDone = allStages.every(
      (x) => x.status === Stage.STAGE_STATUS.COMPLETED,
    );
    if (allDone) {
      Billboard.updateStatus(billboardId, Billboard.STATUS.FINISHED, {
        final_result: "SUCCESS",
      });
      Timeline.create({
        billboard_id: billboardId,
        action_type: Timeline.ACTION_TYPES.FINISH_SUCCESS,
        operator: bb.publisher,
        description: `揭榜成功！所有阶段验收通过，准备兑付奖金`,
        extra: { total_reward: bb.reward_amount },
      });
    }

    res.json({ code: 0, message: "验收通过", data: Stage.findById(stageId) });
  } else {
    Stage.update(stageId, {
      status: Stage.STAGE_STATUS.FAILED,
      acceptance_result: "RECTIFY",
      acceptance_comment: comment || "需要整改",
    });

    Timeline.create({
      billboard_id: billboardId,
      action_type: Timeline.ACTION_TYPES.STAGE_REJECT,
      operator: bb.publisher,
      description: `【${s.stage_name}】验收未通过，需限期整改`,
      extra: { stage_id: stageId, comment: comment || "" },
    });

    res.json({ code: 0, message: "需整改", data: Stage.findById(stageId) });
  }
});

router.put("/:stageId/rectify", (req, res) => {
  const { billboardId, stageId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  const s = Stage.findById(stageId);
  if (!s || s.billboard_id !== billboardId) {
    return res.status(404).json({ code: 404, message: "阶段不存在" });
  }

  const { deliverable } = req.body;
  Stage.update(stageId, {
    status: Stage.STAGE_STATUS.IN_PROGRESS,
    deliverable: deliverable || s.deliverable,
  });

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.RECTIFY,
    operator: bb.publisher,
    description: `【${s.stage_name}】限期整改，重新提交交付物`,
    extra: { stage_id: stageId },
  });

  res.json({
    code: 0,
    message: "已重新进入整改",
    data: Stage.findById(stageId),
  });
});

router.post("/finish-fail", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  if (bb.status !== Billboard.STATUS.IN_PROGRESS) {
    return res
      .status(400)
      .json({ code: 400, message: "只有攻关中项目可判定失败" });
  }
  const { remark } = req.body;
  Billboard.updateStatus(billboardId, Billboard.STATUS.FINISHED, {
    final_result: "FAILED",
    remark: remark || "未达约定指标，揭榜失败",
  });

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.FINISH_FAIL,
    operator: bb.publisher,
    description: `揭榜失败：未达约定指标，可申请解榜重发`,
    extra: { remark: remark || "" },
  });

  res.json({
    code: 0,
    message: "已判定揭榜失败",
    data: Billboard.findById(billboardId),
  });
});

router.post("/pay-reward", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  if (
    bb.status !== Billboard.STATUS.FINISHED ||
    bb.final_result !== "SUCCESS"
  ) {
    return res
      .status(400)
      .json({ code: 400, message: "只有揭榜成功的项目可兑付奖金" });
  }
  const { amount } = req.body;
  const paidAmount = Number(amount) || bb.reward_amount;
  Billboard.updateStatus(billboardId, bb.status, {
    reward_paid: 1,
    paid_amount: paidAmount,
  });

  Timeline.create({
    billboard_id: billboardId,
    action_type: Timeline.ACTION_TYPES.PAY_REWARD,
    operator: bb.publisher,
    description: `兑付揭榜奖金 ${(paidAmount / 10000).toFixed(2)} 万元`,
    extra: { paid_amount: paidAmount },
  });

  res.json({
    code: 0,
    message: "奖金已兑付",
    data: Billboard.findById(billboardId),
  });
});

module.exports = router;
