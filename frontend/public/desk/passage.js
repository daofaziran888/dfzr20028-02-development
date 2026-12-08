import { $, action, notify } from "./client.js";
import {
  loadPassageState,
  savePassageState,
  localDateString,
  buildPassageOverview,
  buildPassageReport,
  claimQuota,
  quotaSummary,
  recordInspection,
  recordSegmentWalk,
  recordApproval,
  setEntranceStatus,
} from "./passage-core.js";

const DEVICE_KEY = "passage-device";
const state = loadPassageState();
const date = localDateString();
let overview = buildPassageOverview(state, date);
let reportShown = false;

/* ---------- 本机身份：两部手机各自申领一次，互不覆盖 ---------- */
const devices = state.devices || [];
let deviceId = localStorage.getItem(DEVICE_KEY);
if (!devices.some((d) => d.id === deviceId)) {
  deviceId = devices[0]?.id || "phone-old";
}
function currentDevice() {
  return devices.find((d) => d.id === deviceId) || { id: deviceId, name: deviceId, shift: "" };
}
function initDevicePicker() {
  const select = $("device");
  if (!select) return;
  select.replaceChildren(
    ...devices.map((d) => {
      const option = document.createElement("option");
      option.value = d.id;
      option.textContent = `${d.name}（${d.shift}）`;
      option.selected = d.id === deviceId;
      return option;
    }),
  );
  select.onchange = () => {
    deviceId = select.value;
    localStorage.setItem(DEVICE_KEY, deviceId);
    renderDeviceNote();
    render();
  };
  renderDeviceNote();
}

function renderDeviceNote() {
  const device = currentDevice();
  const other = devices.find((d) => d.id !== device.id);
  $("deviceNote").textContent = other
    ? `当前用${device.name}（${device.shift}）；另一台：${other.name}（${other.shift}）。两部手机恢复后各在原机领一次近查，互不替代。`
    : "只登记到一台手机，需另一部手机恢复后单独领取。";
}

/* ---------- 数据变更统一落盘 ---------- */
function commit(result) {
  if (!result.ok) {
    notify(result.message, true);
    return false;
  }
  savePassageState(result.state);
  Object.assign(state, result.state);
  overview = buildPassageOverview(state, date);
  render();
  notify(result.message);
  return true;
}

function stat(text) {
  const small = document.createElement("small");
  small.textContent = text;
  return small;
}

/* ---------- 通行图（入口 → 树位链） ---------- */
function renderMap() {
  const host = $("map");
  if (!host) return;
  const rows = overview.entrances.map((item) => {
    const row = document.createElement("div");
    row.className = item.closed ? "map-row closed" : "map-row";

    const gate = document.createElement("span");
    gate.className = "map-gate";
    gate.textContent = `${item.entrance.name}\n${item.status}`;
    row.append(gate);

    const arrow = document.createElement("span");
    arrow.className = "map-arrow";
    arrow.textContent = "→";
    row.append(arrow);

    const trees = document.createElement("div");
    trees.className = "map-trees";
    if (item.closed) {
      const chip = document.createElement("span");
      chip.className = "chip closed";
      chip.textContent = "围栏外目检：" + (item.outsideFenceTrees.map((t) => t.label).join("、") || "无");
      trees.append(chip);
    } else {
      const group = overview.serviceableByEntrance.find(
        (g) => g.entrance.id === item.entrance.id,
      );
      for (const tree of group ? group.trees : []) {
        const chip = document.createElement("span");
        chip.className = "chip";
        if (tree.nearCheckDone) chip.classList.add("done");
        else if (tree.hasVisualCheck) chip.classList.add("visual");
        chip.textContent = `${tree.order}. ${tree.tree.label}`;
        trees.append(chip);
      }
    }
    row.append(trees);
    return row;
  });
  host.replaceChildren(...rows);
}

