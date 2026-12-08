/**
 * 保护围栏通行图：现场手机端使用的纯数据逻辑。
 *
 * 数据存在 localStorage（键 ancient-tree-patrol:passage-v1），刷新或离线重开都还在；
 * 页面只负责展示，所有判断走这里的函数。
 * 现场规则：
 *  - 封闭入口不可进入，也不可从封闭入口领近查名额。
 *  - 围栏外目检不计实到、不计近查，不能写成进过封闭区。
 *  - 近查须先领名额，且由同一部手机从同一开放入口完成。
 */
export const PASSAGE_KEY = "ancient-tree-patrol:passage-v1";

export function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createPassageSeed(date = localDateString()) {
  return {
    version: 1,
    date,
    entrances: [
      { id: "east", name: "东口", status: "开放", order: 1, note: "可绕行靠近树干，现场按树位顺序办理。" },
      { id: "west", name: "西口", status: "封闭", order: 2, note: "围栏外侧可目检，不得进入封闭区。" },
      { id: "north", name: "北口", status: "开放", order: 3, note: "北侧林荫段入口，通行正常。" },
    ],
    segments: [
      {
        id: "SEG-W-17",
        routeCode: "ROUTE-001",
        routeName: "潭柘寺古树群巡查线",
        name: "西口内环段",
        entranceId: "west",
        treeCodes: ["TREE-016", "TREE-017", "TREE-018"],
        walkOrder: 1,
        note: "原计划从西口进入，西口封闭后整段无法按原路巡查。",
      },
      {
        id: "SEG-E-17",
        routeCode: "ROUTE-001",
        routeName: "潭柘寺古树群巡查线",
        name: "东口绕行段",
        entranceId: "east",
        treeCodes: ["TREE-017", "TREE-019", "TREE-020"],
        walkOrder: 2,
        note: "东口开放，可从该侧靠近 17 号树树干。",
      },
      {
        id: "SEG-N-21",
        routeCode: "ROUTE-002",
        routeName: "景山-故宫古树巡查线",
        name: "北口林荫段",
        entranceId: "north",
        treeCodes: ["TREE-021", "TREE-022"],
        walkOrder: 3,
        note: "北口通行正常，不受西口封闭影响。",
      },
    ],
    trees: [
      {
        code: "TREE-016", label: "16号树", segmentId: "SEG-W-17",
        entranceIds: ["west"], orderByEntrance: { west: 1 },
        nearCheckRequired: true, note: "仅西口可达，西口封闭时暂无法办理。",
      },
      {
        code: "TREE-017", label: "17号树", segmentId: "SEG-W-17",
        entranceIds: ["west", "east"], orderByEntrance: { west: 2, east: 1 },
        nearCheckRequired: true, note: "旧班已在西口围栏外目检；近查需改从东口靠近树干。",
      },
      {
        code: "TREE-018", label: "18号树", segmentId: "SEG-W-17",
        entranceIds: ["west"], orderByEntrance: { west: 3 },
        nearCheckRequired: true, note: "仅西口可达，西口封闭时暂无法办理。",
      },
      {
        code: "TREE-019", label: "19号树", segmentId: "SEG-E-17",
        entranceIds: ["east"], orderByEntrance: { east: 2 },
        nearCheckRequired: true, note: "东口进入后第二个树位。",
      },
      {
        code: "TREE-020", label: "20号树", segmentId: "SEG-E-17",
        entranceIds: ["east"], orderByEntrance: { east: 3 },
        nearCheckRequired: true, note: "东口进入后第三个树位。",
      },
      {
        code: "TREE-021", label: "21号树", segmentId: "SEG-N-21",
        entranceIds: ["north"], orderByEntrance: { north: 1 },
        nearCheckRequired: true, note: "北口进入后第一个树位。",
      },
      {
        code: "TREE-022", label: "22号树", segmentId: "SEG-N-21",
        entranceIds: ["north"], orderByEntrance: { north: 2 },
        nearCheckRequired: true, note: "北口进入后第二个树位。",
      },
    ],
    quota: {
      date,
      limit: 1,
      note: "闭园前每部手机只剩一个近查名额；两部手机恢复后各在原机领取一次。",
    },
    devices: [
      { id: "phone-old", name: "旧班手机", shift: "旧班" },
      { id: "phone-east", name: "东口班手机", shift: "东口班" },
    ],
    inspections: [
      {
        id: "VIS-001", date, treeCode: "TREE-017", mode: "目检", entranceId: "west",
        deviceId: "phone-old", shift: "旧班", at: `${date}T08:40:00`,
        insideFence: false, enteredClosedArea: false, arrived: false,
        note: "西口封闭，旧班在围栏外目检 17 号树；只作目检，未进入封闭区。",
      },
    ],
    claims: [],
    approvals: [
      {
        id: "APR-001", date, treeCode: "TREE-017", kind: "原班改走东口",
        approvedBy: "养护负责人", fromShift: "旧班", toShift: "旧班",
        at: `${date}T08:55:00`,
        note: "认可原班带目检记录改走东口完成；目检仍按围栏外记录，不计近查和实到。",
      },
      {
        id: "APR-002", date, treeCode: "TREE-017", kind: "东口班接手近查",
        approvedBy: "养护负责人", fromShift: "旧班", toShift: "东口班",
        at: `${date}T09:00:00`,
        note: "认可东口班接手近查；旧班只交回目检记录，不据此关单。",
      },
    ],
    walks: [],
    events: [],
  };
}

