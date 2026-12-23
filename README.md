# MA-MG-HUB

**MG Intelligence Hub** 是面向重症肌无力（myasthenia gravis, MG）医学事务工作的静态学术情报工作站。它把 PubMed 文献、指南/共识、监管与临床试验注册、会议摘要、知识图谱、编辑策展和 MSL 拜访前准备组织为可追溯的公开信息，服务中国大陆 MSL 的公开学术情报、专家证据检索和拜访前材料准备。

- 线上站点：<https://reiger-luo.github.io/MA-MG-HUB/>
- 文档入口：[report/README.md](report/README.md)
- 5 分钟设计与审查入口：[report/current/designReview.md](report/current/designReview.md)
- 当前操作手册：[report/current/operationsManual.md](report/current/operationsManual.md)
- 周报素材：[data/weekly-summary.md](data/weekly-summary.md)

本站是公开证据的决策支持和拜访准备来源，**不记录拜访**，不提供随访、CRM、互动历史、私有后端或浏览器持久化功能。自动分级、关联与叙事只用于筛选、排序和线索发现；正式医学结论必须核对全文或官方原始来源。

## 项目定位

MA-MG-HUB 重点回答：

- 本周有哪些值得关注的 MG 文献信号和临床试验信号，它们的强度与证据边界是什么？
- 近期公开文献、中国相关证据、会议摘要和临床试验各有哪些变化？
- 竞品如何定位，中外指南在诊疗上怎么说、差异在哪，哪些临床问题还没有定论？
- 刷完更新流、做完拜访准备之后，这些线索落在哪些概念上，概念之间怎么连接，还有哪些问题没有定论？
- MSL 拜访专家前应准备哪些证据、话题和材料？
- 当前数据产物和完整发布是否一致、是否健康？

## 页面

| 页面 | 文件 | 核心任务 |
| --- | --- | --- |
| 首页（工作台） | [index.html](index.html) | 发布状态条、本周关键指标，以及文献 / 临床试验分组信号板 |
| 情报中心 | [pages/literature.html](pages/literature.html) | 浏览公开文献、中国情报、会议资讯、临床试验与领域重大事件，并按当前上下文生成简报 |
| 诊治格局 | [pages/landscape.html](pages/landscape.html) | 竞争格局、近一年中外文献主题差异、中外指南共识差异、诊疗现状与临床问题 |
| 知识库 | [pages/knowledge.html](pages/knowledge.html) | 沉淀层：同心圆概念图、精读三镜（知识 / 连接 / 思考）、编辑策展层与中国医院网络四视角 |
| MSL 工作台 | [pages/msl.html](pages/msl.html) | China-only 专家画像、内容模块、拜访话题建议与拜访手卡导出 |

历史页面 `pages/materials.html`、`pages/outputs.html`、`pages/progress.html` 重定向至 MSL 工作台，`pages/competitive.html` 重定向至诊治格局，仅用于兼容旧链接。

### 首页 · 工作台

- **发布状态条**：展示完整发布状态、公开滚动层与语义底座摘要、数据源更新时间。
- **本周关键指标**：本周信号（文献 / 试验）、近一年中国证据与招募中试验。
- **信号板**：分为「文献信号」与「临床试验信号」两组，各自提供强度统计、筛选和口径说明，不跨来源聚合或比较。每张信号卡可导出「传递卡」，首页「导出简报」按文献 / 试验两节生成 Markdown 预览。

### 情报中心

五个标签页并列，互不混用来源身份：

- **文献速览**：近一年 MG-core 公开浏览池；证据等级筛选含 I–V 与「指南共识（强信号）」「高分综述（中信号）」两类标签；主题药物筛选支持全部 / 仅 efgar 相关 / 非 efgar。
- **中国情报**：近一年中国相关文献趋势，支持月份、证据等级、新锐分区交叉筛选（同维度取并集、跨维度取交集），并联动重算期刊与机构榜单；数据缺失时回退为静态展示。
- **会议资讯**：AAN、EAN、AANEM、MGFA 等会议摘要池、国家 / 地区投稿结构、研究类型结构与主题药物筛选。
- **临床试验**：ClinicalTrials.gov、ChiCTR、ChinaDrugTrials 三源试验筛选与管线矩阵；底部常驻「更新进展」，展示跨周沉淀的最近 10 条试验信号。
- **领域重大事件**：按时间降序聚合获批 / 监管、指南 / 共识、重点药物 II/III 期文献、近 12 个月新启动 III 期、周更强 / 中试验信号五类事件，均可回链原始来源。

