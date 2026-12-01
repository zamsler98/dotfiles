// Centered picker for spaces or agents, opened from the ctrl-space prefix with
// props { list: "spaces" | "agents" }. Starts on the current one (else the top);
// j/k or up/down move, enter picks, 1-9 pick that row at once, escape closes.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { spaces, agents, run, props, closeOverlay, theme } from "herdr";

// Agent sections, most urgent first, as the sidebar's agents list shows them.
const SECTIONS = [
  { label: "Needs you", has: (s) => s === "blocked" || s === "error" },
  { label: "Done", has: (s) => s === "done" },
  { label: "Working", has: (s) => s === "working" },
  { label: "Idle", has: () => true },
];

function items(kind) {
  if (kind === "agents") {
    const all = agents();
    const groups = [{ label: "Pinned", members: all.filter((a) => a.pinned) }]
      .concat(SECTIONS.map((sec) => ({ label: sec.label, members: [] })));
    for (const a of all) {
      if (a.pinned) continue;
      groups[1 + SECTIONS.findIndex((sec) => sec.has(a.status))].members.push(a);
    }
    return groups.flatMap((g) => g.members.map((a) => ({
      group: g.label,
      id: a.address,
      title: a.pane_name || a.title || a.program?.name || a.address,
      detail: `${a.space_name} · ${a.tab_name || `tab ${a.tab_index}`}`,
      status: a.status,
      program: a.program,
      current: a.focused,
      pick: () => run("agent.focus", { terminal: a.address }),
    })));
  }
  return spaces().map((s) => ({
    id: s.id,
    title: s.name,
    detail: [s.machine, s.branch, `${s.tabs.length} tab${s.tabs.length === 1 ? "" : "s"}`].filter(Boolean).join(" · "),
    status: s.status,
    program: null,
    current: s.active,
    pick: () => run("space.select", { id: s.id }),
  })).concat([{
    id: "new-space",
    title: "+ New space",
    detail: "Starts in this terminal's folder",
    status: null,
    program: null,
    current: false,
    action: true,
    pick: () => run("space.new", {}),
  }]);
}

export default class Switcher extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.scroll = ScrollHandle.new();
    this.selected = null; // item id; null = start on the current one
  }

  kind() {
    return props()?.list === "agents" ? "agents" : "spaces";
  }

  index(list) {
    let i = list.findIndex((x) => x.id === this.selected);
    if (i < 0) i = list.findIndex((x) => x.current);
    return i < 0 ? 0 : i;
  }

  move(by, cx) {
    const list = items(this.kind());
    if (!list.length) return;
    const i = Math.min(list.length - 1, Math.max(0, this.index(list) + by));
    this.selected = list[i].id;
    this.scroll.scroll_to_item(this.rowChild?.[i] ?? i);
    cx.notify();
  }

  pick() {
    const list = items(this.kind());
    const item = list[this.index(list)];
    closeOverlay(props().overlay);
    item?.pick();
  }

  key(e, cx) {
    const k = e.key;
    if (k === "j" || k === "down") this.move(1, cx);
    else if (k === "k" || k === "up") this.move(-1, cx);
    else if (k === "enter") this.pick();
    else if (/^[1-9]$/.test(k) && !e.modifiers?.control && !e.modifiers?.alt) {
      const item = items(this.kind())[Number(k) - 1];
      if (!item || item.action) return;
      this.selected = item.id;
      this.pick();
    }
    else if (k === "escape") closeOverlay(props().overlay);
    else return;
    cx.stop_propagation();
  }

  render() {
    const t = theme();
    const kind = this.kind();
    const list = items(kind);
    const sel = this.index(list);
    const row = (x, i) =>
      h_flex()
        .id(`row-${x.id}`)
        .flex_none()
        .h(44)
        .px(10)
        .gap(10)
        .items_center()
        .rounded(6)
        .bg(i === sel ? t.raised : t.popover)
        .border(1)
        .border_color(i === sel ? t.accent : t.popover)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_click(() => { this.selected = x.id; this.pick(); })
        .child(div().flex_none().w(14).text_size(12).text_color(i === sel ? t.accent : t.dim).child(i < 9 && !x.action ? String(i + 1) : ""))
        .when(Boolean(x.program?.icon), (el) =>
          el.child(x.program.tint ? svg(x.program.icon).size(16).text_color(t.muted) : image(x.program.icon).size(16)))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .child(div().truncate().text_size(13).text_color(x.action ? t.accent : i === sel ? t.foreground : t.muted).child(x.title))
            .child(div().truncate().text_size(11).text_color(t.dim).child(x.detail)),
        )
        .when(x.current, (el) => el.child(div().text_size(11).text_color(t.dim).child("current")))
        .when(x.status === "working", (el) =>
          el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
        .when(x.status === "blocked" || x.status === "done", (el) => el.child(div().size(7).flex_none().rounded(4).bg(t[x.status])));

    // Rows, with a header before each agent section; rowChild maps a row to its child index.
    const children = [];
    this.rowChild = [];
    list.forEach((x, i) => {
      if (x.group && x.group !== list[i - 1]?.group) {
        children.push(div().id(`group-${x.group}`).flex_none().pt(children.length ? 6 : 0).px(4)
          .text_size(11).font_semibold().text_color(t.dim)
          .child(`${x.group}  ${list.filter((y) => y.group === x.group).length}`));
      }
      this.rowChild.push(children.length);
      children.push(row(x, i));
    });

    return v_flex()
      .id("switcher")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full()
      .min_h(0)
      .p(12)
      .gap(8)
      .bg(t.popover)
      .rounded(8)
      .child(
        h_flex()
          .items_center()
          .child(div().flex_1().text_size(14).font_semibold().text_color(t.foreground).child(kind === "agents" ? "Agents" : "Spaces"))
          .child(div().text_size(11).text_color(t.dim).child("1-9  j/k  enter  esc")),
      )
      .child(
        list.length
          ? v_flex().id("switcher-list").flex_1().min_h(0).gap(4).overflow_y_scrollbar().track_scroll(this.scroll).children(children)
          : div().flex_1().text_size(13).text_color(t.dim).child("No agents running"),
      );
  }
}
