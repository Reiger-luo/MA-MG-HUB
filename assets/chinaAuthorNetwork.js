/* MA-MG-HUB 中国作者医院联络图
 * 数据来源: data/china-author-network.js
 */
(function () {
  'use strict';

  var hub = window.MgHub || {};
  var payload = window.MG_CHINA_AUTHOR_NETWORK || null;
  var svgNs = 'http://www.w3.org/2000/svg';
  var lens = 'paper';
  var lensPayloads = {
    paper: window.MG_CHINA_AUTHOR_NETWORK || null,
    trial: null,
    cross: null
  };
  var DATA_SOURCES = {
    paper: { src: 'data/china-author-network.js', global: 'MG_CHINA_AUTHOR_NETWORK' },
    trial: { src: 'data/clinical-trial-sites-network.js', global: 'MG_CLINICAL_TRIAL_SITES_NETWORK' },
    cross: { src: 'data/china-network-crosslens.js', global: 'MG_CHINA_NETWORK_CROSSLENS' },
    author: { src: 'data/author-collaboration-network.js', global: 'MG_AUTHOR_COLLABORATION_NETWORK' }
  };

  var LENS_COPY = {
    paper: {
      caption: '医院合作图的节点、合作边、指标与文献均使用第一作者 + 通讯作者口径（PubMed 无标准化通讯作者标签时使用 email-derived 候选，缺失时末位作者 fallback）；省级证据图与医院排行使用全作者 affiliation 口径。地域与药物是两图共享的全局筛选，医院搜索与合作强度只影响合作图。标题药物命中优先于摘要、关键词、MeSH/Chemicals，仅表示文献相关线索，不等同于干预结论。',
      graphTitle: '医院合作图',
      statPaper: '联络作者文献', statPaperNote: 'first/corresponding',
      statHospital: '合作图医院', statHospitalNote: 'first/corresponding',
      statEdge: '合作边', statEdgeNote: 'first/corresponding co-occurrence',
      statAllPaper: '全作者文献', statAllPaperNote: 'all-author affiliations',
      statAllHospital: '全作者医院',
      legendEdge: '线 = 第一/通讯作者医院共现 PMID，节点大小 = 第一/通讯作者文献量',
      legendEmpty: '当前筛选无合作边，已显示该地区发文量最高的医院节点',
      nodeView: '医院联络视图', nodeSub: '第一作者 + 通讯作者医院',
      nodeCtx: '第一作者 + 通讯作者医院；文献与合作边同口径',
      nodeEmpty: '所选医院没有符合当前药物标签的联络作者文献。',
      nodeAuthors: '代表作者', nodeTopics: '主题',
      nodeOverview: '当前上下文联络作者文献 ', nodeUnit: ' 篇 · 当前上下文合作医院 ',
      nodeCollab: '合作医院', nodeDrugNote: '第一/通讯作者文献', nodeList: '文献 · 联络作者口径',
      nodeCollaboratorNote: 'PMID',
      nodeCollabEmpty: '暂无合作边；可能是单中心或未达到当前图谱筛选阈值。',
      edgeView: '医院合作', edgeSub: '第一作者 + 通讯作者医院共现',
      edgeCtx: '第一作者 + 通讯作者医院共现；edge_weight 为去重 PMID 数',
      edgeEmpty: '所选合作边没有符合当前药物标签的文献。',
      edgeTopics: '合作主题', edgeAuthors: '第一/通讯作者',
      edgeDrugNote: '合作文献', edgeList: '合作 PMID', idLabel: 'PMID'
    },
    trial: {
      caption: '医院执行网络的节点为 ClinicalTrials.gov 注册的中国分中心医院，边为同一试验编号（NCT）的分中心共现。统计单位为试验项，不代表文献或学术合作；仅供中心筛选导航，不代表因果关系。',
      graphTitle: '试验中心协作图',
      statPaper: '涉及试验', statPaperNote: 'unique NCT',
      statHospital: '试验医院', statHospitalNote: 'China sites',
      statEdge: '共试边', statEdgeNote: 'same-NCT site cooccurrence',
      statAllPaper: '中国试验', statAllPaperNote: 'china locations',
      statAllHospital: '地域医院',
      legendEdge: '线 = 同一 NCT 的中国分中心共现，节点大小 = 参与试验数',
      legendEmpty: '当前筛选无共试边，已显示该地区参与试验最多的医院节点',
      nodeView: '试验中心视图', nodeSub: 'ClinicalTrials.gov 分中心',
      nodeCtx: '注册库分中心；试验与合作边同口径',
      nodeEmpty: '所选医院在当前筛选下没有参与试验。',
      nodeAuthors: '主要申办方', nodeTopics: '试验分期',
      nodeOverview: '当前上下文参与试验 ', nodeUnit: ' 项 · 当前上下文合作医院 ',
      nodeCollab: '共同参与医院', nodeDrugNote: '药物机制分类', nodeList: '试验 · 注册库口径',
      nodeCollaboratorNote: 'NCT',
      nodeCollabEmpty: '暂无共试边；可能是单中心试验或未达到当前图谱筛选阈值。',
      edgeView: '共试关系', edgeSub: '同一 NCT 的中国分中心共现',
      edgeCtx: '同一 NCT 的中国分中心共现；edge_weight 为去重 NCT 数',
      edgeEmpty: '所选共试边没有符合当前筛选的试验。',
      edgeTopics: '试验分期', edgeAuthors: '申办方',
      edgeDrugNote: '机制分类', edgeList: '合作试验', idLabel: 'NCT'
    },
    cross: {
      caption: '交叉分层把文章合作网络与试验执行网络按同一医院 ID 对齐，用两视角的中位数划成四象限。它只用于中心筛选与导航：高文章低试验提示合作机会，低文章高试验提示执行型中心，不代表学术合作、疗效或因果关系。',
      graphTitle: '文章 × 试验交叉分层',
      statPaper: '可对齐医院', statPaperNote: 'shared hospital ids',
      statHospital: '双高中心', statHospitalNote: 'both above median',
      statEdge: '合作机会', statEdgeNote: 'high paper / low trial',
      statAllPaper: '执行型中心', statAllPaperNote: 'low paper / high trial',
      statAllHospital: '双低中心'
    },
    author: {
      caption: '作者合作网络只看文献的第一作者与通讯作者：节点是作者（姓名 + 医院），边是两人在同一篇文献共同署名。同名不同医院视为不同作者；连线不代表私人关系或因果。',
      graphTitle: '作者合作图',
      statPaper: '合作文献', statPaperNote: 'unique PMID',
      statHospital: '合作作者', statHospitalNote: 'first/corresponding',
      statEdge: '合作边', statEdgeNote: 'co-authored PMID >= 2',
      statAllPaper: '多作者文献', statAllPaperNote: 'papers with 2+ authors',
      statAllHospital: '全部作者',
      legendEdge: '线 = 两名作者共同署名 PMID，节点大小 = 参与文献量',
      legendEmpty: '当前筛选无合作边，已显示该地区发文量最高的作者',
      nodeView: '作者合作视图', nodeSub: '第一作者 + 通讯作者',
      nodeCtx: '第一/通讯作者；合作边按共同署名文献',
      nodeEmpty: '该作者在当前筛选下没有合作文献。',
      nodeAuthors: '所属医院', nodeTopics: '角色',
      nodeOverview: '当前上下文共同署名文献 ', nodeUnit: ' 篇 · 当前上下文合作作者 ',
      nodeCollab: '合作作者', nodeDrugNote: '文献口径', nodeList: '文献 · 第一/通讯作者口径',
      nodeCollaboratorNote: 'PMID',
      nodeCollabEmpty: '暂无合作边；可能是单作者文献或未达到当前阈值。',
      edgeView: '作者合作', edgeSub: '两名作者共同署名',
      edgeCtx: '两名作者共同署名；edge_weight 为去重 PMID 数',
      edgeEmpty: '所选合作边没有符合当前筛选的文献。',
      edgeTopics: '共同主题', edgeAuthors: '署名角色',
      edgeDrugNote: '合作文献', edgeList: '合作 PMID', idLabel: 'PMID'
    }
  };

  var el = {
    caption: document.getElementById('chinaNetworkCaption'),
    notice: document.getElementById('chinaNetworkLensNotice'),
    crossTable: document.getElementById('chinaNetworkCrossTable'),
    crossCard: document.getElementById('chinaNetworkCrossCard'),
    badge: document.getElementById('chinaNetworkBadge'),
    stats: document.getElementById('chinaNetworkStats'),
    search: document.getElementById('chinaNetworkSearch'),
    provinceFilter: document.getElementById('chinaNetworkProvinceFilter'),
    hospitalSearch: document.getElementById('chinaNetworkMapHospitalSearch'),
    geo: document.getElementById('chinaNetworkGeoScope'),
    edgeWeight: document.getElementById('chinaNetworkEdgeWeight'),
    drugFilter: document.getElementById('chinaNetworkDrugFilter'),
    canvas: document.getElementById('chinaAuthorNetworkGraph'),
    legend: document.getElementById('chinaNetworkLegend'),
    heatmap: document.getElementById('chinaNetworkHeatmap'),
    detail: document.getElementById('chinaNetworkDetail')
  };

  if (!el.canvas) return;

  function escapeHtml(value) {
    if (hub.escapeText) return hub.escapeText(value);
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }

  function escapeHref(value, fallback) {
    if (hub.safeUrl) return hub.safeUrl(value, fallback || '#');
    return escapeHtml(value || fallback || '#');
  }

  function compactNumber(value) {
    var n = Number(value || 0);
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }

  function pubmedUrl(pmid) {
    return pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + encodeURIComponent(pmid) + '/' : '#';
  }

  function trialUrl(nct) {
    return nct ? 'https://clinicaltrials.gov/study/' + encodeURIComponent(nct) : '#';
  }

  function setSvgAttrs(node, attrs) {
    Object.keys(attrs).forEach(function (key) {
      node.setAttribute(key, attrs[key]);
    });
  }

  function nodeByIdMap(nodes) {
    var map = {};
    nodes.forEach(function (node) { map[node.id] = node; });
    return map;
  }

  var nodes = [];
  var edges = [];
  var papers = {};
  var heatmap = [];
  var drugCatalog = [];
  var drugById = {};
  var nodesById = {};
  var payloadLoading = false;
  var filtersAttached = false;
  var activeNodeId = '';
  var activeEdgeId = '';
  var activeDetail = null;
  var selectedMapProvince = '';
  var selectedMapHospitalId = '';

  function parseChinaMapTemplate(markup) {
    if (typeof markup !== 'string' || !markup.trim()) return null;
    var doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    var svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
    if (!svg.getAttribute('viewBox') || !svg.querySelector('path#beijing') || !svg.querySelector('path#shanghai')) return null;
    return svg;
  }

  var chinaMapTemplate = parseChinaMapTemplate(window.MG_CHINA_PROVINCES_SVG);

  function copy() {
    return LENS_COPY[lens];
  }

  function unitWord() {
    return lens === 'trial' ? '项' : '篇';
  }

  function allAuthorView() {
    return lens === 'trial' ? '医院试验清单' : '医院全作者文献';
  }

  function allAuthorSub() {
    return lens === 'trial' ? '注册库分中心；按去重 NCT' : '全部作者 affiliation';
  }

  function heatmapTitle() {
    return lens === 'trial' ? '试验医院热力线索' : '全作者医院热力线索';
  }

  function mapCardTitle() {
    if (lens === 'trial') return '中国省级试验中心分布';
    if (lens === 'author') return '作者视角 · 无省级图';
    return '中国省级医院分布';
  }

  function mapCardCaption() {
    if (lens === 'trial') return 'ClinicalTrials.gov 注册分中心口径';
    if (lens === 'author') return '作者级视角仅展示署名合作';
    return '全部作者 affiliation 口径';
  }

  function toTags(dict) {
    return Object.keys(dict || {}).map(function (key) {
      return { label: key, count: Number(dict[key] || 0) };
    }).sort(function (a, b) { return b.count - a.count; });
  }

  function adaptTrialPayload(raw) {
    if (!raw) return null;
    var articlePayload = window.MG_CHINA_AUTHOR_NETWORK || {};
    var nodes = (raw.nodes || []).map(function (node) {
      var trialIds = node.trial_ids || [];
      return Object.assign({}, node, {
        paper_count: node.trial_count || 0,
        all_author_paper_count: node.trial_count || 0,
        paper_ids: trialIds,
        all_author_paper_ids: trialIds,
        drug_paper_ids: {},
        all_author_drug_paper_ids: {},
        first_author_paper_count: 0,
        corresponding_author_paper_count: 0,
        top_authors: toTags(node.sponsor_counts),
        top_topics: toTags(node.phase_counts),
        drug_counts: node.drug_class_counts || {},
        all_author_drug_counts: node.drug_class_counts || {}
      });
    });
    var edges = (raw.edges || []).map(function (edge) {
      return Object.assign({}, edge, {
        paper_ids: edge.trial_ids || [],
        edge_weight: edge.weight || 0,
        display_weight: edge.weight || 0,
        top_authors: [],
        top_topics: [],
        drug_counts: edge.drug_class_counts || {}
      });
    });
    var papers = {};
    Object.keys(raw.trials || {}).forEach(function (nct) {
      var trial = raw.trials[nct] || {};
      papers[nct] = {
        pmid: nct,
        title: trial.title || nct,
        journal: 'ClinicalTrials.gov',
        pub_date: trial.start_date || trial.registered_date || '',
        entry_date: trial.registered_date || '',
        study_types: [trial.phase_label].filter(Boolean),
        drug_tags: [],
        sponsor: trial.sponsor || '',
        drug_class: trial.drug_class || ''
      };
    });
    var heatmap = (raw.heatmap || []).map(function (row) {
      return Object.assign({}, row, {
        paper_count: row.trial_count || 0,
        paper_ids: row.trial_ids || [],
        drug_paper_ids: {},
        drug_counts: {}
      });
    });
    return {
      generated_at: raw.generated_at,
      source_scope: raw.source_scope,
      source: raw.source,
      summary: raw.summary,
      inclusion_policy: raw.inclusion_policy,
      display_policy: raw.display_policy,
      nodes: nodes,
      edges: edges,
      papers: papers,
      heatmap: heatmap,
      drug_catalog: articlePayload.drug_catalog || [],
      _isTrial: true
    };
  }

  function adaptAuthorPayload(raw) {
    if (!raw) return null;
    var articlePayload = window.MG_CHINA_AUTHOR_NETWORK || {};
    var nodes = (raw.nodes || []).map(function (node) {
      return Object.assign({}, node, {
        paper_count: node.paper_count || 0,
        all_author_paper_count: node.paper_count || 0,
        paper_ids: (node.paper_ids || []).slice(0, 8),
        all_author_paper_ids: node.paper_ids || [],
        drug_paper_ids: {},
        all_author_drug_paper_ids: {},
        collaborator_count: 0,
        degree: 0,
        top_authors: (node.hospital_labels || []).map(function (label) { return { label: label, count: 1 }; }),
        top_topics: [{ label: '第一作者 ' + (node.first_author_paper_count || 0), count: 1 },
          { label: '通讯作者 ' + (node.corresponding_author_paper_count || 0), count: 1 }],
        drug_counts: {},
        all_author_drug_counts: {},
        hospital_labels: node.hospital_labels || []
      });
    });
    var edges = (raw.edges || []).map(function (edge) {
      return Object.assign({}, edge, {
        paper_ids: edge.paper_ids || [],
        edge_weight: edge.weight || 0,
        display_weight: edge.weight || 0,
        top_authors: [],
        top_topics: [],
        drug_counts: {}
      });
    });
    var degreeById = {};
    edges.forEach(function (edge) {
      degreeById[edge.source] = (degreeById[edge.source] || 0) + 1;
      degreeById[edge.target] = (degreeById[edge.target] || 0) + 1;
    });
    nodes.forEach(function (node) {
      node.collaborator_count = degreeById[node.id] || 0;
      node.degree = node.collaborator_count;
    });
    return {
      generated_at: raw.generated_at,
      source_scope: raw.source_scope,
      source: raw.source,
      summary: raw.summary,
      inclusion_policy: raw.inclusion_policy,
      display_policy: raw.display_policy,
      nodes: nodes,
      edges: edges,
      papers: raw.papers || {},
      heatmap: [],
      drug_catalog: articlePayload.drug_catalog || [],
      _isAuthor: true
    };
  }

  function refreshData() {
    var raw;
    if (lens === 'cross') raw = lensPayloads.cross || window.MG_CHINA_NETWORK_CROSSLENS;
    else if (lens === 'author') raw = lensPayloads.author || window.MG_AUTHOR_COLLABORATION_NETWORK;
    else if (lens === 'trial') raw = lensPayloads.trial || window.MG_CLINICAL_TRIAL_SITES_NETWORK;
    else raw = lensPayloads.paper || window.MG_CHINA_AUTHOR_NETWORK;
    payload = lens === 'trial' ? adaptTrialPayload(raw)
      : lens === 'author' ? adaptAuthorPayload(raw)
      : (raw || null);
    nodes = payload && payload.nodes ? payload.nodes : [];
    edges = payload && payload.edges ? payload.edges : [];
    papers = payload && payload.papers ? payload.papers : {};
    heatmap = payload && payload.heatmap ? payload.heatmap : [];
    drugCatalog = payload && payload.drug_catalog ? payload.drug_catalog : [];
    drugById = {};
    drugCatalog.forEach(function (drug) { drugById[drug.id] = drug; });
    nodesById = nodeByIdMap(nodes);
    renderDrugFilterOptions();
    populateProvinceFilter();
  }

  refreshData();

  function currentGeoScope() {
    return el.geo ? el.geo.value || 'mainland' : 'mainland';
  }

  function currentEdgeMin() {
    return el.edgeWeight ? Number(el.edgeWeight.value || 1) : 1;
  }

  function currentQuery() {
    return el.search ? (el.search.value || '').trim().toLowerCase() : '';
  }

  function currentProvince() {
    return el.provinceFilter ? el.provinceFilter.value || '' : '';
  }

  function currentHospitalQuery() {
    return el.hospitalSearch ? (el.hospitalSearch.value || '').trim().toLowerCase() : '';
  }

  function currentDrugId() {
    return el.drugFilter ? (el.drugFilter.value || '') : '';
  }

  function currentGlobalContext() {
    var geoLabel = currentGeoScope();
    if (el.geo && el.geo.options && el.geo.selectedIndex >= 0) {
      geoLabel = el.geo.options[el.geo.selectedIndex].text;
    }
    var drugId = currentDrugId();
    return {
      geoScope: currentGeoScope(),
      geoLabel: geoLabel,
      drugId: drugId,
      drugLabel: drugId ? ((drugById[drugId] || {}).label || drugId) : '全部药物标签'
    };
  }

  function renderDetailContext(sourceLabel, basis) {
    var context = currentGlobalContext();
    return '<div class="china-network-detail-context"><span class="kg-detail-type">' + escapeHtml(sourceLabel) +
      '</span><p>当前全局筛选：' + escapeHtml(context.geoLabel) + ' · ' + escapeHtml(context.drugLabel) +
      '</p><p>统计口径：' + escapeHtml(basis) + '</p></div>';
  }

  function renderContextEmpty(sourceLabel, basis, title, message) {
    if (!el.detail) return;
    el.detail.innerHTML = renderDetailContext(sourceLabel, basis) +
      '<div class="kg-detail-head"><h3>' + escapeHtml(title || '暂无匹配数据') + '</h3></div>' +
      '<div class="kg-empty-hint">当前全局筛选下暂无匹配数据。' + escapeHtml(message || '') + '</div>';
  }

  function nodeMatchesGlobalGeo(node) {
    return Boolean(node && nodeInGeo(node, currentGeoScope()));
  }

  function renderDrugFilterOptions() {
    if (!el.drugFilter) return;
    var selected = el.drugFilter.value || '';
    var options = '<option value="">全部药物标签</option>' + drugCatalog
      .filter(function (drug) { return Number(drug.article_count || 0) > 0; })
      .map(function (drug) {
        return '<option value="' + escapeHtml(drug.id) + '">' + escapeHtml(drug.label) + '</option>';
      }).join('');
    el.drugFilter.innerHTML = options;
    el.drugFilter.value = drugCatalog.some(function (drug) { return drug.id === selected; }) ? selected : '';
  }

  function paperHasDrug(pmid, drugId) {
    if (!drugId) return true;
    return Boolean(papers[pmid] && (papers[pmid].drug_tags || []).indexOf(drugId) !== -1);
  }

  function edgeDisplayWeight(edge) {
    var drugId = currentDrugId();
    if (!drugId) return Number(edge.edge_weight || edge.weight || 0);
    return Number((edge.drug_counts || {})[drugId] || 0);
  }

  function edgePaperIds(edge) {
    return (edge.paper_ids || []).filter(function (pmid) { return paperHasDrug(pmid, currentDrugId()); });
  }

  function edgeForDisplay(edge) {
    var displayWeight = edgeDisplayWeight(edge);
    if (!displayWeight) return null;
    return Object.assign({}, edge, { display_weight: displayWeight });
  }

  function graphNodePaperCount(node) {
    var drugId = currentDrugId();
    return drugId ? Number((node.drug_counts || {})[drugId] || 0) : Number(node.paper_count || 0);
  }

  function allAuthorNodePaperCount(node) {
    var drugId = currentDrugId();
    return drugId ? Number((node.all_author_drug_counts || {})[drugId] || 0) : Number(node.all_author_paper_count || 0);
  }

  function nodeInGeo(node, geoScope) {
    return geoScope === 'all' || node.geo_scope === geoScope;
  }

  function edgeInGeo(edge, geoScope) {
    if (geoScope === 'all') return true;
    var source = nodesById[edge.source];
    var target = nodesById[edge.target];
    return Boolean(source && target && source.geo_scope === geoScope && target.geo_scope === geoScope);
  }

  function labelMatches(node, query) {
    if (!query) return false;
    return [node.label, node.province, node.city, node.region].join(' ').toLowerCase().indexOf(query) !== -1;
  }

  function keepActiveGraphSelectionVisible(visibleNodeIds, visibleEdges) {
    var activeNode = nodesById[activeNodeId];
    if (activeNode && nodeInGeo(activeNode, currentGeoScope()) && graphNodePaperCount(activeNode) > 0) {
      visibleNodeIds[activeNodeId] = true;
    }
    var activeEdge = edges.filter(function (edge) { return edge.id === activeEdgeId; })[0];
    var displayEdge = activeEdge && edgeInGeo(activeEdge, currentGeoScope()) ? edgeForDisplay(activeEdge) : null;
    if (!displayEdge) return;
    if (!visibleEdges.some(function (edge) { return edge.id === displayEdge.id; })) visibleEdges.push(displayEdge);
    visibleNodeIds[displayEdge.source] = true;
    visibleNodeIds[displayEdge.target] = true;
  }

  function filteredGraph() {
    var geoScope = currentGeoScope();
    var minWeight = currentEdgeMin();
    var query = currentQuery();
    var visibleNodeIds = {};
    var visibleEdges = [];

    if (query) {
      nodes.forEach(function (node) {
        if (nodeInGeo(node, geoScope) && labelMatches(node, query)) visibleNodeIds[node.id] = true;
      });
      edges.forEach(function (edge) {
        if (!edgeInGeo(edge, geoScope)) return;
        var displayEdge = edgeForDisplay(edge);
        if (displayEdge && (visibleNodeIds[edge.source] || visibleNodeIds[edge.target])) {
          visibleEdges.push(displayEdge);
          visibleNodeIds[edge.source] = true;
          visibleNodeIds[edge.target] = true;
        }
      });
    } else {
      edges.forEach(function (edge) {
        if (!edgeInGeo(edge, geoScope)) return;
        var displayEdge = edgeForDisplay(edge);
        if (!displayEdge || displayEdge.display_weight < minWeight) return;
        visibleEdges.push(displayEdge);
        visibleNodeIds[edge.source] = true;
        visibleNodeIds[edge.target] = true;
      });
    }

    keepActiveGraphSelectionVisible(visibleNodeIds, visibleEdges);
    var degreeById = {};
    visibleEdges.forEach(function (edge) {
      degreeById[edge.source] = (degreeById[edge.source] || 0) + edge.display_weight;
      degreeById[edge.target] = (degreeById[edge.target] || 0) + edge.display_weight;
    });
    if (activeNodeId && visibleNodeIds[activeNodeId]) degreeById[activeNodeId] = Number.MAX_SAFE_INTEGER;
    var selectedEdge = visibleEdges.filter(function (edge) { return edge.id === activeEdgeId; })[0];
    if (selectedEdge) {
      degreeById[selectedEdge.source] = Number.MAX_SAFE_INTEGER;
      degreeById[selectedEdge.target] = Number.MAX_SAFE_INTEGER;
    }
    var visibleNodes = nodes.filter(function (node) { return visibleNodeIds[node.id]; });
    if (!visibleNodes.length) {
      visibleNodes = nodes.filter(function (node) {
        return nodeInGeo(node, geoScope) && graphNodePaperCount(node) > 0;
      }).slice(0, 42);
    }
    visibleNodes.sort(function (a, b) {
      return (degreeById[b.id] || 0) - (degreeById[a.id] || 0) ||
        graphNodePaperCount(b) - graphNodePaperCount(a) ||
        Number(b.paper_count || 0) - Number(a.paper_count || 0) || a.label.localeCompare(b.label);
    });
    var maxNodes = query ? 72 : 64;
    if (visibleNodes.length > maxNodes) {
      var keep = {};
      visibleNodes.slice(0, maxNodes).forEach(function (node) { keep[node.id] = true; });
      visibleNodes = visibleNodes.slice(0, maxNodes);
      visibleEdges = visibleEdges.filter(function (edge) { return keep[edge.source] && keep[edge.target]; });
    }
    return { nodes: visibleNodes, edges: visibleEdges, degreeById: degreeById };
  }

  function renderBadge() {
    if (!el.badge) return;
    if (!payload) {
      el.badge.textContent = '未生成';
      return;
    }
    var summary = payload.summary || {};
    var hospitalCount = summary.hospitals != null ? summary.hospitals
      : (summary.nodes != null ? summary.nodes : summary.aligned_nodes);
    var badgeUnit = ' hospitals';
    if (lens === 'cross') badgeUnit = ' aligned hospitals';
    if (lens === 'author') { hospitalCount = summary.authors || 0; badgeUnit = ' authors'; }
    el.badge.textContent = (payload.generated_at || '—') + ' · ' + compactNumber(hospitalCount) + badgeUnit;
  }

  function renderStats() {
    if (!el.stats) return;
    var geoScope = currentGeoScope();
    var graphPaperIds = {};
    var allAuthorPaperIds = {};
    var graphNodes = nodes.filter(function (node) {
      if (!nodeInGeo(node, geoScope) || !graphNodePaperCount(node)) return false;
      var ids = currentDrugId() ? ((node.drug_paper_ids || {})[currentDrugId()] || []) : (node.paper_ids || []);
      ids.forEach(function (pmid) { graphPaperIds[pmid] = true; });
      return true;
    });
    var allAuthorNodes = nodes.filter(function (node) {
      if (!nodeInGeo(node, geoScope) || !allAuthorNodePaperCount(node)) return false;
      var ids = currentDrugId() ? ((node.all_author_drug_paper_ids || {})[currentDrugId()] || []) : (node.all_author_paper_ids || []);
      ids.forEach(function (pmid) { allAuthorPaperIds[pmid] = true; });
      return true;
    });
    var graphEdges = edges.filter(function (edge) {
      return edgeInGeo(edge, geoScope) && edgeDisplayWeight(edge) > 0;
    });
    var text = copy();
    var items = [
      { label: text.statPaper, value: compactNumber(Object.keys(graphPaperIds).length), note: text.statPaperNote },
      { label: text.statHospital, value: compactNumber(graphNodes.length), note: text.statHospitalNote },
      { label: text.statEdge, value: compactNumber(graphEdges.length), note: text.statEdgeNote },
      { label: text.statAllPaper, value: compactNumber(Object.keys(allAuthorPaperIds).length), note: text.statAllPaperNote },
      { label: text.statAllHospital, value: compactNumber(allAuthorNodes.length), note: 'province evidence map' }
    ];
    el.stats.innerHTML = items.map(function (item) {
      return '<article class="knowledge-stat-card"><span>' + escapeHtml(item.label) + '</span><strong>' +
        escapeHtml(item.value) + '</strong><em>' + escapeHtml(item.note) + '</em></article>';
    }).join('');
  }

  function layoutNodes(graphNodes, graphEdges) {
    var width = 1240;
    var height = 720;
    var cx = width / 2;
    var cy = height / 2;
    var count = graphNodes.length || 1;
    var positioned = {};
    graphNodes.forEach(function (node, index) {
      var ring = index < 8 ? 150 : (index < 24 ? 270 : 390);
      var ringIndex = index < 8 ? index : index < 24 ? index - 8 : index - 24;
      var ringCount = index < 8 ? 8 : index < 24 ? 16 : Math.max(1, count - 24);
      var angle = (Math.PI * 2 * ringIndex / ringCount) - Math.PI / 2;
      positioned[node.id] = Object.assign({}, node, {
        x: cx + Math.cos(angle) * ring,
        y: cy + Math.sin(angle) * ring * 0.7,
        vx: 0,
        vy: 0,
        r: Math.max(8, Math.min(24, 8 + Math.sqrt(graphNodePaperCount(node)) * 1.35))
      });
    });
    var links = (graphEdges || []).filter(function (edge) {
      return positioned[edge.source] && positioned[edge.target];
    });
    for (var iteration = 0; iteration < 90; iteration += 1) {
      graphNodes.forEach(function (node) {
        var point = positioned[node.id];
        point.vx += (cx - point.x) * 0.0008;
        point.vy += (cy - point.y) * 0.0008;
      });
      for (var i = 0; i < graphNodes.length; i += 1) {
        var a = positioned[graphNodes[i].id];
        for (var j = i + 1; j < graphNodes.length; j += 1) {
          var b = positioned[graphNodes[j].id];
          var dx = b.x - a.x;
          var dy = b.y - a.y;
          var distance = Math.max(24, Math.sqrt(dx * dx + dy * dy));
          var force = 1900 / (distance * distance);
          var fx = dx / distance * force;
          var fy = dy / distance * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }
      links.forEach(function (edge) {
        var source = positioned[edge.source];
        var target = positioned[edge.target];
        var dx = target.x - source.x;
        var dy = target.y - source.y;
        var distance = Math.max(24, Math.sqrt(dx * dx + dy * dy));
        var force = (distance - 170) * 0.0025 * Math.min(3, Number(edge.display_weight || edge.edge_weight || 1));
        var fx = dx / distance * force;
        var fy = dy / distance * force;
        source.vx += fx;
        source.vy += fy;
        target.vx -= fx;
        target.vy -= fy;
      });
      graphNodes.forEach(function (node) {
        var point = positioned[node.id];
        point.vx *= 0.86;
        point.vy *= 0.86;
        point.x = Math.max(45, Math.min(width - 45, point.x + point.vx));
        point.y = Math.max(42, Math.min(height - 42, point.y + point.vy));
      });
    }
    return positioned;
  }

  function edgeTitle(edge) {
    var source = nodesById[edge.source] || {};
    var target = nodesById[edge.target] || {};
    var weight = edge.display_weight == null ? edgeDisplayWeight(edge) : edge.display_weight;
    return (source.label || edge.source) + ' ↔ ' + (target.label || edge.target) + ' · ' + weight + ' papers' +
      (currentDrugId() ? ' · ' + ((drugById[currentDrugId()] || {}).label || currentDrugId()) : '');
  }

  function renderGraph() {
    if (!el.canvas) return;
    if (!payload) {
      el.canvas.innerHTML = '<text x="40" y="80" fill="#64748b">china-author-network.js 未生成</text>';
      return;
    }
    var graph = filteredGraph();
    var positioned = layoutNodes(graph.nodes, graph.edges);
    el.canvas.setAttribute('viewBox', '0 0 1240 720');
    el.canvas.innerHTML = '';

    var edgeGroup = document.createElementNS(svgNs, 'g');
    var nodeGroup = document.createElementNS(svgNs, 'g');
    el.canvas.appendChild(edgeGroup);
    el.canvas.appendChild(nodeGroup);

    graph.edges.forEach(function (edge) {
      var source = positioned[edge.source];
      var target = positioned[edge.target];
      if (!source || !target) return;
      var line = document.createElementNS(svgNs, 'line');
      var weight = Number(edge.display_weight || edge.edge_weight || edge.weight || 1);
      setSvgAttrs(line, {
        x1: source.x,
        y1: source.y,
        x2: target.x,
        y2: target.y,
        class: 'kg-edge china-network-edge' + (edge.id === activeEdgeId ? ' hl' : ''),
        'data-edge-id': edge.id,
        'stroke-width': Math.max(1.1, Math.min(7, 0.8 + weight * 0.75))
      });
      var title = document.createElementNS(svgNs, 'title');
      title.textContent = edgeTitle(edge);
      line.appendChild(title);
      edgeGroup.appendChild(line);
      var hit = document.createElementNS(svgNs, 'line');
      setSvgAttrs(hit, {
        x1: source.x,
        y1: source.y,
        x2: target.x,
        y2: target.y,
        class: 'china-network-edge-hit',
        'data-edge-id': edge.id,
        stroke: 'transparent',
        'stroke-width': 16,
        'pointer-events': 'stroke',
        tabindex: 0,
        'aria-label': edgeTitle(edge)
      });
      edgeGroup.appendChild(hit);
    });

    graph.nodes.forEach(function (node) {
      var point = positioned[node.id];
      var group = document.createElementNS(svgNs, 'g');
      setSvgAttrs(group, {
        class: 'kg-node china-network-node' + (node.id === activeNodeId ? ' active' : ''),
        'data-node-id': node.id,
        tabindex: 0,
        role: 'button',
        'aria-label': node.label + ' · ' + (node.city || node.province || '')
      });
      var circle = document.createElementNS(svgNs, 'circle');
      setSvgAttrs(circle, { cx: point.x, cy: point.y, r: point.r });
      var text = document.createElementNS(svgNs, 'text');
      setSvgAttrs(text, { x: point.x, y: point.y + point.r + 13 });
      text.textContent = displayNodeLabel(node);
      var title = document.createElementNS(svgNs, 'title');
      title.textContent = node.label + ' · 当前上下文第一/通讯作者文献 ' + graphNodePaperCount(node);
      group.appendChild(circle);
      group.appendChild(text);
      group.appendChild(title);
      nodeGroup.appendChild(group);
    });

    bindGraphEvents();
    renderLegend(graph);
  }

  function shortLabel(label) {
    if (!label) return '';
    return label.length > 28 ? label.slice(0, 26) + '…' : label;
  }

  function displayNodeLabel(node) {
    var label = node.label || '';
    var generic = /first|second|third|fourth|fifth|affiliated|people|provincial|general|central/i.test(label);
    if (generic && node.city && label.toLowerCase().indexOf(String(node.city).toLowerCase()) === -1) {
      label += ' · ' + node.city;
    }
    return shortLabel(label);
  }

  function bindGraphEvents() {
    Array.prototype.forEach.call(el.canvas.querySelectorAll('[data-node-id]'), function (nodeEl) {
      nodeEl.addEventListener('click', function () {
        selectNode(nodeEl.getAttribute('data-node-id'));
      });
      nodeEl.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectNode(nodeEl.getAttribute('data-node-id'));
        }
      });
    });
    Array.prototype.forEach.call(el.canvas.querySelectorAll('[data-edge-id]'), function (edgeEl) {
      edgeEl.addEventListener('click', function () {
        selectEdge(edgeEl.getAttribute('data-edge-id'));
      });
      edgeEl.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectEdge(edgeEl.getAttribute('data-edge-id'));
        }
      });
    });
  }

  function renderLegend(graph) {
    if (!el.legend) return;
    var query = currentQuery();
    var minWeight = currentEdgeMin();
    var geoScope = currentGeoScope();
    var text = copy();
    var note = query ? '搜索模式：展开匹配医院的全部' + (lens === 'trial' ? '共试边' : '合作边') : '当前阈值：edge_weight ≥' + minWeight;
    note += '；' + text.legendEdge;
    if (currentDrugId()) note += '；当前按药物标签：' + ((drugById[currentDrugId()] || {}).label || currentDrugId());
    if (!graph.edges.length) {
      note += '；' + text.legendEmpty;
    }
    el.legend.innerHTML = '<span class="kg-legend-item"><span class="kg-legend-dot disease"></span>' +
      escapeHtml(geoScope === 'all' ? '大中华全部' : geoScope) + '</span>' +
      '<span class="kg-legend-item" style="color:var(--fg3)">' + escapeHtml(note) + '</span>';
  }

  function incidentEdges(nodeId) {
    return edges.filter(function (edge) {
      return (edge.source === nodeId || edge.target === nodeId) && edgeInGeo(edge, currentGeoScope());
    })
      .map(edgeForDisplay)
      .filter(Boolean)
      .sort(function (a, b) { return b.display_weight - a.display_weight; });
  }

  function selectNode(nodeId) {
    var text = copy();
    activeNodeId = nodeId;
    activeEdgeId = '';
    activeDetail = { type: 'node', id: nodeId };
    renderGraph();
    var node = nodesById[nodeId];
    if (!el.detail) return;
    if (!node || !nodeMatchesGlobalGeo(node)) {
      renderContextEmpty(text.nodeView, text.nodeSub, node ? node.label : nodeId, '所选医院不在当前地域范围内。');
      return;
    }
    var nodeDrugId = currentDrugId();
    var nodePaperIds = nodeDrugId
      ? ((node.drug_paper_ids || {})[nodeDrugId] || [])
      : (node.paper_ids || []);
    if (!nodePaperIds.length) {
      renderContextEmpty(text.nodeView, text.nodeSub, node.label, text.nodeEmpty);
      return;
    }
    var nodeEdges = incidentEdges(nodeId);
    var collaborators = nodeEdges.slice(0, 20).map(function (edge) {
      var otherId = edge.source === nodeId ? edge.target : edge.source;
      var other = nodesById[otherId] || { label: otherId };
      return '<li><button type="button" class="matrix-node-link" data-china-edge="' + escapeHtml(edge.id) + '">' +
        escapeHtml(other.label) + '</button><br><span class="kg-ref-meta">edge_weight ' +
        escapeHtml(edge.display_weight) + ' · ' + text.nodeCollaboratorNote + ' ' + escapeHtml(edgePaperIds(edge).slice(0, 4).join(', ')) + '</span></li>';
    }).join('');
    var contextPaperCount = nodeDrugId ? Number((node.drug_counts || {})[nodeDrugId] || 0) : Number(node.paper_count || 0);
    var nodeMetadata = nodeDrugId ? '' :
      '<div class="kg-detail-section"><h4>' + text.nodeAuthors + '</h4>' + renderMiniTags(node.top_authors, 'label') + '</div>' +
      '<div class="kg-detail-section"><h4>' + text.nodeTopics + '</h4>' + renderMiniTags(node.top_topics, 'label') + '</div>';
    el.detail.innerHTML = renderDetailContext(text.nodeView, text.nodeCtx) +
      '<div class="kg-detail-head"><h3>' + escapeHtml(node.label) + '</h3><span>' +
      escapeHtml(node.region || node.geo_scope || '') + '</span></div>' +
      '<div class="kg-detail-section"><h4>节点概况</h4><p>' +
      text.nodeOverview + escapeHtml(contextPaperCount) + text.nodeUnit + escapeHtml(nodeEdges.length) + '</p></div>' +
      '<div class="kg-detail-section china-network-node-detail-section"><h4>' + text.nodeCollab + '</h4><ul class="kg-study-list china-network-node-detail-list">' +
      (collaborators || '<li class="kg-ref-meta">' + text.nodeCollabEmpty + '</li>') + '</ul></div>' +
      nodeMetadata +
      '<div class="kg-detail-section"><h4>药物标签</h4>' + renderDrugCounts(node.drug_counts, text.nodeDrugNote) + '</div>' +
      '<div class="kg-detail-section china-network-node-detail-section"><h4>' + text.nodeList + '</h4>' +
      renderPaperList(nodePaperIds, null, true, 'china-network-node-detail-list') +
      '</div>';
    bindDetailEdgeButtons();
  }

  function selectEdge(edgeId) {
    var text = copy();
    activeEdgeId = edgeId;
    activeNodeId = '';
    activeDetail = { type: 'edge', id: edgeId };
    renderGraph();
    var edge = edges.filter(function (item) { return item.id === edgeId; })[0];
    if (!el.detail) return;
    if (!edge || !edgeInGeo(edge, currentGeoScope())) {
      renderContextEmpty(text.edgeView, text.edgeSub, edgeId, '所选合作边不在当前地域范围内。');
      return;
    }
    var source = nodesById[edge.source] || { label: edge.source };
    var target = nodesById[edge.target] || { label: edge.target };
    var displayWeight = edgeDisplayWeight(edge);
    var paperIds = edgePaperIds(edge);
    if (!displayWeight || !paperIds.length) {
      renderContextEmpty(text.edgeView, text.edgeSub, source.label + ' ↔ ' + target.label, text.edgeEmpty);
      return;
    }
    var edgeMetadata = currentDrugId() ? '' :
      '<div class="kg-detail-section"><h4>' + text.edgeTopics + '</h4>' + renderMiniTags(edge.top_topics, 'label') + '</div>' +
      '<div class="kg-detail-section"><h4>' + text.edgeAuthors + '</h4>' + renderMiniTags(edge.top_authors, 'label') + '</div>';
    el.detail.innerHTML = renderDetailContext(text.edgeView, text.edgeCtx) +
      '<div class="kg-detail-head"><h3>' + escapeHtml(source.label) + ' ↔ ' + escapeHtml(target.label) +
      '</h3><span>edge_weight ' + escapeHtml(displayWeight) + '</span></div>' +
      edgeMetadata +
      '<div class="kg-detail-section"><h4>药物标签</h4>' + renderDrugCounts(edge.drug_counts, text.edgeDrugNote) + '</div>' +
      '<div class="kg-detail-section"><h4>' + text.edgeList + '</h4>' + renderPaperList(paperIds) + '</div>';
  }

  function renderMiniTags(items, key) {
    items = items || [];
    if (!items.length) return '<p class="kg-ref-meta">暂无</p>';
    return '<div class="signal-topic-row">' + items.slice(0, 10).map(function (item) {
      return '<span class="signal-topic">' + escapeHtml(item[key] || item.label || '') + ' ' + escapeHtml(item.count || '') + '</span>';
    }).join('') + '</div>';
  }

  function renderDrugCounts(counts, basis) {
    var items = Object.keys(counts || {}).map(function (id) {
      return { id: id, label: (drugById[id] || {}).label || id, count: Number(counts[id] || 0) };
    }).filter(function (item) { return item.count > 0 && (!currentDrugId() || item.id === currentDrugId()); })
      .sort(function (a, b) { return b.count - a.count || a.label.localeCompare(b.label); });
    if (!items.length) return '<p class="kg-ref-meta">暂无药物标签</p>';
    return '<div class="signal-topic-row">' + items.map(function (item) {
      return '<span class="signal-drug">' + escapeHtml(item.label) + ' · ' + escapeHtml(item.count) + '篇' +
        (basis ? ' · ' + escapeHtml(basis) : '') + '</span>';
    }).join('') + '</div>';
  }

  function renderPaperDrugTags(paper) {
    var tags = (paper.drug_tags || []).map(function (id) { return (drugById[id] || {}).label || id; });
    if (!tags.length) return '';
    return '<br><span class="kg-ref-meta">药物标签：' + escapeHtml(tags.join('；')) + '</span>';
  }

  function paperDateKey(pmid) {
    var paper = papers[pmid] || {};
    return String(paper.entry_date || paper.pub_date || '').replace(/\//g, '-');
  }

  function latestFirst(pmids) {
    return (pmids || []).slice().sort(function (a, b) {
      return paperDateKey(b).localeCompare(paperDateKey(a)) || String(b).localeCompare(String(a));
    });
  }

  function renderPaperList(pmids, limit, includeGraphAuthors, listClass) {
    pmids = latestFirst(pmids);
    if (limit != null) pmids = pmids.slice(0, limit);
    var idLabel = copy().idLabel;
    if (!pmids.length) return '<p class="kg-ref-meta">暂无 ' + escapeHtml(idLabel) + '</p>';
    var listStart = listClass === 'china-network-node-detail-list'
      ? '<ul class="kg-study-list china-network-node-detail-list">'
      : '<ul class="kg-study-list">';
    var isTrial = lens === 'trial';
    return listStart + pmids.map(function (pmid) {
      var paper = papers[pmid] || { pmid: pmid };
      var authorLine = (includeGraphAuthors === false || isTrial) ? '' : renderPaperAuthors(paper);
      var href = isTrial ? trialUrl(pmid) : pubmedUrl(pmid);
      return '<li><a class="text-link" href="' + escapeHref(href) + '" target="_blank" rel="noopener">' +
        escapeHtml(paper.title || (idLabel + ' ' + pmid)) + '</a><br><span class="kg-ref-meta">' + idLabel + ' ' + escapeHtml(pmid) +
        ((paper.entry_date || paper.pub_date) ? ' · ' + escapeHtml(paper.entry_date || paper.pub_date) : '') +
        (paper.journal ? ' · ' + escapeHtml(paper.journal) : '') + (paper.evidence_level ? ' · Level ' + escapeHtml(paper.evidence_level) : '') +
        (isTrial ? (paper.sponsor ? ' · ' + escapeHtml(paper.sponsor) : '') +
          (paper.drug_class ? ' · ' + escapeHtml(paper.drug_class) : '') : '') +
        '</span>' + renderPaperDrugTags(paper) + authorLine + '</li>';
    }).join('') + '</ul>';
  }

  function renderPaperAuthors(paper) {
    var authors = paper.authors_graph || [];
    if (!authors.length) return '';
    var lines = authors.slice(0, 4).map(function (author) {
      var hospitalLabels = (author.hospitals || []).map(function (id) {
        return nodesById[id] ? nodesById[id].label : id;
      }).join(' / ');
      return author.name + '（' + author.role + '；' + hospitalLabels + '）';
    });
    return '<br><span class="kg-ref-meta">' + escapeHtml(lines.join('；')) + '</span>';
  }

  function bindDetailEdgeButtons() {
    if (!el.detail) return;
    Array.prototype.forEach.call(el.detail.querySelectorAll('[data-china-edge]'), function (button) {
      button.addEventListener('click', function () {
        selectEdge(button.getAttribute('data-china-edge'));
      });
    });
  }

  var MAP_PROVINCE_BY_ID = {
    anhui: 'Anhui', beijing: 'Beijing', chongqing: 'Chongqing', fujian: 'Fujian',
    gansu: 'Gansu', guangdong: 'Guangdong', 'guangxi-zhuang': 'Guangxi', guizhou: 'Guizhou',
    hainan: 'Hainan', hebei: 'Hebei', heilongjiang: 'Heilongjiang', henan: 'Henan',
    'hong-kong': 'Hong Kong', hubei: 'Hubei', hunan: 'Hunan', jiangsu: 'Jiangsu',
    jiangxi: 'Jiangxi', jilin: 'Jilin', liaoning: 'Liaoning', macau: 'Macau',
    'nei-mongol': 'Inner Mongolia', 'ningxia-hui': 'Ningxia', quinghai: 'Qinghai',
    shaanxi: 'Shaanxi', shandong: 'Shandong', shanghai: 'Shanghai', shanxi: 'Shanxi',
    sichuan: 'Sichuan', tianjin: 'Tianjin', 'xinjiang-uygur': 'Xinjiang', xizang: 'Tibet',
    yunnan: 'Yunnan', zhejiang: 'Zhejiang'
  };
  var MAP_COLORS = ['#eef5fb', '#d7e8f6', '#b7d5ec', '#86b9de', '#4e91c4', '#1f659b'];

  function populateProvinceFilter() {
    if (!el.provinceFilter) return;
    var selected = el.provinceFilter.value || '';
    var provinces = {};
    heatmap.forEach(function (row) {
      if (row.geo_scope === 'mainland' && row.province && row.province !== 'Mainland China') {
        provinces[row.province] = true;
      }
    });
    var available = Object.keys(provinces).sort(function (a, b) { return a.localeCompare(b); });
    el.provinceFilter.innerHTML = '<option value="">全部省份</option>' + available.map(function (province) {
      return '<option value="' + escapeHtml(province) + '">' + escapeHtml(province) + '</option>';
    }).join('');
    el.provinceFilter.value = available.indexOf(selected) !== -1 ? selected : '';
    var supportsProvinceMap = currentGeoScope() === 'mainland' || currentGeoScope() === 'all';
    el.provinceFilter.disabled = !supportsProvinceMap;
    if (el.hospitalSearch) {
      el.hospitalSearch.disabled = !supportsProvinceMap;
      el.hospitalSearch.placeholder = supportsProvinceMap ? '筛选医院排行' : '当前地域无省级医院排行';
    }
  }

  function provinceHeatmapStats() {
    var stats = {};
    heatmap.forEach(function (row) {
      if (row.geo_scope !== 'mainland') return;
      var province = row.province || '';
      if (!province || province === 'Mainland China') return;
      var item = stats[province] || {
        province: province, paper_count: 0, hospital_count: 0,
        all_author_occurrences: 0, top_hospitals: {}, paper_ids: {}, drug_counts: {}
      };
      var rowPaperIds = currentDrugId() ? ((row.drug_paper_ids || {})[currentDrugId()] || []) : (row.paper_ids || []);
      rowPaperIds.forEach(function (pmid) { item.paper_ids[pmid] = true; });
      item.paper_count = Object.keys(item.paper_ids).length;
      item.hospital_count += Number(row.hospital_count || 0);
      item.all_author_occurrences += Number(row.all_author_occurrences || 0);
      Object.keys(row.drug_counts || {}).forEach(function (drugId) {
        item.drug_counts[drugId] = (item.drug_counts[drugId] || 0) + Number(row.drug_counts[drugId] || 0);
      });
      (row.top_hospitals || []).forEach(function (hospital) {
        var id = hospital.id || hospital.label;
        var previous = item.top_hospitals[id] || { id: id, label: hospital.label, count: 0 };
        previous.count += Number(hospital.count || 0);
        item.top_hospitals[id] = previous;
      });
      stats[province] = item;
    });
    Object.keys(stats).forEach(function (province) {
      stats[province].top_hospitals = Object.keys(stats[province].top_hospitals).map(function (id) {
        return stats[province].top_hospitals[id];
      }).sort(function (a, b) { return b.count - a.count || a.label.localeCompare(b.label); }).slice(0, 10);
      if (currentDrugId()) {
        stats[province].hospital_count = nodes.filter(function (node) {
          return node.geo_scope === 'mainland' && node.province === province && allAuthorNodePaperCount(node) > 0;
        }).length;
      }
      delete stats[province].paper_ids;
    });
    return stats;
  }

  function provinceHospitalRanking(province) {
    var drugId = currentDrugId();
    var query = currentHospitalQuery();
    return nodes.filter(function (node) {
      return node.geo_scope === 'mainland' && (!province || node.province === province) &&
        (!query || labelMatches(node, query));
    }).map(function (node) {
      return {
        id: node.id,
        label: node.label,
        count: drugId ? Number((node.all_author_drug_counts || {})[drugId] || 0) : Number(node.all_author_paper_count || 0)
      };
    }).filter(function (item) { return item.count > 0; })
      .sort(function (a, b) { return b.count - a.count || a.label.localeCompare(b.label); })
      .slice(0, 12);
  }

  function mapFill(value, maximum) {
    if (!value || !maximum) return MAP_COLORS[0];
    var index = Math.min(MAP_COLORS.length - 1, Math.max(1, Math.ceil(value / maximum * (MAP_COLORS.length - 1))));
    return MAP_COLORS[index];
  }

  function heatmapRowPaperCount(row) {
    var drugId = currentDrugId();
    return drugId ? Number((row.drug_counts || {})[drugId] || 0) : Number(row.paper_count || 0);
  }

  function bindDetailHospitalButtons() {
    if (!el.detail) return;
    Array.prototype.forEach.call(el.detail.querySelectorAll('[data-china-hospital]'), function (button) {
      button.addEventListener('click', function () {
        selectMapHospital(button.getAttribute('data-china-hospital'), button.getAttribute('data-china-province') || '');
      });
    });
  }

  function bindMapRankButtons() {
    if (!el.heatmap) return;
    Array.prototype.forEach.call(el.heatmap.querySelectorAll('[data-china-province-rank]'), function (button) {
      button.addEventListener('click', function () {
        selectMapProvince(button.getAttribute('data-china-province-rank'));
      });
    });
    Array.prototype.forEach.call(el.heatmap.querySelectorAll('[data-china-hospital]'), function (button) {
      button.addEventListener('click', function () {
        selectMapHospital(button.getAttribute('data-china-hospital'), button.getAttribute('data-china-province') || '');
      });
    });
  }

  function clearMapSelection(event) {
    if (event && event.target && event.target.closest && event.target.closest('.china-province')) return;
    var clearsMapDetail = activeDetail &&
      (activeDetail.type === 'province' || activeDetail.type === 'mapHospital');
    selectedMapProvince = '';
    selectedMapHospitalId = '';
    if (el.provinceFilter) el.provinceFilter.value = '';
    renderHeatmap();
    if (clearsMapDetail) clearActiveDetail();
  }

  function selectMapProvince(province) {
    selectedMapProvince = province;
    selectedMapHospitalId = '';
    if (el.provinceFilter) el.provinceFilter.value = province;
    renderHeatmap();
    showProvinceDetail(province, provinceHeatmapStats()[province]);
  }

  function selectMapHospital(hospitalId, province) {
    selectedMapHospitalId = hospitalId;
    selectedMapProvince = province || ((nodesById[hospitalId] || {}).province || '');
    renderHeatmap();
    showHospitalDetail(hospitalId, selectedMapProvince);
  }

  function showHospitalDetail(hospitalId, province) {
    if (!el.detail) return;
    selectedMapHospitalId = hospitalId;
    selectedMapProvince = province || ((nodesById[hospitalId] || {}).province || '');
    activeDetail = { type: 'mapHospital', id: hospitalId, province: province || '' };
    var node = nodesById[hospitalId];
    if (!node || !nodeMatchesGlobalGeo(node)) {
      renderContextEmpty(allAuthorView(), allAuthorSub(), node ? node.label : hospitalId, '所选医院不在当前地域范围内。');
      return;
    }
    var drugId = currentDrugId();
    var pmids = latestFirst(drugId
      ? ((node.all_author_drug_paper_ids || {})[drugId] || [])
      : (node.all_author_paper_ids || node.paper_ids || []));
    var drugLabel = drugId ? ((drugById[drugId] || {}).label || drugId) : '';
    if (!pmids.length) {
      renderContextEmpty(allAuthorView(), allAuthorSub(), node.label, '所选医院没有符合当前药物标签的全作者文献。');
      return;
    }
    var contextPaperCount = drugId ? Number((node.all_author_drug_counts || {})[drugId] || 0) : Number(node.all_author_paper_count || 0);
    el.detail.innerHTML = renderDetailContext(allAuthorView(), allAuthorSub() + '；按去重 ' + copy().idLabel) +
      '<div class="kg-detail-head"><h3>' + escapeHtml(node.label) + '</h3><span>' +
      escapeHtml(province || node.province || node.region || '') + '</span></div>' +
      '<div class="kg-detail-section"><h4>医院文献概况</h4><p>当前上下文' +
      (lens === 'trial' ? '试验 ' : '全作者文献 ') + escapeHtml(contextPaperCount) +
      (drugLabel ? ' ' + unitWord() + ' · ' + escapeHtml(drugLabel) + '相关' : ' ' + unitWord()) +
      ' · 以下按最新入库/发表信息倒序。</p></div>' +
      '<div class="kg-detail-section"><h4>药物标签</h4>' + renderDrugCounts(node.all_author_drug_counts, copy().nodeDrugNote) + '</div>' +
      '<div class="kg-detail-section"><h4>' + copy().nodeList + '</h4>' + renderPaperList(pmids, null, false) + '</div>';
  }

  function showProvinceDetail(province, row) {
    if (!el.detail) return;
    selectedMapProvince = province;
    selectedMapHospitalId = '';
    activeDetail = { type: 'province', province: province };
    if (currentGeoScope() !== 'mainland' && currentGeoScope() !== 'all') {
      renderContextEmpty(lens === 'trial' ? '省级试验分布' : '省级全作者分布', allAuthorSub() + '；按去重 ' + copy().idLabel, province, '当前地域不使用中国大陆省级分布。');
      return;
    }
    row = row || { paper_count: 0, hospital_count: 0, all_author_occurrences: 0, top_hospitals: [] };
    if (!Number(row.paper_count || 0)) {
      renderContextEmpty(lens === 'trial' ? '省级试验分布' : '省级全作者分布', allAuthorSub() + '；按去重 ' + copy().idLabel, province, '所选省份没有符合当前药物标签的文献。');
      return;
    }
    var top = provinceHospitalRanking(province).map(function (item) {
      return '<li><button type="button" class="matrix-node-link" data-china-hospital="' + escapeHtml(item.id || '') +
        '" data-china-province="' + escapeHtml(province) + '">' + escapeHtml(item.label) + '</button><br><span class="kg-ref-meta">' +
        escapeHtml(item.count) + ' ' + unitWord() + ' ' + copy().idLabel + '</span></li>';
    }).join('');
    var drugLabel = currentDrugId() ? ((drugById[currentDrugId()] || {}).label || currentDrugId()) : '';
    var occurrenceText = currentDrugId() ? '' : ' · ' + escapeHtml(row.all_author_occurrences || 0) + ' 次 affiliation 出现';
    el.detail.innerHTML = renderDetailContext('省级全作者分布', '全部作者 affiliation；省级文献按去重 PMID') +
      '<div class="kg-detail-head"><h3>' + escapeHtml(province) + '</h3><span>全作者热力线索</span></div>' +
      '<div class="kg-detail-section"><h4>省级聚合</h4><p>' + escapeHtml(row.paper_count || 0) + ' ' + unitWord() + '去重 ' + copy().idLabel + ' · ' +
      escapeHtml(row.hospital_count || 0) + ' 个医院节点' + occurrenceText + '</p></div>' +
      (drugLabel ? '<div class="kg-detail-section"><h4>当前药物标签</h4><p>' + escapeHtml(drugLabel) + ' · ' + escapeHtml((row.drug_counts || {})[currentDrugId()] || 0) + ' 篇文本命中文献</p></div>' : '') +
      '<div class="kg-detail-section"><h4>医院排名</h4><p class="kg-ref-meta">点击医院查看最新' +
      (lens === 'trial' ? '试验' : '文献') + '清单。</p><ul class="kg-study-list">' + (top || '<li>暂无</li>') + '</ul></div>';
    bindDetailHospitalButtons();
  }

  function renderMapRanking(stats, sorted) {
    var province = currentProvince();
    var query = currentHospitalQuery();
    if (!province && !query) {
      return '<aside class="china-network-map-rank"><h4>省级排行</h4><ol>' + sorted.slice(0, 10).map(function (name) {
        var selected = selectedMapProvince === name && !selectedMapHospitalId ? ' active' : '';
        return '<li><button type="button" class="china-network-rank-button' + selected +
          '" data-china-province-rank="' + escapeHtml(name) + '"><span>' + escapeHtml(name) +
          '</span><strong>' + escapeHtml(stats[name].paper_count) + ' ' + unitWord() + '</strong></button></li>';
      }).join('') + '</ol></aside>';
    }
    var hospitals = provinceHospitalRanking(province);
    var title = province ? province + '医院排行' : '匹配医院排行';
    return '<aside class="china-network-map-rank"><h4>' + escapeHtml(title) + '</h4><ol>' + hospitals.map(function (hospital) {
      var node = nodesById[hospital.id] || {};
      var active = selectedMapHospitalId === hospital.id ? ' active' : '';
      return '<li><button type="button" class="china-network-rank-button' + active + '" data-china-hospital="' +
        escapeHtml(hospital.id) + '" data-china-province="' + escapeHtml(node.province || province) + '"><span>' +
        escapeHtml(hospital.label) + '</span><strong>' + escapeHtml(hospital.count) + ' ' + unitWord() + '</strong></button></li>';
    }).join('') + (hospitals.length ? '' : '<li class="kg-ref-meta">暂无匹配医院</li>') + '</ol></aside>';
  }

  function renderProvinceMap() {
    var stats = provinceHeatmapStats();
    var values = Object.keys(stats).map(function (province) { return stats[province].paper_count; });
    var maximum = Math.max.apply(Math, values.concat([0]));
    var sorted = Object.keys(stats).sort(function (a, b) {
      return stats[b].paper_count - stats[a].paper_count || a.localeCompare(b);
    });
    var drugLabel = currentDrugId() ? ((drugById[currentDrugId()] || {}).label || currentDrugId()) : '';
    el.heatmap.innerHTML = '<div class="china-network-map-head"><div><h3>' + heatmapTitle() + ' · 中国省级图</h3><p>颜色 = ' +
      (drugLabel ? escapeHtml(drugLabel) + '相关' : '省级') + '去重 ' + copy().idLabel + ' 数；点击省份查看医院排名，点击医院查看最新' +
      (lens === 'trial' ? '试验' : '文献') + '清单。</p></div>' +
      '<span class="china-network-map-source">单层可编辑省级 SVG · 审图号 GS（2016）2923号</span></div>' +
      '<div class="china-network-map-layout"><div class="china-network-map-canvas" id="chinaNetworkMapCanvas"></div></div>' +
      '<div class="china-network-map-legend"><span>低</span><i style="background:' + MAP_COLORS[0] + '"></i><i style="background:' + MAP_COLORS[2] + '"></i><i style="background:' + MAP_COLORS[4] + '"></i><i style="background:' + MAP_COLORS[5] + '"></i><span>高</span></div>' +
      '<div class="china-network-map-divider" role="presentation"></div>' +
      renderMapRanking(stats, sorted);

    var mapCanvas = document.getElementById('chinaNetworkMapCanvas');
    mapCanvas.addEventListener('click', clearMapSelection);
    mapCanvas.innerHTML = '<div class="china-editable-map-shell"></div>';
    var mapShell = mapCanvas.querySelector('.china-editable-map-shell');
    var svg = chinaMapTemplate.cloneNode(true);
    svg.classList.add('china-province-map');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', '中国省级医院情报热力图，审图号 GS（2016）2923号');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    Array.prototype.forEach.call(svg.querySelectorAll('path[id]'), function (path) {
      var province = MAP_PROVINCE_BY_ID[path.getAttribute('id')];
      if (!province) return;
      var row = stats[province];
      path.setAttribute('class', selectedMapProvince === province ? 'china-province selected' : 'china-province');
      path.style.fill = mapFill(row ? row.paper_count : 0, maximum);
      path.setAttribute('tabindex', '0');
      path.setAttribute('role', 'button');
      path.setAttribute('aria-label', province + ' · ' + (row ? row.paper_count : 0) + ' ' + unitWord());
      var title = document.createElementNS(svgNs, 'title');
      title.textContent = province + ' · ' + (row ? row.paper_count : 0) + ' ' + unitWord() + ' · ' + (row ? row.hospital_count : 0) + ' 个医院节点';
      path.appendChild(title);
      path.addEventListener('click', function (event) {
        event.stopPropagation();
        selectMapProvince(province);
      });
      path.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectMapProvince(province);
        }
      });
    });
    var auditText = document.createElementNS(svgNs, 'text');
    setSvgAttrs(auditText, { x: 14, y: 558, class: 'china-map-audit-label' });
    auditText.textContent = '审图号 GS（2016）2923号';
    svg.appendChild(auditText);
    mapShell.appendChild(svg);
    bindMapRankButtons();
  }

  function renderProvinceMapFallback() {
    var stats = provinceHeatmapStats();
    var sorted = Object.keys(stats).sort(function (a, b) {
      return stats[b].paper_count - stats[a].paper_count || a.localeCompare(b);
    });
    el.heatmap.innerHTML = '<div class="china-network-map-head"><div><h3>' + heatmapTitle() + ' · 中国省级排行</h3>' +
      '<p>中国省级底图数据不可用，已保留地区排行数据。</p></div></div>' +
      '<div class="china-network-map-layout"><div class="kg-empty-hint">无法显示省级地图；可继续使用下方排行与筛选查看地区数据。</div></div>' +
      '<div class="china-network-map-divider" role="presentation"></div>' +
      renderMapRanking(stats, sorted);
    bindMapRankButtons();
  }

  function renderRegionalHeatmapCards() {
    var geoScope = currentGeoScope();
    var rows = heatmap.filter(function (row) { return geoScope === 'all' ? row.geo_scope !== 'mainland' : row.geo_scope === geoScope; })
      .sort(function (a, b) { return heatmapRowPaperCount(b) - heatmapRowPaperCount(a); }).slice(0, 8);
    var drugLabel = currentDrugId() ? ((drugById[currentDrugId()] || {}).label || currentDrugId()) : '';
    el.heatmap.innerHTML = '<div class="china-network-map-head"><div><h3>' + heatmapTitle() + '</h3><p>该筛选层没有对应的省级底图，先按独立地区展示去重 ' +
      copy().idLabel + ' 与医院排行。</p></div></div>' +
      '<div class="china-network-heatmap-grid">' + rows.map(function (row) {
        var top = (row.top_hospitals || []).slice(0, 3).map(function (item) { return item.label + ' ' + item.count; }).join('；');
        return '<article class="china-network-heatmap-card"><span>' + escapeHtml(row.province || row.region || row.geo_scope) + '</span><strong>' +
          escapeHtml(heatmapRowPaperCount(row)) + ' ' + unitWord() + (drugLabel ? ' · ' + escapeHtml(drugLabel) : '') + '</strong><em>' + escapeHtml(row.hospital_count || 0) + ' hospitals · ' +
          escapeHtml(row.all_author_occurrences || 0) + ' affiliations</em><p>' + escapeHtml(top || '—') + '</p></article>';
      }).join('') + '</div>';
  }

  function renderHeatmap() {
    if (!el.heatmap || !payload) return;
    var geoScope = currentGeoScope();
    if (geoScope !== 'mainland' && geoScope !== 'all') {
      renderRegionalHeatmapCards();
      return;
    }
    if (!chinaMapTemplate) {
      renderProvinceMapFallback();
      return;
    }
    renderProvinceMap();
  }

  function crossRowsInScope() {
    var scope = currentGeoScope();
    var rows = (payload && payload.rows) || [];
    if (scope !== 'all') {
      rows = rows.filter(function (row) { return row.geo_scope === scope; });
    }
    return rows;
  }

  function crossRowHtml(row) {
    var mechanism = (row.drug_classes || []).slice(0, 2).map(function (item) { return item.label; }).join('、');
    var topic = (row.top_topics || []).slice(0, 2).map(function (item) { return item.label; }).join('、');
    return '<tr>' +
      '<td>' + escapeHtml(row.label) + '</td>' +
      '<td>' + escapeHtml([row.province, row.city].filter(Boolean).join(' · ') || row.region || '') + '</td>' +
      '<td class="num">' + escapeHtml(row.paper_count) + '</td>' +
      '<td class="num">' + escapeHtml(row.trial_count) + '</td>' +
      '<td class="num">' + escapeHtml(row.article_collaborators) + ' / ' + escapeHtml(row.trial_collaborators) + '</td>' +
      '<td>' + escapeHtml(mechanism || topic || '—') + '</td>' +
      '<td><span class="china-network-cross-jump">' +
      '<button type="button" data-cross-jump="paper" data-node-id="' + escapeHtml(row.id) + '">文章</button>' +
      '<button type="button" data-cross-jump="trial" data-node-id="' + escapeHtml(row.id) + '">试验</button>' +
      '</span></td></tr>';
  }

  function bindCrossJumpButtons() {
    if (!el.crossTable) return;
    el.crossTable.querySelectorAll('[data-cross-jump]').forEach(function (button) {
      button.addEventListener('click', function () {
        setLens(button.getAttribute('data-cross-jump'), button.getAttribute('data-node-id'));
      });
    });
  }

  function renderCrossLens() {
    var graphCard = document.getElementById('chinaNetworkGraphCard');
    var mapCard = document.getElementById('chinaNetworkMapCard');
    if (graphCard) graphCard.hidden = lens === 'cross';
    if (mapCard) mapCard.hidden = lens === 'cross';
    if (el.crossCard) el.crossCard.hidden = lens !== 'cross';
    if (lens !== 'cross' || !el.crossTable) return;

    var method = (payload && payload.method) || {};
    var summary = (payload && payload.summary) || {};
    var counts = summary.quadrant_counts || {};
    var text = copy();
    if (el.stats) {
      el.stats.innerHTML = [
        { label: text.statPaper, value: summary.aligned_nodes || 0, note: text.statPaperNote },
        { label: text.statHospital, value: counts.both_high || 0, note: text.statHospitalNote },
        { label: text.statEdge, value: counts.article_high_trial_low || 0, note: text.statEdgeNote },
        { label: text.statAllPaper, value: counts.article_low_trial_high || 0, note: text.statAllPaperNote },
        { label: text.statAllHospital, value: counts.both_low || 0, note: 'median split' }
      ].map(function (item) {
        return '<article class="knowledge-stat-card"><span>' + escapeHtml(item.label) + '</span><strong>' +
          escapeHtml(item.value) + '</strong><em>' + escapeHtml(item.note) + '</em></article>';
      }).join('');
    }
    var caption = document.getElementById('chinaNetworkCrossCaption');
    if (caption) {
      caption.textContent = '阈值：文章 ≥ ' + (method.paper_threshold || 0) + ' 篇 / 试验 ≥ ' +
        (method.trial_threshold || 0) + ' 项（可对齐医院中位数）· 点击行内按钮回到原图';
    }
    var rows = crossRowsInScope();
    var labels = method.quadrant_labels || {};
    el.crossTable.innerHTML = (method.quadrant_order || []).map(function (key) {
      var groupRows = rows.filter(function (row) { return row.quadrant === key; });
      if (!groupRows.length) return '';
      return '<div class="china-network-cross-group"><h4>' + escapeHtml(labels[key] || key) +
        ' · ' + groupRows.length + ' 家</h4>' +
        '<table><thead><tr><th>医院</th><th>地域</th><th>文章</th><th>试验</th><th>合作医院 文章/试验</th><th>机制 / 主题</th><th>回图</th></tr></thead><tbody>' +
        groupRows.map(crossRowHtml).join('') + '</tbody></table></div>';
    }).join('');
    bindCrossJumpButtons();
  }

  function refresh() {
    refreshData();
    renderBadge();
    if (lens === 'cross') {
      renderCrossLens();
      return;
    }
    var graphCard = document.getElementById('chinaNetworkGraphCard');
    var mapCard = document.getElementById('chinaNetworkMapCard');
    if (graphCard) graphCard.hidden = false;
    if (mapCard) mapCard.hidden = false;
    if (el.crossCard) el.crossCard.hidden = true;
    renderStats();
    renderGraph();
    if (lens === 'author') {
      if (el.heatmap) {
        el.heatmap.innerHTML = '<div class="china-network-map-head"><div><h3>作者视角不提供省级图</h3>' +
          '<p>本视角的节点是作者而非医院；省级证据分布请切换到「文章合作」或「试验执行」视角。' +
          '作者所属医院在节点详情与文献清单中可见。</p></div></div>';
      }
    } else {
      renderHeatmap();
    }
  }

  function rerenderActiveDetail() {
    if (!activeDetail) return;
    if (activeDetail.type === 'node') selectNode(activeDetail.id);
    else if (activeDetail.type === 'edge') selectEdge(activeDetail.id);
    else if (activeDetail.type === 'mapHospital') showHospitalDetail(activeDetail.id, activeDetail.province);
    else if (activeDetail.type === 'province') {
      var currentStats = provinceHeatmapStats();
      showProvinceDetail(activeDetail.province, currentStats[activeDetail.province]);
    }
  }

  function clearActiveDetail() {
    activeEdgeId = '';
    activeNodeId = '';
    activeDetail = null;
    if (el.detail) {
      el.detail.innerHTML = '<div class="kg-empty-hint">点击医院节点、合作边或地图省份查看筛选后的详情。</div>';
    }
  }

  function attachFilters() {
    if (filtersAttached) return;
    filtersAttached = true;
    var globalFilterInputs = [el.geo, el.drugFilter];
    var graphFilterInputs = [el.search, el.edgeWeight];
    var mapFilterInputs = [el.provinceFilter, el.hospitalSearch];
    globalFilterInputs.forEach(function (input) {
      if (!input) return;
      input.addEventListener('change', function () {
        if (!payload) {
          loadAndRender();
          return;
        }
        populateProvinceFilter();
        if (lens === 'cross') {
          renderCrossLens();
        } else {
          renderStats();
          renderGraph();
          renderHeatmap();
          rerenderActiveDetail();
        }
      });
    });
    graphFilterInputs.forEach(function (input) {
      if (!input) return;
      input.addEventListener(input.tagName === 'INPUT' ? 'input' : 'change', function () {
        if (!payload || lens === 'cross') return;
        renderGraph();
      });
    });
    mapFilterInputs.forEach(function (input) {
      if (!input) return;
      input.addEventListener(input.tagName === 'INPUT' ? 'input' : 'change', function () {
        if (!payload || lens === 'cross') return;
        if (input === el.provinceFilter && currentProvince()) {
          selectedMapProvince = currentProvince();
          selectedMapHospitalId = '';
        }
        renderHeatmap();
        if (input === el.provinceFilter && currentProvince()) {
          showProvinceDetail(currentProvince(), provinceHeatmapStats()[currentProvince()]);
        }
      });
    });
  }

  function renderLoadingShell(message) {
    if (el.badge) el.badge.textContent = message || 'Lazy loading…';
    if (el.stats && !payload) el.stats.innerHTML = '';
    if (el.canvas && !payload) {
      el.canvas.setAttribute('viewBox', '0 0 1100 660');
      el.canvas.innerHTML = '<text x="40" y="80" fill="#64748b">' + escapeHtml(message || '点击标签后加载中国作者医院联络图数据') + '</text>';
    }
    if (el.legend && !payload) el.legend.innerHTML = '<span class="kg-ref-meta">data/china-author-network.js 按需加载，避免拖慢知识库首屏。</span>';
    if (el.heatmap && !payload) el.heatmap.innerHTML = '';
  }

  function isChinaTabActive() {
    var tab = document.querySelector('[data-knowledge-tab="china-network"]');
    return Boolean(tab && (tab.getAttribute('aria-selected') === 'true' || tab.classList.contains('active')));
  }

  function loadAndRender(focusNodeId) {
    refreshData();
    if (payload) {
      refresh();
      if (focusNodeId && lens !== 'cross') selectNode(focusNodeId);
      else if (nodes.length && lens !== 'cross' && !activeNodeId && !activeEdgeId) selectNode(nodes[0].id);
      return;
    }
    if (payloadLoading) return;
    payloadLoading = true;
    var config = DATA_SOURCES[lens];
    var fileName = config.src.split('/').pop();
    renderLoadingShell('Loading ' + fileName + '…');
    var onLoaded = function (ok) {
      payloadLoading = false;
      if (!ok || !window[config.global]) {
        renderLoadingShell(fileName + ' 加载失败');
        return;
      }
      lensPayloads[lens] = window[config.global];
      clearActiveDetail();
      refreshData();
      renderLensCopy();
      refresh();
      if (focusNodeId && lens !== 'cross') selectNode(focusNodeId);
      else if (nodes.length && lens !== 'cross') selectNode(nodes[0].id);
    };
    var loader = hub.loadScript;
    if (loader) {
      loader(config.src, onLoaded);
      return;
    }
    var script = document.createElement('script');
    script.src = config.src;
    script.onload = function () { onLoaded(true); };
    script.onerror = function () { onLoaded(false); };
    document.head.appendChild(script);
  }

  function renderLensCopy() {
    var text = copy();
    if (el.caption) el.caption.textContent = text.caption;
    var graphTitle = document.getElementById('chinaNetworkGraphTitle');
    if (graphTitle) graphTitle.textContent = text.graphTitle;
    var mapTitle = document.getElementById('chinaNetworkMapTitle');
    if (mapTitle) mapTitle.textContent = mapCardTitle();
    var mapCaption = document.getElementById('chinaNetworkMapCaption');
    if (mapCaption) mapCaption.textContent = mapCardCaption();
    if (!el.notice) return;
    el.notice.hidden = lens === 'paper';
    if (lens === 'paper') return;
    if (lens === 'trial') {
      var src = window.MG_CLINICAL_TRIAL_SITES_NETWORK || {};
      el.notice.textContent = '试验执行视角：节点 = ClinicalTrials.gov 注册的中国分中心医院，边 = 同一 NCT 试验的分中心共现；统计单位为试验项（非文献篇），边权重为去重 NCT 数。药物筛选在此视角不适用（试验按机制分类展示）。仅供导航，不代表学术合作或因果关系。数据来源 ClinicalTrials.gov，生成时间 ' + (src.generated_at || '未知') + '。';
      return;
    }
    if (lens === 'author') {
      var authorSrc = window.MG_AUTHOR_COLLABORATION_NETWORK || {};
      el.notice.textContent = '作者合作视角：节点 = 文献的第一作者与通讯作者（姓名 + 医院），边 = 两人共同署名的文献；边权重为去重 PMID 数。同名不同医院视为不同作者，连线不代表私人关系或因果。中间作者不在本视角内。数据来源 china-author-network.js，生成时间 ' +
        (authorSrc.generated_at || '未知') + '。';
      return;
    }
    var cross = window.MG_CHINA_NETWORK_CROSSLENS || {};
    var method = cross.method || {};
    el.notice.textContent = '交叉分层视角：只含两图可对齐的同一医院，按文章数与试验数的中位数分四象限；统计单位混合（篇 / 项），仅供中心筛选导航，不代表学术合作或因果关系。阈值 文章 ≥ ' +
      (method.paper_threshold || 0) + ' 篇 / 试验 ≥ ' + (method.trial_threshold || 0) + ' 项。数据来源 ' +
      ((cross.sources || {}).article || '') + ' 与 ' + ((cross.sources || {}).trial || '') + '，生成时间 ' + (cross.generated_at || '未知') + '。';
  }

  function setLens(next, focusNodeId) {
    if (next !== 'paper' && next !== 'trial' && next !== 'cross' && next !== 'author') return;
    if (next === lens) {
      if (focusNodeId && lens !== 'cross') selectNode(focusNodeId);
      return;
    }
    lens = next;
    document.querySelectorAll('[data-china-network-lens]').forEach(function (button) {
      var active = button.getAttribute('data-china-network-lens') === lens;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    activeNodeId = '';
    activeEdgeId = '';
    activeDetail = null;
    selectedMapProvince = '';
    selectedMapHospitalId = '';
    if (el.geo) el.geo.value = 'mainland';
    if (el.edgeWeight) el.edgeWeight.value = (lens === 'trial' || lens === 'author') ? '2' : '1';
    if (el.search) el.search.value = '';
    if (el.hospitalSearch) el.hospitalSearch.value = '';
    if (el.drugFilter) {
      el.drugFilter.value = '';
      el.drugFilter.disabled = lens !== 'paper';
    }
    renderLensCopy();
    loadAndRender(focusNodeId);
  }

  function init() {
    attachFilters();
    renderBadge();
    renderLensCopy();
    renderLoadingShell('点击“中国医院网络”后按需加载数据');
    document.querySelectorAll('[data-china-network-lens]').forEach(function (button) {
      button.addEventListener('click', function () {
        setLens(button.getAttribute('data-china-network-lens'));
      });
    });
    var tab = document.querySelector('[data-knowledge-tab="china-network"]');
    if (tab) tab.addEventListener('click', loadAndRender);
    if (isChinaTabActive()) loadAndRender();
  }

  init();
})();
