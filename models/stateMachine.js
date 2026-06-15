const Billboard = require("./billboard");
const Application = require("./application");
const Stage = require("./projectStage");

const ACTIONS = {
  SUBMIT_APPLICATION: "SUBMIT_APPLICATION",
  AWARD: "AWARD",
  INIT_STAGES: "INIT_STAGES",
  DELIVER_STAGE: "DELIVER_STAGE",
  ACCEPT_STAGE: "ACCEPT_STAGE",
  RECTIFY_STAGE: "RECTIFY_STAGE",
  FINISH_FAIL: "FINISH_FAIL",
  PAY_REWARD: "PAY_REWARD",
  REOPEN: "REOPEN",
};

const BILLBOARD_STATUS_TRANSITIONS = {
  [Billboard.STATUS.COLLECTING]: {
    [ACTIONS.AWARD]: Billboard.STATUS.AWARDED,
  },
  [Billboard.STATUS.AWARDED]: {
    [ACTIONS.INIT_STAGES]: Billboard.STATUS.IN_PROGRESS,
  },
  [Billboard.STATUS.IN_PROGRESS]: {
    [ACTIONS.FINISH_FAIL]: Billboard.STATUS.FINISHED,
  },
};

const STAGE_STATUS_TRANSITIONS = {
  [Stage.STAGE_STATUS.PENDING]: {
    [ACTIONS.DELIVER_STAGE]: Stage.STAGE_STATUS.IN_PROGRESS,
  },
  [Stage.STAGE_STATUS.IN_PROGRESS]: {
    [ACTIONS.ACCEPT_STAGE_PASS]: Stage.STAGE_STATUS.COMPLETED,
    [ACTIONS.ACCEPT_STAGE_FAIL]: Stage.STAGE_STATUS.FAILED,
  },
  [Stage.STAGE_STATUS.FAILED]: {
    [ACTIONS.RECTIFY_STAGE]: Stage.STAGE_STATUS.IN_PROGRESS,
  },
};

const ERROR_MESSAGES = {
  [ACTIONS.SUBMIT_APPLICATION]: "该榜单不在征集阶段",
  [ACTIONS.AWARD]: "榜单不在征集阶段，无法定标",
  [ACTIONS.INIT_STAGES]: "只有已定标或攻关中的榜单可以初始化阶段",
  [ACTIONS.DELIVER_STAGE]: "只有攻关中的榜单可以提交阶段交付物",
  [ACTIONS.ACCEPT_STAGE]: "只有攻关中的榜单可以进行阶段验收",
  [ACTIONS.RECTIFY_STAGE]: "只有攻关中的榜单可以进行阶段整改",
  [ACTIONS.FINISH_FAIL]: "只有攻关中项目可判定失败",
  [ACTIONS.PAY_REWARD]: "只有揭榜成功的项目可兑付奖金",
  [ACTIONS.REOPEN]: "仅揭榜失败的已结榜榜单可重发",
};

function assertBillboardExists(billboard, billboardId) {
  if (!billboard) {
    const err = new Error("榜单不存在");
    err.code = 404;
    throw err;
  }
}

function assertStageExists(stage, stageId, billboardId) {
  if (!stage || stage.billboard_id !== billboardId) {
    const err = new Error("阶段不存在");
    err.code = 404;
    throw err;
  }
}

function assertApplicationExists(app, applicationId, billboardId) {
  if (!app || app.billboard_id !== billboardId) {
    const err = new Error("申请不存在");
    err.code = 404;
    throw err;
  }
}

function assertStatus(condition, action) {
  if (!condition) {
    const err = new Error(ERROR_MESSAGES[action] || "状态不允许执行该操作");
    err.code = 400;
    throw err;
  }
}

function canSubmitApplication(billboard) {
  return billboard.status === Billboard.STATUS.COLLECTING;
}

function checkSubmitApplication(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canSubmitApplication(billboard), ACTIONS.SUBMIT_APPLICATION);
  return true;
}