function isPassageState(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      value.version === 1 &&
      typeof value.date === "string" &&
      Array.isArray(value.entrances) &&
      Array.isArray(value.segments) &&
      Array.isArray(value.trees) &&
      Array.isArray(value.inspections) &&
      Array.isArray(value.claims) &&
      Array.isArray(value.approvals) &&
      Array.isArray(value.walks) &&
      (value.events === undefined || Array.isArray(value.events)) &&
      value.quota &&
      typeof value.quota.limit === "number",
  );
}

export function loadPassageState(date = localDateString()) {
  if (typeof window === "undefined" || !window.localStorage) {
    return createPassageSeed(date);
  }
  const raw = window.localStorage.getItem(PASSAGE_KEY);
  if (!raw) {
    const seed = createPassageSeed(date);
    savePassageState(seed);
    return seed;
  }
  try {
    const parsed = JSON.parse(raw);
    if (isPassageState(parsed)) {
      // 早期数据可能没有 devices 字段，补上默认两部手机，避免选择器空白。
      if (!Array.isArray(parsed.devices) || !parsed.devices.length) {
        parsed.devices = createPassageSeed(date).devices;
        savePassageState(parsed);
      }
      if (!Array.isArray(parsed.events)) parsed.events = [];
      return parsed;
    }
  } catch {
    /* 数据损坏时回落到当天示例数据 */
  }
  const seed = createPassageSeed(date);
  savePassageState(seed);
  return seed;
}

export function savePassageState(state) {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(PASSAGE_KEY, JSON.stringify(state));
  }
}

export function resetPassageState(date = localDateString()) {
  const seed = createPassageSeed(date);
  savePassageState(seed);
  return seed;
}

function activeDate(state, date) {
  return date || state.date || localDateString();
}

function entranceById(state, id) {
  return state.entrances.find((e) => e.id === id) || null;
}

function segmentById(state, id) {
  return state.segments.find((s) => s.id === id) || null;
}

function treeByCode(state, code) {
  return state.trees.find((t) => t.code === code) || null;
}

function sameDate(record, date) {
  return record.date === date;
}

export function nearCheckFor(state, treeCode, date) {
  return state.inspections.filter(
    (r) => sameDate(r, date) && r.treeCode === treeCode && r.mode === "近查",
  );
}

export function visualCheckFor(state, treeCode, date) {
  return state.inspections.filter(
    (r) => sameDate(r, date) && r.treeCode === treeCode && r.mode === "目检",
  );
}

/** 关单依据：只有近查且实到才可关单；围栏外目检不算。 */
export function canCloseTree(state, treeCode, date) {
  return nearCheckFor(state, treeCode, date).some((r) => r.arrived);
}

/**
 * 指定入口下按现场树位序号排列可办理树位；入口封闭时返回空。
 * 每条带当天查看与名额状态。
 */
export function treesAtEntrance(state, entranceId, date) {
  const entrance = entranceById(state, entranceId);
  if (!entrance || entrance.status === "封闭") return [];
  return state.trees
    .filter((tree) => tree.entranceIds.includes(entranceId))
    .map((tree) => ({
      tree,
      segment: segmentById(state, tree.segmentId),
      entrance,
      order: Number(tree.orderByEntrance[entranceId] || 999),
      hasNearCheck: nearCheckFor(state, tree.code, date).length > 0,
      hasVisualCheck: visualCheckFor(state, tree.code, date).length > 0,
      nearCheckDone: canCloseTree(state, tree.code, date),
      claimed: hasClaim(state, tree.code, date),
    }))
    .sort((a, b) => a.order - b.order || a.tree.label.localeCompare(b.tree.label));
}

