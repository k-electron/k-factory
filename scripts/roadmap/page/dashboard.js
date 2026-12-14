// The roadmap dashboard (ticket 577), ported from the cloud page: it reads data/*.json from the
// server that serves it (scripts/roadmap/serve.ts) and draws every view from them.
const STALL_MIN = 30;
const STALE_MIN = 10; // the Mac refreshes every ~2 min; past this the page says it may be behind
const S = { D: null, B: null, checked: null, err: null, busy: false };
const ST = {
  "in-progress": "In progress",
  "pr-red": "CI red",
  "pr-open": "PR open",
  "waiting-owner": "Waiting on you",
  "needs-triage": "Not triaged",
  ready: "Queued",
  blocked: "Blocked",
  done: "Done",
  dropped: "Dropped",
};
const TYPE = {
  prd: "PRD",
  map: "Map",
  grill: "Grill",
  research: "Research",
  prototype: "Prototype",
  spec: "Spec",
  ticket: "Ticket",
  direct: "Direct fix",
  flake: "Flake",
  bug: "Bug",
  diagnose: "Diagnose",
  triage: "Triage",
  docs: "Docs",
  chore: "Chore",
};
const STAGE = {
  triage: "Triage",
  grill: "Grilling",
  spec: "Writing spec",
  tickets: "Writing tickets",
  wayfinder: "Wayfinding",
  research: "Research",
  prototype: "Prototype",
  diagnose: "Diagnosing",
  implement: "Implementing",
  review: "Reviewing",
  pr: "PR open",
  ci: "Waiting on CI",
  "fix-ci": "Fixing CI",
  merge: "Merging",
  retro: "Retro",
  demo: "Recording demo",
  docs: "Docs",
  blocked: "Blocked",
  waiting: "Waiting",
  idle: "Idle",
  stopped: "Stopped",
  done: "Finished",
};
const working = (a) => !/^(done|idle|stopped|waiting|blocked)$/.test(a.stage);
const TRACK = {
  "ux-audit": "UX audit",
  storyboards: "Storyboards",
  features: "Features",
  flakes: "Flakes",
  motion: "Motion",
  elevation: "Elevation",
  infra: "Infra",
  docs: "Docs",
};
const COL = {
  done: "var(--done)",
  "in-progress": "var(--run)",
  "pr-open": "var(--acc)",
  "pr-red": "var(--bad)",
  blocked: "var(--warn)",
  "waiting-owner": "var(--own)",
};

const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const url = (u) => (typeof u === "string" && u.startsWith("https://") ? esc(u) : "#");
const tname = (t) =>
  TRACK[t] ||
  (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, " ") : "Not triaged");
