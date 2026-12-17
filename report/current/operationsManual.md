# MG Intelligence Hub：架构设计与操作手册

> 本手册是当前操作依据。设计与审查请先读 [designReview.md](designReview.md)，全部长期文档见 [文档入口](../README.md)。

## 1. 系统总览

MG Intelligence Hub 是面向 MG 医学事务团队的静态情报工作站。它把公开文献、指南/共识、会议、临床试验、监管状态、知识图谱、社区语义层和 MSL 拜访前准备整合到统一网站。

核心原则：

- 公开网站只承载 Git 管理的公开文件，包括必要的 HTML、CSS、JavaScript、JSON 和当前周报 Markdown。
- full 文献底座与大体量中间产物保留在本地。
- 页面通过 `window.MG_*` 数据对象渲染。
- 社区、图谱、Living Answers 和 MSL action 必须保留来源回链。
- 中国大陆 MSL 使用面只提供公开情报和拜访前材料，不记录拜访。

## 2. 系统角色

| 角色 | 职责 |
| --- | --- |
| GitHub Pages | 承载公开主站 |
| Sites 受控部署 | 从同一组 Git 管理的公开文件生成隔离静态部署包 |
| 本地工作站 | 保存 full 文献和中间数据，运行完整重建 |
| Hermes / 本地计划任务 | 调度 full 驱动周更 |
| GitHub Actions（发布验证） | 手动运行测试、静态构建与当前 release 只读校验；不生成或提交数据 |
| GitHub Actions（代码图） | 对同仓代码 PR 输出 advisory 评论；graph-covered 源码进入 `main` 后完整重建 Graph 并在 summary 留证；不读取 full、不生成数据、不阻断合并 |
| AI coding agent | 实现、测试和维护；不替代医学审核 |

## 3. 页面与导航

| 页面 | 文件 | 核心任务 |
| --- | --- | --- |
| 首页（工作台） | `index.html` | 全宽分组扫描本周文献信号与临床试验信号；每张信号卡支持"传递卡"导出；发布状态条查看数据源与更新时间 |
| 情报中心 | `pages/literature.html` | 浏览公开文献、中国情报、会议、临床试验与领域重大事件（新III期/获批/新指南/周更强中试验信号，按时间降序），并按当前标签与筛选条件生成简报；文献证据等级筛选含 I–V 与「指南共识 / 高分综述」两类标签；中国情报支持月份 / 证据等级（含两类标签）/ 新锐分区交叉筛选并重算期刊与机构榜单；临床试验底部常驻「更新进展」，沉淀最近 10 条跨周信号供错过周更时回溯 |
| 诊治格局 | `pages/landscape.html` | 解释竞争定位、诊疗现状章节（中外指南综合框架+分歧分支）、临床问题库（未解决问题+证据回答）、两个独立差异模块（近一年文献主题差异 / 指南共识差异）；领域重大事件时间线已迁移至情报中心 |
| 知识库 | `pages/knowledge.html` | 沉淀层：同心圆概念图（中心 MG + 五环）+ 大白话控制区 + 精读三镜（知识 / 连接 / 思考）；编辑层每周 LLM 校对、人工批准后更新；另有中国医院网络（文章合作 / 作者合作 / 试验执行 / 交叉分层四视角） |
| MSL 工作台 | `pages/msl.html` | China-only 专家检索与拜访前准备 |

历史 URL 由重定向页兼容，不进入主导航。

## 4. 数据架构

### 4.1 两套口径

| 口径 | 权威产物 | 用途 |
| --- | --- | --- |
| 公开滚动层 | `literature-recent.js`、`signals-weekly.js`、`trial-signals-weekly.js`、`china-intelligence.js` | 近期公开证据和分来源信号；`literature-recent.js` 的 PMID 集合是社区 recent 的唯一窗口契约 |
| full / 语义底座 | 本地 full、full index、community、knowledge graph | 全库关系、分类、专家和检索 |

`MG_PUBLIC_ROLLING_COUNT` 表示公开滚动层；`MG_SEMANTIC_FULL_COUNT` 和兼容字段 `MG_TOTAL_COUNT` 表示语义底座。两者不能相互替代。

当前数量、时间和一致性状态只从以下位置读取：

- 首页发布状态条（完整发布状态、数据源与更新时间）；
- `data/pipeline-status.js`；
- `data/release-manifest.js`；
- 对应 `data/*.js` 的 `generated_at` 或摘要字段。

人工文档不复制这些动态数字，因此周更不需要修改本手册。

### 4.2 数据流

```text
公开来源与 tracked caches
  ↓
本地 full / weekly 增量
  ↓
MG-core 与证据门控
  ↓
周更前基线差分，生成本周真实新增 PMID 清单
  ↓
公开滚动层 + 独立来源频道
  ↓
社区语义层 + 知识图谱 + 策展专题 + 中国作者网络
  ↓
前端应用层与发布状态
```

### 4.3 本地文件

以下文件不进入公开部署：

- `data/literature-full.json`
- `data/literature-weekly.json`
- `data/literature-ingest-latest.json`
- `data/communityCorpusPack.jsonl`
- `data/communityAssignments.jsonl`
- `data/.llm_cache/`
- `data/.llm_cost.log`
- `data/archive/`
- `.hermes-audit/`

### 4.4 主要公开产物