function hasClaim(state, treeCode, date) {
  return state.claims.some((c) => sameDate(c, date) && c.treeCode === treeCode);
}

/** 全部可办理树位，按实际入口顺序分组（封闭入口整组不出现）。 */
export function serviceableByEntrance(state, date) {
  return [...state.entrances]
    .sort((a, b) => a.order - b.order)
    .map((entrance) => ({ entrance, trees: treesAtEntrance(state, entrance.id, date) }))
    .filter((group) => group.trees.length > 0);
}

/** 受影响路段：计划入口封闭的整段；给出可绕行树位和完全办不了的树位。 */
export function affectedSegments(state, date) {
  return state.segments
    .filter((segment) => {
      const planned = entranceById(state, segment.entranceId);
      return !planned || planned.status === "封闭";
    })
    .sort((a, b) => a.walkOrder - b.walkOrder)
    .map((segment) => {
      const planned = entranceById(state, segment.entranceId);
      const detourTrees = [];
      const blockedTrees = [];
      for (const code of segment.treeCodes) {
        const tree = treeByCode(state, code);
        if (!tree) continue;
        const openEntrance = tree.entranceIds
          .map((id) => entranceById(state, id))
          .find((entrance) => entrance && entrance.status !== "封闭");
        if (openEntrance) {
          detourTrees.push({
            tree,
            entrance: openEntrance,
            order: Number(tree.orderByEntrance[openEntrance.id] || 999),
          });
        } else {
          blockedTrees.push(tree);
        }
      }
      detourTrees.sort((a, b) => a.order - b.order);
      const walks = state.walks.filter(
        (w) => sameDate(w, date) && w.segmentId === segment.id,
      );
      return {
        segment,
        plannedEntrance: planned,
        plannedEntranceStatus: planned ? planned.status : "未知入口",
        affected: true,
        detourTrees,
        blockedTrees,
        walked: walks.some((w) => w.completed),
        walkCount: walks.length,
      };
    });
}

export function quotaLimit(state) {
  return state.quota.limit;
}

/** 某天的名额使用量；传入 deviceId 时只看这台手机。 */
export function usedQuota(state, date, deviceId) {
  return state.claims.filter(
    (c) => sameDate(c, date) && (!deviceId || c.deviceId === deviceId),
  ).length;
}

export function quotaSummary(state, date, deviceId) {
  const limit = quotaLimit(state);
  const used = usedQuota(state, date, deviceId);
  return { limit, used, remaining: Math.max(0, limit - used) };
}

/**
 * 领近查名额：名额按「每部手机每天一次」计算，先到先得。
 * 同一部手机当天领过就不能再领；不同手机各自领一次，互不占用。
 */
export function claimQuota(state, input) {
  const date = activeDate(state, input.date);
  const entrance = entranceById(state, input.entranceId);
  const tree = treeByCode(state, input.treeCode);
  if (!entrance) return { ok: false, message: "没有登记这个入口，无法办理近查", state };
  if (!tree) return { ok: false, message: "没有登记这个树位，无法办理近查", state };
  if (entrance.status === "封闭")
    return { ok: false, message: `${entrance.name}已封闭，不能从封闭入口领近查名额`, state };
  if (!tree.entranceIds.includes(entrance.id))
    return { ok: false, message: `${tree.label}不能从${entrance.name}靠近树干，不能在此领名额`, state };
  if (hasClaim(state, tree.code, date))
    return { ok: false, message: `${tree.label}当天已有近查名额，不重复领取`, state };
  if (nearCheckFor(state, tree.code, date).length > 0)
    return { ok: false, message: `${tree.label}当天已完成近查，无需再领名额`, state };
  const mine = usedQuota(state, date, input.deviceId);
  const limit = quotaLimit(state);
  if (mine >= limit)
    return { ok: false, message: "这台手机当天已领过一次近查名额，不能重复领取", state };

  const total = usedQuota(state, date);
  const claim = {
    id: `Q-${date}-${total + 1}-${input.deviceId}`,
    date,
    treeCode: tree.code,
    entranceId: entrance.id,
    deviceId: input.deviceId,
    shift: input.shift,
    createdAt: new Date().toISOString(),
    quotaIndex: total + 1,
  };
  return {
    ok: true,
    message: `${tree.label}近查名额已由${input.shift}（${input.deviceId}）领取，每部手机每天限 ${limit} 个`,
    state: { ...state, claims: [...state.claims, claim] },
    claim: { id: claim.id, quotaIndex: claim.quotaIndex },
  };
}