页面右上角「导出简报」跟随当前标签和筛选状态生成**当前上下文简报**（Markdown 预览 + 复制）：文献与中国情报不按固定条数裁剪，会议与临床试验最多列出 50 条。

### 诊治格局

- **竞争格局矩阵**：扫描中国已获批治疗选择，按靶点 / 剂型、获批情况、适应症和近一年 abstract 证据厚度横向比较。
- **近一年中外文献主题差异**：周更滚动窗口，篇数由受控主题规则聚合（非 LLM 计数），两侧统一表述为「中国 / 国际」。
- **中外指南共识差异**：周更发现新指南后联动刷新，逐条展示立场、影响、动作与逐字回验引文。
- **诊疗现状**：综合中外指南语料，按总论、机制分类和重点药物（含 efgartigimod 各指南定位）组织，分歧以中国 / 国际分支呈现，每条陈述带角标引用。
- **临床问题**：未解决临床问题、当前答案要点与证据立场分级。

### 知识库

知识库是「沉淀层」：首页刷完更新流、MSL 做完拜访准备之后，回到这里精读概念、理解连接、思考未决问题。

- **知识地图与精读**：同心圆概念图（中心 MG 底座，外圈为人群、机制、药物、结局、证据五环），只画「最相关」关系（实际同现 ÷ 按各自篇数预期的倍数），圆点颜色固定按药物机制家族，非药物节点为灰色。控制区只保留「找概念」与口径说明。
- **精读三镜**：
  - **知识**：编辑导语、逐节点策展专题白名单与代表文献；
  - **连接**：最相关关系、每条关系的定制解读，以及交叉证据的「证据该看什么」；
  - **思考**：编辑策展问题与自动资产补充。
- **编辑层**：`data/knowledgeEditorial.js` 提供概念导语、思考问题与关系解读，每周由 LLM 校对，严格校验通过后自动更新；自动资产只作补充。
- **中国作者联络图**：中国医院网络包含文章合作、试验执行、交叉分层、作者合作四个视角。试验执行是中心级共试图，不是作者联络图，且不包含联系人姓名、电话或邮箱。
- 支持「导出精读卡」及 `?node=`、`?lens=`、`?topic=`、`?tab=china-network` 等深链。

### MSL 工作台

- **China-only 专家检索**：前端只加载 `data/expert-profiles-china.js`；可按中国作者、机构或学术兴趣关键词搜索，也可按研究方向（后台发文门槛）、机构、省份、发文量、近 3 年活跃筛选；搜索与筛选同时存在时按 AND 收窄。
- **拜访前准备**：组合学术 / 产品内容模块，生成拜访话题建议、匹配结果与 PMID 清单。
- **导出拜访手卡**：选择专家并勾选模块后，以 Markdown 预览 + 复制输出个体化依据、切入点、模块接入、追问问题、近期信号与文献清单。
- 不保存任何专家选择、筛选条件、行为或历史。

## 数据架构

网站同时维护两个用途不同的口径：

| 口径 | 权威产物 | 用途 |
| --- | --- | --- |
| 公开滚动层 | `literature-recent.js`、`signals-weekly.js`、`trial-signals-weekly.js`、`china-intelligence.js` | 工作台、情报中心、信号板与中国情报；`literature-recent.js` 的 PMID 集合是社区 recent 的唯一窗口契约 |
| full / 语义底座 | 本地 full、`literature-full-index.js`、community、knowledge graph | 全库关系、社区归类、知识图谱与专家画像 |

独立来源频道（指南 / 共识、监管、三源试验注册、会议、重点药物 II/III 期文献）统一由 `data/source-signals.js` 承载，不冒充 Oxford 文献证据。

当前数量、生成时间和发布一致性属于**动态数字**，不写入本文档，统一查看：