/* ---------- 入口状态 ---------- */
function renderEntrances() {
  const host = $("entrances");
  if (!host) return;
  host.replaceChildren(
    ...overview.entrances.map((item) => {
      const box = document.createElement("article");
      const title = document.createElement("strong");
      title.textContent = `${item.entrance.name} · ${item.status}`;
      box.append(title);

      if (item.closed) {
        const notice = document.createElement("p");
        notice.className = "warn";
        notice.textContent = `封闭中：不得进入封闭区，也不可从${item.entrance.name}领近查名额。`;
        box.append(notice);
        const outside = document.createElement("small");
        outside.textContent = item.outsideFenceTrees.length
          ? `围栏外可目检：${item.outsideFenceTrees.map((t) => t.label).join("、")}（目检不计实到）`
          : "围栏外无树位。";
        box.append(outside);
      } else {
        const open = document.createElement("small");
        open.textContent = `可办理 ${item.serviceableCount} 个树位，按入口内序号排列。`;
        box.append(open);
      }
      const note = document.createElement("small");
      note.textContent = item.entrance.note;
      box.append(note);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "secondary";
      toggle.textContent = item.closed ? `恢复${item.entrance.name}开放` : `登记${item.entrance.name}封闭`;
      toggle.addEventListener("click", () => {
        const device = currentDevice();
        commit(
          setEntranceStatus(state, {
            entranceId: item.entrance.id,
            status: item.closed ? "开放" : "封闭",
            deviceId: device.id,
            shift: device.shift,
            date,
          }),
        );
      });
      box.append(toggle);
      return box;
    }),
  );
}

/* ---------- 受影响路段 ---------- */
function renderSegments() {
  const host = $("segments");
  if (!host) return;
  const affected = overview.affectedSegments;
  if (!affected.length) {
    host.replaceChildren(stat("当前没有因入口封闭受影响的路段。"));
    return;
  }
  host.replaceChildren(
    ...affected.map((item) => {
      const box = document.createElement("article");
      const title = document.createElement("strong");
      title.textContent = `${item.segment.name} · ${item.segment.routeCode}`;
      box.append(title);

      const line = document.createElement("p");
      line.textContent = `计划入口${item.plannedEntrance?.name || "未登记"}（${item.plannedEntranceStatus}）→ ${
        item.detourTrees.length
          ? `可改走：${item.detourTrees.map((d) => `${d.tree.label}从${d.entrance.name}`).join("、")}`
          : "无可绕行树位"
      }`;
      box.append(line);

      if (item.blockedTrees.length) {
        const blocked = document.createElement("small");
        blocked.className = "warn";
        blocked.textContent = `仍无法办理：${item.blockedTrees.map((t) => t.label).join("、")}（仅原入口可达，入口封闭）`;
        box.append(blocked);
      }

      const note = document.createElement("small");
      note.textContent = item.segment.note;
      box.append(note);

      if (!item.walked) {
        box.append(
          walkButton(`登记${item.segment.name}补走完成`, item.segment.id, true),
          walkButton("登记补走未完成", item.segment.id, false),
        );
      } else {
        const done = document.createElement("small");
        done.className = "ok";
        done.textContent = "本段当天已补走完成。";
        box.append(done);
      }
      return box;
    }),
  );
}

function walkButton(label, segmentId, completed) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  button.textContent = label;
  button.addEventListener("click", () => {
    const device = currentDevice();
    commit(
      recordSegmentWalk(state, {
        segmentId,
        deviceId: device.id,
        shift: device.shift,
        completed,
        date,
      }),
    );
  });
  return button;
}