/**
 * 记录查看：
 *  - 目检：只记围栏外，arrived/insideFence/enteredClosedArea 均为 false，传 arrived=true 会被拒绝。
 *  - 近查：必须持有本机名额，且从同一开放入口，记 arrived=true、insideFence=true。
 */
export function recordInspection(state, input) {
  const date = activeDate(state, input.date);
  const tree = treeByCode(state, input.treeCode);
  const entrance = entranceById(state, input.entranceId);
  if (!tree) return { ok: false, message: "没有登记这个树位，无法记录", state };
  if (!entrance) return { ok: false, message: "没有登记这个入口，无法记录", state };

  if (input.mode === "目检") {
    if (input.arrived)
      return {
        ok: false,
        message: "围栏外目检不能写成实到树位，更不能写成进过封闭区",
        state,
      };
    if (entrance.status !== "封闭")
      return {
        ok: false,
        message: "目检只用于入口封闭时的围栏外查看；开放入口请走近查",
        state,
      };
    if (!tree.entranceIds.includes(entrance.id))
      return {
        ok: false,
        message: `${tree.label}不在${entrance.name}一侧，无法在此围栏外目检`,
        state,
      };
    if (visualCheckFor(state, tree.code, date).length > 0)
      return {
        ok: false,
        message: `${tree.label}当天已有目检记录，直接沿用原记录即可`,
        state,
      };
    const record = {
      id: `VIS-${date}-${state.inspections.length + 1}`,
      date,
      treeCode: tree.code,
      mode: "目检",
      entranceId: entrance.id,
      deviceId: input.deviceId,
      shift: input.shift,
      at: new Date().toISOString(),
      insideFence: false,
      enteredClosedArea: false,
      arrived: false,
      note: (input.note || "").trim() || `${entrance.name}围栏外目检${tree.label}，未进入封闭区。`,
    };
    return {
      ok: true,
      message: `已记录${tree.label}围栏外目检（不计实到、不计近查）`,
      state: { ...state, inspections: [...state.inspections, record] },
      record,
    };
  }

  if (entrance.status === "封闭")
    return { ok: false, message: `${entrance.name}已封闭，不能从封闭入口进封闭区做近查`, state };
  if (!tree.entranceIds.includes(entrance.id))
    return { ok: false, message: `${tree.label}不能从${entrance.name}靠近树干，无法在此做近查`, state };
  const claim = state.claims.find(
    (c) => sameDate(c, date) && c.treeCode === tree.code && c.deviceId === input.deviceId,
  );
  if (!claim)
    return { ok: false, message: `这台手机尚未领到${tree.label}当天的近查名额，不能直接记录近查`, state };
  if (input.entranceId !== claim.entranceId)
    return { ok: false, message: `名额是在${(entranceById(state, claim.entranceId) || {}).name || claim.entranceId}领的，近查要从同一入口完成`, state };
  if (nearCheckFor(state, tree.code, date).length > 0)
    return { ok: false, message: `${tree.label}当天已记录近查，不重复提交`, state };

  const record = {
    id: `NEAR-${date}-${state.inspections.length + 1}`,
    date,
    treeCode: tree.code,
    mode: "近查",
    entranceId: entrance.id,
    deviceId: input.deviceId,
    shift: input.shift,
    at: new Date().toISOString(),
    insideFence: true,
    enteredClosedArea: false,
    arrived: true,
    note: (input.note || "").trim() || `从${entrance.name}靠近${tree.label}树干完成近查。`,
  };
  return {
    ok: true,
    message: `已记录${tree.label}近查并实到，可据此关单`,
    state: { ...state, inspections: [...state.inspections, record] },
    record,
  };
}

/** 当天实到点：只认近查且 arrived 的记录。 */
export function arrivalSummary(state, date) {
  return state.trees
    .map((tree) => ({
      tree,
      records: state.inspections.filter(
        (r) => sameDate(r, date) && r.treeCode === tree.code && r.mode === "近查" && r.arrived,
      ),
    }))
    .filter((item) => item.records.length > 0);
}

