# gh-prq widgets

Widgets for [gh-prq](https://github.com/daviddecorso/gh-prq) that show the pull requests where it's your turn: needs review, needs re-review, action needed on your PR, ready to merge. Each PR comes with a CI state, the reason it's your turn, and how long it has been your turn. Click one to open it on GitHub.

There are three, one per platform. Pick the one for your machine:

| | What it is | Needs | Set up |
|---|---|---|---|
| **KDE Plasma** | A panel or desktop widget | Plasma 6, gh-prq | [Below](#kde-plasma) |
| **macOS** | A menu bar app | macOS 14 or later, gh-prq | [macos/](macos/README.md) |
| **iPhone and iPad** | A Home Screen and Lock Screen widget in the Claude app | The Claude app on iOS 26.4 or later, a Linux machine that runs gh-prq, Tailscale | [iphone/](iphone/README.md) |

| KDE Plasma | iPhone |
|---|---|
| ![The Plasma widget showing sample PRs](docs/screenshot.png) | ![The iPhone widget, large size, showing sample PRs](docs/iphone-screenshot.png) |

## How they work

Each one runs `gh prq --json --envelope` and draws its output. For the iPhone, a machine on your tailnet runs it and serves the result to the phone. The classification logic stays in gh-prq, and its local cache is shared with the CLI and TUI. `--envelope` adds the fetch time and stale-cache status to the output ([proposed in daviddecorso/gh-prq#4](https://github.com/daviddecorso/gh-prq/pull/4)). The Plasma and macOS widgets notice a gh-prq without it and fall back to plain `--json`.

Two things apply to all three:

- **gh-prq flags work.** Add `--org acme`, `--exclude 'legacy-*'` and other gh-prq flags to the command. If PRs you only commented on show up as re-reviews when someone replies, add `--hide-comment-only`.
- **Sample data.** To see a widget with made-up PRs instead of your queue, set its command to `cat /path/to/gh-prq-widget/docs/sample.json` (for the iPhone, `PRQ_COMMAND` in the server's env file).

## KDE Plasma

On a panel it's an icon with a count badge. On the desktop, or when opened, it lists the PRs grouped by bucket.

### Install

Needs Plasma 6 and [gh-prq](https://github.com/daviddecorso/gh-prq).

```sh
git clone https://github.com/lucasrossell/gh-prq-widget
cd gh-prq-widget
kpackagetool6 -t Plasma/Applet -i package    # first time
kpackagetool6 -t Plasma/Applet -u package    # after changes
```

Then add **PR Queue** from *Add Widgets…* to a panel or the desktop.

To try it without adding it anywhere: `plasmawindowed io.github.ghprq.widget`.

### Settings

- **Command**: runs like a line typed in a terminal, so pipes, quotes, `~`, and gh-prq flags work. It doesn't load your shell config, so your aliases aren't available, and `PATH` is your Plasma session's, not your terminal's. If `gh` lives in a distrobox or toolbox, prefix it: `distrobox enter fedora -- gh prq --json --envelope`.
- **Refresh every**: default 5 minutes.
- **Show PRs waiting on someone else**: off by default.
- **Open a PR in the browser when clicked**: on by default; turn it off for a purely read-only view.

Right-click → *Refresh Now* forces a refresh. Data younger than gh-prq's `ui.cacheTtlSeconds` (30s by default) comes from its cache.

### Uninstall

```sh
kpackagetool6 -t Plasma/Applet -r io.github.ghprq.widget
```

## License

MIT
