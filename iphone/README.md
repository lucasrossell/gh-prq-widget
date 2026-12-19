# PR Queue for iPhone

A Home Screen and Lock Screen widget for the Claude app on iPhone and iPad. It shows the same queue as the Plasma widget: the PRs where it's your turn, grouped by bucket, with a CI icon, the reason, and how long it has been your turn. Tapping a PR opens it on GitHub.

![PR Queue iPhone widget, large size, showing sample PRs](../docs/iphone-screenshot.png)

The large size: a strip of the queue by bucket, then the PRs, oldest first in each bucket. Medium shows 2 PRs a page and small 1, with arrows to page through the rest. On the Lock Screen it shows the count.

The phone can't run `gh`, so a machine on your [tailnet](https://tailscale.com) runs gh-prq every 5 minutes and serves the output to your tailnet only. The widget fetches it every 15 minutes or so (iOS decides exactly when), and has a refresh button.

Needs: an always-on Linux machine with systemd, [gh-prq](https://github.com/daviddecorso/gh-prq) and Tailscale; Tailscale on the iPhone; the Claude app on iOS 26.4 or later.

Setup has 3 parts:

1. [Server](#server): install the export script and its timer on the Linux machine.
2. Tailscale Serve: share the output folder with your tailnet (end of [Server](#server)).
3. [Widget](#widget): put your machine's name into the widget, and have Claude make it on your phone.

## Server

On the machine that runs gh-prq:

```sh
cd gh-prq-widget/iphone/server
install -Dm755 prq-widget-export ~/.local/bin/prq-widget-export
install -Dm644 env.example ~/.config/prq-widget/env      # then edit it
install -Dm644 -t ~/.config/systemd/user prq-widget-export.service prq-widget-export.timer
systemctl --user daemon-reload
systemctl --user enable --now prq-widget-export.timer
loginctl enable-linger "$USER"   # keep the timer running when you're logged out
```

`~/.config/prq-widget/env` is a shell file with 3 settings, all optional:

- `PATH`: where `gh`, gh-prq and node live. gh-prq runs on node, and systemd user services get a minimal `PATH`, so add what your login shell adds. If node comes from nvm, fnm or another version manager, load it here: `env.example` has examples. Without node every run fails, and the widget just keeps showing old data.
- `PRQ_COMMAND`: the gh-prq command, run like a line typed in a terminal. The default is `gh prq --json --envelope --hide-comment-only`. Keep `--json --envelope`, since the widget reads that shape. `--hide-comment-only` skips PRs you only commented on, which otherwise show up as re-reviews when someone replies.
- `PRQ_OUT_DIR`: where `queue.json` goes. The default is `~/.local/share/prq-widget/www`.

Then serve that folder on your tailnet:

```sh
sudo tailscale set --operator="$USER"   # once, so serve works without sudo
tailscale serve --bg --set-path /prq ~/.local/share/prq-widget/www
```

The first time, Tailscale asks you to turn on Serve and HTTPS certificates for your tailnet. Leave Funnel off: it would put your PR queue on the public internet. HTTPS certificates go into public Certificate Transparency logs, so your machine and tailnet names become public, but the machine stays unreachable from outside your tailnet.

Check it from another device on the tailnet: `curl https://<machine>.<tailnet>.ts.net/prq/queue.json`. If a run fails, `journalctl --user -u prq-widget-export` says why. The old `queue.json` stays in place, and after 30 minutes the widget marks it as old.

To see the widget with made-up data instead of your queue, set `PRQ_COMMAND="cat /path/to/gh-prq-widget/docs/sample.json"`. Its dates are old, so the widget treats it as stale and shows "as of" with the time it was fetched.

## Widget

1. In `widget.js` (`URL`) and `widget.json` (`hosts`), replace `your-machine.your-tailnet.ts.net` with your machine's MagicDNS name (`tailscale status --json | jq -r .Self.DNSName`, without the final dot).
2. In the Claude app, ask Claude to make an iPhone widget from these two files.
3. Add Claude's "Widgets" to your Home Screen or Lock Screen and pick PR Queue.

Keep Tailscale connected on the phone. While it can't reach the server, the widget keeps showing the last queue it got.

## Stop it

```sh
systemctl --user disable --now prq-widget-export.timer
tailscale serve --https=443 --set-path /prq off   # removes /prq only, keeps anything else you serve
```