function canAward(billboard) {
  return billboard.status === Billboard.STATUS.COLLECTING;
}

function checkAward(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canAward(billboard), ACTIONS.AWARD);
  return true;
}

function canInitStages(billboard) {
  return (
    billboard.status === Billboard.STATUS.AWARDED ||
    billboard.status === Billboard.STATUS.IN_PROGRESS
  );
}

function checkInitStages(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canInitStages(billboard), ACTIONS.INIT_STAGES);
  return true;
}

function canDeliverStage(billboard) {
  return billboard.status === Billboard.STATUS.IN_PROGRESS;
}

function checkDeliverStage(billboard, stage, billboardId, stageId) {
  assertBillboardExists(billboard, billboardId);
  assertStageExists(stage, stageId, billboardId);
  assertStatus(canDeliverStage(billboard), ACTIONS.DELIVER_STAGE);
  return true;
}

function canAcceptStage(billboard) {
  return billboard.status === Billboard.STATUS.IN_PROGRESS;
}

function checkAcceptStage(billboard, stage, billboardId, stageId) {
  assertBillboardExists(billboard, billboardId);
  assertStageExists(stage, stageId, billboardId);
  assertStatus(canAcceptStage(billboard), ACTIONS.ACCEPT_STAGE);
  return true;
}

function canRectifyStage(billboard) {
  return billboard.status === Billboard.STATUS.IN_PROGRESS;
}

function checkRectifyStage(billboard, stage, billboardId, stageId) {
  assertBillboardExists(billboard, billboardId);
  assertStageExists(stage, stageId, billboardId);
  assertStatus(canRectifyStage(billboard), ACTIONS.RECTIFY_STAGE);
  return true;
}

function canFinishFail(billboard) {
  return billboard.status === Billboard.STATUS.IN_PROGRESS;
}

function checkFinishFail(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canFinishFail(billboard), ACTIONS.FINISH_FAIL);
  return true;
}

function canPayReward(billboard) {
  return (
    billboard.status === Billboard.STATUS.FINISHED &&
    billboard.final_result === "SUCCESS"
  );
}

function checkPayReward(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canPayReward(billboard), ACTIONS.PAY_REWARD);
  return true;
}

function canReopen(billboard) {
  return (
    billboard.status === Billboard.STATUS.FINISHED &&
    billboard.final_result === "FAILED"
  );
}

function checkReopen(billboard, billboardId) {
  assertBillboardExists(billboard, billboardId);
  assertStatus(canReopen(billboard), ACTIONS.REOPEN);
  return true;
}

function getNextBillboardStatus(currentStatus, action) {
  const transitions = BILLBOARD_STATUS_TRANSITIONS[currentStatus];
  if (!transitions) return null;
  return transitions[action] || null;
}

function canTransitionBillboard(currentStatus, action) {
  return getNextBillboardStatus(currentStatus, action) !== null;
}

function getNextStageStatus(currentStatus, action) {
  const transitions = STAGE_STATUS_TRANSITIONS[currentStatus];
  if (!transitions) return null;
  return transitions[action] || null;
}

function canTransitionStage(currentStatus, action) {
  return getNextStageStatus(currentStatus, action) !== null;
}

module.exports = {
  ACTIONS,
  BILLBOARD_STATUS_TRANSITIONS,
  STAGE_STATUS_TRANSITIONS,
  ERROR_MESSAGES,
  assertBillboardExists,
  assertStageExists,
  assertApplicationExists,
  assertStatus,
  canSubmitApplication,
  checkSubmitApplication,
  canAward,
  checkAward,
  canInitStages,
  checkInitStages,
  canDeliverStage,
  checkDeliverStage,
  canAcceptStage,
  checkAcceptStage,
  canRectifyStage,
  checkRectifyStage,
  canFinishFail,
  checkFinishFail,
  canPayReward,
  checkPayReward,
  canReopen,
  checkReopen,
  getNextBillboardStatus,
  canTransitionBillboard,
  getNextStageStatus,
  canTransitionStage,
};
