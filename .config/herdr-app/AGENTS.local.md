# Local setup notes

Tracked in yadm: keys.json, settings.json, layouts/personal.json (the shown
layout, cloned from main), mods/{my-tabs,prefix,switcher,nvim-full,nvim-split}, and
~/.config/herdr-nvim/config.toml (`[app] tree = "nvim"`: no Files panel).

## herdr-nvim (not tracked: its installer owns it)

`mods/herdr-nvim` and `mods/herdr-nvim-header` come from
https://github.com/ChmaraX/herdr-nvim and need its binary. On a new device,
with the app open on `personal`, run:

    curl -fsSL https://raw.githubusercontent.com/ChmaraX/herdr-nvim/main/install.sh | sh -s -- --app

It adds cmd-e / cmd-o / cmd-shift-e to keys.json where free; delete those.
The person's keys are alt-based (cmd doesn't reach the app under WSL):

- alt-e: mod.open:nvim-full (nvim zoomed; again closes)
- alt-shift-e: mod.open:nvim-split (nvim as a split; unzooms a zoomed one)
- alt-o: herdr-nvim.pick

nvim-full / nvim-split only zoom; herdr-nvim opens and closes nvim
(`herdr-nvim.files`, which exists with tree = "nvim").