/* ---------- 可办理树位：按实际入口分组、按入口内序号排列 ---------- */
function renderGroups() {
  const host = $("groups");
  if (!host) return;
  if (!overview.serviceableByEntrance.length) {
    host.replaceChildren(stat("没有开放入口，当前无树位可办理。"));
    return;
  }
  host.replaceChildren(
    ...overview.serviceableByEntrance.map((group) => {
      const section = document.createElement("div");
      section.className = "group";
      const heading = document.createElement("h3");
      heading.textContent = `${group.entrance.name}（${group.entrance.status}）`;
      section.append(heading);

      const quota = quotaSummary(state, date, deviceId);
      section.append(
        ...group.trees.map((item) => {
          const card = document.createElement("article");
          const title = document.createElement("strong");
          title.textContent = `${item.order}. ${item.tree.label}`;
          card.append(title);

          const flags = [];
          if (item.nearCheckDone) flags.push("已近查实到，可关单");
          else if (item.hasNearCheck) flags.push("已有近查记录");
          else flags.push("待近查");
          if (item.hasVisualCheck) flags.push("已有围栏外目检（不算实到）");
          if (item.claimed) flags.push("名额已领");
          const status = document.createElement("small");
          status.textContent = flags.join(" · ");
          card.append(status);

          const note = document.createElement("small");
          note.textContent = item.tree.note;
          card.append(note);

          const controls = document.createElement("div");
          controls.className = "controls";

          if (!item.claimed && !item.hasNearCheck) {
            const claim = document.createElement("button");
            claim.type = "button";
            claim.textContent = quota.remaining > 0 ? "领取近查名额" : "本机名额已用完";
            claim.disabled = quota.remaining <= 0;
            claim.addEventListener("click", () => {
              const device = currentDevice();
              commit(
                claimQuota(state, {
                  treeCode: item.tree.code,
                  entranceId: group.entrance.id,
                  deviceId: device.id,
                  shift: device.shift,
                  date,
                }),
              );
            });
            controls.append(claim);
          } else if (item.claimed && !item.hasNearCheck) {
            const other = state.claims.find(
              (c) => c.date === date && c.treeCode === item.tree.code,
            );
            const by = other ? (state.devices || []).find((d) => d.id === other.deviceId) : null;
            if (by && by.id !== deviceId) {
              const held = document.createElement("small");
              held.className = "warn";
              held.textContent = `名额由${by.name}领取，须在原机完成近查`;
              controls.append(held);
            }
          }

          const myClaim = state.claims.find(
            (c) => c.date === date && c.treeCode === item.tree.code && c.deviceId === deviceId,
          );
          if (myClaim && !item.hasNearCheck) {
            const near = document.createElement("button");
            near.type = "button";
            near.textContent = "记录近查（已实到）";
            near.addEventListener("click", () => {
              const device = currentDevice();
              commit(
                recordInspection(state, {
                  treeCode: item.tree.code,
                  mode: "近查",
                  entranceId: group.entrance.id,
                  deviceId: device.id,
                  shift: device.shift,
                  arrived: true,
                  date,
                }),
              );
            });
            controls.append(near);
          }

          if (controls.childElementCount) card.append(controls);
          return card;
        }),
      );
      return section;
    }),
  );
}

/* ---------- 封闭入口的围栏外目检 ---------- */
function renderClosedVisual() {
  const host = $("closedVisual");
  if (!host) return;
  const closed = overview.entrances.filter((e) => e.closed);
  if (!closed.length) {
    host.replaceChildren(stat("当前没有封闭入口。"));
    return;
  }
  host.replaceChildren(
    ...closed.map((item) => {
      const section = document.createElement("div");
      section.className = "group closed";
      const heading = document.createElement("h3");
      heading.textContent = `${item.entrance.name}（封闭）· 仅围栏外目检`;
      section.append(heading);

      if (!item.outsideFenceTrees.length) {
        section.append(stat("该入口围栏外没有登记树位。"));
        return section;
      }

      section.append(
        ...item.outsideFenceTrees.map((tree) => {
          const card = document.createElement("article");
          const title = document.createElement("strong");
          title.textContent = tree.label;
          card.append(title);
          const note = document.createElement("small");
          note.textContent = "只能记围栏外目检：不计实到、不计近查、不写成进入封闭区。";
          card.append(note);
          const button = document.createElement("button");
          button.type = "button";
          button.className = "secondary";
          button.textContent = "记录围栏外目检";
          button.addEventListener("click", () => {
            const device = currentDevice();
            commit(
              recordInspection(state, {
                treeCode: tree.code,
                mode: "目检",
                entranceId: item.entrance.id,
                deviceId: device.id,
                shift: device.shift,
                arrived: false,
                date,
              }),
            );
          });
          card.append(button);
          return card;
        }),
      );
      return section;
    }),
  );
}

