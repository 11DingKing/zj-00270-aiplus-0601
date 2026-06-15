const express = require("express");
const router = express.Router();
const Billboard = require("../models/billboard");
const Application = require("../models/application");
const Review = require("../models/review");
const Stage = require("../models/projectStage");
const Timeline = require("../models/timeline");
const Consortium = require("../models/consortium");
const Subtask = require("../models/subtask");
const dayjs = require("dayjs");

const STATUS_TEXT = {
  COLLECTING: "征集中",
  AWARDED: "已定标",
  IN_PROGRESS: "攻关中",
  FINISHED: "已结榜",
};

const formatBillboard = (b) => ({
  ...b,
  status_text: STATUS_TEXT[b.status] || b.status,
  reward_amount_wan: Number((b.reward_amount / 10000).toFixed(2)),
  paid_amount_wan: Number((b.paid_amount / 10000).toFixed(2)),
});

router.get("/", (req, res) => {
  const { status, industry, keyword } = req.query;
  const filters = {};
  if (status) filters.status = status;
  if (industry) filters.industry = industry;
  if (keyword) filters.keyword = keyword;

  const list = Billboard.all(filters).map(formatBillboard);
  res.json({
    code: 0,
    message: "ok",
    data: {
      total: list.length,
      list,
    },
  });
});

router.get("/stats/summary", (req, res) => {
  const raw = Billboard.getSummaryStats();
  const industryStats = Billboard.getIndustryStats();
  res.json({
    code: 0,
    message: "ok",
    data: {
      overview: {
        total_billboards: raw.total_billboards || 0,
        collecting_count: raw.collecting_count || 0,
        awarded_count: raw.awarded_count || 0,
        in_progress_count: raw.in_progress_count || 0,
        finished_count: raw.finished_count || 0,
        success_count: raw.success_count || 0,
        failed_count: raw.failed_count || 0,
        total_paid_amount: Number(raw.total_paid_amount || 0),
        total_paid_amount_wan: Number(
          ((raw.total_paid_amount || 0) / 10000).toFixed(2),
        ),
        total_reward_amount: Number(raw.total_reward_amount || 0),
        total_reward_amount_wan: Number(
          ((raw.total_reward_amount || 0) / 10000).toFixed(2),
        ),
        overall_success_rate:
          raw.total_awarded > 0
            ? Number(
                (((raw.success_count || 0) / raw.total_awarded) * 100).toFixed(
                  2,
                ),
              )
            : 0,
      },
      by_industry: industryStats.map((s) => ({
        ...s,
        total_paid_wan: Number((s.total_paid / 10000).toFixed(2)),
        total_reward_wan: Number((s.total_reward / 10000).toFixed(2)),
      })),
    },
  });
});

router.get("/:id", (req, res) => {
  const { id } = req.params;
  const bb = Billboard.findById(id);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const applications = Application.findByBillboard(id).map((a) => ({
    ...a,
    reviews: Review.findByApplication(a.id),
  }));

  const selectedApplication = bb.selected_application_id
    ? applications.find((a) => a.id === bb.selected_application_id) || null
    : null;

  const stages = Stage.findByBillboard(id);
  const timelines = Timeline.findByBillboard(id).map((t) => ({
    ...t,
    extra: t.extra ? safeParseJSON(t.extra) : null,
  }));

  let stageProgress = { current: null, completed: 0, total: stages.length };
  if (stages.length > 0) {
    stageProgress.completed = stages.filter(
      (s) => s.status === Stage.STAGE_STATUS.COMPLETED,
    ).length;
    stageProgress.current =
      stages.find(
        (s) =>
          s.status === Stage.STAGE_STATUS.IN_PROGRESS ||
          (s.status === Stage.STAGE_STATUS.PENDING &&
            stageProgress.completed === stages.indexOf(s)),
      ) || null;
  }

  const consortiums = Consortium.findByBillboard(id).map((c) => {
    const detail = Subtask.getFullConsortiumDetail(c.id);
    return detail;
  });

  res.json({
    code: 0,
    message: "ok",
    data: {
      ...formatBillboard(bb),
      applications,
      application_count: applications.length,
      selected_application: selectedApplication,
      stages,
      stage_progress: stageProgress,
      timelines,
      consortiums,
      consortium_count: consortiums.length,
      full_lifecycle: buildLifecycle(
        bb,
        applications,
        stages,
        timelines,
        selectedApplication,
      ),
    },
  });
});

