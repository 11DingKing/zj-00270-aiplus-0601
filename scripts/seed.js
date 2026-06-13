const dayjs = require("dayjs");

const seedData = () => {
  const { createTables } = require("../models/schema");
  const Billboard = require("../models/billboard");
  const Application = require("../models/application");
  const Review = require("../models/review");
  const Stage = require("../models/projectStage");
  const Timeline = require("../models/timeline");

  console.log("📝 初始化数据库表结构...");
  createTables();

  const existing = Billboard.all();
  if (existing.length > 0) {
    console.log(`✅ 已有 ${existing.length} 张榜单，跳过种子数据插入`);
    return;
  }

  console.log("🌱 开始插入种子数据...\n");

  const now = dayjs();
  const past30 = now.subtract(30, "day").format("YYYY-MM-DD HH:mm:ss");
  const past20 = now.subtract(20, "day").format("YYYY-MM-DD HH:mm:ss");
  const past15 = now.subtract(15, "day").format("YYYY-MM-DD HH:mm:ss");
  const past10 = now.subtract(10, "day").format("YYYY-MM-DD HH:mm:ss");
  const past5 = now.subtract(5, "day").format("YYYY-MM-DD HH:mm:ss");
  const future30 = now.add(30, "day").format("YYYY-MM-DD HH:mm:ss");
  const future60 = now.add(60, "day").format("YYYY-MM-DD HH:mm:ss");
  const future45 = now.add(45, "day").format("YYYY-MM-DD HH:mm:ss");
  const future15 = now.add(15, "day").format("YYYY-MM-DD HH:mm:ss");

  const seedBillboards = [
    {
      title: "整车焊接车间 AI 视觉质检系统研发",
      industry: "整车制造",
      publisher: "浙江吉利汽车制造有限公司",
      publisher_type: "整车厂",
      contact_person: "张工",
      contact_phone: "138****1234",
      business_pain:
        "当前焊接车间采用人工目检，漏检率约 3.2%，夜班漏检更高达 5.8%，且质检人员劳动强度大、招工难。车身焊点超过 5000 个，关键焊点漏检直接影响整车安全。",
      expected_result:
        "1. 焊接缺陷自动识别准确率 ≥ 98.5%；2. 漏检率 ≤ 0.3%；3. 单台车质检时间从 22 分钟缩短至 5 分钟以内；4. 节省质检人员 60% 以上；5. 系统稳定运行率 ≥ 99.5%。",
      reward_amount: 2800000,
      deadline: future30,
      seed: {
        status: Billboard.STATUS.IN_PROGRESS,
        daysAgoPublished: 30,
        daysAgoAwarded: 20,
        stageConfig: [
          {
            stage_name: "方案设计",
            description: "完成整体架构、算法选型、硬件部署方案",
            planned: past15,
          },
          {
            stage_name: "原型开发与试验验证",
            description: "核心算法模型训练，小批量样本验证准确率达标",
            planned: future15,
          },
          {
            stage_name: "系统集成与试产",
            description: "产线部署 3 个工位试跑，完成压力测试",
            planned: future45,
          },
          {
            stage_name: "验收交付",
            description: "全车间 12 个工位上线，连续稳定运行 30 天",
            planned: future60,
          },
        ],
        completedStages: [0],
        currentStageIndex: 1,
        applicants: [
          {
            team_name: "海康机器人 AI 视觉团队",
            team_leader: "李明",
            contact_phone: "139****8888",
            organization: "杭州海康机器人技术有限公司",
            solution:
              "采用自研工业相机 + 多尺度特征融合检测网络（MSFF-Net），配合边缘计算盒子部署。已在汽车零部件领域有 30+ 落地案例。方案包含数据标注平台、模型迭代闭环、缺陷追溯系统。",
            past_cases:
              "1. 上汽大众动力总成厂螺栓质检项目：准确率 99.2%；2. 宁德时代电池极片检测：漏检率 0.2%；3. 宁波均胜电子装配线视觉引导。",
            avgScore: 94.5,
            isWinner: true,
          },
          {
            team_name: "阿里云智能制造联合实验室",
            team_leader: "王浩",
            contact_phone: "137****6666",
            organization: "阿里云计算有限公司",
            solution:
              "基于阿里云工业视觉平台，采用 YOLOv8 + 小样本增量学习方案，支持缺陷类型快速扩展。云端统一模型管理，边缘端推理。",
            past_cases:
              "1. 比亚迪电池壳质检项目；2. 奇瑞汽车涂装车间缺陷识别。",
            avgScore: 89.0,
          },
        ],
        expertReviews: [
          {
            expert_name: "陈建国",
            expert_org: "浙江大学机械工程学院",
            score: 95,
            comment:
              "技术方案成熟，行业案例丰富，硬件自研优势明显。建议加强小样本缺陷的泛化能力。",
          },
          {
            expert_name: "刘志强",
            expert_org: "中国汽车工程研究院",
            score: 94,
            comment:
              "整体方案合理，边缘部署方案满足车间网络条件。报价略偏高，但综合能力最强。",
          },
        ],
      },
    },
    {
      title: "新能源汽车电池包 AI 热失控预警系统",
      industry: "新能源",
      publisher: "浙江合众新能源汽车有限公司",
      publisher_type: "整车厂",
      contact_person: "李经理",
      contact_phone: "139****5678",
      business_pain:
        "电池热失控预警依赖单一温度阈值，预警滞后 5-8 分钟，无法提前发现潜在热失控。每年因热失控造成的安全召回成本巨大，且对品牌口碑影响严重。",
      expected_result:
        "1. 热失控提前预警时间 ≥ 15 分钟；2. 预警准确率 ≥ 95%；3. 误报率 ≤ 0.1 次/千车·月；4. 支持 100+ 种电芯型号适配；5. 通过整车级 EMC 和高低温测试。",
      reward_amount: 3500000,
      deadline: future45,
      seed: {
        status: Billboard.STATUS.IN_PROGRESS,
        daysAgoPublished: 25,
        daysAgoAwarded: 10,
        stageConfig: [
          {
            stage_name: "方案与算法设计",
            description: "完成多源数据融合预警算法、车载 ECU 部署方案",
            planned: past5,
          },
          {
            stage_name: "台架与电芯验证",
            description: "针刺、过充、挤压等 12 种工况台架验证 ≥ 200 次试验",
            planned: future30,
          },
          {
            stage_name: "整车装车验证",
            description: "10 台试验车 3 万公里实车验证",
            planned: future45,
          },
          {
            stage_name: "量产 SOP 交付",
            description: "完成量产软件开发，通过 ASPICE 认证",
            planned: future60,
          },
        ],
        completedStages: [0],
        currentStageIndex: 1,
        applicants: [
          {
            team_name: "宁德时代 21C 创新实验室",
            team_leader: "赵磊",
            contact_phone: "135****9999",
            organization: "宁德时代新能源科技股份有限公司",
            solution:
              "基于电芯电压、温度、内阻、膨胀力等 8 维数据融合，采用 Transformer 时序异常检测模型，结合物理机理模型双保险。部署于车载 BMS 主 MCU，算力占用 < 15%。",
            past_cases:
              "1. 宝马 iX 电池包 BMS 算法开发；2. 特斯拉 4680 电芯状态估算；3. 国内首套动力电池全生命周期数字孪生平台。",
            avgScore: 96.0,
            isWinner: true,
          },
          {
            team_name: "华为数字能源车 BU",
            team_leader: "孙强",
            contact_phone: "136****7777",
            organization: "华为技术有限公司",
            solution:
              "采用华为昇腾 310B 芯片 + 高斯异常检测算法，云端大数据训练 + 车端边缘推理。",
            past_cases: "1. 赛力斯问界 M5 电池管理系统。",
            avgScore: 91.0,
          },
        ],
        expertReviews: [
          {
            expert_name: "赵敏",
            expert_org: "中科院物理研究所",
            score: 96,
            comment:
              "电芯机理+数据驱动双融合方案思路领先，试验验证体系完善。推荐中榜。",
          },
          {
            expert_name: "钱峰",
            expert_org: "同济大学汽车学院",
            score: 96,
            comment: "团队对热失控机理理解深刻，8 维信号融合方案有创新性。",
          },
        ],
      },
    },
    {
      title: "精密轴承磨削加工 AI 工艺参数优化系统",
      industry: "核心零部件",
      publisher: "人本集团有限公司",
      publisher_type: "零部件企业",
      contact_person: "王部长",
      contact_phone: "137****9012",
      business_pain:
        "精密轴承磨削工艺参数（砂轮转速、进给量、冷却液流量等）有 20+ 个因子，传统依赖老师傅经验，加工一致性差、首件合格率仅 82%，换型调试时间长达 6-8 小时。",
      expected_result:
        "1. 首件合格率提升至 ≥ 95%；2. 换型调试时间缩短至 ≤ 1 小时；3. 平均加工效率提升 ≥ 15%；4. 砂轮寿命延长 ≥ 20%；5. 工艺知识库沉淀 ≥ 500 条最优参数组合。",
      reward_amount: 1200000,
      deadline: future15,
      seed: {
        status: Billboard.STATUS.IN_PROGRESS,
        daysAgoPublished: 40,
        daysAgoAwarded: 25,
        stageConfig: [
          {
            stage_name: "数据采集与建模",
            description: "20 台磨床数据采集，建立工艺-质量映射模型",
            planned: past10,
          },
          {
            stage_name: "优化算法与试切验证",
            description: "贝叶斯优化算法上线，10 批次试切验证",
            planned: future15,
          },
          {
            stage_name: "全产线推广",
            description: "50 台磨床全部上线，MES 系统打通",
            planned: future30,
          },
          {
            stage_name: "成效验收",
            description: "连续 3 个月运行数据达到约定指标",
            planned: future60,
          },
        ],
        completedStages: [0, 1],
        currentStageIndex: 2,
        applicants: [
          {
            team_name: "之江实验室智能制造中心",
            team_leader: "周涛",
            contact_phone: "188****1111",
            organization: "之江实验室",
            solution:
              "构建工艺数字孪生模型，采用贝叶斯优化 + 强化学习的混合优化策略，结合 SPC 统计过程控制实时闭环。系统支持知识图谱沉淀，新换型参数冷启动。",
            past_cases:
              "1. 万向集团汽车传动轴加工工艺优化（效率提升 22%）；2. 舜宇光学镜头镀膜工艺参数优化；3. 嘉兴石化反应釜参数智能控制。",
            avgScore: 92.0,
            isWinner: true,
          },
          {
            team_name: "中控技术工业 AI 事业部",
            team_leader: "吴斌",
            contact_phone: "186****2222",
            organization: "浙江中控技术股份有限公司",
            solution: "基于中控 i-OMC 平台，采用遗传算法进行参数寻优。",
            past_cases: "1. 娃哈哈饮料灌装工艺优化。",
            avgScore: 85.5,
          },
        ],
        expertReviews: [
          {
            expert_name: "孙立",
            expert_org: "浙江工业大学机械工程学院",
            score: 92,
            comment:
              "数字孪生 + 贝叶斯优化方案具有先进性，在零部件加工领域具有较好可推广性。",
          },
          {
            expert_name: "郑伟",
            expert_org: "中国机械工程学会",
            score: 92,
            comment:
              "团队有同类项目成功交付经验，方案考虑了换型冷启动问题，较全面。",
          },
        ],
      },
    },
    {
      title: "汽车仪表板注塑件 AI 表面缺陷在线检测",
      industry: "核心零部件",
      publisher: "宁波均胜群英汽车饰件系统有限公司",
      publisher_type: "零部件企业",
      contact_person: "陈总",
      contact_phone: "135****3456",
      business_pain:
        "汽车仪表板外观要求极高（A 级曲面），当前 100% 人工目视检测，每人每天检测 400 件，人眼疲劳导致漏检率约 2%，且无法量化缺陷等级。",
      expected_result:
        "1. 缺陷识别率 ≥ 99%（银纹、流痕、缩痕、色差、划伤共 12 类）；2. 过杀率 ≤ 1%；3. 单件检测节拍 ≤ 8 秒；4. 缺陷等级分类准确率 ≥ 95%；5. 支持快速换型（新模具 ≤ 2 小时完成适配）。",
      reward_amount: 980000,
      deadline: future30,
      seed: {
        status: Billboard.STATUS.COLLECTING,
        daysAgoPublished: 5,
      },
    },
    {
      title: "商用车车队 AI 智能调度与油耗优化平台",
      industry: "汽车后市场",
      publisher: "浙江传化物流集团有限公司",
      publisher_type: "场景方",
      contact_person: "刘总",
      contact_phone: "139****7788",
      business_pain:
        "自有车辆 2000+ 台，调度依赖人工经验，空驶率约 18%，百公里油耗超行业均值 6%，司机驾驶行为异常（急加速、超速）占比高，安全风险和运营成本双高。",
      expected_result:
        "1. 车辆空驶率降低至 ≤ 10%；2. 综合油耗降低 ≥ 8%；3. 事故率降低 ≥ 30%；4. 调度人工减少 50%；5. 单趟平均装载率从 78% 提升至 ≥ 88%。",
      reward_amount: 1500000,
      deadline: future45,
      seed: {
        status: Billboard.STATUS.COLLECTING,
        daysAgoPublished: 10,
      },
    },
    {
      title: "压铸车间 AI 模具寿命预测与预防性维护系统",
      industry: "核心零部件",
      publisher: "宁波旭升集团股份有限公司",
      publisher_type: "零部件企业",
      contact_person: "胡工",
      contact_phone: "137****2233",
      business_pain:
        "压铸模具单套价值 80-300 万，当前采用固定模次保养策略，约 30% 模具过度保养浪费产能，15% 模具欠保养导致早期失效甚至批量报废，突发停机平均每次损失 12 万。",
      expected_result:
        "1. 模具剩余寿命预测准确率 ≥ 90%；2. 模具平均使用寿命延长 ≥ 15%；3. 突发停机次数减少 ≥ 60%；4. 保养成本降低 ≥ 25%；5. 因模具导致的批量报废率降低 ≥ 80%。",
      reward_amount: 1800000,
      deadline: future60,
      seed: {
        status: Billboard.STATUS.FINISHED,
        daysAgoPublished: 90,
        daysAgoAwarded: 70,
        finalResult: "SUCCESS",
        rewardPaid: 1800000,
        stageConfig: [
          {
            stage_name: "数据采集建模",
            description:
              "完成 50 套模具全生命周期数据采集，预测模型准确率 ≥ 80%",
          },
          {
            stage_name: "试点验证",
            description: "10 台压铸机试点，预测准确率达标",
          },
          { stage_name: "全面推广", description: "车间 60 台压铸机全部上线" },
          { stage_name: "成效验收", description: "连续运行 60 天达成约定指标" },
        ],
        completedStages: [0, 1, 2, 3],
        applicants: [
          {
            team_name: "树根互联格创东智",
            team_leader: "黄凯",
            contact_phone: "135****3333",
            organization: "树根互联技术有限公司",
            solution:
              "基于根云平台，提取模具 120+ 维过程特征，采用多模型融合寿命预测方法，结合设备工艺参数实时修正。",
            past_cases:
              "1. 三一重工挖机油缸寿命预测；2. 美的压缩机预防性维护。",
            avgScore: 93.5,
            isWinner: true,
          },
        ],
        expertReviews: [
          {
            expert_name: "林波",
            expert_org: "宁波智能制造研究院",
            score: 94,
            comment: "工业互联网平台能力强，模具领域经验丰富。",
          },
        ],
      },
    },
  ];

  seedBillboards.forEach((bConfig, idx) => {
    const bbData = {
      title: bConfig.title,
      industry: bConfig.industry,
      publisher: bConfig.publisher,
      publisher_type: bConfig.publisher_type,
      contact_person: bConfig.contact_person,
      contact_phone: bConfig.contact_phone,
      business_pain: bConfig.business_pain,
      expected_result: bConfig.expected_result,
      reward_amount: bConfig.reward_amount,
      deadline: bConfig.deadline,
    };

    const bb = Billboard.create(bbData);
    console.log(
      `📋 [${idx + 1}/${seedBillboards.length}] 创建榜单：${bb.title}`,
    );
    console.log(
      `    🏢 ${bb.publisher} · 领域：${bb.industry} · 奖金：${(bb.reward_amount / 10000).toFixed(0)}万元`,
    );

    const publishDate = now
      .subtract(bConfig.seed.daysAgoPublished, "day")
      .format("YYYY-MM-DD HH:mm:ss");
    const updateStmt = require("../config/database").prepare(
      "UPDATE billboards SET created_at = ?, updated_at = ? WHERE id = ?",
    );
    updateStmt.run(publishDate, publishDate, bb.id);

    Timeline.create({
      billboard_id: bb.id,
      action_type: Timeline.ACTION_TYPES.PUBLISH,
      operator: bConfig.publisher,
      description: `发布需求榜单：《${bConfig.title}》，揭榜奖金 ${(bConfig.reward_amount / 10000).toFixed(0)} 万元`,
      extra: { status: Billboard.STATUS.COLLECTING },
    });
    const tlStmt = require("../config/database").prepare(
      "UPDATE timelines SET created_at = ? WHERE billboard_id = ? AND action_type = ?",
    );
    tlStmt.run(publishDate, bb.id, Timeline.ACTION_TYPES.PUBLISH);

    const seed = bConfig.seed;

    if (seed.applicants && seed.applicants.length > 0) {
      seed.applicants.forEach((app, appIdx) => {
        const appEntity = Application.create({
          billboard_id: bb.id,
          team_name: app.team_name,
          team_leader: app.team_leader,
          contact_phone: app.contact_phone,
          organization: app.organization,
          solution: app.solution,
          past_cases: app.past_cases,
        });

        const applyDate = now
          .subtract(bConfig.seed.daysAgoPublished - 2 - appIdx, "day")
          .format("YYYY-MM-DD HH:mm:ss");
        const appUpdate = require("../config/database").prepare(
          "UPDATE applications SET submitted_at = ?, created_at = ?, status = ?, total_score = ? WHERE id = ?",
        );
        const status = app.isWinner
          ? Application.STATUS.SELECTED
          : Application.STATUS.REJECTED;
        appUpdate.run(applyDate, applyDate, status, app.avgScore, appEntity.id);

        Timeline.create({
          billboard_id: bb.id,
          action_type: Timeline.ACTION_TYPES.APPLY,
          operator: app.team_name,
          description: `提交揭榜申请：${app.team_name}（${app.organization}）`,
          extra: { application_id: appEntity.id, team_name: app.team_name },
        });
        tlStmt.run(applyDate, bb.id, Timeline.ACTION_TYPES.APPLY);
      });
      console.log(`    📝 插入 ${seed.applicants.length} 份揭榜申请`);

      if (seed.expertReviews && seed.expertReviews.length > 0) {
        const winnerApp = seed.applicants.find((a) => a.isWinner);
        const winnerAppEntity = require("../config/database")
          .prepare(
            "SELECT * FROM applications WHERE billboard_id = ? AND team_name = ?",
          )
          .get(bb.id, winnerApp.team_name);

        seed.expertReviews.forEach((rev, revIdx) => {
          seed.applicants.forEach((app) => {
            const appEntity = require("../config/database")
              .prepare(
                "SELECT * FROM applications WHERE billboard_id = ? AND team_name = ?",
              )
              .get(bb.id, app.team_name);

            let score = rev.score;
            if (!app.isWinner) {
              score = Math.max(
                60,
                rev.score - Math.floor(Math.random() * 8 + 3),
              );
            }

            Review.create({
              application_id: appEntity.id,
              billboard_id: bb.id,
              expert_name: rev.expert_name,
              expert_org: rev.expert_org,
              score: score,
              comment: app.isWinner
                ? rev.comment
                : "方案整体可行，但部分细节需深化。",
            });
          });
        });

        const reviewDate = now
          .subtract(seed.daysAgoAwarded + 3, "day")
          .format("YYYY-MM-DD HH:mm:ss");
        require("../config/database")
          .prepare("UPDATE reviews SET reviewed_at = ? WHERE billboard_id = ?")
          .run(reviewDate, bb.id);

        Timeline.create({
          billboard_id: bb.id,
          action_type: Timeline.ACTION_TYPES.REVIEW,
          operator: "专家评审组",
          description: `组织专家评审，共 ${seed.expertReviews.length} 位专家完成评审打分`,
          extra: { expert_count: seed.expertReviews.length },
        });
        tlStmt.run(reviewDate, bb.id, Timeline.ACTION_TYPES.REVIEW);
        console.log(`    ⚖️ 插入 ${seed.expertReviews.length} 位专家评审记录`);
      }

      if (seed.status !== Billboard.STATUS.COLLECTING) {
        const winnerApp = seed.applicants.find((a) => a.isWinner);
        const winnerAppEntity = require("../config/database")
          .prepare(
            "SELECT * FROM applications WHERE billboard_id = ? AND team_name = ?",
          )
          .get(bb.id, winnerApp.team_name);

        const awardDate = now
          .subtract(seed.daysAgoAwarded, "day")
          .format("YYYY-MM-DD HH:mm:ss");

        let finalStatus = seed.status;
        let extra = { selected_application_id: winnerAppEntity.id };

        if (seed.status === Billboard.STATUS.FINISHED) {
          extra.final_result = seed.finalResult;
          if (seed.finalResult === "SUCCESS" && seed.rewardPaid) {
            extra.reward_paid = 1;
            extra.paid_amount = seed.rewardPaid;
          }
        }

        Billboard.updateStatus(bb.id, Billboard.STATUS.AWARDED, {
          selected_application_id: winnerAppEntity.id,
        });
        if (seed.status !== Billboard.STATUS.AWARDED) {
          Billboard.updateStatus(bb.id, seed.status, extra);
        }

        require("../config/database")
          .prepare("UPDATE billboards SET updated_at = ? WHERE id = ?")
          .run(awardDate, bb.id);

        Timeline.create({
          billboard_id: bb.id,
          action_type: Timeline.ACTION_TYPES.AWARD,
          operator: bConfig.publisher,
          description: `已定标：揭榜团队 ${winnerApp.team_name}，综合评分 ${winnerApp.avgScore} 分`,
          extra: {
            application_id: winnerAppEntity.id,
            team_name: winnerApp.team_name,
            score: winnerApp.avgScore,
          },
        });
        tlStmt.run(awardDate, bb.id, Timeline.ACTION_TYPES.AWARD);
        console.log(
          `    🏆 定标揭榜方：${winnerApp.team_name}（${winnerApp.avgScore}分）`,
        );

        if (seed.stageConfig && seed.stageConfig.length > 0) {
          const plannedBase = dayjs(awardDate);
          const stages = seed.stageConfig.map((s, i) => ({
            stage_name: s.stage_name,
            description: s.description,
            planned_date:
              s.planned ||
              plannedBase.add((i + 1) * 15, "day").format("YYYY-MM-DD"),
          }));

          Stage.bulkCreate(bb.id, stages);

          const stageRecords = Stage.findByBillboard(bb.id);

          (seed.completedStages || []).forEach((stIdx) => {
            const s = stageRecords[stIdx];
            if (s) {
              const completeDate = plannedBase
                .add((stIdx + 1) * 12, "day")
                .format("YYYY-MM-DD HH:mm:ss");
              Stage.update(s.id, {
                status: Stage.STAGE_STATUS.COMPLETED,
                actual_date: dayjs(completeDate).format("YYYY-MM-DD"),
                acceptance_result: "PASS",
                acceptance_comment: "阶段交付物齐全，指标达成，同意验收通过。",
                accepted_at: completeDate,
              });
              Timeline.create({
                billboard_id: bb.id,
                action_type: Timeline.ACTION_TYPES.STAGE_ACCEPT,
                operator: bConfig.publisher,
                description: `阶段验收通过：【${s.stage_name}】`,
                extra: { stage_id: s.id, stage_name: s.stage_name },
              });
              tlStmt.run(
                completeDate,
                bb.id,
                Timeline.ACTION_TYPES.STAGE_ACCEPT,
              );
            }
          });

          if (
            seed.currentStageIndex !== undefined &&
            seed.currentStageIndex < stageRecords.length
          ) {
            const curStage = stageRecords[seed.currentStageIndex];
            if (curStage && curStage.status === Stage.STAGE_STATUS.PENDING) {
              const startDate = now
                .subtract(5, "day")
                .format("YYYY-MM-DD HH:mm:ss");
              Stage.update(curStage.id, {
                status: Stage.STAGE_STATUS.IN_PROGRESS,
                actual_date: dayjs(startDate).format("YYYY-MM-DD"),
              });
              Timeline.create({
                billboard_id: bb.id,
                action_type: Timeline.ACTION_TYPES.STAGE_START,
                operator: winnerApp.team_name,
                description: `启动阶段工作：【${curStage.stage_name}】`,
                extra: {
                  stage_id: curStage.id,
                  stage_name: curStage.stage_name,
                },
              });
              tlStmt.run(startDate, bb.id, Timeline.ACTION_TYPES.STAGE_START);
            }
          }

          console.log(
            `    📊 创建 ${seed.stageConfig.length} 个项目阶段（已完成 ${(seed.completedStages || []).length} 个）`,
          );
        }

        if (seed.status === Billboard.STATUS.FINISHED) {
          const finishDate = now
            .subtract(5, "day")
            .format("YYYY-MM-DD HH:mm:ss");
          if (seed.finalResult === "SUCCESS") {
            Timeline.create({
              billboard_id: bb.id,
              action_type: Timeline.ACTION_TYPES.FINISH_SUCCESS,
              operator: "专家组",
              description: `揭榜成功！所有阶段验收通过，指标达成，兑付奖金 ${(seed.rewardPaid / 10000).toFixed(0)} 万元`,
              extra: { paid_amount: seed.rewardPaid },
            });
            tlStmt.run(finishDate, bb.id, Timeline.ACTION_TYPES.FINISH_SUCCESS);
            if (seed.rewardPaid) {
              Timeline.create({
                billboard_id: bb.id,
                action_type: Timeline.ACTION_TYPES.PAY_REWARD,
                operator: bConfig.publisher,
                description: `兑付揭榜奖金 ${(seed.rewardPaid / 10000).toFixed(0)} 万元`,
                extra: { paid_amount: seed.rewardPaid },
              });
              tlStmt.run(
                now.subtract(3, "day").format("YYYY-MM-DD HH:mm:ss"),
                bb.id,
                Timeline.ACTION_TYPES.PAY_REWARD,
              );
            }
          }
        }
      }
    }

    console.log(`    📌 当前状态：${statusText(seed.status)}\n`);
  });

  console.log("🎉 种子数据插入完成！");
  console.log(`📈 共 ${Billboard.all().length} 张榜单`);
  const stats = Billboard.getSummaryStats();
  console.log(
    `   征集中: ${stats.collecting_count}  已定标: ${stats.awarded_count}  攻关中: ${stats.in_progress_count}  已结榜: ${stats.finished_count}`,
  );
};

function statusText(s) {
  const map = {
    COLLECTING: "征集中",
    AWARDED: "已定标",
    IN_PROGRESS: "攻关中",
    FINISHED: "已结榜",
  };
  return map[s] || s;
}

if (require.main === module) {
  seedData();
  process.exit(0);
}

module.exports = { seedData };