- 首页发布状态条（数据源与更新时间）；
- `data/pipeline-status.js`；
- `data/release-manifest.js`；
- `data/weekly-summary.md` 及对应 `data/*.js` 的 `generated_at` 等摘要字段。

数据流：

```text
PubMed · 指南/共识 · 监管（NMPA/CDE、FDA/EU）· ClinicalTrials.gov · ChiCTR · ChinaDrugTrials · 会议（AAN / EAN / AANEM / MGFA）
  ↓
本地 full 与 tracked last-good caches
  ↓
MG-core 门控 + 证据等级 I–V 分级；指南/共识、监管、注册、会议保留独立来源频道
  ↓
公开滚动层 / 独立来源频道 / 社区语义层 / 知识图谱 / 编辑策展 / 中国医院网络
  ↓
首页工作台 / 情报中心 / 诊治格局 / 知识库 / MSL 工作台
```

公开网站只部署必要的 HTML、CSS、JavaScript 和 JSON。full 文献、weekly 临时输入、LLM 缓存、成本日志和详细审计保留在本地。

## 核心边界

- PubMed 主文献流先通过 MG-core，再按 OCEBM 2011 v2.1 进行证据分级；文献速览保留近一年 MG-core 全量浏览池，指南共识与高分综述以独立 `evidence_tag` 标注强 / 中信号，不改写证据等级；除这两类外的非原始证据不进入信号流。
- 指南 / 共识、监管、注册和会议保留独立来源频道，不赋 Oxford 等级。三源试验信号按「试验重要性 × 本轮更新实质性」给出来源内强 / 中 / 弱，不与文献强度比较，也不代表疗效结论。
- 本周新增只取 `literature-ingest-latest.json` 的 `added_pmids`；社区与专题的「本周新增」使用同一 PMID 口径。
- MSL 前端只加载 `expert-profiles-china.js`；`expert-profiles-international.js` 没有页面加载路径，只供离线分析。该 tracked 文件仍可通过 GitHub Pages 公开访问，因此只能包含公开元数据。
- 页面不采集拜访记录、团队反馈、内部专家标签或任何需要登录保存的数据。
- 知识库的「落点」与「关联」由关键词加权推断，「最相关」是扣除各自篇数后的同现倍数；两者只用于导航，不代表证据归属或因果。
- GitHub Actions 不持有 full，也不生成公开数据：发布验证工作流只做手动只读校验，PR 代码图工作流只输出 advisory 评论，post-push 工作流只重建 Graph 并留证，均不得覆盖 last-good 产物。

## 本地查看

```bash
python3 -m http.server 8000
```

然后访问 `http://localhost:8000/`。

## 周更与发布

本地完整周更：

```bash
bash scripts/run-local-weekly-sync.sh
```

仅验证、不提交：

```bash
MG_WEEKLY_DRY_RUN=1 bash scripts/run-local-weekly-sync.sh
```

后台周更只自动提交 `data/**`、`pages/**` 和 `index.html` 中已纳入版本控制的生成产物；若管线意外修改源码或其他路径，任务会在 commit 前停止并等待人工 review。成功 push 后，同一任务调用共享 post-push Graph 脚本：常规数据 / HTML 周更输出 `CRG_REFRESH_SKIPPED`，只有 graph-covered 源码变更才完整重建，不产生第二次提交或 push。

可恢复管线：

```bash
python3 scripts/run-weekly-pipeline.py --mode authoritative-full --run-id weekly-example
python3 scripts/run-weekly-pipeline.py --mode authoritative-full --run-id weekly-example --resume
python3 scripts/run-weekly-pipeline.py --mode authoritative-full --run-id weekly-example --resume --from-step build-source-signals
```

- `authoritative-full`：抓取、合并、完整重建并发布。
- `rebuild-full --reuse-ingest`：仅在明确复用当前自然周 `literature-ingest-latest.json` 时使用。
- `validate-only`：只读核对当前公开产物与 release manifest。

检查点写入 `.hermes-audit/pipeline-runs/`。只有完整公开产物契约全部生成、跨产物口径校验通过后，才更新 `data/release-manifest.js`；同一 run id 同时写入活动页面资源 URL，降低 HTML、脚本与数据的缓存混版风险。