router.post("/", (req, res) => {
  const {
    title,
    industry,
    publisher,
    publisher_type,
    contact_person,
    contact_phone,
    business_pain,
    expected_result,
    reward_amount,
    deadline,
  } = req.body;

  if (
    !title ||
    !industry ||
    !publisher ||
    !business_pain ||
    !expected_result ||
    !deadline
  ) {
    return res.status(400).json({ code: 400, message: "缺少必填字段" });
  }

  const bb = Billboard.create({
    title,
    industry,
    publisher,
    publisher_type,
    contact_person,
    contact_phone,
    business_pain,
    expected_result,
    reward_amount: Number(reward_amount) || 0,
    deadline,
  });

  Timeline.create({
    billboard_id: bb.id,
    action_type: Timeline.ACTION_TYPES.PUBLISH,
    operator: publisher,
    description: `发布需求榜单：《${title}》，揭榜奖金 ${((Number(reward_amount) || 0) / 10000).toFixed(0)} 万元`,
    extra: { status: Billboard.STATUS.COLLECTING },
  });

  res.json({ code: 0, message: "发布成功", data: formatBillboard(bb) });
});

router.post("/:id/reopen", (req, res) => {
  const { id } = req.params;
  const bb = Billboard.findById(id);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });
  if (bb.status !== Billboard.STATUS.FINISHED || bb.final_result !== "FAILED") {
    return res
      .status(400)
      .json({ code: 400, message: "仅揭榜失败的已结榜榜单可重发" });
  }

  const { deadline, remark } = req.body;
  Billboard.updateStatus(id, Billboard.STATUS.COLLECTING, {
    selected_application_id: null,
    final_result: null,
    reward_paid: 0,
    paid_amount: 0,
    deadline: deadline || bb.deadline,
    remark: remark || bb.remark,
  });

  Stage.deleteByBillboard(id);

  Timeline.create({
    billboard_id: id,
    action_type: Timeline.ACTION_TYPES.REOPEN,
    operator: bb.publisher,
    description: `解榜重发：重新进入征集阶段`,
    extra: { deadline: deadline || bb.deadline },
  });

  const newBb = Billboard.findById(id);
  res.json({ code: 0, message: "重发成功", data: formatBillboard(newBb) });
});

function safeParseJSON(str) {
  try {
    return JSON.parse(str);
  } catch (e) {
    return null;
  }
}

function buildLifecycle(bb, apps, stages, timelines, winner) {
  const events = [];
  events.push({
    phase: "发布榜单",
    time: bb.created_at,
    content: `${bb.publisher} 发布《${bb.title}》`,
    details: `揭榜奖金 ${(bb.reward_amount / 10000).toFixed(0)} 万元，截止日期 ${bb.deadline}`,
  });

  apps.forEach((a) => {
    events.push({
      phase: "揭榜应征",
      time: a.submitted_at,
      content: `${a.team_name} 提交揭榜申请`,
      details: `负责人：${a.team_leader}，所属单位：${a.organization || "—"}`,
    });
  });

  const reviewEvents = [];
  apps.forEach((a) => {
    Review.findByApplication(a.id).forEach((r) => {
      reviewEvents.push({ time: r.reviewed_at, a, r });
    });
  });
  reviewEvents.sort((x, y) => x.time.localeCompare(y.time));
  reviewEvents.forEach(({ a, r }) => {
    events.push({
      phase: "专家评审",
      time: r.reviewed_at,
      content: `${r.expert_name}（${r.expert_org || "—"}）对「${a.team_name}」打分`,
      details: `得分：${r.score} 分 — ${r.comment || ""}`,
    });
  });

  if (winner) {
    events.push({
      phase: "择优定标",
      time: bb.updated_at,
      content: `确定揭榜方：${winner.team_name}`,
      details: `综合得分 ${winner.total_score} 分，${winner.organization || ""}`,
    });
  }

  stages.forEach((s) => {
    if (s.status === Stage.STAGE_STATUS.COMPLETED) {
      events.push({
        phase: "阶段验收",
        time: s.accepted_at || s.actual_date,
        content: `【${s.stage_name}】验收通过`,
        details: s.acceptance_comment || "阶段交付物合格",
      });
    } else if (s.status === Stage.STAGE_STATUS.IN_PROGRESS) {
      events.push({
        phase: "攻关进行中",
        time: s.actual_date,
        content: `【${s.stage_name}】进行中`,
        details: s.description || "",
      });
    }
  });

  if (bb.status === Billboard.STATUS.FINISHED) {
    events.push({
      phase: bb.final_result === "SUCCESS" ? "揭榜成功" : "揭榜失败",
      time: bb.updated_at,
      content:
        bb.final_result === "SUCCESS"
          ? `项目结榜，兑付奖金 ${(bb.paid_amount / 10000).toFixed(0)} 万元`
          : `项目未达指标，揭榜失败`,
      details: bb.remark || "",
    });
  }

  return events.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}

module.exports = router;