/** 仅有目检、尚不能关单的树位（例如 17 号树）。 */
export function visualOnlyTrees(state, date) {
  return state.trees.filter(
    (tree) =>
      visualCheckFor(state, tree.code, date).length > 0 &&
      !canCloseTree(state, tree.code, date),
  );
}

export function closableTrees(state, date) {
  return state.trees.filter((tree) => canCloseTree(state, tree.code, date));
}

export function segmentsNeedingWalk(state, date) {
  return affectedSegments(state, date).filter((item) => !item.walked);
}

/** 通行图总览，手机页面首屏与汇总都从这里取。 */
export function buildPassageOverview(state, date) {
  const day = activeDate(state, date);
  const quota = quotaSummary(state, day);
  // 近查名额按设备计算：每部手机每天一次。
  const devices = state.devices && state.devices.length
    ? state.devices
    : [{ id: "phone-old", name: "旧班手机", shift: "旧班" }];
  const quotaByDevice = devices.map((device) => ({
    deviceId: device.id,
    name: device.name,
    shift: device.shift,
    ...quotaSummary(state, day, device.id),
  }));
  return {
    date: day,
    quotaByDevice,
    entrances: [...state.entrances]
      .sort((a, b) => a.order - b.order)
      .map((entrance) => ({
        entrance,
        status: entrance.status,
        closed: entrance.status === "封闭",
        serviceableCount:
          entrance.status === "封闭"
            ? 0
            : state.trees.filter((tree) => tree.entranceIds.includes(entrance.id)).length,
        /** 封闭入口围栏外可目检的树位（仅展示，不可办理近查） */
        outsideFenceTrees:
          entrance.status === "封闭"
            ? state.trees.filter((tree) => tree.entranceIds.includes(entrance.id))
            : [],
      })),
    closedEntrances: state.entrances.filter((e) => e.status === "封闭"),
    serviceableByEntrance: serviceableByEntrance(state, day),
    affectedSegments: affectedSegments(state, day),
    remainingNearCheckQuota: quota.remaining,
    quotaLimit: quota.limit,
    visualOnlyTrees: visualOnlyTrees(state, day),
    arrivals: arrivalSummary(state, day),
    closableTrees: closableTrees(state, day),
    segmentsNeedingWalk: segmentsNeedingWalk(state, day),
  };
}

/** 现场变更入口状态：封闭的入口不可进入，开放恢复后按入口顺序重新可办理。 */
export function setEntranceStatus(state, input) {
  const entrance = entranceById(state, input.entranceId);
  if (!entrance)
    return { ok: false, message: "没有登记这个入口，无法更新状态", state };
  if (!["开放", "封闭"].includes(input.status))
    return { ok: false, message: "入口状态只限「开放」或「封闭」", state };
  if (entrance.status === input.status)
    return {
      ok: false,
      message: `${entrance.name}已经是${entrance.status}状态，无需重复登记`,
      state,
    };
  const entrances = state.entrances.map((item) =>
    item.id === entrance.id ? { ...item, status: input.status } : item,
  );
  const event = {
    id: `GATE-${activeDate(state, input.date)}-${(state.events || []).length + 1}`,
    date: activeDate(state, input.date),
    entranceId: entrance.id,
    status: input.status,
    deviceId: input.deviceId || "",
    shift: input.shift || "",
    at: new Date().toISOString(),
    note: (input.note || "").trim(),
  };
  return {
    ok: true,
    message:
      input.status === "封闭"
        ? `已登记${entrance.name}封闭：只能围栏外目检，不得进入封闭区`
        : `已恢复${entrance.name}开放：可按入口内序号办理树位`,
    state: { ...state, entrances, events: [...(state.events || []), event] },
  };
}

/** 登记养护负责人的认可：原班改走东口 / 东口班接手近查。 */
export function recordApproval(state, input) {
  const date = activeDate(state, input.date);
  const tree = treeByCode(state, input.treeCode);
  const kinds = ["原班改走东口", "东口班接手近查"];
  if (!tree) return { ok: false, message: "没有登记这个树位，无法登记认可", state };
  if (!kinds.includes(input.kind))
    return { ok: false, message: "认可事项只限「原班改走东口」或「东口班接手近查」", state };
  const exists = state.approvals.some(
    (a) => sameDate(a, date) && a.treeCode === tree.code && a.kind === input.kind,
  );
  if (exists)
    return { ok: false, message: `${tree.label}的「${input.kind}」认可当天已登记，不重复登记`, state };
  const approval = {
    id: `APR-${date}-${state.approvals.length + 1}`,
    date,
    treeCode: tree.code,
    kind: input.kind,
    approvedBy: "养护负责人",
    fromShift: input.fromShift || "",
    toShift: input.toShift || "",
    at: new Date().toISOString(),
    note: (input.note || "").trim(),
  };
  return {
    ok: true,
    message: `已登记养护负责人认可：${input.kind}`,
    state: { ...state, approvals: [...state.approvals, approval] },
  };
}