| 产物 | 用途 |
| --- | --- |
| `dashboard-data.js` | 工作台近期信号、页面摘要和数据健康 |
| `literature-recent.js` | 近一年 MG-core 滚动浏览池（由本地 full 经 `reclassify-existing-iii.py → split-recent-data.py` 派生）：保留 OCEBM I–V、无等级原始临床研究及无等级综述/评论/HEOR 等可浏览记录；其中指南共识与高分综述写入 `evidence_tag`（不改写 `evidence_level`）并分别赋强/中 `signal_strength` |
| `signals-weekly.js` | 当前周 Signal、证据项和 KOL key points |
| `trial-signals-weekly.js` | 三源试验冻结窗口、逐项裁决、来源内强度与 MG 专家解读 |
| `source-signals.js` | 文献、指南/共识、监管、三源试验注册、会议独立频道 |
| `china-intelligence.js` | 严格 recent 的中国相关文献 |
| `community*.js` | taxonomy、卡片、周更、分配和质量审计 |
| `knowledge-graph.js`、`graphHealth.js` | 图谱、证据矩阵和图谱健康 |
| `knowledgeEditorial.js` | 知识库编辑层：逐概念导语 / 思考问题 / 重点关系解读；每周待审队列见 [知识库编辑层维护](runbooks/knowledgeEditorial.md) |
| `curated-topics.js` | 策展专题（wiki 覆盖层 `wikiTopicCoverage.js` 已退役，不再产出） |
| `china-author-network.js` | 中国医院、作者、合作关系和药物线索 |
| `clinical-trial-sites-network.js` | 中国临床试验分中心医院、同一 NCT 共试边、机制分类与试验明细（不含联系人信息） |
| `china-network-crosslens.js` | 文章×试验交叉分层：按医院 ID join 两图，取交集中位数分四象限 |
| `author-collaboration-network.js` | 第一/通讯作者合作网络：作者节点、共同署名边，仅聚合计数 |
| `expert-profiles*.js` | China-only 前端画像与离线国际分片 |
| `clinical-trials-data.js` | 多注册源临床试验数据 |
| `clinicalTrialsSummary.js` | 工作台临床试验轻量摘要 |
| `conference-data.js` | 会议摘要与 signal-to-kol 结构 |
| `content-modules.js` | MSL 工作台学术与产品内容模块 |
| `pipeline-status.js` | 当前数据与管线状态 |
| `release-manifest.js` | 最近一次完整 required-step 发布证明 |

## 5. 证据与来源边界

PubMed 主文献流必须先通过 MG-core，再通过证据等级分类。证据等级分类由 `scripts/studyClassifier.py` 执行，方法学依据见 [evidenceGrading.md](../reference/evidenceGrading.md)。文献速览公开层（`literature-recent.js`）是近一年 MG-core 全量浏览池：除 I–V 与无等级原始临床研究外，也保留无等级综述、评论、HEOR 等记录供检索；周更管线末尾由 `reclassify-existing-iii.py → split-recent-data.py` 从本地 full 重建该文件，`merge-weekly-literature.py` 的 I–V 门控只约束周增量合入与无 full 的 fallback，不改变发布口径。速览层对指南共识与高分综述写入独立 `evidence_tag`：指南共识固定强信号，高分综述（IF ≥ 10 或新锐 1 区的无等级叙述性综述）固定中信号；两类标签不改写 `evidence_level`，除这两类外其余非原始证据仍不进入信号证据流。文献进入周信号前还有第二道确定性闸门：模型给出 include / background 判断后，`scripts/enrich-literature-narrative.py::apply_decision_evidence_ceiling` 按研究设计二次收口，病例级、非对照、亚组事件不足、单中心描述与体外/计算探索降为背景，并写入可审计的 `ceilingRule` 与原判断字段。这道闸门只读分级结果、不复读原文猜设计，综述里的 case series 视为被纳入研究而非本文设计；触发规则与审计字段口径见 [evidenceGrading.md 的信号纳入决策节](../reference/evidenceGrading.md)。

指南/共识、监管、临床试验注册和会议来源不赋 Oxford 等级，统一通过 `source-signals.js` 保留独立来源身份。临床试验信号另按“试验重要性 × 本轮更新实质性”给出来源内强/中/弱；它表示注册与开发里程碑的跟踪优先级，不与文献证据强度比较，也不代表疗效结论。

所有自动判断均用于筛选、排序、问题发现和拜访前准备；正式医学结论必须核查全文或官方原始来源。

## 6. 社区、图谱和中国作者网络

- 社区语义层的长期规则见 [communitySemanticLayer.md](../decisions/communitySemanticLayer.md)。
- 中国作者医院网络的长期规则见 [chinaAuthorNetwork.md](../decisions/chinaAuthorNetwork.md)。
- 社区允许 `unassigned` 与冲突状态，避免低置信度文献被强行归类。
- 社区“本周新增”和专题“本周新证据”只读取 `literature-ingest-latest.json` 中相对周更前基线真正新增的 PMID；14 天重叠抓取只用于防漏，不计为重复新增。
- 专题的新证据状态按“专题 × 社区”计算：仅传播到该 PMID 的 primary/secondary 社区；专题历史 PMID 作为长期知识底座单独展示。
- 知识库定位为沉淀层：首页更新流与 MSL 拜访准备之后"坐下来"的地方。交互契约：
  - 控制区：只有"找概念"（搜索 / 类别 / 主题）与一条"图上看什么"静态说明（只画最相关的关系、圆点颜色只标药物机制家族），带实时计数、重置与说明抽屉。**没有**关系画法切换或颜色切换——"按篇数"只是热门度排名，按类别染色与同心圆位置重复。
  - 知识地图：同心圆分层——中心 MG 底座，向外人群 / 机制 / 药物 / 结局 / 证据类型五环。只画"最相关"关系（相关度 ≥2、每概念最多 3 条，全图约 118 条）；相关度 = 实际同现篇数 ÷ 按各自篇数的预期。圆点颜色固定按药物机制家族（FcRn / 补体 / B 细胞 / 传统免疫 / 对症 / 救援），非药物概念统一灰色。筛选只让不匹配的概念变淡，不改变布局。
  - 精读区三镜：「知识」= 编辑导语 + **逐节点策展专题白名单**（`knowledgeEditorial.js.topics`，不再使用 `bridge_by_node` 原样铺开的 223 条指派）+ 代表文献；「连接」= 最多 8 条最相关关系（相关度 ≥2）、每条都有定制"这一对怎么读"，下方交叉证据附"证据该看什么"；「思考」= 编辑策展问题 + 自动资产。概念 chip 与速览图圆点只"在图谱中定位"，换概念必须点图谱圆点。
  - 连接镜沿用三段式：左栏选关系，右栏解释两者同现强度并列出一起出现的专题、共同关联的问题与信号，下方展开 `evidence_matrix` 的交叉证据文献清单（references/limitation/证据等级）；证据矩阵未收录的关系回退用边上的代表 PMID 并标注"非完整清单"，不得伪装成完整文献库。收起即退出选关系。
  - 落点规则：信号 / 临床问题 / 指南分歧到概念的"落点"由前端关键词加权匹配推断（专有名词与药物名权重最高，得分达到门槛才计为落点；指南分歧另把与命中机制或人群概念有强特异关联的药物计为间接相关，并注明"经某概念关联"）。落点只用于导航，不代表证据归属。药物的中文显示名只沿用本站药物词典已有的名称，不自拟。
  - 回链与按需加载：编辑层锚点一律指向站内确切位置——`landscape.html?tab=questions&question=<id>`、`?tab=chapters&chapter=<id>`、`?tab=overview&divergence=<gdNN>`、知识库 `?topic=<id>&node=<id>`、首页 `?signal=<id>`；诊治格局侧会定位并高亮对应卡片。指南分歧数据（`landscape-data.js`）、中国作者网络数据（`china-author-network.js`）、试验中心网络数据（`clinical-trial-sites-network.js`）与交叉分层数据（`china-network-crosslens.js`）体积较大，首次用到时才按需加载。
  - 导出与深链：「导出精读卡」输出当前概念的知识 / 连接 / 思考 Markdown（预览 + 复制，全站统一脚注）。深链 `?node=<id>`、`?lens=knowledge|connect|think`、`?topic=<id>`、`?tab=china-network`（会触发联络图数据加载）。
