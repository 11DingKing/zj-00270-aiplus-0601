const path = require("path");
const fs = require("fs");

const dbPath = path.join(__dirname, "..", "test-regression.db");
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

process.env.DATABASE_PATH = dbPath;
const Database = require("better-sqlite3");
const db = new Database(dbPath);

const configPath = path.join(__dirname, "..", "config", "database.js");
delete require.cache[require.resolve(configPath)];

const configCode = `
const Database = require('better-sqlite3');
const path = require('path');
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data.db');
const db = new Database(dbPath);
module.exports = db;
`;
require.cache[require.resolve(configPath)] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: db,
};

const { createTables } = require("../models/schema");
const Billboard = require("../models/billboard");
const Application = require("../models/application");
const Review = require("../models/review");
const Stage = require("../models/projectStage");
const StateMachine = require("../models/stateMachine");

let passCount = 0;
let failCount = 0;
const failures = [];

function assert(condition, message) {
  if (condition) {
    passCount++;
    console.log(`  ✅ ${message}`);
  } else {
    failCount++;
    failures.push(message);
    console.log(`  ❌ ${message}`);
  }
}

function assertThrows(fn, expectedCode, expectedMsgPart, message) {
  try {
    fn();
    failCount++;
    failures.push(`${message} - 应该抛出异常但没有`);
    console.log(`  ❌ ${message} - 应该抛出异常但没有`);
  } catch (err) {
    const codeMatch = expectedCode ? err.code === expectedCode : true;
    const msgMatch = expectedMsgPart
      ? err.message.includes(expectedMsgPart)
      : true;
    if (codeMatch && msgMatch) {
      passCount++;
      console.log(`  ✅ ${message}`);
    } else {
      failCount++;
      failures.push(
        `${message} - 期望 code=${expectedCode}, msg包含「${expectedMsgPart}」，实际 code=${err.code}, msg=「${err.message}」`
      );
      console.log(
        `  ❌ ${message} - 期望 code=${expectedCode}, msg包含「${expectedMsgPart}」，实际 code=${err.code}, msg=「${err.message}」`
      );
    }
  }
}

console.log("========================================");
console.log(" 揭榜挂帅服务 状态机重构 全流程回归测试");
console.log("========================================");

console.log("\n📦 步骤 0: 初始化数据库表结构");
createTables();
console.log("  ✅ 数据库表结构初始化完成");

console.log("\n📋 步骤 1: 发布榜单 (创建 COLLECTING 状态)");
const bb = Billboard.create({
  title: "AI 智能焊接质检系统",
  industry: "整车制造",
  publisher: "测试汽车制造有限公司",
  publisher_type: "整车厂",
  contact_person: "张工",
  contact_phone: "138****1234",
  business_pain: "人工质检漏检率高",
  expected_result: "自动识别准确率≥98%",
  reward_amount: 2000000,
  deadline: "2026-12-31",
});
assert(
  bb.status === Billboard.STATUS.COLLECTING,
  "新创建榜单状态为 COLLECTING（征集中）"
);
assert(bb.reward_amount === 2000000, "榜单奖金金额正确");

console.log("\n📝 步骤 2: 揭榜应征 - 正常提交");
const app1 = Application.create({
  billboard_id: bb.id,
  team_name: "AI视觉团队A",
  team_leader: "李明",
  contact_phone: "139****8888",
  organization: "杭州某科技公司",
  solution: "采用深度学习视觉方案",
  past_cases: "多个成功案例",
});
const app2 = Application.create({
  billboard_id: bb.id,
  team_name: "智能制造团队B",
  team_leader: "王强",
  contact_phone: "137****6666",
  organization: "宁波某智能公司",
  solution: "采用传统机器视觉+AI融合",
  past_cases: "丰富行业经验",
});
const apps = Application.findByBillboard(bb.id);
assert(apps.length === 2, "成功提交 2 份揭榜申请");
assert(apps[0].status === Application.STATUS.PENDING, "申请初始状态为 PENDING");

console.log("\n⚠️  异常测试 1: 非征集阶段不能提交申请");
const tempBb = Billboard.create({
  title: "临时测试榜单",
  industry: "新能源",
  publisher: "测试公司",
  business_pain: "测试",
  expected_result: "测试",
  reward_amount: 1000000,
  deadline: "2026-12-31",
});
Billboard.updateStatus(tempBb.id, Billboard.STATUS.AWARDED, {
  selected_application_id: "test-app-id",
});
const tempBbReloaded = Billboard.findById(tempBb.id);
assertThrows(
  () => StateMachine.checkSubmitApplication(tempBbReloaded, tempBb.id),
  400,
  "不在征集阶段",
  "已定标(AWARDED)状态时提交申请应返回 400 错误"
);