/* ---------- 养护负责人认可 ---------- */
function renderApprovals() {
  const host = $("approvals");
  if (!host) return;
  const items = state.approvals.filter((a) => a.date === date);
  if (!items.length) {
    host.replaceChildren(stat("当天尚无可用的认可记录。"));
    return;
  }
  host.replaceChildren(
    ...items.map((a) => {
      const box = document.createElement("article");
      const title = document.createElement("strong");
      title.textContent = a.kind;
      const detail = document.createElement("small");
      detail.textContent = `${a.approvedBy}认可：${a.fromShift || "—"} → ${a.toShift || "—"}${a.note ? ` · ${a.note}` : ""}`;
      box.append(title, detail);
      return box;
    }),
  );
}

/* ---------- 养护负责人临时认可 ---------- */
function renderApprovalForm() {
  const host = $("approvals");
  if (!host) return;
  const form = document.createElement("article");
  form.className = "approval-form";
  const title = document.createElement("strong");
  title.textContent = "补登养护负责人认可";
  form.append(title);

  const treeSelect = document.createElement("select");
  const approvedTree = state.trees.find((t) => t.code === "TREE-017");
  for (const tree of state.trees.filter((t) => t.nearCheckRequired)) {
    const option = document.createElement("option");
    option.value = tree.code;
    option.textContent = tree.label;
    option.selected = tree === approvedTree;
    treeSelect.append(option);
  }
  const kindSelect = document.createElement("select");
  for (const kind of ["原班改走东口", "东口班接手近查"]) {
    const option = document.createElement("option");
    option.value = kind;
    option.textContent = kind;
    kindSelect.append(option);
  }
  const fromInput = document.createElement("input");
  fromInput.value = "旧班";
  fromInput.placeholder = "交出班次";
  const toInput = document.createElement("input");
  toInput.value = "东口班";
  toInput.placeholder = "接手班次";
  const submit = document.createElement("button");
  submit.type = "button";
  submit.textContent = "登记认可";
  submit.addEventListener("click", () => {
    const tree = state.trees.find((t) => t.code === treeSelect.value);
    commit(
      recordApproval(state, {
        treeCode: treeSelect.value,
        kind: kindSelect.value,
        fromShift: fromInput.value.trim(),
        toShift: toInput.value.trim(),
        date,
        note: tree ? `${tree.label}：${kindSelect.value}` : "",
      }),
    );
  });

  const row = document.createElement("div");
  row.className = "controls";
  row.append(treeSelect, kindSelect, fromInput, toInput, submit);
  form.append(row);
  host.append(form);
}