- 社区语义层在知识库前端显示为"主题分类"，仅用于图谱筛选与染色；数据层仍保留 community 命名，两者是同一套产物的显示名与内部名。
- 图谱关系属于 abstract-level 线索，不代表全文级因果。
- 药物标签属于文本相关线索，不代表治疗或疗效判断。

社区视图与证据矩阵页面已下线；社区层在知识库只作为"主题"筛选维度（不再用于图谱染色——颜色现按药物机制家族）；情报中心文献侧栏的社区筛选已移除；communityWeekly/communityAudit 仍随周更产出（诊疗现状滚动层预留数据源，暂无页面消费）。

策展专题层（`curated-topics.js`）自 2026-11-25 起随周更从本地 wiki vault 同步（管线步骤 `sync-wiki-curated-topics`；vault 缺失时保留 last-good）。它是长期话术素材（静态策展知识底座），与每周滚动的文献层分工；前端仍按"静态策展快照"标注来源日期，不使用"本周新证据"角标。新专题只有满足"中文摘要 + 有 PMID + 非低置信"才由 LLM 校对步骤自动纳入节点的专题白名单；被人工收缩掉的低质量条目不自动回滚。

图谱节点和关系状态由 `data/graphHealth.js` 提供；知识库徽标优先跟随发布清单的发布时间，缺失时回退图谱生成时间。中国作者网络的医院数和合作边在知识库页面显示；机构解析率读取 `data/china-author-network.js` 的 `summary.graph_author_hospital_parse_rate`。首页发布状态条不重复展示该解析率。中国医院网络的「试验执行」视角读取 `clinical-trial-sites-network.js`，节点为注册库分中心医院、边为同一 NCT 共现，默认边阈值为 2；该视角禁用药物标签筛选，改用药物机制分类展示，并显式声明仅供参考、不代表学术合作或因果关系。「交叉分层」视角读取 `china-network-crosslens.js`，按医院 ID join 两图后取交集内文章数与试验数的中位数划四象限（双高 / 高文章低试验 / 低文章高试验 / 双低），阈值随周更重算；表格行内可回跳文章或试验视角并选中该医院。四种分层只用于中心筛选，不代表学术合作、疗效或因果关系。「作者合作」视角读取 `author-collaboration-network.js`，节点为第一/通讯作者（姓名 + 医院 ID），边为两人共同署名文献，默认边阈值 2；同名不同医院视为不同作者，连线不代表私人关系或因果。文章视角保留医院级联络图，作者视角是文章大类的作者级补充；试验与交叉视角保持医院级。

## 7. 情报中心与会议

首页工作台承载统一“信号板”，按“文献信号 / 临床试验信号”分组。两组分别提供强度统计、筛选和方法学说明，不跨来源聚合或比较；情报中心不再显示信号 tab。

情报中心保持独立频道：

- 公开文献；
- 中国情报；
- 会议摘要；
- 临床试验。

中国情报标签支持柱形点击交叉筛选：点击「近一年中国相关文献趋势」的月份柱子，按所选月份重算证据等级、新锐分区分布与期刊/机构榜单；点击证据等级或新锐分区柱子，再按该维度重算期刊与机构榜单。三个维度均可多选：同一维度内取并集（如两个月合并命中），跨维度取交集；重复点击同一柱子取消该项，筛选状态条按每个选中值生成 chip，可单独移除或清除全部。被点选维度自身不过滤自己，保证其他柱形仍可继续点选。

所有筛选基于 `data/china-intelligence.js` 的 `filter_index`（近一年中国相关文章级明细，机构维度复用榜单同一套归一化规则；证据类别含 I–V 及指南共识/高分综述标签），初次渲染的期刊/机构/证据数字与原预聚合榜单一致；数据缺少该索引时回退为静态图表与榜单，不显示可点提示。联动只作用于中国情报板块的图表与榜单展示；简报仍按当前标签与侧栏筛选条件生成，不把图表点选状态当作简报筛选条件。

文献信号只使用 `literature-ingest-latest.json` 的 `added_pmids`，窗口起止日期沿用该 ingest manifest，不再按文献最大日期反推“最近 7 天”。信号在首页“文献信号”组呈现，按主题聚合，并保留强度、证据项、证据边界、KOL 讨论问题、PMID、作者和机构线索。文献列表通过 PMID 关联信号强度，可按强、中、弱信号筛选；侧栏证据等级筛选除 I–V 外含「指南共识（强信号）」与「高分综述（中信号）」两个标签项，卡片、统计条、简报与排序按有效证据类别（标签优先于 OCEBM 等级）展示。侧栏主题药物筛选为三选一单选：默认“全部”不筛选；选“仅 efgar 相关”只保留标题/摘要命中 efgar（含 efgartigimod、VYVGART、ARGX-113、艾加莫德）的文献；选“非 efgar”则只保留未命中 efgar 的文献；该状态同时写入简报筛选条件。

页面右上角的简报操作读取当前标签和筛选状态：

- 文献：输出当前筛选的全部文献，不按分页或固定条数裁剪；
- 中国情报：输出全部中国相关文献及证据等级分布，不按固定条数裁剪；
- 会议：输出当前会议模块和摘要筛选，最多列出 50 条；
- 临床试验：输出当前药物、状态、来源和阶段筛选，最多列出 50 个药物管线。