const ago = (t) => {
  if (!t) return "never";
  const m = (Date.now() - Date.parse(t)) / 60000;
  if (m < 1) return "just now";
  if (m < 60) return `${Math.round(m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};
const mins = (t) => (t ? (Date.now() - Date.parse(t)) / 60000 : 1e9);
const it = (n) => S.D.items[String(n)];
const pr = (n) => S.D.prs[String(n)];
const plural = (k, w, m) => `${k} ${k === 1 ? w : m || `${w}s`}`;

function chip(s, text) {
  return `<span class="chip st-${esc(s)}">${esc(text || ST[s] || s)}</span>`;
}
function dot(s) {
  return `<span class="dot st-${esc(s)}" aria-hidden="true"></span>`;
}
function typeBadge(t) {
  return `<span class="badge">${esc(TYPE[t] || t)}</span>`;
}
function itemRow(n, opts = {}) {
  const x = it(n);
  if (!x) return "";
  const prog = x.progress?.total
    ? `<div class="mini" aria-label="${x.progress.done} of ${x.progress.total} done"><i style="width:${Math.round((100 * x.progress.done) / x.progress.total)}%"></i></div>`
    : "";
  const side = opts.side !== undefined ? opts.side : x.wave ? `wave ${x.wave}` : "";
  return `<a class="row" href="#i-${x.n}" style="${opts.depth ? `--d:${opts.depth}` : ""}">${dot(x.status)}<div class="main"><div class="t"><span class="num">#${x.n}</span>${esc(x.title)}</div><div class="s">${typeBadge(x.type)}${x.phase === "post" && !opts.noPhase ? `<span class="badge post">After handoff</span>` : x.phase === "goal" ? `<span class="badge goal">Handoff goal</span>` : ""}${esc(opts.reason || x.statusText)}${x.progress?.total ? ` · ${x.progress.done} of ${x.progress.total} below done` : ""}</div>${prog}</div><div class="side">${esc(side)}</div></a>`;
}
function SEQ() {
  return S.D?.sequence || null;
}
function reason(n) {
  const q = SEQ();
  return q?.reasons[String(n)];
}
function laneHTML(l) {
  if (!l) return `<div class="empty">No order worked out yet.</div>`;
  const grp = (k, title, note, list, cap) =>
    list.length
      ? `<div class="wave lane-${k}">${title} <span class="cnt">${list.length}</span><span class="ln">${note}</span></div>${list
          .slice(0, cap)
          .map((n) => itemRow(n, { reason: reason(n) }))
          .join("")}${
          list.length > cap
            ? `<details class="more"><summary>Show ${list.length - cap} more</summary>${list
                .slice(cap)
                .map((n) => itemRow(n, { reason: reason(n) }))
                .join("")}</details>`
            : ""
        }`
      : "";
  const html =
    grp("now", "Now", "being built or in review", l.now, 99) +
    grp("next", "Next", "ready, nothing in the way", l.next, 99) +
    grp("later", "Later", "waits on something, or a later wave", l.later, 5);
  return html || `<div class="empty">Nothing left in this workstream.</div>`;
}
function steps(chain) {
  return chain
    .map(
      (n, i) =>
        `<div class="step">${itemRow(n, { reason: reason(n), side: i === chain.length - 1 ? "goal" : `step ${i + 1}` })}</div>`,
    )
    .join("");
}
const WSTATE = {
  done: ["done", "Done"],
  current: ["in-progress", "Current wave"],
  started: ["pr-open", "Started early"],
  later: ["ready", "Later"],
};
const F = { type: "", track: "" };
function lineRow(n, pos) {
  const x = it(n);
  if (!x) return "";
  const why = x.status === "blocked" || x.status === "needs-triage" ? reason(n) : "";
  const nowTxt = x.now ? `<span class="nowpill">Now · ${esc(x.now)}</span>` : "";
  return `<a class="row lrow ${x.now ? "isnow" : ""}" href="#i-${x.n}"><div class="pos n">${pos || ""}</div><div class="main"><div class="t"><span class="num">#${x.n}</span>${esc(x.title)}</div><div class="s">${typeBadge(x.type)}${x.phase === "post" ? `<span class="badge post">After handoff</span>` : ""}${nowTxt}${x.now ? "" : esc(x.statusText)}${why && why !== x.statusText ? ` · ${esc(why)}` : ""}</div></div><div class="side">${esc(x.track ? tname(x.track) : "")}</div></a>`;
}
function vLine() {
  const L = S.D.single;
  if (!L) return vOverview();
  const keep = (n) => {
    const x = it(n);
    return x && (!F.type || x.type === F.type) && (!F.track || x.track === F.track);
  };
  const pos = (n) => L.positions[String(n)];
  const line = L.line.filter(keep),
    un = L.unranked.filter(keep);
  const tracks = [
    ...new Set([...L.line, ...L.unranked].map((n) => it(n)?.track).filter(Boolean)),
  ].sort();
  const chipsT = [["", "All types"], ...L.types.map((t) => [t, TYPE[t] || t])]
    .map(
      ([k, l]) =>
        `<button class="fchip" data-ft="${esc(k)}" aria-pressed="${F.type === k}">${esc(l)}</button>`,
    )
    .join("");
  const chipsK = [["", "All workstreams"], ...tracks.map((t) => [t, tname(t)])]
    .map(
      ([k, l]) =>
        `<button class="fchip" data-fk="${esc(k)}" aria-pressed="${F.track === k}">${esc(l)}</button>`,
    )
    .join("");
  const probs = L.problems.map((p) =>
    p.kind === "early"
      ? `#${p.n} comes before #${p.on}, which it waits on`
      : p.kind === "twice"
        ? `#${p.n} is listed twice`
        : `#${p.n} is in the order but not an issue`,
  );
  return `<h2>Roadmap, in order</h2><p class="lede">${esc(L.summary)}</p>
  <p class="note ${L.source === "derived" ? "flagw" : ""}" style="margin:0 0 10px">${L.source === "file" ? `<b>This is the one roadmap.</b> Its order comes from <span class="mono">${esc(L.file)}</span> on main, which the main builder keeps and works through top to bottom. Workstreams and waves are only other ways of grouping the same list.` : `${esc(L.sourceText)}.${L.source === "derived" ? ` The real order lives in <span class="mono">${esc(L.file)}</span> on main, which isn't there right now, so read this as a best guess.` : ""}`}</p>
  ${probs.length ? `<div class="card err" style="margin-bottom:10px"><b>Order problems</b>${probs.map((t) => `<div class="note">${esc(t)}</div>`).join("")}</div>` : ""}
  <div class="filters" role="group" aria-label="Filter by type">${chipsT}</div>
  <div class="filters" role="group" aria-label="Filter by workstream">${chipsK}</div>
  <div class="card list">${line.map((n) => lineRow(n, pos(n))).join("") || `<div class="empty">Nothing open matches this filter.</div>`}</div>
  ${un.length ? `<h3>Not in the order yet <span class="cnt">${un.length}</span></h3><p class="note">Open issues the builder hasn't placed. They follow the order, in the order worked out from waves and blockers.</p><div class="card list">${un.map((n) => lineRow(n, pos(n))).join("")}</div>` : ""}
  <h3>Done <span class="cnt">${L.done.length}</span></h3>
  <div class="card list">${L.done.length ? `<details class="more"><summary>Show ${L.done.length} finished items, newest first</summary>${L.done.map((n) => itemRow(n, { side: it(n)?.closed ? ago(it(n).closed) : "" })).join("")}</details>` : `<div class="empty">Nothing finished yet.</div>`}</div>`;
}
function HO() {
  return S.D?.handoff || null;
}
function handoffCard(_compact) {
  const h = HO();
  if (!h) return "";
  if (h.goal == null)
    return `<a class="card row seqcard" href="#post" style="margin-top:12px"><div class="main"><div class="t">Handoff</div><div class="s">${esc(h.summary)} Once the builder marks it, this shows what comes before the handoff and your roadmap after it.</div></div><div class="side">${chev()}</div></a>`;
  const g = it(h.goal),
    pct = h.pre.total ? Math.round((100 * h.pre.done) / h.pre.total) : 0;
  return `<a class="card row seqcard" href="#post" style="margin-top:12px"><div class="main"><div class="t">Handoff <span class="num" style="margin-left:4px">#${h.goal}</span> ${g ? chip(g.status, g.state === "closed" ? "Reached" : g.statusText) : ""}</div><div class="mini" aria-label="${h.pre.done} of ${h.pre.total} done"><i style="width:${pct}%"></i></div><div class="s">${esc(h.summary)}</div></div><div class="side">${chev()}</div></a>`;
}
function vPost() {
  const h = HO();
  if (!h)
    return `<div class="card empty">The handoff view appears after the next data refresh.</div>`;
  const g = h.goal != null ? it(h.goal) : null;
  const n = h.postLanes.reduce((k, l) => k + l.queue.length, 0) + h.postUntracked.length;
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>Handoff</span></div>
  <h2>Handoff, and the roadmap after it</h2><p class="lede">${esc(h.summary)}</p>
  ${g ? `<div class="card list">${itemRow(g.n, { side: "" })}</div>` : `<div class="card empty">No issue is marked as the handoff goal yet. The builder marks it with the <span class="mono">goal:handoff</span> label, and each item with <span class="mono">phase:pre-handoff</span> or <span class="mono">phase:post-handoff</span>.</div>`}
  ${(h.conflicts || []).length ? `<h3>Order problems <span class="cnt">${h.conflicts.length}</span></h3><p class="note">Work planned for before the handoff that waits on work planned for after it. One of the two needs to move.</p><div class="card list">${h.conflicts.map((c) => itemRow(c.n, { reason: `waits on #${c.on}, planned after the handoff`, side: "" })).join("")}</div>` : ""}
  ${
    g && g.state === "open"
      ? `<h3>Before the handoff <span class="cnt">${h.pre.done} of ${h.pre.total} done</span></h3>
  ${h.chain.length > 1 ? `<p class="note">The longest chain of open work the handoff waits on.</p><div class="card list">${steps(h.chain)}</div>` : ""}
  ${h.pre.open.length ? `<p class="note" style="margin-top:12px">All open work before the handoff, in order.</p><div class="card list">${h.pre.open.map((m) => itemRow(m, { reason: reason(m) })).join("")}</div>` : `<div class="card empty">Nothing open is marked as before the handoff.</div>`}`
      : ""
  }
  <h3>After the handoff <span class="cnt">${n}</span></h3>
  <p class="note">Your roadmap once you develop k-factory with k-factory, by workstream, in the order it would run.</p>
  ${h.postLanes.map((l) => `<div class="card list" style="margin-bottom:10px"><div class="wave">${esc(tname(l.id))} <span class="cnt">${l.queue.length}</span></div>${l.queue.map((m) => itemRow(m, { reason: reason(m), noPhase: true })).join("")}</div>`).join("")}
  ${h.postUntracked.length ? `<div class="card list"><div class="wave">No workstream yet <span class="cnt">${h.postUntracked.length}</span></div>${h.postUntracked.map((m) => itemRow(m, { noPhase: true })).join("")}</div>` : ""}
  ${!n ? `<div class="card empty">Nothing is planned for after the handoff yet.</div>` : ""}
  <h3>Not placed yet <span class="cnt">${h.unplaced.length}</span></h3>
  <p class="note">Open items with no before or after mark, no parent that has one, and not something the handoff goal waits on.</p>
  <div class="card list">${h.unplaced.length ? `<details class="more"><summary>Show ${h.unplaced.length} items</summary>${h.unplaced.map((m) => itemRow(m, { reason: reason(m) })).join("")}</details>` : `<div class="empty">Every open item is placed.</div>`}</div>`;
}
function vSeq() {
  const q = SEQ();
  if (!q)
    return `<div class="card empty">The order of work appears after the next data refresh.</div>`;
  const tr = (id) => esc(tname(id === "untriaged" ? null : id));
  const daily = q.paths.find((p) => p.target === 75),
    others = q.paths.filter((p) => p.target !== 75 && p.chain.length > 1);
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>Workstreams</span></div>
  <h2>Workstreams and waves</h2><p class="lede">${esc(q.summary)}</p><p class="note" style="margin:0 0 10px">A view of <a href="#roadmap" style="color:var(--acc)">the one roadmap</a>, not a second plan. Waves group work by what it waits on, and each workstream's items keep their place from <span class="mono">docs/roadmap/order.txt</span>.</p>${handoffCard()}
  <h3>Waves <span class="cnt">${q.waves.length}</span></h3>
  <div class="card list">${q.waves.map((w) => `<div class="row wv ${w.state === "current" ? "cur" : ""}"><div class="main"><div class="t">Wave ${w.wave} ${chip(WSTATE[w.state][0], WSTATE[w.state][1])} <span class="num" style="margin-left:4px">${w.done}/${w.total}</span></div><div class="mini" aria-label="${w.done} of ${w.total} done"><i style="width:${Math.round((100 * w.done) / (w.total || 1))}%"></i></div><div class="s">${w.tracks.map((t) => `<a href="#t-${esc(t.id)}" style="color:inherit">${esc(tname(t.id))} ${t.done}/${t.total}${t.moving ? ` <span class="flag" style="color:var(--run)">${t.moving} moving</span>` : ""}</a>`).join(" · ")}</div></div></div>`).join("")}</div>
  <h3>Across workstreams <span class="cnt">${q.cross.length}</span></h3>
  <p class="note">Items that can't start until another workstream finishes something.</p>
  ${
    q.crossGroups
      .map(
        (g) =>
          `<div class="card list"><div class="wave">${tr(g.track)} waits on ${tr(g.onTrack)}</div>${g.edges
            .map((e) => {
              const b = it(e.on);
              return itemRow(e.n, {
                reason: `waits on #${e.on} ${b ? b.title : ""} (${b ? b.statusText : ""})`,
                side: "",
              });
            })
            .join("")}</div>`,
      )
      .join("") ||
    `<div class="card empty">No workstream waits on another right now.</div>`
  }
  ${daily ? `<h3>Critical path to daily use <span class="cnt">${daily.chain.length - 1} open before it</span></h3><p class="note">The longest chain of open work that the daily-use map (#75) waits on, through its open sub-issues and their blockers.</p><div class="card list">${steps(daily.chain)}</div>` : ""}
  ${q.longest.length > 1 ? `<h3>Longest waiting chain <span class="cnt">${q.longest.length} items</span></h3><p class="note">Each item waits on the one above it. This chain sets the earliest the last one can finish.</p><div class="card list">${steps(q.longest)}</div>` : ""}
  ${others.length ? `<h3>Other plans and what they wait on</h3>${others.map((p) => `<div class="card list">${steps(p.chain)}</div>`).join("")}` : ""}
  <h3>Each workstream, in order <span class="cnt">${S.D.tracks.length}</span></h3>
  ${S.D.tracks
    .map((t) => {
      const l = q.lanes[t.id] || { now: [], next: [], later: [] };
      return `<details class="card lanebox"><summary><span class="t">${esc(tname(t.id))}</span><span class="s">${l.now.length} now · ${l.next.length} next · ${l.later.length} later</span>${chev()}</summary><div class="list">${laneHTML(l)}</div><a class="row" href="#t-${esc(t.id)}"><div class="main"><div class="t" style="color:var(--acc)">Open ${esc(tname(t.id))}</div></div></a></details>`;
    })
    .join("")}`;
}
function stackBar(c, total) {
  if (!total) return "";
  const parts = ["done", "in-progress", "pr-open", "pr-red", "waiting-owner", "blocked"];
  return `<div class="stack" role="img" aria-label="${parts.map((p) => `${c[p] || 0} ${ST[p]}`).join(", ")}">${parts.map((p) => (c[p] ? `<i style="width:${(100 * c[p]) / total}%;background:${COL[p]}"></i>` : "")).join("")}</div>`;
}
const legend = `<div class="legend">${["done", "in-progress", "pr-open", "pr-red", "waiting-owner", "blocked"].map((p) => `<span><b style="background:${COL[p]}"></b>${ST[p]}</span>`).join("")}<span><b style="background:var(--bg2);border:1px solid var(--line)"></b>Queued</span></div>`;

function builders() {
  return (S.B?.builders || S.D?.builders || [])
    .slice()
    .sort((a, b) => !!a.stopped - !!b.stopped);
}
function agentHTML(a) {
  const idle = mins(a.updated),
    waiting = a.stage === "waiting" || a.stage === "blocked",
    done = a.stage === "done" || a.stage === "stopped" || a.stage === "idle";
  const stale = !done && !waiting && idle > STALL_MIN;
  const x = a.issue ? it(a.issue) : null;
  const p = a.pr ? pr(a.pr) : null;
  const title = x
    ? `<a href="#i-${x.n}"><span class="num">#${x.n}</span>${esc(x.title)}</a>`
    : a.issue
      ? `<span class="num">#${esc(a.issue)}</span>`
      : `<span style="color:var(--mute)">No issue named</span>`;
  const stageS =
    a.stage === "stopped" || a.stage === "idle"
      ? "dropped"
      : done
        ? "done"
        : stale
          ? "pr-red"
          : waiting
            ? "blocked"
            : "in-progress";
  return `<div class="agent ${stale ? "stale" : waiting ? "wait" : ""}"><div class="l1">${chip(stageS, STAGE[a.stage] || a.stage)}<span class="t" style="font-weight:550">${title}</span></div>
  ${stale ? `<div class="flag" style="font-size:13px;margin-top:4px">No activity for ${Math.round(idle)} minutes: may be stalled</div>` : ""}
  ${waiting && a.wait ? `<div class="flagw" style="font-size:13px;margin-top:4px">Waiting on ${esc(a.wait)}</div>` : ""}
  <div class="meta"><span>${esc(a.agent)}</span>${p ? `<a href="${url(p.url)}" style="color:var(--acc)">PR #${p.n}${p.ci ? ` <span class="ci-${esc(p.ci)}">CI ${esc(p.ci)}</span>` : ""}</a>` : a.pr ? `<span>PR #${esc(a.pr)}</span>` : ""}${a.branch ? `<span class="mono">${esc(a.branch)}</span>` : ""}<span>started ${ago(a.started)}</span><span>${esc(STAGE[a.stage] || a.stage)} since ${ago(a.stageSince)}</span><span>last activity ${ago(a.updated)}</span><span>${{ scan: "seen in its worktree", hook: "seen when launched" }[a.source] || "reported"}</span></div>
  ${a.note ? `<div class="meta">${esc(a.note)}</div>` : ""}${a.via ? `<div class="meta">Counted as working because ${esc(a.via)}.</div>` : ""}${a.why ? `<div class="meta">${esc(STAGE[a.stage] || a.stage)} because ${esc(a.why)}${a.was ? ` (it last said ${esc(STAGE[a.was] || a.was)})` : ""}.</div>` : ""}</div>`;
}
function boxHTML(b, compact) {
  const live = b.agents.filter(working);
  const shown = compact
    ? b.agents.filter((a) => !/^(done|stopped)$/.test(a.stage))
    : b.agents;
  const last = b.agents
      .map((a) => a.updated)
      .sort()
      .pop(),
    name = b.box === "main" ? "Main builder" : b.box.replace(/^box-/, "Box ");
  if (b.stopped)
    return `<div class="card box"><div class="hd"><b>${esc(name)}</b><span class="chip st-dropped">Stopped</span><span class="s">last checked ${ago(b.scannedAt || last)}</span></div>
  ${compact ? "" : `<details class="more"><summary>What it was doing when it stopped (${b.agents.length})</summary>${b.agents.map(agentHTML).join("")}</details>`}</div>`;
  return `<div class="card box"><div class="hd"><b>${esc(name)}</b><span class="chip st-${live.length ? "in-progress" : "ready"}">${plural(live.length, "agent")} working</span><span class="s">${b.sessionAt ? `builder active ${ago(b.sessionAt)}` : `last activity ${ago(last)}`}</span></div>
  ${shown.length ? shown.map(agentHTML).join("") : `<div class="empty">Nothing running on this box.</div>`}
  ${!compact && b.leftover && b.leftover.length ? `<div class="meta flagw" style="padding:8px 0 2px">Worktrees left to clean up (finished or abandoned): <span class="mono">${b.leftover.map(esc).join(", ")}</span></div>` : ""}
  ${!compact && b.scannedAt ? `<div class="meta">Box checked automatically ${ago(b.scannedAt)}</div>` : !compact ? `<div class="meta flagw">Automatic reporting not installed on this box yet</div>` : ""}</div>`;
}
function unreported() {
  const named = new Set(
    builders().flatMap((b) =>
      b.agents
        .filter((a) => !/^(done|stopped)$/.test(a.stage))
        .flatMap((a) => [a.pr && `p${a.pr}`, a.issue && `i${a.issue}`]),
    ),
  );
  return S.D.openPrs
    .map(pr)
    .filter(
      (p) => p && !named.has(`p${p.n}`) && !p.issues.some((n) => named.has(`i${n}`)),
    );
}
function prRow(p) {
  const iss = p.issues.map(it).filter(Boolean)[0];
  const ci = p.ci
    ? `<span class="ci-${esc(p.ci)}">CI ${esc(p.ci)}</span>`
    : "CI not read";
  return `<a class="row" href="${iss ? `#i-${iss.n}` : url(p.url)}">${dot(p.ci === "red" ? "pr-red" : p.state === "merged" ? "done" : "pr-open")}<div class="main"><div class="t"><span class="num">PR #${p.n}</span>${esc(p.title)}</div><div class="s">${p.state === "merged" ? `Merged ${ago(p.merged)}` : `${ci} · updated ${ago(p.updated)}`}${p.branch ? ` · <span class="mono">${esc(p.branch)}</span>` : ""}${iss ? ` · for #${iss.n}` : ""}</div></div></a>`;
}

// ------------------------------------------------------------ views
function vOverview() {
  const D = S.D,
    c = D.counts,
    bl = builders();
  const live = bl.reduce((k, b) => k + b.agents.filter((a) => working(a)).length, 0);
  const stale = bl
    .flatMap((b) => b.agents)
    .filter((a) => working(a) && mins(a.updated) > STALL_MIN).length;
  const pct = D.roadmap.total ? Math.round((100 * D.roadmap.done) / D.roadmap.total) : 0;
  const _moving = c["in-progress"] + c["pr-open"] + c["pr-red"];
  const tot = D.tracks.reduce((o, t) => {
    for (const k in t.counts) o[k] = (o[k] || 0) + t.counts[k];
    return o;
  }, {});
  const waitOwner = Object.values(D.items)
    .filter((x) => x.status === "waiting-owner")
    .map((x) => x.n);
  return `<section class="card hero fade"><div class="big">${pct}%<small>${D.roadmap.done} of ${D.roadmap.total} roadmap items done</small></div>
  ${stackBar(tot, D.roadmap.total)}${legend}<p class="lede" style="margin-top:12px">${esc(D.headline)}</p></section>
  <div class="tiles">
    <a class="card tile" href="#builders"><div class="v n">${live}</div><div class="k">${plural(live, "agent")} working${stale ? `, <span class="flag">${stale} quiet</span>` : ""}</div></a>
    <a class="card tile ${c["pr-red"] ? "hot" : ""}" href="#prs"><div class="v n">${D.openPrs.length}</div><div class="k">open PRs${c["pr-red"] ? `, <span class="flag">${c["pr-red"]} red</span>` : ""}</div></a>
    <a class="card tile" href="#s-blocked"><div class="v n">${c.blocked}</div><div class="k">blocked</div></a>
    <a class="card tile ${waitOwner.length ? "own" : ""}" href="#s-waiting-owner"><div class="v n">${waitOwner.length}</div><div class="k">waiting on you</div></a>
  </div>
  ${SEQ() ? `<a class="card row seqcard" href="#seq" style="margin-top:12px"><div class="main"><div class="t">Order of work</div><div class="s">${esc(SEQ().summary)}</div></div><div class="side">${chev()}</div></a>` : ""}${handoffCard()}
  <div class="grid2"><div>
  <h3>Builders now <a href="#builders" style="color:var(--acc);margin-left:auto;font-weight:550">All builders</a></h3>
  ${bl.length ? bl.map((b) => boxHTML(b, true)).join("") : `<div class="card empty">No builder has reported its work yet. Until they do, open PRs below show what moved on GitHub.</div>`}
  </div><div>
  <h3>Workstreams <span class="cnt">${D.tracks.length}</span></h3>
  <div class="card list">${D.tracks.map((t) => `<a class="row" href="#t-${esc(t.id)}"><div class="main"><div class="t">${esc(tname(t.id))} <span class="num" style="margin-left:4px">${t.done}/${t.total}</span></div>${stackBar(t.counts, t.total)}<div class="s">${esc(t.summary)}</div></div></a>`).join("")}
  ${D.untracked.length ? `<a class="row" href="#s-needs-triage"><div class="main"><div class="t">Not triaged yet <span class="num">${D.untracked.length}</span></div><div class="s">Open issues with no workstream label.</div></div></a>` : ""}</div>
  </div></div>
  ${waitOwner.length ? `<h3>Waiting on you <span class="cnt">${waitOwner.length}</span></h3><div class="card list">${waitOwner.map((n) => itemRow(n)).join("")}</div>` : ""}
  <h3>Merged in the last 24 hours <span class="cnt">${D.merged24.length}</span></h3>
  <div class="card list">${
    D.merged24
      .slice(0, 6)
      .map((n) => prRow(pr(n)))
      .join("") || `<div class="empty">Nothing merged in the last 24 hours.</div>`
  }
  ${
    D.merged24.length > 6
      ? `<details class="more"><summary>Show all ${D.merged24.length}</summary>${D.merged24
          .slice(6)
          .map((n) => prRow(pr(n)))
          .join("")}</details>`
      : ""
  }</div>`;
}
function vBuilders() {
  const bl = builders(),
    extra = unreported();
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>Builders</span></div>
  <h2>What every builder is doing</h2><p class="lede">Each box and its agents, worked out from the worktrees, running processes and GitHub. An agent whose PR merged or closed counts as finished. An agent counts as working while its worktree shows recent work: a file change, a commit, a push, running CI, or a tool call by the builder or one of its subagents that names it. It also counts while the builder is active on the box (anything of it moved in the last 10 minutes) and the worktree was touched in the last 3 hours. Otherwise, after 30 quiet minutes, it counts as stopped, and so does every agent on a box that stopped checking in.</p>
  ${bl.length ? bl.map((b) => boxHTML(b, false)).join("") : `<div class="card empty">No builder has reported its work yet.</div>`}
  <h3>Open on GitHub, not claimed by any agent <span class="cnt">${extra.length}</span></h3>
  <div class="card list">${extra.map(prRow).join("") || `<div class="empty">Every open PR belongs to a reporting agent.</div>`}</div>`;
}
function vTrack(id) {
  const t = S.D.tracks.find((x) => x.id === id);
  if (!t) return vMissing();
  const items = Object.values(S.D.items).filter((x) => x.track === id);
  const done = items
    .filter((x) => x.state === "closed")
    .sort((a, b) => (b.closed || "").localeCompare(a.closed || ""));
  const byWave = {};
  t.queue.forEach((n) => {
    const w = it(n).wave || "none";
    byWave[w] = byWave[w] || [];
    byWave[w].push(n);
  });
  const openParents = t.parents.filter((n) => it(n).state === "open");
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>${esc(tname(id))}</span></div>
  <h2>${esc(tname(id))}</h2><p class="lede">${esc(t.summary)}</p>
  <div class="card" style="padding:12px 14px">${stackBar(t.counts, t.total)}${legend}</div>
  ${openParents.length ? `<h3>Plans this work comes from <span class="cnt">${openParents.length}</span></h3><div class="card list">${openParents.map((n) => itemRow(n, { side: "" })).join("")}</div>` : ""}
  <h3>Queue, in the order it runs <span class="cnt">${t.queue.length}</span></h3>
  <div class="card list">${
    SEQ()?.lanes[id]
      ? laneHTML(SEQ().lanes[id])
      : Object.keys(byWave)
          .map(
            (w) =>
              `<div class="wave">${w === "none" ? "No wave" : `Wave ${esc(w)}`}</div>${byWave[w].map((n) => itemRow(n, { side: "" })).join("")}`,
          )
          .join("") || `<div class="empty">Nothing left in this workstream.</div>`
  }</div>
  ${(() => {
    const q = SEQ();
    if (!q) return "";
    const out = q.cross.filter((e) => e.track === id),
      inn = q.cross.filter((e) => e.onTrack === id);
    return out.length || inn.length
      ? `<h3>Links to other workstreams</h3><div class="card list">${out.map((e) => itemRow(e.n, { reason: `waits on #${e.on} in ${tname(e.onTrack === "untriaged" ? null : e.onTrack)} (${it(e.on) ? it(e.on).statusText : ""})`, side: "" })).join("")}${inn.map((e) => itemRow(e.on, { reason: `holds up #${e.n} in ${tname(e.track === "untriaged" ? null : e.track)}`, side: "" })).join("")}</div>`
      : "";
  })()}
  <h3>Done <span class="cnt">${done.length}</span></h3>
  <div class="card list">${done.length ? `<details class="more"><summary>Show ${done.length} finished items</summary>${done.map((x) => itemRow(x.n, { side: x.closed ? ago(x.closed) : "" })).join("")}</details>` : `<div class="empty">Nothing finished yet.</div>`}</div>`;
}
function vItem(n) {
  const x = it(n);
  if (!x) return vMissing();
  const crumbs = [`<a href="#roadmap">Roadmap</a>`];
  if (x.track) crumbs.push(`<a href="#t-${esc(x.track)}">${esc(tname(x.track))}</a>`);
  for (const p of x.lineage) {
    crumbs.push(`<a href="#i-${p}">${esc(TYPE[it(p).type] || "")} #${p}</a>`);
  }
  crumbs.push(`<span>#${x.n}</span>`);
  const prs = x.prs
    .map(pr)
    .filter(Boolean)
    .sort((a, b) => b.n - a.n);
  const agents = builders()
    .flatMap((b) => b.agents)
    .filter((a) => a.issue === x.n && a.stage !== "done");
  const facts = [
    ["Type", (TYPE[x.type] || x.type) + (x.typeFrom === "label" ? "" : " (inferred)")],
    ["Workstream", tname(x.track)],
    ["Wave", x.wave || "None"],
    ["Size", x.size || "None"],
    [
      "Handoff",
      { pre: "Before", post: "After", goal: "The handoff goal" }[x.phase]
        ? { pre: "Before", post: "After", goal: "The handoff goal" }[x.phase] +
          (x.phaseFrom === "parent"
            ? " (from its parent)"
            : x.phaseFrom === "goal"
              ? " (the handoff waits on it)"
              : "")
        : "Not placed",
    ],
  ];
  return `<div class="crumbs">${crumbs.join('<span class="sep">›</span>')}</div>
  <h2>${esc(x.title)}</h2>
  <div class="statusline">${chip(x.status, x.statusText)}<a class="gh" href="${url(x.url)}">Issue #${x.n} on GitHub ↗</a></div>
  ${x.summary ? `<p class="lede">${esc(x.summary)}</p>` : ""}
  ${x.state === "open" && reason(x.n) ? `<p class="note" style="margin:0 0 10px"><b>Where it sits in the order:</b> ${esc(reason(x.n))}${x.unblocksOpen?.length ? `. Finishing it unblocks ${x.unblocksOpen.map((b) => `#${b}`).join(", ")}` : ""}.</p>` : ""}
  <div class="facts">${facts.map(([k, v]) => `<div class="card fact"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join("")}</div>
  ${agents.length ? `<h3>Being worked on now</h3><div class="card">${agents.map(agentHTML).join("")}</div>` : ""}
  ${x.lineage.length ? `<h3>Where it comes from</h3><div class="card list chain">${x.lineage.map((p, i) => itemRow(p, { depth: i, side: "" })).join("")}</div>` : ""}
  ${x.children.length ? `<h3>What it holds <span class="cnt">${x.progress ? `${x.progress.done} of ${x.progress.total} done` : x.children.length}</span></h3><div class="card list">${tree(x.n, 0)}</div>` : ""}
  ${x.blockedBy.length ? `<h3>Waits on <span class="cnt">${x.openBlockers.length} open</span></h3><div class="card list">${x.blockedBy.map((b) => itemRow(b, { side: "" })).join("")}</div>` : ""}
  ${x.blocking.length ? `<h3>Unblocks <span class="cnt">${x.blocking.length}</span></h3><div class="card list">${x.blocking.map((b) => itemRow(b, { side: "" })).join("")}</div>` : ""}
  <h3>Pull requests <span class="cnt">${prs.length}</span></h3>
  <div class="card list">${prs.map((p) => `<a class="row" href="${url(p.url)}">${dot(p.ci === "red" && p.state !== "merged" ? "pr-red" : p.state === "merged" ? "done" : p.state === "closed" ? "dropped" : "pr-open")}<div class="main"><div class="t"><span class="num">PR #${p.n}</span>${esc(p.title)}</div><div class="s">${esc(p.state === "merged" ? `Merged ${ago(p.merged)}` : p.state === "closed" ? "Closed without merging" : `${p.ci ? `CI ${p.ci}` : "CI not read"} · updated ${ago(p.updated)}`)}${p.branch ? ` · <span class="mono">${esc(p.branch)}</span>` : ""}</div></div><div class="side">↗</div></a>`).join("") || `<div class="empty">No pull request names this issue yet.</div>`}</div>
  <h3>History</h3>
  <div class="card list">${history(x)}</div>`;
}
function history(x) {
  const ev = [{ at: x.created, t: "Issue opened" }];
  x.prs
    .map(pr)
    .filter(Boolean)
    .forEach((p) => {
      ev.push({ at: p.created, t: `PR #${p.n} opened` });
      if (p.merged) ev.push({ at: p.merged, t: `PR #${p.n} merged` });
      else if (p.state === "closed" && p.closed)
        ev.push({ at: p.closed, t: `PR #${p.n} closed` });
    });
  for (const e of x.history || []) {
    ev.push({
      at: e.at,
      t: `${STAGE[e.stage] || e.stage} on ${e.box}${e.wait ? `, waiting on ${e.wait}` : ""}${e.note ? `: ${e.note}` : ""}`,
    });
  }
  if (x.closed)
    ev.push({
      at: x.closed,
      t: x.status === "dropped" ? "Closed, not planned" : "Closed as done",
    });
  ev.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  return ev
    .map(
      (e) =>
        `<div class="row"><div class="main"><div class="s" style="margin:0;color:var(--ink)">${esc(e.t)}</div></div><div class="side">${esc(e.at ? new Date(e.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "")}</div></div>`,
    )
    .join("");
}
function tree(n, depth) {
  return it(n)
    .children.map((c) => {
      const k = it(c);
      if (!k) return "";
      if (!k.children.length) return itemRow(c, { side: "" });
      return `<details class="tree"${depth < 1 && k.state === "open" ? " open" : ""}><summary class="row">${chev()}${dot(k.status)}<div class="main"><div class="t"><span class="num">#${k.n}</span>${esc(k.title)}</div><div class="s">${typeBadge(k.type)}${esc(k.statusText)}${k.progress ? ` · ${k.progress.done} of ${k.progress.total} below done` : ""}</div></div><a class="side" href="#i-${k.n}" style="color:var(--acc)">Open</a></summary><div class="kids">${tree(c, depth + 1)}</div></details>`;
    })
    .join("");
}
function chev() {
  return `<svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3l5 5-5 5"/></svg>`;
}
function vPlans() {
  const open = S.D.roots.filter((n) => it(n).state === "open"),
    closed = S.D.roots.filter((n) => it(n).state !== "open");
  const rootCard = (n) => {
    const k = it(n);
    return `<details class="tree card" style="margin-top:10px;overflow:hidden"><summary class="row">${chev()}${dot(k.status)}<div class="main"><div class="t"><span class="num">#${k.n}</span>${esc(k.title)}</div><div class="s">${typeBadge(k.type)}${k.track ? `${esc(tname(k.track))} · ` : ""}${k.progress ? `${k.progress.done} of ${k.progress.total} below done` : ""}</div>${k.progress?.total ? `<div class="mini"><i style="width:${Math.round((100 * k.progress.done) / k.progress.total)}%"></i></div>` : ""}</div><a class="side" href="#i-${k.n}" style="color:var(--acc)">Open</a></summary><div class="kids">${tree(n, 1)}</div></details>`;
  };
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>Plans</span></div>
  <h2>Plans and what came from them</h2><p class="lede">Every PRD, map, spec, grill and research issue with the work it produced, as a tree. Tap a row to unfold it, or Open to see the item.</p>
  <h3>Open plans <span class="cnt">${open.length}</span></h3>${open.map(rootCard).join("") || `<div class="card empty">No open plans.</div>`}
  <h3>Finished plans <span class="cnt">${closed.length}</span></h3><div class="card list"><details class="more"><summary>Show ${closed.length} finished plans</summary>${closed.map((n) => itemRow(n, { side: "" })).join("")}</details></div>`;
}
function vPrs() {
  const open = S.D.openPrs.map(pr).filter(Boolean);
  const ci = S.D.ci?.main;
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>Pull requests</span></div>
  <h2>Open pull requests</h2><p class="lede">${plural(open.length, "PR")} open${ci ? `. Main's CI is <span class="ci-${esc(ci)}">${esc(ci)}</span> at <span class="mono">${esc(S.D.ci.mainSha)}</span>` : ""}.</p>
  <div class="card list">${open.map(prRow).join("") || `<div class="empty">No open PRs.</div>`}</div>`;
}
function vStatus(s) {
  const xs = Object.values(S.D.items)
    .filter((x) => x.state === "open" && x.status === s)
    .sort((a, b) => (a.wave || 9) - (b.wave || 9) || a.n - b.n);
  return `<div class="crumbs"><a href="#roadmap">Roadmap</a><span class="sep">›</span><span>${esc(ST[s] || s)}</span></div>
  <h2>${esc(ST[s] || s)}</h2><p class="lede">${plural(xs.length, "open item")}.</p>
  <div class="card list">${xs.map((x) => itemRow(x.n, { side: tname(x.track) })).join("") || `<div class="empty">None right now.</div>`}</div>`;
}
function vSearch(q) {
  q = q.trim().toLowerCase().replace(/^#/, "");
  const xs = Object.values(S.D.items)
    .filter((x) => String(x.n) === q || x.title.toLowerCase().includes(q))
    .sort(
      (a, b) => (a.state === "open" ? 0 : 1) - (b.state === "open" ? 0 : 1) || b.n - a.n,
    )
    .slice(0, 40);
  return `<div class="card list" style="margin-top:10px">${xs.map((x) => itemRow(x.n, { side: tname(x.track) })).join("") || `<div class="empty">No issue matches.</div>`}</div>`;
}
function vMissing() {
  return `<div class="card err">That item isn't in the data. <a href="#overview" style="color:var(--acc)">Back to the overview</a></div>`;
}

// ------------------------------------------------------------ shell
let lastHash = null,
  query = "";
function route() {
  const h = location.hash.slice(1) || "roadmap";
  const tabs = [
    [
      "roadmap",
      "Roadmap",
      S.D?.single ? S.D.single.line.length + S.D.single.unranked.length : "",
    ],
    [
      "builders",
      "Builders",
      builders().reduce((k, b) => k + b.agents.filter((a) => working(a)).length, 0),
    ],
    ["post", "Handoff"],
    ["overview", "Summary"],
    ["seq", "Workstreams"],
    ["plans", "Plans"],
    ["prs", "PRs", S.D ? S.D.openPrs.length : ""],
  ];
  const cur = h.startsWith("t-") || h.startsWith("s-") || h.startsWith("i-") ? "" : h;
  document.getElementById("tabs").innerHTML = tabs
    .map(
      ([k, l, c]) =>
        `<a class="tab" href="#${k}" ${cur === k ? 'aria-current="page"' : ""}>${l}${c !== undefined && c !== "" ? `<span class="cnt">${c}</span>` : ""}</a>`,
    )
    .join("");
  const app = document.getElementById("app");
  if (S.err && !S.D) {
    app.innerHTML = `<div class="card err"><b>Can't read the roadmap data.</b><p class="note">${esc(S.err)}</p><button class="ibtn" style="width:auto;padding:0 14px" id="retry">Try again</button></div>`;
    return;
  }
  if (!S.D) return;
  let html;
  if (h === "builders") html = vBuilders();
  else if (h === "plans") html = vPlans();
  else if (h === "seq") html = vSeq();
  else if (h === "post") html = vPost();
  else if (h === "prs") html = vPrs();
  else if (h.startsWith("t-")) html = vTrack(h.slice(2));
  else if (h.startsWith("i-")) html = vItem(+h.slice(2));
  else if (h.startsWith("s-")) html = vStatus(h.slice(2));
  else if (h === "overview") html = vOverview();
  else html = vLine();
  if (h === "roadmap" || h === "overview" || !h)
    html += `<div class="search"><input id="q" type="search" inputmode="search" placeholder="Find an issue by number or words" value="${esc(query)}" aria-label="Find an issue"></div><div id="qres">${query ? vSearch(query) : ""}</div>`;
  const y = h === lastHash ? scrollY : 0;
  app.innerHTML = `${html}<p class="note" style="margin-top:28px">Built by a script from GitHub and the builders' own reports, with no AI writing it. Same inputs, same page. Data from the GitHub API, read with the Owner's own sign-in, version ${esc(S.D.contentHash)}.</p>`;
  if (h !== lastHash) {
    scrollTo(0, 0);
    app.classList.remove("fade");
    void app.offsetWidth;
    app.classList.add("fade");
  } else scrollTo(0, y);
  lastHash = h;
  fresh();
}
function fresh() {
  const el = document.getElementById("fresh");
  if (!S.D) {
    el.textContent = S.err ? "Not loaded" : "Loading";
    return;
  }
  const chk = S.checked?.checkedAt;
  const old = mins(chk || S.D.changedAt) > STALE_MIN;
  el.innerHTML = `<span${old ? ' class="flagw"' : ""}>Checked ${ago(chk || S.D.changedAt)}</span><br>changed ${ago(S.D.changedAt)}`;
  const st = document.getElementById("stale"),
    m = Math.round(mins(chk || S.D.changedAt));
  st.innerHTML =
    m > STALE_MIN
      ? `<div class="card" style="padding:10px 14px;margin:0 0 14px;border-color:var(--warn);background:color-mix(in srgb,var(--warn) 10%,var(--card))"><b class="flagw">Not checked for ${m} minutes.</b> It normally checks GitHub every 2 minutes, so merges and order changes since then may be missing. The refresh on the Mac may have stopped: <span class="mono">pnpm roadmap tick</span> runs it by hand.</div>`
      : "";
}
async function readJSON(name) {
  const r = await fetch(`data/${name}`, { cache: "no-store" });
  if (r.status === 404)
    throw {
      code: "not_found",
      message:
        "No roadmap data yet. Run pnpm roadmap tick in the k-factory clone, or wait for the next refresh.",
    };
  if (!r.ok) throw { message: `The dashboard's server answered ${r.status}.` };
  return r.json();
}
async function load(manual) {
  if (S.busy) return;
  S.busy = true;
  const btn = document.getElementById("refresh");
  btn.classList.add("spin");
  try {
    const checked = await readJSON("checked.json");
    let changed = manual || !S.D || S.err;
    if (!S.D || manual || checked.contentHash !== S.D.contentHash) {
      S.D = await readJSON("roadmap.json");
      changed = true;
    }
    let b = null;
    try {
      b = await readJSON("builders.json");
    } catch (_e) {
      b = null;
    }
    if (JSON.stringify(b) !== JSON.stringify(S.B)) {
      S.B = b;
      changed = true;
    }
    S.checked = checked;
    S.err = null;
    if (changed && document.activeElement?.id !== "q") route();
    else fresh();
  } catch (e) {
    S.err = (e && (e.message || e.code)) || String(e);
    route();
  } finally {
    S.busy = false;
    btn.classList.remove("spin");
  }
}
document.getElementById("refresh").addEventListener("click", () => load(true));
document.addEventListener("click", (e) => {
  if (e.target.id === "retry") load(true);
  const b = e.target.closest?.(".fchip");
  if (b) {
    if (b.dataset.ft !== undefined) F.type = b.dataset.ft;
    if (b.dataset.fk !== undefined) F.track = b.dataset.fk;
    route();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "q") {
    query = e.target.value;
    document.getElementById("qres").innerHTML = query ? vSearch(query) : "";
  }
});
addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) load();
});
setInterval(() => {
  if (!document.hidden) load();
  else fresh();
}, 60000);
setInterval(fresh, 20000);
route();
if (document.readyState === "complete") load();
else addEventListener("load", () => load());
