const express = require("express");
const router = express.Router({ mergeParams: true });
const Consortium = require("../../models/consortium");
const Subtask = require("../../models/subtask");
const Billboard = require("../../models/billboard");
const Application = require("../../models/application");
const Timeline = require("../../models/timeline");

router.get("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const consortiums = Consortium.findByBillboard(billboardId);
  const enriched = consortiums.map((c) => ({
    ...c,
    stats: Consortium.getConsortiumStats(c.id),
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

router.get("/:consortiumId", (req, res) => {
  const { consortiumId } = req.params;
  const detail = Subtask.getFullConsortiumDetail(consortiumId);
  if (!detail) {
    return res.status(404).json({ code: 404, message: "联合体不存在" });
  }

  res.json({
    code: 0,
    message: "ok",
    data: detail,
  });
});

router.post("/", (req, res) => {
  const { billboardId } = req.params;
  const bb = Billboard.findById(billboardId);
  if (!bb) return res.status(404).json({ code: 404, message: "榜单不存在" });

  const { application_id, name, agreement, members, subtasks } = req.body;

  if (!application_id || !name || !members || members.length === 0) {
    return res.status(400).json({
      code: 400,
      message: "缺少必填字段：application_id、name、members",
    });
  }

  const app = Application.findById(application_id);
  if (!app || app.billboard_id !== billboardId) {
    return res
      .status(400)
      .json({ code: 400, message: "揭榜申请不存在或不属于该榜单" });
  }

  const totalRatio = members.reduce(
    (sum, m) => sum + Number(m.reward_share_ratio || 0),
    0
  );
  if (Math.abs(totalRatio - 1) > 0.001) {
    return res.status(400).json({
      code: 400,
      message: `成员奖金分成比例之和必须等于100%，当前为 ${(totalRatio * 100).toFixed(1)}%`,
    });
  }

  const leaderCount = members.filter((m) => m.is_leader).length;
  if (leaderCount !== 1) {
    return res.status(400).json({
      code: 400,
      message: "必须且只能指定一个牵头方（is_leader=true）",
    });
  }

  const tx = require("../../config/database").transaction(() => {
    const leaderMember = members.find((m) => m.is_leader);

    const consortium = Consortium.create({
      billboard_id: billboardId,
      application_id,
      name,
      leader_team_id: "",
      agreement,
    });

    const createdMembers = members.map((m) =>
      Consortium.addMember(consortium.id, m)
    );

    const leader = createdMembers.find((m) => m.is_leader === 1);
    Consortium.update(consortium.id, { leader_team_id: leader.id });

    let createdSubtasks = [];
    if (subtasks && subtasks.length > 0) {
      createdSubtasks = subtasks.map((st) => {
        const member = createdMembers.find(
          (m) => m.team_name === st.member_team_name
        );
        if (!member) {
          throw new Error(
            `子任务「${st.name}」的负责团队「${st.member_team_name}」不在联合体成员中`
          );
        }

        const subtask = Subtask.createSubtask({
          consortium_id: consortium.id,
          member_id: member.id,
          name: st.name,
          description: st.description,
          reward_amount: st.reward_amount,
        });

        if (st.milestones && st.milestones.length > 0) {
          Subtask.bulkCreateMilestones(subtask.id, member.id, st.milestones);
        }

        return subtask;
      });
    }

    Timeline.create({
      billboard_id: billboardId,
      action_type: Timeline.ACTION_TYPES.CUSTOM,
      operator: leaderMember.team_leader,
      description: `成立联合体「${name}」，共 ${members.length} 个团队参与`,
      extra: {
        consortium_id: consortium.id,
        member_count: members.length,
        subtask_count: createdSubtasks.length,
      },
    });

    return { consortium, members: createdMembers, subtasks: createdSubtasks };
  });

  try {
    const result = tx();
    const detail = Subtask.getFullConsortiumDetail(result.consortium.id);
    res.json({
      code: 0,
      message: "联合体创建成功",
      data: detail,
    });
  } catch (e) {
    res.status(400).json({ code: 400, message: e.message });
  }
});

router.post("/:consortiumId/members", (req, res) => {
  const { consortiumId } = req.params;
  const consortium = Consortium.findById(consortiumId);
  if (!consortium) {
    return res.status(404).json({ code: 404, message: "联合体不存在" });
  }

  const {
    team_name,
    team_leader,
    contact_phone,
    organization,
    reward_share_ratio,
    is_leader,
  } = req.body;

  if (!team_name || !team_leader || !contact_phone) {
    return res.status(400).json({
      code: 400,
      message: "缺少必填字段：team_name、team_leader、contact_phone",
    });
  }

  if (is_leader) {
    const existingMembers = Consortium.findMembersByConsortium(consortiumId);
    const existingLeader = existingMembers.find(
      (m) => m.is_leader === 1 && m.status === Consortium.MEMBER_STATUS.ACTIVE
    );
    if (existingLeader) {
      return res
        .status(400)
        .json({ code: 400, message: "联合体已有牵头方，不能重复添加" });
    }
  }

  const member = Consortium.addMember(consortiumId, {
    team_name,
    team_leader,
    contact_phone,
    organization,
    reward_share_ratio: Number(reward_share_ratio) || 0,
    is_leader: is_leader ? 1 : 0,
  });

  if (is_leader) {
    Consortium.update(consortiumId, { leader_team_id: member.id });
  }

  Timeline.create({
    billboard_id: consortium.billboard_id,
    action_type: Timeline.ACTION_TYPES.CUSTOM,
    operator: team_leader,
    description: `联合体「${consortium.name}」新增成员：${team_name}`,
    extra: { consortium_id: consortiumId, member_id: member.id },
  });

  res.json({
    code: 0,
    message: "成员添加成功",
    data: member,
  });
});

router.put("/:consortiumId/members/:memberId", (req, res) => {
  const { consortiumId, memberId } = req.params;
  const consortium = Consortium.findById(consortiumId);
  if (!consortium) {
    return res.status(404).json({ code: 404, message: "联合体不存在" });
  }

  const member = Consortium.findMemberById(memberId);
  if (!member || member.consortium_id !== consortiumId) {
    return res.status(404).json({ code: 404, message: "成员不存在" });
  }

  const {
    team_name,
    team_leader,
    contact_phone,
    organization,
    reward_share_ratio,
  } = req.body;

  const updated = Consortium.updateMember(memberId, {
    team_name,
    team_leader,
    contact_phone,
    organization,
    reward_share_ratio,
  });

  res.json({
    code: 0,
    message: "成员信息更新成功",
    data: updated,
  });
});

router.post("/:consortiumId/subtasks", (req, res) => {
  const { consortiumId } = req.params;
  const consortium = Consortium.findById(consortiumId);
  if (!consortium) {
    return res.status(404).json({ code: 404, message: "联合体不存在" });
  }

  const { member_id, name, description, reward_amount, milestones } = req.body;

  if (!member_id || !name) {
    return res
      .status(400)
      .json({ code: 400, message: "缺少必填字段：member_id、name" });
  }

  const member = Consortium.findMemberById(member_id);
  if (!member || member.consortium_id !== consortiumId) {
    return res.status(400).json({ code: 400, message: "成员不存在" });
  }

  const subtask = Subtask.createSubtask({
    consortium_id: consortiumId,
    member_id,
    name,
    description,
    reward_amount: Number(reward_amount) || 0,
  });

  if (milestones && milestones.length > 0) {
    Subtask.bulkCreateMilestones(subtask.id, member_id, milestones);
  }

  const detail = Subtask.getFullConsortiumDetail(consortiumId);
  res.json({
    code: 0,
    message: "子任务创建成功",
    data: detail,
  });
});

router.post("/:consortiumId/subtasks/:subtaskId/milestones", (req, res) => {
  const { consortiumId, subtaskId } = req.params;
  const subtask = Subtask.findSubtaskById(subtaskId);
  if (!subtask || subtask.consortium_id !== consortiumId) {
    return res.status(404).json({ code: 404, message: "子任务不存在" });
  }

  const {
    milestone_name,
    description,
    planned_date,
    deliverable,
    reward_amount,
  } = req.body;

  if (!milestone_name) {
    return res
      .status(400)
      .json({ code: 400, message: "缺少必填字段：milestone_name" });
  }

  const existingMilestones = Subtask.findMilestonesBySubtask(subtaskId);
  const milestoneOrder = existingMilestones.length + 1;

  const milestone = Subtask.createMilestone({
    subtask_id: subtaskId,
    member_id: subtask.member_id,
    milestone_name,
    milestone_order: milestoneOrder,
    description,
    planned_date,
    deliverable,
    reward_amount: Number(reward_amount) || 0,
  });

  res.json({
    code: 0,
    message: "里程碑创建成功",
    data: milestone,
  });
});

router.put(
  "/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/deliver",
  (req, res) => {
    const { consortiumId, subtaskId, milestoneId } = req.params;
    const milestone = Subtask.findMilestoneById(milestoneId);
    if (!milestone || milestone.subtask_id !== subtaskId) {
      return res.status(404).json({ code: 404, message: "里程碑不存在" });
    }

    const { deliverable, actual_date } = req.body;

    if (!deliverable) {
      return res
        .status(400)
        .json({ code: 400, message: "缺少必填字段：deliverable" });
    }

    const updated = Subtask.deliverMilestone(
      milestoneId,
      deliverable,
      actual_date
    );

    const consortium = Consortium.findById(consortiumId);
    const member = Consortium.findMemberById(milestone.member_id);
    Timeline.create({
      billboard_id: consortium.billboard_id,
      action_type: Timeline.ACTION_TYPES.CUSTOM,
      operator: member ? member.team_leader : "unknown",
      description: `提交里程碑交付物：「${milestone.milestone_name}」`,
      extra: {
        consortium_id: consortiumId,
        subtask_id: subtaskId,
        milestone_id: milestoneId,
      },
    });

    res.json({
      code: 0,
      message: "交付物提交成功",
      data: updated,
    });
  }
);

router.put(
  "/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/accept",
  (req, res) => {
    const { consortiumId, subtaskId, milestoneId } = req.params;
    const milestone = Subtask.findMilestoneById(milestoneId);
    if (!milestone || milestone.subtask_id !== subtaskId) {
      return res.status(404).json({ code: 404, message: "里程碑不存在" });
    }

    const { pass, comment, operator } = req.body;

    if (pass === undefined) {
      return res.status(400).json({ code: 400, message: "缺少必填字段：pass" });
    }

    const updated = Subtask.acceptMilestone(milestoneId, pass, comment);

    const consortium = Consortium.findById(consortiumId);
    const member = Consortium.findMemberById(milestone.member_id);

    if (pass) {
      Timeline.create({
        billboard_id: consortium.billboard_id,
        action_type: Timeline.ACTION_TYPES.CUSTOM,
        operator: operator || "验收专家",
        description: `里程碑「${milestone.milestone_name}」验收通过，待拨款 ${(milestone.reward_amount / 10000).toFixed(2)} 万元`,
        extra: {
          consortium_id: consortiumId,
          subtask_id: subtaskId,
          milestone_id: milestoneId,
          amount: milestone.reward_amount,
          member: member ? member.team_name : "unknown",
        },
      });
    } else {
      Timeline.create({
        billboard_id: consortium.billboard_id,
        action_type: Timeline.ACTION_TYPES.CUSTOM,
        operator: operator || "验收专家",
        description: `里程碑「${milestone.milestone_name}」验收未通过：${comment || ""}`,
        extra: {
          consortium_id: consortiumId,
          subtask_id: subtaskId,
          milestone_id: milestoneId,
          comment,
        },
      });
    }

    res.json({
      code: 0,
      message: pass ? "验收通过" : "验收未通过",
      data: updated,
    });
  }
);

router.post(
  "/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/pay",
  (req, res) => {
    const { consortiumId, subtaskId, milestoneId } = req.params;
    const milestone = Subtask.findMilestoneById(milestoneId);
    if (!milestone || milestone.subtask_id !== subtaskId) {
      return res.status(404).json({ code: 404, message: "里程碑不存在" });
    }

    if (milestone.status !== Subtask.MILESTONE_STATUS.COMPLETED) {
      return res
        .status(400)
        .json({ code: 400, message: "仅验收通过的里程碑可申请拨款" });
    }

    const consortium = Consortium.findById(consortiumId);
    const existingPayment = require("../../config/database")
      .prepare(
        "SELECT COUNT(*) AS cnt FROM milestone_payments WHERE milestone_id = ?"
      )
      .get(milestoneId);
    if (existingPayment.cnt > 0) {
      return res
        .status(400)
        .json({ code: 400, message: "该里程碑已拨款，不可重复拨款" });
    }

    const { amount, operator, remark } = req.body;
    const payAmount = Number(amount) || Number(milestone.reward_amount) || 0;

    if (payAmount <= 0) {
      return res.status(400).json({ code: 400, message: "拨款金额必须大于0" });
    }

    const payment = Subtask.createPayment({
      milestone_id: milestoneId,
      subtask_id: subtaskId,
      member_id: milestone.member_id,
      consortium_id: consortiumId,
      billboard_id: consortium.billboard_id,
      amount: payAmount,
      operator: operator || "系统",
      remark,
    });

    const member = Consortium.findMemberById(milestone.member_id);
    Timeline.create({
      billboard_id: consortium.billboard_id,
      action_type: Timeline.ACTION_TYPES.CUSTOM,
      operator: operator || "系统",
      description: `拨付奖金 ${(payAmount / 10000).toFixed(2)} 万元给「${member ? member.team_name : "unknown"}」`,
      extra: {
        consortium_id: consortiumId,
        subtask_id: subtaskId,
        milestone_id: milestoneId,
        payment_id: payment.id,
        amount: payAmount,
        member: member ? member.team_name : "unknown",
      },
    });

    res.json({
      code: 0,
      message: "拨款成功",
      data: payment,
    });
  }
);

router.post("/:consortiumId/replacements", (req, res) => {
  const { consortiumId } = req.params;
  const consortium = Consortium.findById(consortiumId);
  if (!consortium) {
    return res.status(404).json({ code: 404, message: "联合体不存在" });
  }

  const { old_member_id, new_member, subtask_id, reason, operator } = req.body;

  if (!old_member_id || !new_member) {
    return res
      .status(400)
      .json({ code: 400, message: "缺少必填字段：old_member_id、new_member" });
  }

  const oldMember = Consortium.findMemberById(old_member_id);
  if (!oldMember || oldMember.consortium_id !== consortiumId) {
    return res.status(400).json({ code: 400, message: "被替换成员不存在" });
  }

  if (oldMember.is_leader === 1) {
    return res
      .status(400)
      .json({ code: 400, message: "牵头方不可被替换，如需更换请先变更牵头方" });
  }

  const tx = require("../../config/database").transaction(() => {
    const newMember = Consortium.addMember(consortiumId, {
      team_name: new_member.team_name,
      team_leader: new_member.team_leader,
      contact_phone: new_member.contact_phone,
      organization: new_member.organization || "",
      reward_share_ratio: oldMember.reward_share_ratio,
      is_leader: 0,
    });

    const replacement = Consortium.createReplacement({
      consortium_id: consortiumId,
      old_member_id,
      new_member_id: newMember.id,
      subtask_id,
      reason,
      operator: operator || new_member.team_leader,
    });

    return { replacement, newMember };
  });

  const result = tx();

  Timeline.create({
    billboard_id: consortium.billboard_id,
    action_type: Timeline.ACTION_TYPES.CUSTOM,
    operator: operator || "系统",
    description: `申请替换成员：「${oldMember.team_name}」→「${new_member.team_name}」，原因：${reason || "未说明"}`,
    extra: {
      consortium_id: consortiumId,
      replacement_id: result.replacement.id,
      old_member_id,
      new_member_id: result.newMember.id,
      subtask_id,
    },
  });

  res.json({
    code: 0,
    message: "替换申请已提交，待审批",
    data: result.replacement,
  });
});

router.put("/:consortiumId/replacements/:replacementId/approve", (req, res) => {
  const { consortiumId, replacementId } = req.params;
  const replacement = Consortium.findReplacementById(replacementId);
  if (!replacement || replacement.consortium_id !== consortiumId) {
    return res.status(404).json({ code: 404, message: "替换申请不存在" });
  }

  if (replacement.status !== Consortium.REPLACEMENT_STATUS.PENDING) {
    return res
      .status(400)
      .json({ code: 400, message: "该替换申请已处理，不可重复审批" });
  }

  const { operator } = req.body;

  const tx = require("../../config/database").transaction(() => {
    Consortium.updateReplacementStatus(
      replacementId,
      Consortium.REPLACEMENT_STATUS.APPROVED
    );

    Consortium.updateMember(replacement.old_member_id, {
      status: Consortium.MEMBER_STATUS.REPLACED,
    });

    if (replacement.subtask_id) {
      Subtask.updateSubtaskMember(
        replacement.subtask_id,
        replacement.new_member_id
      );
    }

    return true;
  });

  tx();

  const oldMember = Consortium.findMemberById(replacement.old_member_id);
  const newMember = Consortium.findMemberById(replacement.new_member_id);
  const consortium = Consortium.findById(consortiumId);

  Timeline.create({
    billboard_id: consortium.billboard_id,
    action_type: Timeline.ACTION_TYPES.CUSTOM,
    operator: operator || "管理员",
    description: `成员替换已批准：「${oldMember ? oldMember.team_name : "unknown"}」→「${newMember ? newMember.team_name : "unknown"}」`,
    extra: {
      consortium_id: consortiumId,
      replacement_id: replacementId,
    },
  });

  const detail = Subtask.getFullConsortiumDetail(consortiumId);
  res.json({
    code: 0,
    message: "替换已批准",
    data: detail,
  });
});

router.put("/:consortiumId/replacements/:replacementId/reject", (req, res) => {
  const { consortiumId, replacementId } = req.params;
  const replacement = Consortium.findReplacementById(replacementId);
  if (!replacement || replacement.consortium_id !== consortiumId) {
    return res.status(404).json({ code: 404, message: "替换申请不存在" });
  }

  if (replacement.status !== Consortium.REPLACEMENT_STATUS.PENDING) {
    return res
      .status(400)
      .json({ code: 400, message: "该替换申请已处理，不可重复审批" });
  }

  const { operator, reason } = req.body;

  Consortium.updateReplacementStatus(
    replacementId,
    Consortium.REPLACEMENT_STATUS.REJECTED
  );

  Consortium.updateMember(replacement.new_member_id, {
    status: Consortium.MEMBER_STATUS.WITHDRAWN,
  });

  const consortium = Consortium.findById(consortiumId);
  Timeline.create({
    billboard_id: consortium.billboard_id,
    action_type: Timeline.ACTION_TYPES.CUSTOM,
    operator: operator || "管理员",
    description: `成员替换申请被驳回：${reason || "未说明原因"}`,
    extra: {
      consortium_id: consortiumId,
      replacement_id: replacementId,
    },
  });

  res.json({
    code: 0,
    message: "替换已驳回",
    data: Consortium.findReplacementById(replacementId),
  });
});

router.get("/:consortiumId/members/:memberId/payments", (req, res) => {
  const { consortiumId, memberId } = req.params;
  const member = Consortium.findMemberById(memberId);
  if (!member || member.consortium_id !== consortiumId) {
    return res.status(404).json({ code: 404, message: "成员不存在" });
  }

  const payments = Subtask.findPaymentsByMember(memberId);
  const summary = Consortium.getMemberPaymentSummary(memberId);

  res.json({
    code: 0,
    message: "ok",
    data: {
      member,
      summary: {
        payment_count: summary.payment_count || 0,
        total_received: Number(summary.total_received || 0),
        total_received_wan: Number(
          ((summary.total_received || 0) / 10000).toFixed(2)
        ),
      },
      payments,
    },
  });
});

module.exports = router;