文献列表与中国情报的期刊分区统一采用 EasyScholar `xr` 字段返回的“新锐分区”（如 1 区、2 区），旧中科院分区（CAS/sciBase）已不再使用。简报只在浏览器内生成 Markdown 预览并支持复制。信号简报从首页信号板生成，按文献与试验两节分别解释强/中/弱；情报中心不保存简报、筛选条件或复制历史。

情报中心「领域重大事件」标签位于「临床试验」右侧，按时间降序聚合五类事件：获批/监管、指南/共识、重点药物 II/III 期文献、近 12 个月新启动 III 期、周更强/中试验信号。数据唯一来源为 `source-signals.js`，首次进入标签时惰性加载。「获批/监管」频道 id 仍为 `chinaRegulatory`，但已合并境内与境外监管动态：`data/china-regulatory-status.json`（NMPA/CDE）与 `data/global-regulatory-status.json`（FDA/EU）在 `build-source-signals.py` 构建时并入同一频道，逐条以 `item.source` 标注真实审批机构（NMPA / FDA / EU Commission 等），不以 NMPA 冒充境外获批、也不把境外获批写进 `china-regulatory-status.json`（该文件仍只服务诊治格局的 NMPA 竞争列）。境外条目日期取真实获批日而非核验日。`keyDrugTrialPublications` 频道由 `scripts/common/key_drugs.py` 确定性生成：重点药物清单取自 `landscape-data.js` 的 `all_competitive_matrix` 与 `clinical_pipeline_matrix`，叠加可复核的开发代号与中文名别名；只有标题或 PubMed PubType 明确标注 II/III 期、且标题命中重点药物的试验类文章才进入信息流。综述、荟萃分析、评论、间接比较、真实世界研究、机制研究与生物标志物文章一律排除；摘要里出现的 phase 字样不参与期别判定，避免把引用既往 III 期试验的文章误报成新发表。

会议数据由 `build-conference-data.py` 确定性构建，再由可选 enrich 脚本生成中文摘要和 signal-to-kol 叙事。确定性重建必须保留已经通过校验的 LLM 字段。

无稳定主来源的会议不保留伪完整数据，前端显示待接入状态。

会议源接入方式：AAN 通过 Mirasmart 公开摘要检索页接入，EAN 通过官方 abstract book 接入；AANEM 2026 通过官方 Abstracts Guide 接入。该指南包含两段独立编号：AANEM poster 摘要区（编号 1 起）与 MGFA Scientific Session 摘要区（编号重新从 1 起），因此分别作为 `AANEM 2026` 与 `MGFA 2026` 两个模块入库，摘要 id 前缀分别为 `poster-` 与 `mgfa-`。指南前置的 ANF 奖项页解析后只保留可对齐到 poster 编号的获奖条目，输出在 `awardWinners`。AANEM 摘要作者字段形如 `Name (City, ST)`，国家判定以机构字段为主，并用美国州/加拿大省缩写补判，避免 Cambridge/Birmingham 等美国同名城市被误判为英国。

## 8. MSL 工作台

MSL 工作台是 China-only：

- 前端加载 `expert-profiles-china.js`；
- `expert-profiles-international.js` 不被任何公开页面加载，只供离线分析；该文件仍由 Git 跟踪并可通过 GitHub Pages 公开访问，因此不得包含私有信息；
- `expert-profiles.js` 只作为分片 manifest；
- 专家画像首屏不展示默认候选；搜索框与筛选项均可独立触发检索：仅填搜索词时按相关性排序，仅选筛选项时从全库筛选，两者同时存在时按 AND 收窄；两者均为空时保持空态；
- 研究方向筛选采用后台专长门槛：某专家在该方向发文数达到 `expert-profiles.js` summary 的 `topic_specialty_min_publications`（当前 5 篇）才计入；方向选项显示达标人数，只有至少一位专家达标的方向才出现；门槛由 `scripts/common/expert_outputs.py` 维护；
- 输出是公开证据、话题建议和 PMID 材料；
- 拜访助手选择专家并勾选内容模块后，"导出拜访手卡"按钮可用：以 Markdown 预览 + 复制输出个体化依据、切入点、模块接入、追问问题、近期信号与文献清单，文本尾部带生成时间、数据版本与核对原文提示；
- 原"本月格局行动"面板已撤下（动态洞察信息密度不足，职责由情报中心「领域重大事件」标签承接）；专家画像不再展示"主要合作者"区块（数据契约中无该字段，避免恒空展示）；
- 不保存用户选择、行为或历史。

## 8.1 导出能力基线（field exports）

全站导出统一复用 `common.js` 的 `MgHub.openBriefModal`（预览 + 复制，样式同文献简报模态）与 `MgHub.briefFooter`（生成时间 + release run id + "引用前核对原文；本站不记录任何互动信息"脚注）。当前导出点：

| 位置 | 导出物 | 数据来源 |
| --- | --- | --- |
| 首页信号板 · 每张文献信号卡 | 信号传递卡（核心传递句/为什么值得关注/证据边界/KOL 线索/引文） | `signals-weekly.js` 的 takeaway、talkingPoints（keyMessages/whyKol/refs）、kol_leads |
| 首页信号板 · 每张试验信号卡 | 试验传递卡（阶段/状态变化/本轮更新/为何值得关注/证据边界/官方登记） | `trial-signals-weekly.js` |
| MSL 工作台 · 拜访话题建议 | 拜访手卡（六区块 + 文献清单） | 前端规则引擎实时组装 |
| 知识库 · 精读区 | 精读卡（概念身份 / 编辑导语 / 策展专题要点 / 特异关联 / 近期信号 / 开放问题） | `knowledge-graph.js`、`knowledgeEditorial.js`、`curated-topics.js`、`signals-weekly.js`、`trial-signals-weekly.js`、`clinicalQuestions.js` |

边界：导出即终点——只生成"带出去的材料"，不提供任何同步、回传、回执类入口；业务留痕走公司获批系统。

## 9. 临床试验数据