上线后可运行 `python3 scripts/verifyOnlineRelease.py`，按 manifest 的 sha256 逐一核对线上产物并检查活动页面资源版本。

维护流程：

- 临床试验数据：[临床试验数据维护](report/runbooks/clinicalTrialsMaintenance.md)
- 中外差异分析：[中外证据与指南差异月度分析](report/runbooks/monthlyDivergenceAnalysis.md)
- 知识库编辑层：[知识库编辑层维护](report/runbooks/knowledgeEditorial.md)
- 发布漂移修复：[Release Manifest 漂移修复](report/runbooks/releaseManifestRepair.md)

## 技术栈与项目结构

- 前端：原生 HTML / CSS / JavaScript，零前端编译步骤
- 数据加载：`window.MG_*` 全局对象
- 数据管线：Python 3.11+
- 主发布：GitHub Pages
- Sites 受控部署构建：`scripts/build-sites-static.sh`
- 自动化：本地 / Hermes full 驱动周更；GitHub Actions 手动只读发布验证（Release Validation）、同仓 PR 代码图 advisory 审查、`main` 源码 push 后 Graph 重建

```text
index.html        首页（工作台）
pages/            情报中心、诊治格局、知识库、MSL 工作台及历史重定向页
assets/           前端样式与页面脚本（原生 JS）
data/             公开数据产物与 tracked last-good 缓存
scripts/          数据抓取、构建、发布校验与周更管线
tests/            pytest 契约与回归测试
report/           长期文档：current / roadmap / runbooks / reference / decisions
worker/           Sites 静态站入口
```

## 质量检查

```bash
python3 -m pytest -q
python3 -m py_compile scripts/*.py scripts/common/*.py
for file in assets/*.js scripts/*.js; do node --check "$file" || exit 1; done
node scripts/verifyFrontendRender.js
bash scripts/build-sites-static.sh
git diff --check
```

`verifyFrontendRender.js` 用 jsdom 真实执行诊治格局、情报中心、MSL 工作台与知识库页面脚本，覆盖 `pytest` 静态契约测不到的渲染、交互和导出路径。

## 代码审查

仓库使用项目级 `.codex/config.toml` 接入固定版本的 `code-review-graph`，用于辅助识别调用关系、影响半径和测试关系。`data/**` 生成产物不进入代码图；HTML/CSS、`window.MG_*` 动态契约、发布一致性和医学边界仍由直接源码检查与现有测试验证。

本地 review 前可运行：

```bash
code-review-graph update --brief
code-review-graph detect-changes --brief --base origin/main
```

同仓分支 PR 的代码图 workflow 只给出 advisory 评论，不阻断合并，也不替代发布验证。用户批准的源码修改成功 push 后，仓库 Skill `$refresh-review-graph` 通过 `scripts/refreshReviewGraphAfterPush.sh` 在已推送 commit 上完整重建本地图谱；同一共享脚本也供已授权的后台发布器在单次 push 后做条件刷新。graph-covered 源码进入 `main` 后，独立 workflow 会再次完整重建并留下 summary。首次准备、review 顺序、上线后闭环、结论格式和降级方式见 [Code Review Graph 审查流程](report/runbooks/codeReviewGraph.md)。

## 文档与审计

- `report/` 只保存当前文档、路线图、runbook、长期参考和架构决定。
- 自动报告统一写入 `.hermes-audit/reports/`，默认覆盖 `*Latest.md`。
- 历史方案和已完成审查由 Git 历史保存，不留在当前文档树。
- 文档生命周期由 `AGENTS.md` 和 `tests/test_document_lifecycle.py` 自动约束。

## 医学与安全边界

- 图谱、社区、诊疗现状、临床问题和简报主要基于 title / abstract / metadata，不能替代全文医学审核。
- 自动证据分级只用于筛选与排序，正式医学材料必须核查原文。
- 药物、机构和合作关系标签是公开证据线索，不代表因果、疗效判断或内部评价。
- API key 只从环境变量读取，不进入前端、报告或公开数据。
