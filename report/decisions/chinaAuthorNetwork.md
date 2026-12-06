# 架构决定：中国作者医院网络

状态：已采用

生效日期：2026-07-12

## 背景

网站需要从公开文献中回答中国 MG 证据由哪些医院和作者产生、机构之间如何合作，以及相关文献涉及哪些治疗线索。该模块是公开证据导航，不是内部 KOL 评级或联系方式数据库。

## 决定

1. 网络仅纳入中国相关文献与可归一化的中国医院节点，不构建全球作者关系网。
2. 地理热力图可使用全部作者 affiliation；医院节点的联络作者统计使用第一作者和通讯作者。
3. 医院合作边由同一篇文献中的第一作者/通讯作者医院共现生成，权重为去重 PMID 数。
4. affiliation 必须先归一到 hospital-level canonical institution；大学或医学院不能在证据不足时自动并入附属医院。
5. 港澳台保留为独立筛选层，不混入默认中国大陆主图。
6. 数据层保留权重至少为 1 的合作边，前端可提供更高阈值和节点邻域筛选。
7. 药物标签使用共享词表进行文本级匹配，只表示相关线索，不表示干预、疗效或因果结论。
8. 当前医院数、边数和解析率由 `data/china-author-network.js` 生成。知识库页面显示医院数和合作边；解析率保留在 `summary.graph_author_hospital_parse_rate`，不在本决定文档中复制动态数字。

## 权威实现

- 数据构建：`scripts/buildChinaAuthorNetwork.py`
- 共享药物词表：`scripts/common/drug_tags.py`
- 前端数据：`data/china-author-network.js`
- 交互实现：`assets/chinaAuthorNetwork.js`
- 页面入口：`pages/knowledge.html`

## 结果

- 模块可以随 full 文献底座自动重建，不依赖人工维护固定机构数量。
- 机构归一化问题通过数据 audit 暴露，不在前端静默合并。
- 网络用于公开学术准备和证据追踪，不保存拜访、互动历史、内部评级或联系方式。

## 补充决定：试验执行视角（2026-12-02）

背景：CT.gov 注册数据含分中心字段，可补出医院执行网络；但 site-level contact 的角色是 CONTACT 而非 PI，覆盖率也不足以支撑作者级联络图。因此试验角度只能做中心级协作图，不能当作作者网络的第二个视角。

9. 试验视角作为独立产物 `data/clinical-trial-sites-network.js` 构建，不并入文章网络；前端通过视角切换共享渲染器，字段由适配层映射，文章视角行为保持不变。
10. 分中心只保留 facility / city / state / country / status，不落地联系人姓名、电话与邮箱。
11. 医院对齐只用 affiliation 解析器、规范化精确匹配和唯一 token 前缀匹配；禁止编辑距离/模糊匹配，避免同机构不同院区错配。占位条目（如 Research Site）和人名不建节点，未匹配项进入 `audit.unresolved_facilities`。
12. 边为同一 NCT 的中国分中心共现，权重为去重 NCT 数，默认显示阈值为 2，避免大型多中心试验淹没图面。
13. 试验视角显式标注来源与生成时间，声明仅供中心筛选导航，不代表学术合作、疗效或因果关系；药物标签筛选在该视角禁用，改用药物机制分类展示。

权威实现追加：

- 缓存补抓：`scripts/common/clinical_registry.py`（`compact_raw_clinical_study`）
- 数据构建：`scripts/buildClinicalTrialSitesNetwork.py`
- 公开数据：`data/clinical-trial-sites-network.js`

## 补充决定：交叉分层视角（2026-12-02）

14. 文章图与试验图**不合并成一张叠加图**：边的语义不同（共同署名 vs 同一 NCT 共现），权重不能相加；节点集合相差一个数量级（文章远多于试验）；叠加后边密度不可读；节点大小无法同时编码文献量与试验数。两图保持独立产物，前端以视角切换共用画布。
15. 合并的是**指标**而非线：按医院 ID join 两图，只纳入可对齐节点，取交集内文章数与试验数的中位数划四象限。阈值随周更重算，不在前端硬编码。
16. 交叉分层作为第三个视角 `china-network-crosslens.js`（`MG_CHINA_NETWORK_CROSSLENS`），表格行内提供回跳按钮，可切回文章或试验视角并选中该医院。
17. 四象限只用于中心筛选与导航，不代表学术合作、疗效或因果关系；单边节点（只在文章图或只在试验图）不参与分层，避免用缺失数据下结论。

权威实现追加：

- 数据构建：`scripts/buildChinaNetworkCrossLens.py`
- 公开数据：`data/china-network-crosslens.js`

## 补充决定：作者合作视角（2026-12-06）

18. 文章大类保留两个粒度：医院级联络图（既有）与作者级合作图（新增）。试验与交叉分层视角保持医院级，不下探作者。
19. 作者视角只使用已保留的第一/通讯作者（`authors_graph`），不重建全作者库；重名作者按姓名 + 医院 ID 区分，同名不同院区不合并。
20. 作者-作者边为同一 PMID 共同署名，默认边阈值 2；只输出聚合计数，不输出原始 emails 字段或联系方式。
21. 作者视角不提供省级图；节点详情最多列 8 篇文献并回链文章视角，避免长列表淹没页面。

权威实现追加：

- 数据构建：`scripts/buildAuthorCollaborationNetwork.py`
- 公开数据：`data/author-collaboration-network.js`