ClinicalTrials.gov、ChiCTR 和 ChinaDrugTrials 采用不同更新方式，但统一进入 `clinical-trials-data.js` 和 `source-signals.js` 的试验注册频道。三个来源在同一次周一 05:00 周更内连续抓取，再统一构建，且同为每周节奏；`trial-signals-weekly.js` 为每个来源保留自己的最新比较窗口，因此未到更新节奏或来源暂时失败时不会清空 last-good。来源频道同时保留原始 `items` 与门控后的 `weekly_signals`，两者不可互相替代。详细流程见 [clinicalTrialsMaintenance.md](../runbooks/clinicalTrialsMaintenance.md)。

ChinaDrugTrials 从官方检索页全量翻页抓取，并逐条读取详情页补全分期、申办者、首次公示日期和入组信息；平台 RSS 支持 `keywords` 主题过滤，只返回该主题最近 20 条登记，因此周更时作为「新登记早报 + 覆盖度核对」，结果写入飞书周报与 `data/pipeline-status.js`，差分口径为周对周。RSS 不含状态和分期，因此不驱动缓存更新，也不做每日推送。ChiCTR 的阿里云 WAF 挑战由无头浏览器自动求解，`CHICTR_COOKIE` 保留为人工兜底。人工提供的官方导出仍可作为备用导入路径。

ClinicalTrials.gov 每次构建对比上一期快照（`clinicaltrials-weekly-changes-snapshot.json`），把近 7 天新登记、状态变化、结果发布、字段更新和移除提炼为 `clinicalTrialsSummary.js` 的 `weekly_changes`。全部变化作为试验信号候选，不受首页展示条数截断影响。首次运行只建立基线；相同快照重复构建保持零变化。阶段字段统一归一化，公开 JS 和对比快照均使用原子写入。

试验信号先经过严格 MG-core、移除/重复/行政变化排除，再由确定性规则给出 `trialImportance`、`updateMateriality` 和强度上限。关键试验新增或发生高实质更新可为强；关键试验的中等更新、一般试验的高实质更新或战略性早期项目的重要变化可为中；其余真实而有限的开发变化为弱。MG 专家 LLM 只接收结构化注册字段并解释临床/开发意义与证据限制，不得提高强度、改写登记号，或把“结果已上传”“研究完成”写成疗效阳性。首页试验组显示三源变化计数、比较窗口、更新时间与管线矩阵入口；不展示或导出 KOL 追问与 MSL action。完整原始变化继续在临床试验页查看。

`trial-signals-weekly.js.signal_history` 是跨周沉淀层：每次 enrichment 把本周 `signals` 并入历史，按 `candidateId` 去重（同一试验只留最新一条），按 `capturedAt`（收录批次）降序保留最近 10 条，本周无合格信号时保留旧历史且不刷新旧条目的批次日。情报中心临床试验页底部的常驻「更新进展」板块读取该字段，供错过周更的人回溯；它与首页按周刷新的 `signals` 是两处独立展示，卡片保留证据边界与官方登记链接，不额外承载 KOL 追问或 MSL action。新增该字段不改变公开文件契约与发布清单产物列表，只是该文件内容的一部分。

`clinicalTrialsSummary.js.source_updates` 为三源缓存记录稳定 revision，必须同时等于原始缓存的当前语义 revision 和 `trial-signals-weekly.js.source_windows[*].source_revision`；CT.gov 的差分日期还必须与其信号窗口一致。任一来源缓存推进但摘要或信号分析未更新时，公开发布校验失败。来源频道和 `weekly-summary.md` 均在试验 enrichment 之后生成，周报按文献/试验分节并允许合法空试验组，不能沿用旧的纯文献周报逻辑。

药物归并别名以 `build-clinical-trials-data.py` 的 `DRUG_SYNONYMS` 为准，且必须与公开代号一致：`ALXN1720` 只指向 gefurulimab（戈鲁利单抗，III 期 PREVAIL / NCT05556096、儿科 PK/PD / NCT06607627、中国 CTR20232711），`M281` 只指向 nipocalimab；两者过去分别被误并到 ravulizumab 与 batoclimab，已纠正。CT.gov 干预类型为 `COMBINATION_PRODUCT` 时同样抽取药物名，否则 III 期纳米抗体会因无药物标签而整行消失。注册状态按登记库原文展示：PREVAIL 的 26 周随机对照期完成并已发表，但整体状态为 ACTIVE_NOT_RECRUITING（开放标签延长期预计 2027-08-31 结束），不得写成「试验已结束」。

管线矩阵坚持「一药一行」：同一规范药名只决定一个机制分类，分类由药名自身关键词判定、回退时合并该药名下全部研究题名，绝不用单条研究标题兜底（否则同一药会因不同标题拆成两行，研究数与最高阶段失真）。缩写、全称、大小写、中文名与商品名归到同一规范名（如 AZA/azathioprine、`methotrexate`/`Methotrexate`、RTX/rituximab、Inebilizumab/伊奈利珠单抗、Tocilizumab 各注射剂型、IVIg/HIZENTRA、SAR442168/tolebrutininb=Tolebrutinib 且属 BTK 抑制剂而非 IL-6）。同一研究的剂量水平与预处理方案不是独立药物：NCT06371040 的 CD19-BCMA CAR-T Dose 1/2、NCT06958939 的 Dose level 1–4（S103/SENL103）、NCT07154095 的缓释/速释片（吡斯的明）与 CK-2017357 各剂量（tirasemtiv）各并成一行；ChiCTR2600133923 的给药周期片段（"5 treatment cycles"）和 NCT06193889 的清淋预处理（standard lymphodepletion）直接丢弃，不生成药物行。医学身份以公开信息为准：IMVT-1402 是 Immunovant 新一代抗 FcRn 分子，与 batoclimab（=IMVT-1401/RVT-1401/HBM9161/HL161）是两个不同药物，在矩阵中必须各占一行，不得合并。

