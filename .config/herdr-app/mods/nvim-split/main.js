// alt-shift-e: the tab's herdr-nvim as a split beside the tab's panes.
// Opened as a 1px overlay (mod.open), it acts on the focused tab and closes.
// herdr-nvim itself opens and closes nvim (`herdr-nvim.files`, with
// tree = "nvim" under [app] in ~/.config/herdr-nvim/config.toml); this mod
// only adds the zoom.
//   closed            -> open it
//   open, zoomed      -> unzoom it
//   open, not zoomed  -> close it
import { View, div } from "gpui-kit";
import { checking, closeOverlay, focused, panes, props, run, terminals } from "herdr";

const FULL = false;

// The pane showing this tab's herdr-nvim, or null.
function nvimPane(tab) {
  const mine = new Set(terminals()
    .filter((t) => t.state === "live" && t.labels?.["herdr-nvim.sidebar"] === tab)
    .map((t) => t.address));
  return panes().find((p) => p.tab === tab && mine.has(p.terminal)) ?? null;
}

async function act(tab, cx) {
  if (!tab) return;
  const open = nvimPane(tab);
  if (open && open.zoomed !== FULL) return run("pane.zoom", { pane: open.pane });
  run("herdr-nvim.files"); // opens nvim when closed, closes it when open
  if (open || !FULL) return;
  // Wait for herdr-nvim's new pane, then zoom it.
  for (let i = 0; i < 50; i++) {
    await cx.sleep(100);
    const p = nvimPane(tab);
    if (p) {
      if (!p.zoomed) run("pane.zoom", { pane: p.pane });
      run("pane.focus", { pane: p.pane });
      return;
    }
  }
}

export default class NvimToggle extends View {
  init(_props, cx) {
    const { overlay } = props() ?? {};
    if (checking() || !overlay) return;
    const tab = focused()?.tab;
    // The overlay closes last: closing it ends this task.
    cx.spawn(async (cx) => {
      try { await act(tab, cx); } finally { closeOverlay(overlay); }
    });
  }

  render() { return div(); }
}