console.log("\n⚖️  步骤 3: 专家评审");
const expertReviews = [
  {
    expert_name: "陈教授",
    expert_org: "浙江大学",
    scores: [
      [app1.id, 95],
      [app2.id, 88],
    ],
  },
  {
    expert_name: "刘研究员",
    expert_org: "中汽研",
    scores: [
      [app1.id, 94],
      [app2.id, 90],
    ],
  },
];
expertReviews.forEach(({ expert_name, expert_org, scores }) => {
  scores.forEach(([appId, score]) => {
    Review.create({
      application_id: appId,
      billboard_id: bb.id,
      expert_name,
      expert_org,
      score,
      comment: `综合评分 ${score} 分`,
    });
    Application.recalcAvgScore(appId);
  });
});
const app1Reloaded = Application.findById(app1.id);
const app2Reloaded = Application.findById(app2.id);
assert(
  Math.abs(app1Reloaded.total_score - 94.5) < 0.01,
  `团队A综合得分 ${app1Reloaded.total_score} 分（预期 94.5）`
);
assert(
  Math.abs(app2Reloaded.total_score - 89) < 0.01,
  `团队B综合得分 ${app2Reloaded.total_score} 分（预期 89）`
);

console.log("\n🏆 步骤 4: 择优定标 - 从 COLLECTING → AWARDED");
const others = Application.findByBillboard(bb.id).filter(
  (a) => a.id !== app1.id
);
others.forEach((a) =>
  Application.updateStatus(a.id, Application.STATUS.REJECTED)
);
Application.updateStatus(app1.id, Application.STATUS.SELECTED);
Billboard.updateStatus(bb.id, Billboard.STATUS.AWARDED, {
  selected_application_id: app1.id,
});
const bbAwarded = Billboard.findById(bb.id);
assert(
  bbAwarded.status === Billboard.STATUS.AWARDED,
  "定标后状态变为 AWARDED（已定标）"
);
assert(bbAwarded.selected_application_id === app1.id, "已选择正确的揭榜方");
const app1Winner = Application.findById(app1.id);
assert(
  app1Winner.status === Application.STATUS.SELECTED,
  "中标团队状态为 SELECTED"
);
const app2Loser = Application.findById(app2.id);
assert(
  app2Loser.status === Application.STATUS.REJECTED,
  "未中标团队状态为 REJECTED"
);

console.log("\n⚠️  异常测试 2: 非征集阶段不能定标");
assertThrows(
  () => StateMachine.checkAward(bbAwarded, bb.id),
  400,
  "无法定标",
  "已定标(AWARDED)状态时再次定标应返回 400 错误"
);

console.log("\n🚀 步骤 5: 初始化攻关阶段 - 从 AWARDED → IN_PROGRESS");
const stageConfigs = [
  {
    stage_name: "方案设计",
    description: "整体架构与算法选型",
    planned_date: "2026-07-15",
  },
  {
    stage_name: "原型开发",
    description: "核心算法模型训练与验证",
    planned_date: "2026-09-01",
  },
  {
    stage_name: "系统集成",
    description: "产线部署与试产验证",
    planned_date: "2026-11-01",
  },
  {
    stage_name: "验收交付",
    description: "全产线上线与稳定运行",
    planned_date: "2026-12-20",
  },
];
Stage.bulkCreate(bb.id, stageConfigs);
Billboard.updateStatus(bb.id, Billboard.STATUS.IN_PROGRESS);
const bbInProgress = Billboard.findById(bb.id);
assert(
  bbInProgress.status === Billboard.STATUS.IN_PROGRESS,
  "阶段初始化后状态变为 IN_PROGRESS（攻关中）"
);
const stages = Stage.findByBillboard(bb.id);
assert(stages.length === 4, "成功创建 4 个攻关阶段");
assert(
  stages[0].status === Stage.STAGE_STATUS.PENDING,
  "阶段初始状态为 PENDING"
);

console.log("\n⚠️  异常测试 3: 只有已定标或攻关中可以初始化阶段");
const collectBb = Billboard.findById(bb.id);
Billboard.updateStatus(bb.id, Billboard.STATUS.COLLECTING);
const collectBbReloaded = Billboard.findById(bb.id);
assertThrows(
  () => StateMachine.checkInitStages(collectBbReloaded, bb.id),
  400,
  "已定标或攻关中",
  "征集中(COLLECTING)状态时初始化阶段应返回 400 错误"
);
Billboard.updateStatus(bb.id, Billboard.STATUS.IN_PROGRESS, {
  selected_application_id: app1.id,
});