管线矩阵的「靶点/机制」分组由 `DRUG_CLASS_TERMS` 从归一化药名判定，再用记录层标题兜底；周更信号板与管线矩阵同源但互不回写，信号叙事字段不会写入矩阵。归并必须按公开机制而不是字面拼写：`注射用 GenSci136`（CTR20264227）与 `GenSci136 for injection`（NCT07936084）是同一 BCMA 三聚体、BAFF/APRIL 双拮抗分子，合并为 `GenSci136 (BAFF/APRIL双拮抗)` 并归入 `B细胞/抗CD19/CD20`，与同机制的泰它西普一致；`RC18` 并入泰它西普、`ripertamab` 并入利妥昔单抗、`UCB7665` 并入罗泽利昔珠单抗、`FK506` 并入他克莫司、`IGIV-C` 并入 IVIg。可识别机制的新分子（如 ALXN1830 抗 FcRn、ALXN2050 因子 D、CG001/EA5/IM-101 抗补体、CNP-106/CV-MG01/SHR-2173 免疫调节及 CD19/BCMA 细胞治疗）按机制入现有类；麻醉、清疗预处理、中药、常规护理与靶点未公开者保留「其他」，不强行归类。`PHASE_RANK` 同时接受带空格的 `Phase 1 / Phase 2` 与无空格写法，避免联合期别被降为「未标注」并在矩阵沉底。

失败时保留 last-good cache；不使用低可信第三方数据静默覆盖官方缓存。

## 10. 周更与恢复

本地完整周更：

```bash
bash scripts/run-local-weekly-sync.sh
```

验证模式：

```bash
MG_WEEKLY_DRY_RUN=1 bash scripts/run-local-weekly-sync.sh
```

后台周更从干净的 `main` 开始，只允许自动提交 `data/**`、`pages/**` 和 `index.html` 中已跟踪的生成产物。若构建过程修改 `scripts/**`、`assets/*.js`、`worker/**`、`tests/**` 或其他白名单外路径，任务在 commit 前 fail closed，保留现场等待人工 review。成功 push 后脚本以 push 前远端 SHA 调用 `scripts/refreshReviewGraphAfterPush.sh`；常规数据/HTML 周更记录 `CRG_REFRESH_SKIPPED`，不产生第二次 commit/push。

恢复指定运行：

```bash
python3 scripts/run-weekly-pipeline.py --mode authoritative-full --run-id weekly-example --resume
python3 scripts/run-weekly-pipeline.py --mode authoritative-full --run-id weekly-example --resume --from-step build-source-signals
```

三个模式的边界固定如下：`authoritative-full` 抓取、合并、完整重建并发布；`rebuild-full --reuse-ingest` 只在人工确认复用当前自然周 ingest 时重建；`validate-only` 只读核对当前公开产物和 release manifest。检查点写入 `.hermes-audit/pipeline-runs/`。`merge-weekly` 原子写入本地 `literature-ingest-latest.json`，记录本周累计真实新增与本次更新 PMID；同一自然周重跑累积新增，跨周自动清空。

完整发布使用集中维护的公开产物白名单，检查声明的全局变量、社区分片、文献/社区 recent PMID 集合、信号 ingest 口径、工作台计数和 release hash。required 步骤全部成功后才更新 `release-manifest.js`；状态生成与清单采用两遍收口，使 `pipeline-status.js` 的一致性结论也进入最终哈希。活动页面的 CSS、脚本和数据 URL 同步使用该 run id 作为缓存版本。当前公开 JS 与清单出现哈希不符、缺失或未入清单时，首页和数据状态显示发布漂移，不再沿用历史“完整发布成功”。optional 步骤失败只记录 warning 并按其定义使用 fallback。

发布验证 workflow 仍仅手动 `workflow_dispatch`，运行测试、`validate-only` 和静态构建；权限为只读，不替代本地 full 驱动周更，也不会提交局部生成结果。PR 代码图 workflow 由同仓代码 PR 触发，只对 `scripts/**`、`assets/*.js`、`worker/**` 和 `tests/**` 输出 advisory 评论。Post-push Graph workflow 在这些源码或 Graph 配置进入 `main` 后完整重建一次并把证据写入 summary；两个 workflow 都不读取 full、不生成 `data/**`、不更新 release manifest，也不以风险分数阻断合并。

发布状态条中的“更新时间”优先读取产物自身 `generated_at`、`last_verified` 或 `snapshot_date`，不以文件 mtime 伪装数据新鲜度。公开 rolling 权威源固定为 `literature-recent.js`；社区 recent 只用于覆盖核对。过期来源显示黄色 warning，缺失或错误显示红色。

## 11. 文档与自动报告

文档生命周期由 `AGENTS.md`、[report/README.md](../README.md) 和自动测试共同约束：

- `report/` 根目录只允许文档索引；
- 当前说明、路线图、runbook、参考和架构决定分目录保存；
- 自动报告写入 `.hermes-audit/reports/`；
- 默认覆盖 `*Latest.md`，不按日期无限生成；
- 当前数量只进入数据状态产物，不进入人工文档；
- 历史方案由 Git 历史保存。

## 12. 开发约定

- 原生 HTML/CSS/JavaScript 保持零前端编译步骤。
- 文件名和变量名使用英文 camelCase，代码注释使用中文。
- 页面动态文本必须 escape，外链必须经过 safe URL helper。
- 大文件使用懒加载或分片。
- Python 数据写入优先使用 `scripts/common/io.py` 的原子写入。
- API key 只从环境变量读取。
- 修改主导航时同步所有主页面。
- 代码 review 遵循 [Code Review Graph 审查流程](../runbooks/codeReviewGraph.md)：图谱可用时先做变更与影响分析，再读 diff、核对动态契约并运行测试；CRG 不可用时降级为源码检索和测试。
- 用户批准的源码修改成功 push 或上线后，调用仓库 Skill `$refresh-review-graph` 在已推送 commit 上完整重建本地图谱并做二次影响检查；Skill 不替代 push 授权，失败必须在交付结果中披露。
- 已获准运行的后台发布器在单次 push 后调用同一共享 Graph 脚本；自动提交严格限制在声明的生成产物白名单，任何源码漂移都必须转入人工 review。

## 13. 验证

```bash
python3 -m pytest -q
python3 -m py_compile scripts/*.py scripts/common/*.py
for file in assets/*.js scripts/*.js; do node --check "$file" || exit 1; done
node scripts/verifyFrontendRender.js
bash scripts/build-sites-static.sh
git diff --check
```

`verifyFrontendRender.js` 用 jsdom 真实执行诊治格局、情报中心、MSL 工作台与知识库页面脚本，覆盖 `pytest` 静态契约测不到的渲染函数（分组章节、两侧语料、差异卡片、五类事件时间线、知识库同心圆地图 / 选中联动 / 三镜 / 选关系 / 导出 / 编辑层 / 深链）；`tests/test_frontend_render_smoke.py` 把它接入测试套件，node / jsdom 不可用时跳过。