/* ---------- 闭园前汇总 ---------- */
function renderReport() {
  const host = $("summary");
  if (!host) return;
  if (!reportShown) return;
  const report = buildPassageReport(state, date);
  const blocks = [];

  blocks.push(
    block(
      "当天实到点",
      report.arrivals.length
        ? report.arrivals
            .map((a) => {
              const detail = a.records
                .map((r) => {
                  const entrance = overview.entrances.find((e) => e.entrance.id === r.entranceId);
                  return `${r.shift}从${entrance ? entrance.entrance.name : r.entranceId}实到`;
                })
                .join("、");
              return `${a.tree.label}（${detail}）`;
            })
            .join("\n")
        : "无近查实到记录",
      report.arrivals.length ? "ok" : "warn",
    ),
  );
  blocks.push(
    block(
      "可关单树位",
      report.closingBasis.length
        ? report.closingBasis
            .map((item) => {
              const who = item.records
                .map((r) => `${r.shift}·${r.deviceId}（${r.entranceName}近查）`)
                .join("、");
              return `${item.tree.label}：${who}`;
            })
            .join("\n")
        : "无",
      report.closingBasis.length ? "ok" : "warn",
    ),
  );

  const unresolved = report.cannotClose.map((item) => {
    const bits = [];
    if (item.hasVisual) bits.push("只有目检（不算实到）");
    if (item.hasNear) bits.push("近查未实到");
    if (item.blockedByClosed.length) bits.push(`仅${item.blockedByClosed.map((e) => e.name).join("、")}可达，入口封闭`);
    else if (item.claimed) bits.push("名额已领，等本机记录近查");
    else if (item.reachableEntrances.length) bits.push(`可从${item.reachableEntrances.map((e) => e.name).join("、")}补办`);
    return `${item.tree.label}：${bits.join("；") || "待办理"}`;
  });
  blocks.push(block("尚不能关单", unresolved.length ? unresolved.join("\n") : "无", unresolved.length ? "warn" : "ok"));

  blocks.push(
    block(
      "仍需补走的路段",
      report.segmentsNeedingWalk.length
        ? report.segmentsNeedingWalk.map((s) => s.segment.name).join("、")
        : "无",
      report.segmentsNeedingWalk.length ? "warn" : "ok",
    ),
  );
  blocks.push(
    block(
      "近查名额",
      report.quotaByDevice.length
        ? report.quotaByDevice
            .map((q) =>
              q.used > 0
                ? `${q.name}${q.shift ? `（${q.shift}）` : ""} 已领 ${q.used}/${q.limit}`
                : `${q.name}${q.shift ? `（${q.shift}）` : ""} 未领`,
            )
            .join("；")
        : `尚无手机领取（每部限 ${report.quota.limit} 个）`,
      report.quotaByDevice.some((q) => q.remaining > 0) || !report.quotaByDevice.length ? "ok" : "warn",
    ),
  );

  if (report.events.length) {
    blocks.push(
      block(
        "入口状态变更",
        report.events
          .map((e) => {
            const entrance = overview.entrances.find((x) => x.entrance.id === e.entranceId);
            return `${entrance ? entrance.entrance.name : e.entranceId} → ${e.status}${e.shift ? `（${e.shift}）` : ""}`;
          })
          .join("\n"),
        "",
      ),
    );
  }

  const visual = report.visualRecords.map(
    (r) => `${r.treeCode}：围栏外目检，实到=${r.arrived ? "是" : "否"}，进入封闭区=${r.enteredClosedArea ? "是" : "否"}`,
  );
  blocks.push(block("目检记录（不计入实到）", visual.length ? visual.join("\n") : "无", ""));

  host.replaceChildren(...blocks);
}

function block(label, text, tone) {
  const box = document.createElement("article");
  const title = document.createElement("strong");
  title.textContent = label;
  const body = document.createElement("p");
  body.className = tone;
  body.textContent = text;
  box.append(title, body);
  return box;
}

/* ---------- 画面 ---------- */
function renderQuota() {
  if (!$("quota")) return;
  const quota = quotaSummary(state, date, deviceId);
  const all = overview.quotaByDevice
    .map((q) => `${q.name} ${q.used > 0 ? `已领 ${q.used}/${q.limit}` : "未领"}`)
    .join(" · ");
  $("quota").textContent = `本机近查名额：剩余 ${quota.remaining} / ${quota.limit}　（${all}）`;
  $("quota").classList.toggle("warn", quota.remaining === 0);
}

function render() {
  renderQuota();
  renderMap();
  renderEntrances();
  renderSegments();
  renderGroups();
  renderClosedVisual();
  renderApprovals();
  renderApprovalForm();
  renderReport();
}

initDevicePicker();
action($("report"), "click", async () => {
  reportShown = true;
  renderReport();
  notify("汇总已按当前记录生成");
});
render();