/** 补走登记：封闭路段绕行完成 / 未完成。 */
export function recordSegmentWalk(state, input) {
  const date = activeDate(state, input.date);
  const segment = segmentById(state, input.segmentId);
  if (!segment) return { ok: false, message: "没有登记这个巡查路段", state };
  const done = state.walks.some(
    (w) => sameDate(w, date) && w.segmentId === segment.id && w.completed,
  );
  if (done)
    return {
      ok: false,
      message: `${segment.name}当天已补走完成，不重复登记`,
      state,
    };
  const walk = {
    id: `WALK-${date}-${state.walks.length + 1}`,
    date,
    segmentId: segment.id,
    deviceId: input.deviceId,
    shift: input.shift,
    at: new Date().toISOString(),
    completed: Boolean(input.completed),
    note: (input.note || "").trim(),
  };
  return {
    ok: true,
    message: input.completed
      ? `${segment.name}已补走完成`
      : `${segment.name}已登记补走进度（未完成）`,
    state: { ...state, walks: [...state.walks, walk] },
  };
}

/**
 * 闭园前汇总：当天实到点、哪些树位可关单、哪些仍不能关单、哪段仍需补走。
 * 目检只作为「已有记录」列出，绝不并入实到。
 */
export function buildPassageReport(state, date) {
  const day = activeDate(state, date);
  const nearRecords = state.inspections.filter(
    (r) => sameDate(r, day) && r.mode === "近查",
  );
  const visualRecords = state.inspections.filter(
    (r) => sameDate(r, day) && r.mode === "目检",
  );
  const closable = state.trees.filter((tree) => canCloseTree(state, tree.code, day));
  // 关单依据：近查实到的班次、手机与入口，写清楚「谁可关单」。
  const closingBasis = closable.map((tree) => {
    const records = nearCheckFor(state, tree.code, day).filter((r) => r.arrived);
    return {
      tree,
      records: records.map((r) => ({
        ...r,
        entranceName: (entranceById(state, r.entranceId) || {}).name || r.entranceId,
      })),
    };
  });
  const cannotClose = state.trees
    .filter((tree) => !canCloseTree(state, tree.code, day))
    .map((tree) => {
      const reachableEntrances = tree.entranceIds
        .map((id) => entranceById(state, id))
        .filter((entrance) => entrance && entrance.status !== "封闭");
      // 已经领到名额的树位只差本机记录近查；不能再被当成「可以换入口补办」。
      const claimed = state.claims.some(
        (c) => sameDate(c, day) && c.treeCode === tree.code,
      );
      return {
        tree,
        hasVisual: visualCheckFor(state, tree.code, day).length > 0,
        hasNear: nearCheckFor(state, tree.code, day).length > 0,
        claimed,
        reachableEntrances,
        blockedByClosed: tree.entranceIds
          .map((id) => entranceById(state, id))
          .filter((entrance) => entrance && entrance.status === "封闭"),
      };
    });
  const claims = state.claims.filter((c) => sameDate(c, day));
  const devices = state.devices || [];
  const quotaByDevice = [...new Set([...devices.map((d) => d.id), ...claims.map((c) => c.deviceId)])]
    .map((deviceId) => {
      const device = devices.find((d) => d.id === deviceId);
      return {
        deviceId,
        name: device ? device.name : deviceId,
        shift: device ? device.shift : "",
        ...quotaSummary(state, day, deviceId),
      };
    });
  return {
    date: day,
    arrivals: arrivalSummary(state, day),
    nearRecords,
    visualRecords,
    closable,
    closingBasis,
    cannotClose,
    segmentsNeedingWalk: segmentsNeedingWalk(state, day),
    affectedSegments: affectedSegments(state, day),
    quota: quotaSummary(state, day),
    quotaByDevice,
    events: (state.events || []).filter((e) => sameDate(e, day)),
    approvals: state.approvals.filter((a) => sameDate(a, day)),
  };
}