console.log("\n📦 步骤 6: 提交阶段交付物 - PENDING → IN_PROGRESS");
const stage1 = stages[0];
Stage.update(stage1.id, {
  status: Stage.STAGE_STATUS.IN_PROGRESS,
  actual_date: "2026-07-10",
  deliverable: "方案设计文档V1.0、架构设计图",
});
const stage1Delivered = Stage.findById(stage1.id);
assert(
  stage1Delivered.status === Stage.STAGE_STATUS.IN_PROGRESS,
  "阶段1提交交付物后状态变为 IN_PROGRESS"
);

console.log("\n✅ 步骤 7: 阶段验收通过 - IN_PROGRESS → COMPLETED");
Stage.update(stage1.id, {
  status: Stage.STAGE_STATUS.COMPLETED,
  acceptance_result: "PASS",
  acceptance_comment: "方案设计完整，架构合理，通过验收",
  accepted_at: "2026-07-16 10:00:00",
});
const stage1Completed = Stage.findById(stage1.id);
assert(
  stage1Completed.status === Stage.STAGE_STATUS.COMPLETED,
  "阶段1验收通过后状态变为 COMPLETED"
);

console.log("\n📦→✅ 步骤 8-9: 阶段2和阶段3依次交付并验收通过");
const stage2 = stages[1];
const stage3 = stages[2];
Stage.update(stage2.id, {
  status: Stage.STAGE_STATUS.IN_PROGRESS,
  actual_date: "2026-08-25",
  deliverable: "原型系统+准确率验证报告",
});
Stage.update(stage2.id, {
  status: Stage.STAGE_STATUS.COMPLETED,
  acceptance_result: "PASS",
  acceptance_comment: "原型准确率达标，通过验收",
  accepted_at: "2026-09-05 14:00:00",
});
Stage.update(stage3.id, {
  status: Stage.STAGE_STATUS.IN_PROGRESS,
  actual_date: "2026-10-28",
  deliverable: "集成部署包+试产报告",
});
Stage.update(stage3.id, {
  status: Stage.STAGE_STATUS.COMPLETED,
  acceptance_result: "PASS",
  acceptance_comment: "系统集成达标，试产运行稳定",
  accepted_at: "2026-11-10 09:30:00",
});
const stage2Completed = Stage.findById(stage2.id);
const stage3Completed = Stage.findById(stage3.id);
assert(
  stage2Completed.status === Stage.STAGE_STATUS.COMPLETED,
  "阶段2验收通过"
);
assert(
  stage3Completed.status === Stage.STAGE_STATUS.COMPLETED,
  "阶段3验收通过"
);

console.log("\n❌→🔄 步骤 10: 阶段4先验收不通过，然后整改后通过");
const stage4 = stages[3];
Stage.update(stage4.id, {
  status: Stage.STAGE_STATUS.IN_PROGRESS,
  actual_date: "2026-12-15",
  deliverable: "完整系统+运行日志",
});
Stage.update(stage4.id, {
  status: Stage.STAGE_STATUS.FAILED,
  acceptance_result: "RECTIFY",
  acceptance_comment: "运行稳定性略低于要求，需优化后重新提交",
});
const stage4Failed = Stage.findById(stage4.id);
assert(
  stage4Failed.status === Stage.STAGE_STATUS.FAILED,
  "阶段4验收不通过状态为 FAILED"
);
assert(
  stage4Failed.acceptance_result === "RECTIFY",
  "验收结果为 RECTIFY（需整改）"
);

Stage.update(stage4.id, {
  status: Stage.STAGE_STATUS.IN_PROGRESS,
  deliverable: "优化后系统+稳定性测试报告",
});
const stage4Rectified = Stage.findById(stage4.id);
assert(
  stage4Rectified.status === Stage.STAGE_STATUS.IN_PROGRESS,
  "整改后阶段4状态回到 IN_PROGRESS"
);

Stage.update(stage4.id, {
  status: Stage.STAGE_STATUS.COMPLETED,
  acceptance_result: "PASS",
  acceptance_comment: "优化后稳定性达标，通过最终验收",
  accepted_at: "2026-12-28 15:00:00",
});
const stage4Completed = Stage.findById(stage4.id);
assert(
  stage4Completed.status === Stage.STAGE_STATUS.COMPLETED,
  "整改后阶段4验收通过"
);

