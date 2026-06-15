const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { createTables } = require("./models/schema");
const { seedData } = require("./scripts/seed");

const app = express();
const PORT = process.env.PORT || 3200;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
createTables();

const db = require("./config/database");
const existing = db.prepare("SELECT COUNT(*) AS cnt FROM billboards").get();
if (!existing || existing.cnt === 0) {
  console.log("🗂️ 数据库为空，自动执行种子数据初始化...");
  seedData();
}

app.use("/api/billboards", require("./routes/billboards"));
app.use("/api/billboards/:billboardId/applications", (req, res, next) => {
  const router = require("./routes/billboards/applications");
  router(req, res, next);
});
app.use("/api/billboards/:billboardId/reviews", (req, res, next) => {
  const router = require("./routes/billboards/reviews");
  router(req, res, next);
});
app.use("/api/billboards/:billboardId/stages", (req, res, next) => {
  const router = require("./routes/billboards/stages");
  router(req, res, next);
});
app.use("/api/billboards/:billboardId/consortiums", (req, res, next) => {
  const router = require("./routes/billboards/consortiums");
  router(req, res, next);
});
app.use("/api/stats", require("./routes/stats"));
app.use("/api/consortium-stats", require("./routes/consortiumStats"));

app.get("/api/health", (req, res) => {
  const stats = require("./models/billboard").getSummaryStats();
  res.json({
    code: 0,
    message: "ok",
    data: {
      service: "ai-jieBang-guaShuai",
      version: "1.0.0",
      time: new Date().toISOString(),
      db_count: stats.total_billboards || 0,
      status_breakdown: {
        collecting: stats.collecting_count || 0,
        awarded: stats.awarded_count || 0,
        in_progress: stats.in_progress_count || 0,
        finished: stats.finished_count || 0,
      },
    },
  });
});

app.get("/", (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>人工智能+揭榜挂帅 · 服务端</title>
<style>
body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; max-width: 900px; margin: 40px auto; padding: 0 20px; line-height: 1.7; color: #333; }
h1 { color: #1a56db; }
h2 { color: #1e40af; border-bottom: 2px solid #e0e7ff; padding-bottom: 8px; margin-top: 32px; }
code { background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-family: "SF Mono", Menlo, monospace; font-size: 0.9em; color: #be123c; }
.endpoint { background: #f8fafc; border-left: 4px solid #1a56db; padding: 12px 16px; margin: 8px 0; border-radius: 4px; }
.endpoint .method { display: inline-block; background: #1a56db; color: #fff; padding: 2px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; margin-right: 8px; }
.endpoint .method.POST { background: #059669; }
.endpoint .method.PUT { background: #d97706; }
.endpoint .method.DELETE { background: #dc2626; }
.tip { background: #ecfeff; border: 1px solid #67e8f9; padding: 12px 16px; border-radius: 6px; color: #155e75; }
</style>
</head>
<body>
<h1>🚀 人工智能+揭榜挂帅 · 服务端 API</h1>
<p>基于 <code>Express + SQLite(better-sqlite3)</code> 的揭榜挂帅项目申报与管理系统。</p>

<div class="tip">
💡 <strong>健康检查：</strong><code>GET /api/health</code>
</div>

<h2>一、榜单管理</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards</code> 查询榜单列表（?status=IN_PROGRESS&amp;industry=整车制造&amp;keyword=焊接）</div>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:id</code> 查询榜单详情（含揭榜申请、评审、阶段、时间线、全过程事件）</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards</code> 场景方发布需求榜单</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:id/reopen</code> 揭榜失败后解榜重发</div>

<h2>二、揭榜应征</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/applications</code> 查询该榜单所有申请</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/applications</code> 团队提交揭榜申请</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/applications/:applicationId/award</code> 场景方定标</div>

<h2>三、专家评审</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/reviews</code> 查询评审记录</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/reviews</code> 专家批量打分</div>

<h2>四、项目推进</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/stages</code> 查询阶段进度</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/stages/init</code> 定标后初始化攻关阶段</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/stages/:stageId/deliver</code> 提交阶段交付物</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/stages/:stageId/accept</code> 验收（pass=true/false）</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/stages/:stageId/rectify</code> 限期整改重新交付</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/stages/finish-fail</code> 判定揭榜失败</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/stages/pay-reward</code> 兑付奖金</div>

<h2>五、产业统计</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/stats</code> 按产业领域统计（发榜数、揭榜成功率、兑付奖金总额）</div>
<div class="endpoint"><span class="method">GET</span><code>/api/stats/overview</code> 总体统计概览</div>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/stats/summary</code> 榜单维度统计</div>

<h2>六、联合揭榜</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/consortiums</code> 查询该榜单联合体列表</div>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/consortiums/:consortiumId</code> 查询联合体详情（成员、子任务、里程碑、拨款、替换记录）</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums</code> 创建联合体（含成员、子任务、里程碑）</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/members</code> 添加联合体成员</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/members/:memberId</code> 更新成员信息</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/subtasks</code> 创建子任务（含里程碑）</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/subtasks/:subtaskId/milestones</code> 添加里程碑</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/deliver</code> 提交里程碑交付物</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/accept</code> 里程碑验收（pass=true/false）</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/subtasks/:subtaskId/milestones/:milestoneId/pay</code> 里程碑拨款</div>
<div class="endpoint"><span class="method">POST</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/replacements</code> 牵头方申请替换成员</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/replacements/:replacementId/approve</code> 批准替换</div>
<div class="endpoint"><span class="method">PUT</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/replacements/:replacementId/reject</code> 驳回替换</div>
<div class="endpoint"><span class="method">GET</span><code>/api/billboards/:billboardId/consortiums/:consortiumId/members/:memberId/payments</code> 查询成员拨款记录</div>

<h2>七、联合体统计</h2>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/overview</code> 联合体总体统计</div>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/consortiums</code> 联合体列表（带履约率统计）</div>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/consortiums/:consortiumId</code> 联合体履约详情</div>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/members/ranking</code> 成员到账奖金排行榜</div>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/members/:memberId</code> 成员详情（子任务、拨款记录）</div>
<div class="endpoint"><span class="method">GET</span><code>/api/consortium-stats/industry</code> 按产业领域统计联合体履约率</div>

<h2>🏭 状态流转</h2>
<p><code>征集中(COLLECTING)</code> → <code>已定标(AWARDED)</code> → <code>攻关中(IN_PROGRESS)</code> → <code>已结榜(FINISHED)</code></p>
<p>已结榜分 <code>揭榜成功(SUCCESS)</code> 与 <code>揭榜失败(FAILED)</code> 两种结果；失败后可 <code>解榜重发</code>，回到征集阶段。</p>

<h2>📋 产业领域枚举</h2>
<ul>
<li><code>整车制造</code> / <code>新能源</code></li>
<li><code>核心零部件</code></li>
<li><code>汽车后市场</code></li>
</ul>
</body>
</html>
  `);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    code: 500,
    message: err.message || "服务器错误",
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀 人工智能+揭榜挂帅 服务端已启动`);
  console.log(`📍 地址：http://localhost:${PORT}`);
  console.log(`📖 API文档：http://localhost:${PORT}/\n`);
});