上线后另跑 `python3 scripts/verifyOnlineRelease.py`：按 `release-manifest.js` 的 sha256 逐一核对线上公开产物，并核对 5 个活动页面的 `?v=` 资源版本与 run_id 一致；任一漂移或读取失败即非零退出。GitHub Pages 部署可能瞬时失败，push 成功不等于站点已切换，这一步是上线闭环的凭据。

## 14. 后续建设方向

1. 按 `roadmap/decisionIntelligencePlan.md` 串行推进 Decision Brief、Claim–Evidence、Evidence Delta、中国证据和质量标签。
2. 持续提高来源覆盖、引用回验和发布一致性。
3. 保持公开静态架构，只有明确触发条件出现时才评估窄职责后端。
4. 持续抽样审计 MG-core、证据分级、社区边界和机构归一化。

## 15. 诊疗现状与临床问题（知识产物与周更审查）

两个栏目均位于诊治格局，取代原 Living Answers；知识库精读区的"知识"镜可显示完整策展专题，`?topic=<id>` 深链可直接进入对应专题并展开（含历史来源链接的兼容）。

- **诊疗现状**（`data/treatmentChapters.js`）：7 个章节（治疗目标/激素/靶向定位/抢救/胸腺/眼肌型/可及性），综合 34 份中外指南语料（`guideline-divergence.json` 已回验立场卡），分歧以「中国 / 国际」分支呈现。每条陈述带角标，章末列参考文献；英文 PMID 文献回链 PubMed，指南与中文文献不生成链接。
- **临床问题**（`data/clinicalQuestions.js`）：4 个方向共 10 个未解决临床问题（FcRn 5 + 补体与抢救 2 + 特殊人群与长期管理 2 + 血清阴性 1），含未解决点、当前答案要点与 stance 分级（可谨慎回答/证据不足）。
- **内容来源与生成**：`scripts/build-landscape-knowledge.py` 内置策展内容；文献标题/期刊一律按 PMID 从 `literature-full.json` 反查（查不到即 fail closed），不手写引文。每次重建确定性输出，管线步骤 `build-landscape-knowledge`。
- **周更审查接口**：`scripts/review-landscape-knowledge.py`（管线 optional 步骤）读取 `literature-ingest-latest.json` 的真实新增 PMID，**仅 I/II 级证据**进入候选，按章节/问题关键词匹配，写入 `data/landscapeKnowledgeReview.js`（`MG_KNOWLEDGE_REVIEW`）。前端在对应章节/问题下显示"本周候选新证据（待确认）"。**候选不自动并入正文**；人工确认后编辑 `build-landscape-knowledge.py` 内容并重建。
- **滚动口径**：正文（章节陈述、问题与答案要点）为人工策展、版本化；滚动更新通过候选队列提示，问题可新增/修订/退役。LLM 仅可做重要性评分建议（`--llm`），不得自动改写正文或生成医学结论。

## 16. 中外差异两块模块（更新节奏不同）

诊治格局有两个**互相独立**的差异模块，不要合并成一块，因为更新节奏根本不同：

| 模块 | 回答的问题 | 更新节奏 | 数据源 | 失败影响 |
| --- | --- | --- | --- | --- |
| 近一年中外文献主题差异 | 中外**正在研究什么、证据类型结构差在哪** | 随文献周更确定性重算，滚动近一年窗口前移 | `data/china-foreign-themes.json` | 页面保留上一窗口并标黄「窗口已 N 天未更新」 |
| 中外指南共识差异 | 中外**规定该怎么做** | 周更发现新指南后联动刷新；全量 16 维立场重提取仍人工执行 | `data/guideline-divergence.json` | 页面继续显示上一版语料与生成时间 |

页面用两个独立面板呈现：滚动模块带青绿顶条与 `⟳ 周更滚动` 标签，指南模块带靛蓝顶条与 `◈ 新指南周更联动` 标签；每个面板头部有自己的状态条和元信息行（窗口/语料/生成时间/更新方式），互不引用对方的数字。

**近一年中外文献主题差异**（`scripts/analyze-china-foreign-themes-yearly.py`，确定性无 LLM）：

- 窗口为 `literature-recent.js` 滚动近一年公开层（约 846 篇），按 `china_related` 分中外两组；两侧标签统一为**「中国」与「国际」**；
- 主题聚合使用 18 主题受控关键词规则表（按优先级匹配 title/keywords/study_types），**篇数全部由代码计算**；疾病负担、卫生经济与患者报告结局合并为「价值与结局证据」主题；
- 归纳 5 条差异（诊断分型、价值与结局证据、危象呼吸管理、新型细胞/靶向疗法、特殊人群），叙事为策展内容（近一年口径，版本 rule-based-yearly-v1），脚本按数据挑选前 5 条并注入实时篇数；中国领先主题不足时保底换入；
- 置信度规则：两侧各 ≥10 且差距 ≥10 为 high，一侧 <5 为 low，其余 medium；一侧 0 篇在年度窗口内才有"长期缺位"含义，页面固定展示 `scope_note`；
- 周更确定性重算（required 步骤，无 LLM 成本），替换原 LLM 近一月分析（`analyze-china-foreign-themes.py` 保留在仓库备查）；
- 篇数按钮点开为悬浮弹窗，列出该侧窗口内全部 PMID（标题、期刊、PubMed 链接）。

**中外指南共识差异 Top 10**（`scripts/guideline-stance-extract.py` + `scripts/analyze-guideline-divergence.py`）：

- 逐份指南按 16 个维度提取立场卡，每张卡必须带原文逐字引文；
- **面向读者的文本一律用可读短名**（如「中国 2025 MG 指南」「英国 2025 MG 指南」），短名由 `scripts/common/guidelineLabels.py` 按文件名规则生成；`g01`–`gNN` 只是语料内部代号，仅保留在 `evidence[].doc` 与 `corpus[].key` 用于溯源，不得出现在标题、立场、影响、动作或语料清单里。命名规则调整后用 `--relabel-only` 就地修正，不必重跑 LLM；
- 维度级中外比对后合并排序为 Top 10，每条给出中国/国际立场、为什么重要、医学部动作和可展开的原文引文；
- 引文按 NFKC 规范化回验原文，结果标记「逐字命中 / 部分命中 / 待核对」，面板元信息行显示整体回验率；
- 语料清单在折叠区展示，只分中国 / 国际两组（中国台湾语料并入中国侧），含年份和更新触发条件；
- **周更联动、结论审慎**：周更发现新指南时刷新语料与三个板块；只有拿到全文且逐字引文回验通过才改写结论，全量 16 维立场重提取仍人工执行，避免每周重算数十份 PDF。