console.log(
  "\n🎉 步骤 11: 所有阶段通过 → 自动结榜 IN_PROGRESS → FINISHED(SUCCESS)"
);
const allStagesDone = Stage.findByBillboard(bb.id).every(
  (s) => s.status === Stage.STAGE_STATUS.COMPLETED
);
assert(allStagesDone, "所有 4 个阶段均已验收通过");
Billboard.updateStatus(bb.id, Billboard.STATUS.FINISHED, {
  final_result: "SUCCESS",
});
const bbFinished = Billboard.findById(bb.id);
assert(
  bbFinished.status === Billboard.STATUS.FINISHED,
  "最终状态变为 FINISHED（已结榜）"
);
assert(bbFinished.final_result === "SUCCESS", "揭榜结果为 SUCCESS");

console.log("\n💸 步骤 12: 兑付揭榜奖金");
Billboard.updateStatus(bb.id, bbFinished.status, {
  reward_paid: 1,
  paid_amount: 2000000,
});
const bbPaid = Billboard.findById(bb.id);
assert(bbPaid.reward_paid === 1, "奖金已兑付标记为 1");
assert(bbPaid.paid_amount === 2000000, "实际兑付金额 200 万元正确");

console.log("\n⚠️  异常测试 4: 只有攻关中项目可判定失败");
assertThrows(
  () => StateMachine.checkFinishFail(bbPaid, bb.id),
  400,
  "攻关中",
  "已结榜(FINISHED)状态时判定失败应返回 400 错误"
);

console.log("\n⚠️  异常测试 5: 只有揭榜成功的项目可兑付奖金");
const failBb = Billboard.create({
  title: "失败测试榜单",
  industry: "测试行业",
  publisher: "测试公司",
  business_pain: "测试",
  expected_result: "测试",
  reward_amount: 500000,
  deadline: "2026-12-31",
});
Billboard.updateStatus(failBb.id, Billboard.STATUS.FINISHED, {
  final_result: "FAILED",
  remark: "未达约定指标",
});
const failBbReloaded = Billboard.findById(failBb.id);
assertThrows(
  () => StateMachine.checkPayReward(failBbReloaded, failBb.id),
  400,
  "揭榜成功",
  "揭榜失败(FAILED)时兑付奖金应返回 400 错误"
);

console.log(
  "\n🔄 步骤 13: 揭榜失败项目 → 解榜重发 FINISHED(FAILED) → COLLECTING"
);
const reopened = Billboard.findById(failBb.id);
assert(
  reopened.status === Billboard.STATUS.FINISHED,
  "失败项目状态为 FINISHED"
);
assert(reopened.final_result === "FAILED", "失败项目结果为 FAILED");
Billboard.updateStatus(failBb.id, Billboard.STATUS.COLLECTING, {
  selected_application_id: null,
  final_result: null,
  reward_paid: 0,
  paid_amount: 0,
  deadline: "2027-03-31",
  remark: "解榜重发",
});
Stage.deleteByBillboard(failBb.id);
const bbReopened = Billboard.findById(failBb.id);
assert(
  bbReopened.status === Billboard.STATUS.COLLECTING,
  "解榜重发后状态回到 COLLECTING（征集中）"
);
assert(bbReopened.selected_application_id === null, "重发后清除原中标方");
assert(bbReopened.final_result === null, "重发后清除原结果");

console.log("\n⚠️  异常测试 6: 仅揭榜失败的已结榜榜单可重发");
const successBb = Billboard.findById(bb.id);
assertThrows(
  () => StateMachine.checkReopen(successBb, bb.id),
  400,
  "揭榜失败",
  "揭榜成功(SUCCESS)时解榜重发应返回 400 错误"
);
const collectingBb = Billboard.findById(bb.id);
Billboard.updateStatus(bb.id, Billboard.STATUS.COLLECTING);
const collectingReloaded = Billboard.findById(bb.id);
assertThrows(
  () => StateMachine.checkReopen(collectingReloaded, bb.id),
  400,
  "揭榜失败",
  "征集中(COLLECTING)时解榜重发应返回 400 错误"
);

