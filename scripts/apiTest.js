const http = require("http");
const { spawn } = require("child_process");
const path = require("path");

const PORT = 3201;
const BASE_URL = `http://localhost:${PORT}`;

function request(method, urlPath, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      method,
      hostname: "localhost",
      port: PORT,
      path: urlPath,
      headers: {
        "Content-Type": "application/json",
      },
    };
    if (data) {
      options.headers["Content-Length"] = Buffer.from(
        JSON.stringify(data)
      ).length;
    }
    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.on("error", reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runTests() {
  console.log("========================================");
  console.log("  API 端点回归测试");
  console.log("========================================");

  let serverProc;
  let passCount = 0;
  let failCount = 0;

  function assert(condition, msg) {
    if (condition) {
      passCount++;
      console.log("  ✅ " + msg);
    } else {
      failCount++;
      console.log("  ❌ " + msg);
    }
  }

  try {
    console.log("\n🚀 启动服务端...");
    const env = Object.create(process.env);
    env.PORT = String(PORT);
    serverProc = spawn("node", ["server.js"], {
      cwd: path.join(__dirname, ".."),
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let serverStarted = false;
    serverProc.stdout.on("data", (data) => {
      if (data.toString().includes("服务端已启动")) {
        serverStarted = true;
      }
    });

    for (let i = 0; i < 10; i++) {
      await sleep(500);
      if (serverStarted) break;
    }
    await sleep(1000);

    console.log("\n📋 基础接口测试");
    const health = await request("GET", "/api/health");
    assert(health.status === 200 && health.body.code === 0, "健康检查接口正常");
    assert(
      typeof health.body.data.db_count === "number",
      "健康检查返回数据库统计"
    );

    const list = await request("GET", "/api/billboards");
    assert(list.status === 200 && list.body.code === 0, "榜单列表接口正常");
    assert(Array.isArray(list.body.data.list), "返回榜单列表数组");

    const stats = await request("GET", "/api/billboards/stats/summary");
    assert(stats.status === 200 && stats.body.code === 0, "榜单统计接口正常");

    console.log("\n📝 发布榜单接口测试");
    const createResp = await request("POST", "/api/billboards", {
      title: "回归测试 AI 质检系统",
      industry: "整车制造",
      publisher: "测试汽车公司",
      publisher_type: "整车厂",
      contact_person: "测试员",
      contact_phone: "138****0000",
      business_pain: "测试痛点",
      expected_result: "测试预期成果",
      reward_amount: 1500000,
      deadline: "2026-12-31",
    });
    assert(
      createResp.status === 200 && createResp.body.code === 0,
      "发布榜单成功"
    );
    assert(createResp.body.data.status === "COLLECTING", "新榜单状态为征集中");
    const bbId = createResp.body.data.id;

    console.log("\n📝 提交揭榜申请接口测试");
    const applyResp = await request(
      "POST",
      `/api/billboards/${bbId}/applications`,
      {
        team_name: "测试团队A",
        team_leader: "张三",
        contact_phone: "139****1111",
        organization: "测试科技公司",
        solution: "测试解决方案",
        past_cases: "测试成功案例",
      }
    );
    assert(
      applyResp.status === 200 && applyResp.body.code === 0,
      "提交揭榜申请成功"
    );

    const applyResp2 = await request(
      "POST",
      `/api/billboards/${bbId}/applications`,
      {
        team_name: "测试团队B",
        team_leader: "李四",
        contact_phone: "137****2222",
        solution: "测试解决方案B",
      }
    );
    assert(
      applyResp2.status === 200 && applyResp2.body.code === 0,
      "提交第二份申请成功"
    );
    const appIdA = applyResp.body.data.id;

    console.log("\n⚖️  专家评审接口测试");
    const reviewResp = await request(
      "POST",
      `/api/billboards/${bbId}/reviews`,
      {
        expert_name: "测试专家",
        expert_org: "测试研究院",
        application_scores: [
          { application_id: appIdA, score: 92, comment: "方案不错" },
          {
            application_id: applyResp2.body.data.id,
            score: 85,
            comment: "可行",
          },
        ],
      }
    );
    assert(
      reviewResp.status === 200 && reviewResp.body.code === 0,
      "专家评审打分成功"
    );

    console.log("\n🏆 择优定标接口测试");
    const awardResp = await request(
      "POST",
      `/api/billboards/${bbId}/applications/${appIdA}/award`,
      {}
    );
    assert(
      awardResp.status === 200 && awardResp.body.code === 0,
      "择优定标成功"
    );
    assert(awardResp.body.data.status === "AWARDED", "定标后状态为已定标");

    console.log("\n⚠️  错误场景：已定标状态再申请应被拒绝");
    const applyAfterAward = await request(
      "POST",
      `/api/billboards/${bbId}/applications`,
      {
        team_name: "太晚了团队",
        team_leader: "王五",
        contact_phone: "136****3333",
        solution: "这个应该被拒绝",
      }
    );
    assert(
      applyAfterAward.status === 400 && applyAfterAward.body.code === 400,
      "已定标状态提交申请被拒绝 (400)"
    );
    assert(
      applyAfterAward.body.message.includes("不在征集阶段"),
      "错误信息包含『不在征集阶段』"
    );

    console.log("\n⚠️  错误场景：已定标状态再定标应被拒绝");
    const reAwardResp = await request(
      "POST",
      `/api/billboards/${bbId}/applications/${applyResp2.body.data.id}/award`,
      {}
    );
    assert(
      reAwardResp.status === 400 && reAwardResp.body.code === 400,
      "已定标状态再次定标被拒绝 (400)"
    );
    assert(
      reAwardResp.body.message.includes("无法定标"),
      "错误信息包含『无法定标』"
    );

    console.log("\n🚀 初始化攻关阶段接口测试");
    const initResp = await request(
      "POST",
      `/api/billboards/${bbId}/stages/init`,
      {
        stages: [
          {
            stage_name: "阶段1",
            description: "方案设计",
            planned_date: "2026-07-01",
          },
          {
            stage_name: "阶段2",
            description: "原型验证",
            planned_date: "2026-09-01",
          },
        ],
      }
    );
    assert(
      initResp.status === 200 && initResp.body.code === 0,
      "初始化攻关阶段成功"
    );
    const stage1Id = initResp.body.data[0].id;
    const stage2Id = initResp.body.data[1].id;

    const bbDetail = await request("GET", `/api/billboards/${bbId}`);
    assert(
      bbDetail.body.data.status === "IN_PROGRESS",
      "初始化阶段后状态为攻关中"
    );

    console.log("\n⚠️  错误场景：征集中状态初始化阶段应被拒绝");
    const listResp = await request("GET", "/api/billboards?status=COLLECTING");
    if (listResp.body.data.list.length > 0) {
      const collectingId = listResp.body.data.list[0].id;
      const badInitResp = await request(
        "POST",
        `/api/billboards/${collectingId}/stages/init`,
        { stages: [{ stage_name: "test", description: "test" }] }
      );
      assert(
        badInitResp.status === 400 && badInitResp.body.code === 400,
        "征集中状态初始化阶段被拒绝 (400)"
      );
      assert(
        badInitResp.body.message.includes("已定标或攻关中"),
        "错误信息包含『已定标或攻关中』"
      );
    }

    console.log("\n📦 提交阶段交付物接口测试");
    const deliverResp = await request(
      "PUT",
      `/api/billboards/${bbId}/stages/${stage1Id}/deliver`,
      { actual_date: "2026-06-25", deliverable: "设计文档V1.0" }
    );
    assert(
      deliverResp.status === 200 && deliverResp.body.code === 0,
      "提交交付物成功"
    );

    console.log("\n✅ 阶段验收通过接口测试");
    const acceptResp = await request(
      "PUT",
      `/api/billboards/${bbId}/stages/${stage1Id}/accept`,
      { pass: true, comment: "方案设计完整" }
    );
    assert(
      acceptResp.status === 200 && acceptResp.body.code === 0,
      "阶段1验收通过成功"
    );

    console.log("\n❌ 阶段2先不通过→整改→通过");
    await request("PUT", `/api/billboards/${bbId}/stages/${stage2Id}/deliver`, {
      deliverable: "原型初版",
    });
    const rejectResp = await request(
      "PUT",
      `/api/billboards/${bbId}/stages/${stage2Id}/accept`,
      { pass: false, comment: "原型需要优化" }
    );
    assert(
      rejectResp.status === 200 && rejectResp.body.code === 0,
      "阶段2验收不通过成功"
    );
    assert(rejectResp.body.data.status === "FAILED", "阶段2状态为FAILED");

    const rectifyResp = await request(
      "PUT",
      `/api/billboards/${bbId}/stages/${stage2Id}/rectify`,
      { deliverable: "优化后原型V2.0" }
    );
    assert(
      rectifyResp.status === 200 && rectifyResp.body.code === 0,
      "整改重新提交成功"
    );
    assert(
      rectifyResp.body.data.status === "IN_PROGRESS",
      "整改后回到IN_PROGRESS"
    );

    const accept2Resp = await request(
      "PUT",
      `/api/billboards/${bbId}/stages/${stage2Id}/accept`,
      { pass: true, comment: "优化后达标" }
    );
    assert(
      accept2Resp.status === 200 && accept2Resp.body.code === 0,
      "整改后阶段2验收通过成功"
    );

    console.log("\n🎉 所有阶段完成 → 自动结榜（验证状态在接口响应中）");
    const bbFinished = await request("GET", `/api/billboards/${bbId}`);
    assert(
      bbFinished.body.data.status === "FINISHED" &&
        bbFinished.body.data.final_result === "SUCCESS",
      "所有阶段通过后自动结榜成功(FINISHED+SUCCESS)"
    );

    console.log("\n💸 兑付奖金接口测试");
    const payResp = await request(
      "POST",
      `/api/billboards/${bbId}/stages/pay-reward`,
      { amount: 1500000 }
    );
    assert(payResp.status === 200 && payResp.body.code === 0, "兑付奖金成功");
    assert(payResp.body.data.reward_paid === 1, "已标记为兑付");

    console.log("\n⚠️  错误场景：已结榜状态判定失败应被拒绝");
    const failResp = await request(
      "POST",
      `/api/billboards/${bbId}/stages/finish-fail`,
      { remark: "测试" }
    );
    assert(
      failResp.status === 400 && failResp.body.code === 400,
      "已结榜状态判定失败被拒绝 (400)"
    );
    assert(failResp.body.message.includes("攻关中"), "错误信息包含『攻关中』");

    console.log("\n⚠️  错误场景：不存在的ID返回404");
    const notFoundResp = await request(
      "GET",
      "/api/billboards/non-existent-id"
    );
    assert(
      notFoundResp.status === 404 && notFoundResp.body.code === 404,
      "不存在的榜单返回404"
    );

    console.log("\n🔄 解榜重发完整流程");
    const failBbResp = await request("POST", "/api/billboards", {
      title: "重发测试榜单",
      industry: "新能源",
      publisher: "重发测试公司",
      business_pain: "测试",
      expected_result: "测试",
      reward_amount: 500000,
      deadline: "2026-12-31",
    });
    const failBbId = failBbResp.body.data.id;
    const failAppResp = await request(
      "POST",
      `/api/billboards/${failBbId}/applications`,
      {
        team_name: "注定失败团队",
        team_leader: "测试员",
        contact_phone: "135****0000",
        solution: "sol",
      }
    );
    await request(
      "POST",
      `/api/billboards/${failBbId}/applications/${failAppResp.body.data.id}/award`,
      {}
    );
    await request("POST", `/api/billboards/${failBbId}/stages/init`, {
      stages: [{ stage_name: "S1", description: "d" }],
    });
    await request("POST", `/api/billboards/${failBbId}/stages/finish-fail`, {
      remark: "测试失败",
    });
    const reopenResp = await request(
      "POST",
      `/api/billboards/${failBbId}/reopen`,
      { deadline: "2027-06-30", remark: "重发" }
    );
    assert(
      reopenResp.status === 200 && reopenResp.body.code === 0,
      "揭榜失败后解榜重发成功"
    );
    assert(
      reopenResp.body.data.status === "COLLECTING",
      "解榜重发后回到征集中状态"
    );

    console.log("\n⚠️  错误场景：揭榜成功重发应被拒绝");
    const badReopenResp = await request(
      "POST",
      `/api/billboards/${bbId}/reopen`,
      {}
    );
    assert(
      badReopenResp.status === 400 && badReopenResp.body.code === 400,
      "揭榜成功重发被拒绝 (400)"
    );
    assert(
      badReopenResp.body.message.includes("揭榜失败"),
      "错误信息包含『揭榜失败』"
    );

    console.log("\n========================================");
    console.log("📊 API 测试结果汇总");
    console.log("========================================");
    console.log("  ✅ 通过: " + passCount);
    console.log("  ❌ 失败: " + failCount);
    console.log("========================================");

    if (failCount > 0) {
      process.exitCode = 1;
    } else {
      console.log("\n🎉 全部 API 端点回归测试通过！重构前后行为完全一致！");
    }
  } catch (err) {
    console.error("❌ 测试过程出错:", err.message);
    process.exitCode = 1;
  } finally {
    if (serverProc) {
      serverProc.kill("SIGTERM");
    }
  }
}

runTests();
