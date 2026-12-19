// PR Queue: the PRs where it's your turn, from `gh prq --json --envelope` on a machine,
// served on the tailnet by `tailscale serve` (see README.md beside this file).
// Put your server's MagicDNS name here and in `hosts` in widget.json.
const URL = "https://your-machine.your-tailnet.ts.net/prq/queue.json";
const ORDER = ["NEEDS_REREVIEW", "NEEDS_INITIAL_REVIEW", "MY_PR_ACTION_NEEDED", "MY_PR_READY"];
const WORD = { NEEDS_REREVIEW: "re-review", NEEDS_INITIAL_REVIEW: "review", MY_PR_ACTION_NEEDED: "to fix", MY_PR_READY: "to merge" };
const HUE = { NEEDS_REREVIEW: "#FFC9E1", NEEDS_INITIAL_REVIEW: "#FFFFFF", MY_PR_ACTION_NEEDED: "#FFC59E", MY_PR_READY: "#A8F0C6" };

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const P = (light, dark) => ({ light, dark });
const { t, second, round, box, gray, muted, root } = system({ ground: P("#6B2AA0", "#451B69"), well: P("#571F84", "#331150"), ink: "#FFFFFF", gray: P("#FFFFFFC7", "#FFFFFFB8"), accent: "#FFC9E1", muted: P("#FFFFFFBF", "#FFFFFF9E") });
const CI = { SUCCESS: ["check-circle", "#A8F0C6", "CI passing"], FAILURE: ["x-circle", "#FFB8B8", "CI failing"], ERROR: ["x-circle", "#FFB8B8", "CI failing"], PENDING: ["circle-dashed", gray, "CI running"], EXPECTED: ["circle-dashed", gray, "CI running"] };
const LEFT = { maxWidth: "infinity", frameAlign: "leading", textAlign: "leading" };
const OLD = 30 * 60000;   // 2 x refreshMinutes
const text = v => (typeof v === "string" ? v.trim() : "");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const age = (since, now) => { if (!since) return ""; const m = Math.max(0, Math.round((now - since) / 60000)); return m < 60 ? m + "m" : m < 2880 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d"; };
const clock = (ctx, at) => new Intl.DateTimeFormat(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(at));
const fits = (s, w, z) => s.length * z * 0.62 <= w * 0.95;

// The bucket strip: 1 capsule track, each bucket's share in its own hue, in queue order.
const strip = (items, w, h) => {
  const n = items.length, gap = 2, parts = ORDER.map(b => [b, items.filter(p => p.b === b).length]).filter(([, c]) => c > 0);
  const room = w - gap * Math.max(0, parts.length - 1);
  return ZStack({ align: "leading", width: w, height: h, clip: "capsule", label: n ? parts.map(([b, c]) => c + " " + WORD[b]).join(", ") : "Queue empty" },
    Capsule({ fill: { color: "#FFFFFF", opacity: 0.18 }, width: w, height: h }),
    HStack({ spacing: gap }, parts.map(([b, c]) => Rectangle({ fill: HUE[b], width: Math.max(h, room * c / n), height: h }))));
};
// The key of the strip: each bucket's count in its hue.
const legend = items => HStack({ spacing: 12, ...LEFT },
  ORDER.map(b => { const c = items.filter(p => p.b === b).length; return t(c + " " + WORD[b], 13, c ? "semibold" : "regular", { color: c ? HUE[b] : muted, fixedSize: true }); }));
const ciIcon = p => { const c = CI[p.ci]; return Icon(c ? c[0] : "circle", { font: 17, color: c ? c[1] : gray, label: c ? c[2] : "No CI", hidden: !c }); };
const repoOf = (p, short) => (short ? p.repo.split("/").pop() : p.repo) + "#" + p.n;
const side = (p, ctx) => VStack({ align: "trailing", spacing: 4, width: 36 }, ciIcon(p), t(age(p.since, ctx.now), 13, "regular", { color: muted, monospacedDigit: true }));

// A row: bucket bar, the title on 2 lines, a meta line if `meta`, then CI and how long it has been your turn.
const row = (p, h, ctx, w, meta) => {
  const tw = w - 4 - 10 - 10 - 36, line = repoOf(p, true) + " · " + (p.why || WORD[p.b]), m = fits(line, tw, 13) ? line : repoOf(p, true) + " · " + WORD[p.b];
  const body = HStack({ spacing: 10, height: h, maxWidth: "infinity" },
    Capsule({ fill: HUE[p.b], width: 4, height: Math.max(20, h - 16) }),
    VStack({ align: "leading", spacing: 6, ...LEFT }, t(p.t, 13, "semibold", { lineLimit: 2, lineGap: 0, ...LEFT }), meta ? second(m, 13, LEFT) : null),
    side(p, ctx));
  return p.u ? Link(p.u, body) : body;
};
// Small: 1 PR fills its page. No Link here: a whole-widget link would be the only control.
const smallRow = (p, h) => VStack({ align: "leading", spacing: 2, height: h, maxWidth: "infinity" },
  t(p.t, 13, "semibold", { lineLimit: 4, lineGap: 0, ...LEFT }), Spacer({ minLength: 0 }),
  HStack({ spacing: 6, maxWidth: "infinity" }, t(WORD[p.b], 13, "semibold", { color: HUE[p.b], ...LEFT }), ciIcon(p)));
const quietState = (s, z) => (z < 17 ? VStack : HStack)({ spacing: 12, align: z < 17 ? "leading" : "center", ...FULL, frameAlign: z < 17 ? "bottomLeading" : "leading" },
  Icon(s.at ? "check-circle" : "git-pull-request", { font: 28, style: "duotone", color: "#FFFFFF", fill: "#FFC9E1", label: s.at ? "All clear" : "Waiting" }),
  VStack({ align: "leading", spacing: 4, ...LEFT }, t(s.at ? "All clear" : "Not loaded", z, "semibold", LEFT), second(s.at ? count(s.waiting, "PR") + " waiting on others" : "Waiting for server", 13, { lineLimit: 2, ...LEFT })));

widget = {
  layout: 2,
  initialState: { items: [], waiting: 0, at: 0 },
  refreshMinutes: 15,
  async load(ctx) {
    const r = await fetch(URL);
    if (!r.ok) throw new Error("The server answered " + r.status);
    const d = await r.json(), list = Array.isArray(d) ? d : d && Array.isArray(d.items) ? d.items : null;
    if (!list) throw new Error("The queue has an unexpected shape");
    const at = !Array.isArray(d) && typeof d.fetchedAt === "string" ? Date.parse(d.fetchedAt) : NaN;
    const mine = list.filter(p => p && ORDER.includes(p.bucket)).map(p => ({
      t: text(p.title) || "Untitled", repo: text(p.repo), n: p.number, b: p.bucket, ci: text(p.ciState), why: text(p.reason),
      since: Date.parse(p.actionSince || p.updatedAt) || 0, u: /^https:\/\//.test(p.url) ? p.url : "" }));
    mine.sort((a, b) => ORDER.indexOf(a.b) - ORDER.indexOf(b.b) || a.since - b.since);
    ctx.state.items = mine.slice(0, 40);
    ctx.state.waiting = list.filter(p => p && p.bucket === "MY_PR_WAITING").length;
    ctx.state.authors = list.filter(p => p && p.bucket === "WAITING_ON_AUTHOR").length;
    ctx.state.at = isNaN(at) ? ctx.now : at;
  },
  timeline(ctx) { const at = ctx.state.at + OLD; return at > ctx.now ? [{ at, state: {} }] : []; },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  render(ctx) {
    const s = ctx.state, f = ctx.family, items = s.items, n = items.length, H = ctx.height - 40, W = ctx.width - 40;
    const old = s.at > 0 && ctx.now - s.at >= OLD, value = s.at ? count(n, "PR") : "– PRs";
    const base = { ...root, align: "leading", spacing: 0 };
    if (f === "small") {
      if (!n) return VStack(base, t(value, 20, "bold", { height: 32, accentable: true, ...LEFT }), quietState(s, 15));
      return VStack(base, List({ id: "prs", spacing: 0 }, Header({ height: 32 }, t(value, 20, "bold", { accentable: true, minScale: 0.8, ...LEFT })), items.map(p => smallRow(p, H - 32))));
    }
    if (f === "medium") {
      const head = old ? value + " · as of " + clock(ctx, s.at) : value + " on your turn", refresh = round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "trailing" });
      if (!n) return ZStack({ ...base, align: "topTrailing" }, VStack({ align: "leading", spacing: 0, ...FULL }, t(head, 17, "semibold", { height: 32, padding: { trailing: 40 }, ...LEFT }), quietState(s, 17)), refresh);
      return ZStack({ ...base, align: "topTrailing" },
        List({ id: "prs", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t(head, 17, "semibold", { minScale: 0.8, accentable: true, ...LEFT })), items.map(p => row(p, (H - 32) / 2, ctx, W, false))),
        refresh);
    }
    // large, extraLarge, extraWide: the bucket strip, then the List under a Header with the count.
    const wide = f === "extraWide", xl = f === "extraLarge", colW = wide ? (W - 32) / 2 : W;
    const head = old ? value + " · as of " + clock(ctx, s.at) : value + " on your turn";
    const waitBox = box({ maxWidth: "infinity", spacing: 4 }, t(count(s.waiting + (s.authors || 0), "PR") + " waiting on others", 17, "semibold", LEFT),
      second(s.waiting + " yours awaiting review · " + (s.authors || 0) + " awaiting author", 13, { lineLimit: 2, height: 34, frameAlign: "topLeading", ...LEFT }));
    const listH = wide ? H : H - 20 - (xl ? 16 + 12 + 86 + 12 : 0), rows = wide ? 4 : Math.max(1, Math.floor((listH - 32) / 62)), rh = (listH - 32) / rows;
    const title = wide ? "Pull requests" : head, refresh = round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "trailing" });
    const list = ZStack({ align: "topTrailing", ...FULL },
      n ? List({ id: "prs", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t(title, 17, "semibold", { minScale: 0.8, accentable: !wide, ...LEFT })), items.map(p => row(p, rh, ctx, colW, true)))
        : VStack({ align: "leading", spacing: 0, ...FULL }, t(title, 17, "semibold", { height: 32, padding: { trailing: 40 }, ...LEFT }), quietState(s, 17)),
      refresh);
    const stripRow = VStack({ padding: { bottom: 10 } }, strip(items, colW, 10));
    if (wide) return HStack({ ...base, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" },
        VStack({ align: "leading", spacing: 2 }, second(old ? "As of " + clock(ctx, s.at) : "Your turn", 15), t(value, 34, "bold", { contentTransition: "numericText", accentable: true })),
        Spacer({ minLength: 16, maxHeight: 16 }), stripRow, legend(items), Spacer({ minLength: 16, maxHeight: 16 }), waitBox, Spacer({ minLength: 0 })),
      VStack({ width: colW, maxHeight: "infinity" }, list));
    return VStack(base, stripRow, xl ? VStack({ align: "leading", spacing: 12, padding: { bottom: 12 } }, legend(items), waitBox) : null, list);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("git-pull-request", { font: 17, label: "Pull requests" }), Text(ctx.state.at ? String(ctx.state.items.length) : "–", { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const s = ctx.state, first = s.items[0];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("PR queue", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(s.at ? count(s.items.length, "PR") + " on your turn" : "Waiting for server", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(first ? "Oldest: " + WORD[first.b] : s.at ? "All clear" : "", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => Text(ctx.state.at ? count(ctx.state.items.length, "PR") + " on your turn" : "PR queue"),
  },
};