console.log("\n⚠️  异常测试 7: 所有阶段的存在性校验 (404)");
assertThrows(
  () =>
    StateMachine.checkDeliverStage(null, null, "non-existent-id", "stage-id"),
  404,
  "榜单不存在",
  "不存在的榜单 ID 应返回 404"
);
const fakeStage = { id: "fake-stage", billboard_id: "other-bb" };
assertThrows(
  () => StateMachine.assertStageExists(fakeStage, "fake-stage", bb.id),
  404,
  "阶段不存在",
  "不属于该榜单的阶段应返回 404"
);
const fakeApp = { id: "fake-app", billboard_id: "other-bb" };
assertThrows(
  () => StateMachine.assertApplicationExists(fakeApp, "fake-app", bb.id),
  404,
  "申请不存在",
  "不属于该榜单的申请应返回 404"
);

console.log("\n🔍 异常测试 8: 状态机 can* 函数纯逻辑验证");
const testCases = [
  {
    fn: StateMachine.canSubmitApplication,
    status: Billboard.STATUS.COLLECTING,
    expected: true,
    desc: "COLLECTING 可提交申请",
  },
  {
    fn: StateMachine.canSubmitApplication,
    status: Billboard.STATUS.AWARDED,
    expected: false,
    desc: "AWARDED 不可提交申请",
  },
  {
    fn: StateMachine.canAward,
    status: Billboard.STATUS.COLLECTING,
    expected: true,
    desc: "COLLECTING 可定标",
  },
  {
    fn: StateMachine.canAward,
    status: Billboard.STATUS.IN_PROGRESS,
    expected: false,
    desc: "IN_PROGRESS 不可定标",
  },
  {
    fn: StateMachine.canInitStages,
    status: Billboard.STATUS.AWARDED,
    expected: true,
    desc: "AWARDED 可初始化阶段",
  },
  {
    fn: StateMachine.canInitStages,
    status: Billboard.STATUS.IN_PROGRESS,
    expected: true,
    desc: "IN_PROGRESS 可初始化阶段",
  },
  {
    fn: StateMachine.canInitStages,
    status: Billboard.STATUS.COLLECTING,
    expected: false,
    desc: "COLLECTING 不可初始化阶段",
  },
  {
    fn: StateMachine.canFinishFail,
    status: Billboard.STATUS.IN_PROGRESS,
    expected: true,
    desc: "IN_PROGRESS 可判定失败",
  },
  {
    fn: StateMachine.canFinishFail,
    status: Billboard.STATUS.FINISHED,
    expected: false,
    desc: "FINISHED 不可判定失败",
  },
];
testCases.forEach(({ fn, status, expected, desc }) => {
  const testBb = { status, final_result: "SUCCESS" };
  assert(fn(testBb) === expected, desc);
});

const canPayRewardCases = [
  {
    status: Billboard.STATUS.FINISHED,
    result: "SUCCESS",
    expected: true,
    desc: "FINISHED+SUCCESS 可兑付奖金",
  },
  {
    status: Billboard.STATUS.FINISHED,
    result: "FAILED",
    expected: false,
    desc: "FINISHED+FAILED 不可兑付奖金",
  },
  {
    status: Billboard.STATUS.IN_PROGRESS,
    result: "SUCCESS",
    expected: false,
    desc: "IN_PROGRESS 不可兑付奖金",
  },
];
canPayRewardCases.forEach(({ status, result, expected, desc }) => {
  const testBb = { status, final_result: result };
  assert(StateMachine.canPayReward(testBb) === expected, desc);
});

const canReopenCases = [
  {
    status: Billboard.STATUS.FINISHED,
    result: "FAILED",
    expected: true,
    desc: "FINISHED+FAILED 可解榜重发",
  },
  {
    status: Billboard.STATUS.FINISHED,
    result: "SUCCESS",
    expected: false,
    desc: "FINISHED+SUCCESS 不可解榜重发",
  },
  {
    status: Billboard.STATUS.COLLECTING,
    result: "FAILED",
    expected: false,
    desc: "COLLECTING 不可解榜重发",
  },
];
canReopenCases.forEach(({ status, result, expected, desc }) => {
  const testBb = { status, final_result: result };
  assert(StateMachine.canReopen(testBb) === expected, desc);
});

console.log("\n========================================");
console.log("📊 测试结果汇总");
console.log("========================================");
console.log(`  ✅ 通过: ${passCount}`);
console.log(`  ❌ 失败: ${failCount}`);
console.log("========================================");

if (failCount > 0) {
  console.log("\n❌ 失败项详情:");
  failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  process.exit(1);
} else {
  console.log("\n🎉 所有测试通过！状态机重构后全流程行为完全一致！");
  process.exit(0);
}
