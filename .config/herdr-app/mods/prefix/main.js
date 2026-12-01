// tmux-style prefix. ctrl-space opens this as a tiny popup; the next key
// picks the action, then it closes. 1-9: go to tab N. c: new tab. d: close tab.
// a: agents picker. s: spaces picker. $: rename space. ,: rename tab.
// Escape or any other key: just close.

import { View, div } from "gpui-kit";
import { run, props, closeOverlay, openOverlay, theme } from "herdr";

function openSwitcher(list) {
  openOverlay({ mod: "switcher", kind: "dialog", width: 460, height: 420, props: { list } });
}

export default class Prefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  key(e) {
    const k = e.key;
    const m = e.modifiers ?? {};
    // Ignore bare modifier presses (e.g. still holding ctrl from the prefix).
    if (["control", "ctrl", "shift", "alt", "meta", "platform", "cmd", "super", "function"].includes(k)) return;
    closeOverlay(props().overlay);
    if (m.control || m.alt || m.platform) return;
    // "$" may come as key "4" with shift, or as "$" itself.
    const ch = e.key_char ?? (m.shift && k === "4" ? "$" : k);
    if (ch === "$") run("space.rename", {});
    else if (ch === ",") run("tab.rename", {});
    else if (/^[1-9]$/.test(k) && !m.shift) run("tab.select", { index: Number(k) });
    else if (k === "c" && !m.shift) run("tab.new", {});
    else if (k === "d" && !m.shift) run("tab.close", {});
    else if (k === "a" && !m.shift) openSwitcher("agents");
    else if (k === "s" && !m.shift) openSwitcher("spaces");
  }

  render() {
    const t = theme();
    return div()
      .id("prefix")
      .track_focus(this.handle)
      .on_key_down((e, cx) => { cx.stop_propagation(); this.key(e); })
      .size_full()
      .flex()
      .items_center()
      .justify_center()
      .text_size(12)
      .text_color(t.dim)
      .child("prefix…");
  }
}