「诊疗现状」的「靶向生物制剂定位」按三层组织：总定位 → 按机制分类（FcRn 拮抗剂 / 补体 C5 抑制剂 / B 细胞与 BAFF-APRIL 轴）→ 重点药物；efgartigimod 单列各指南 / 共识的推荐定位，每条陈述带语料角标。中外指南共识差异的语料清单只分中国 / 国际两组，中国台湾语料并入中国侧。

两块内容都来自公开全文或摘要，只作为医学信息与证据生成的线索；对外表述前必须核对原文，abstract 级差异不能直接当成诊疗结论。完整流程见 [monthlyDivergenceAnalysis.md](../runbooks/monthlyDivergenceAnalysis.md)。

## 17. 指南/共识周更联动三板块

网站涉及指南共识的三个既有板块共用一份权威缓存 `data/guideline-consensus-cache.json`，不再另设展示面板：

| 板块 | 位置 | 刷新产物 |
| --- | --- | --- |
| 中外指南共识差异 | `pages/landscape.html` | `data/guideline-divergence.json` → `data/landscape-data.js` |
| 诊疗现状（含临床问题） | `pages/landscape.html` | `data/treatmentChapters.js` / `data/clinicalQuestions.js` |
| 领域重大事件 | `pages/literature.html` | `data/source-signals.js` |

周更链路：`sync-guideline-consensus.py`（对 `literature-recent.js` 全量重扫、按 PMID 幂等写入、不依赖当周抓取窗口）→ `refresh-guideline-views.py`（比对 `data/guideline-view-state.json` 找出新增 PMID）→ `build-frontend` / `build-landscape-knowledge` / `build-source-signals`。`trials-only` 模式同样接了这两步；无新增指南时刷新步骤直接 no-op，保持 last-good；公开文献层不可读时也保留上一版缓存，不阻塞发布。

证据边界：`refresh-guideline-views.py` 只有在拿到全文（`--full-text` 或 scratch `texts/gNN.txt`）且有 `data/guideline-stance-deltas.json` 中经人工/LLM 审阅的增量立场卡时才改写结论；每条新增引文按 NFKC 规范化逐字回验，任一引文无法回验即整体失败、不写坏数据。仅有 PubMed 摘要时只把 PMID 登记进 `pending_full_text`，并刷新三个板块的元信息与时间线，不臆造诊疗结论。全量 16 维立场重提取仍按 [monthlyDivergenceAnalysis.md](../runbooks/monthlyDivergenceAnalysis.md) 人工执行。

识别规则见 `scripts/common/guideline_consensus.py`：除 PubMed Guideline / Practice Guideline PubType 与 `study_types` 标签外，题名本身是指导性文件（如 “Practical Guidance … Expert Opinion Paper”、expert consensus、position statement）也放行——PubMed 常把专家共识只标成 Journal Article，`study_types` 还可能被误标为 Single Arm。所有候选仍须通过 MG-core 二次门控，避免把正文提到 guideline 的论文误路由。

`source-signals.js` 的 `guidelineConsensus.sync.linked_views` 显式登记上述三个板块与产物，`refresh_step` 指向刷新脚本，便于审计。

本次德国共识（PMID 42717567，Eur J Neurol 2026;33:e70747）按此链路全文入库为 `g35`：修订了 gd01 / gd08 国际侧口径（启动门槛从难治性转向活动性导向、补体抑制剂适用指征与 12 周应答评估），在诊疗现状 targeted 章节增补带角标的启动路径、转换与证据边界陈述，并进入领域重大事件时间线。审阅结论与逐字引文登记在 `data/guideline-stance-deltas.json`。中国 2025 MG 指南（`g23`）的 wiki 全文（PDF / MD）也已入库本地语料目录：据此修订了诊疗现状的靶向生物制剂四类分类与 efgartigimod 分层定位（适用人群与用法、达标 / 升级治疗、场景与人群边界），并给 gd01 补入逐字回验引文。中国 2026 抗体药物药学共识（`g31`）的 wiki PDF 全文亦已入库并核对：其「1a，强推荐」出自 JBI 2014 干预性证据分级的推荐意见 1（4 类适用情形），与 2025 指南的「Ⅰa 级证据 / A 级推荐」是药物适用性 / 药学管理与治疗线位两个不同维度，不是同一条推荐被挂错文件。

**中文期刊共识（无 PMID）**：`生物靶向制剂治疗重症肌无力专家共识（2026版）`（中国神经免疫学和神经病学杂志 2026;33(5):533-543，DOI 10.3969/j.issn.1006-2963.2026.05.001）为国内首部靶向药专项共识，官方推文即全文。中文期刊无 PMID，采用稳定合成 id `CN-MG-2026-BIOTARGET` 作主键（`id_type=synthetic_non_pubmed`），url 指向官方推文；记录带 `study_types=["Guideline","Consensus"]`，使其在 `sync-guideline-consensus.py` 全量重扫时通过识别并幂等保留，不被冲掉。全文语料落 `~/.hermes/cache/scratch/guidelines/texts/g36.txt`（逐字回验底本），PDF 与 64 条参考文献落同目录 `g36_pdf_supplement.txt`（本地、不进公开前端）。按增量立场卡入库为 `g36`：修订 gd01 / gd02 / gd08 中国侧口径（三类靶向药按起效速度分层、MSE 达标与减量路径、补体抑制剂获批与医保），诊疗现状 targeted 章节增补带角标的共识定位与 efgartigimod 用法陈述，临床问题库补 MSE 终点引用，并进入领域重大事件时间线。6 条新增引文逐字回验，全部命中（当前 49/49）。

验证：`tests/test_landscape_sync_interfaces.py` 覆盖别名纠错、II/III 期门控、指南识别、缓存幂等、三板块 link、全文增量刷新与周更步骤接线。
