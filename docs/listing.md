# Listing herdr-world: the text, and where each piece goes

Drafts for the owner. Nothing here has been submitted, published or tagged: no topic was set, no pull request opened, no package published. Each section says what the place asks for, where that was read, and the text to use.

Two things to settle first, both the owner's call:

- **The name.** Another project, IvoryHeart/herdr-world, already goes by this name: a browser and phone view of Herdr hosts, listed twice in awesome-herdr, with its own site and an npm package under its own scope. Whether `herdr-world` is free as an unscoped npm name was not checked from here. The drafts below use the name as it is; a rename changes the plugin id, the package name and every line under "Install".
- **herdr-core on a real machine.** awesome-herdr takes only projects that work with Herdr v2 (herdr-core's `hc`, or the desktop app). herdr-world speaks to `hc`, but that side was checked against herdr-core's published schema, not against a running `hc` (`bridge/recorded/README.md`). Run `herdr-world doctor` and the bridge on a machine with herdr-core before sending the awesome-herdr entry.

## 1. The repository itself

The Herdr plugin marketplace (herdr.dev/plugins) and awesome-herdr's own discovery both start from GitHub's repository description and topics.

Description (GitHub allows 350 characters; this is 151):

> A first-person 3D hangar in the browser over Herdr: every coding agent on every machine, and the one waiting on you in plain sight. Answer it in place.

Topics:

`herdr` `herdr-plugin` `herdr-core` `coding-agents` `claude-code` `codex` `threejs`

`herdr-plugin` is the one the marketplace looks for. `herdr-core` and `herdr` are among the topics awesome-herdr's discovery script reads for Herdr v2 projects.

## 2. The Herdr plugin marketplace (herdr.dev/plugins)

What it asks (Herdr 0.9.5 docs, `plugins.mdx` and `marketplace.mdx`): a public repository with the topic `herdr-plugin` and a `herdr-plugin.toml` with parseable `id`, `name`, `version` and `min_herdr_version` on its default branch. The index is automatic, refreshes every 30 minutes, and shows the repository's description, stars, language and last push, and each manifest's `name` and `version`. There is no form and no review.

So the listing is the manifest already in this repository (`herdr-plugin.toml`) plus the topic above. A real Herdr 0.9.5 linked that manifest, listed its actions, opened its demo pane and ran its action (`node tests/plugin-link.mjs <herdr binary>`; CI runs it on Linux and macOS). `herdr plugin install` itself, which clones from GitHub and runs the build step, was not run: the repository on GitHub does not have the manifest until this branch is merged.

Install line to share once it is merged:

```sh
herdr plugin install ChrisPachulski/herdr-world
```

What a person sees in Herdr after that: two actions, "Open the hangar" and "Open the hangar on a made-up demo fleet". Each starts the bridge in a Herdr tab of its own if it is not running and opens the page in the browser.

## 3. awesome-herdr

What it asks (its `CONTRIBUTING.md` and `AGENTS.md`, read 2026-12-22): Herdr v2 only; a row added to the right subcategory file under `catalog/` (never the README, which is generated); one or two plain sentences that lead with a verb and say what a Herdr user can do, with no hype; tables ordered by stars; then `python3 scripts/sync-counts.py` and `npx markdownlint-cli2 "**/*.md"`.

Where it goes: `catalog/06-apps-and-installation.md`, subcategory **Desktop pets and game-world agent viewers** (4 projects on 2026-12-22: 2D and 3D worlds that show live agents). Its table has six columns.

The row:

```markdown
| [**ChrisPachulski/herdr-world**](https://github.com/ChrisPachulski/herdr-world) | 0 | Draws every agent across a fleet of Herdr machines as sessions aboard ships in a first-person 3D hangar in the browser, raising a waiting agent's question over its ship. Reads Claude Code screens as a conversation and answers permission prompts with buttons, never on a single key. | First-person 3D hangar, 32 ships | Walk, fly, answer in place | Node 22+, three.js, no deps; npx / herdr plugin |
```

The star count is whatever GitHub shows on the day; their `scripts/refresh-stars.py` rewrites it anyway.

If the maintainers would rather have it with the tools for watching and answering agents from a browser, the group is **Web workbenches and agent boards** in the same file (5 projects on 2026-12-22, IvoryHeart/herdr-world among them). Its columns are Core Views, Hosts and Stack, so the same two sentences end:

```markdown
| 3D hangar, session window | Local + Herdr remotes | Node 22+, three.js, no deps |
```

Pull request title, in the form their `AGENTS.md` asks for:

> docs(awesome-list): add ChrisPachulski/herdr-world

## 4. npm

The package is ready and unpublished: `package.json` names one command, `herdr-world`, with no dependencies and no build step. Packed it is 55 MB (730 files; the ship models are most of it). Installed from its tarball into an empty folder here, the command started the demo and sent one made-up answer through to the stand-in's input log (`node tests/first-answer.mjs <installed command>`).

Once published, the one line is:

```sh
npx herdr-world demo
```

Until then the same works straight from GitHub, at the cost of fetching the whole repository:

```sh
npx github:ChrisPachulski/herdr-world demo
```

That second line was not run from here: it needs this branch on GitHub.

Short description for the npm page, if one is wanted beyond the README:

> herdr-world is a first-person 3D hangar in the browser over Herdr, the terminal runtime for coding agents. Each machine is a bay, each workspace a ship, each agent a session aboard. A session waiting on you raises its question over its ship, and you answer it there. `npx herdr-world demo` shows a made-up fleet without Herdr.

## 5. The desktop app's gallery (layouts and mods): not for the hangar

herdr-world is not offered as a layout or a mod. A mod draws native panels from JavaScript and may not use HTML, a web view or WebGL (herdr-app `defaults/AGENTS.md`, "What you can and can't do"), and the hangar is a WebGL page. What a mod could do is add a palette entry that opens the page in the browser. One was not written: the desktop app could not be fetched to check it with `herdr-app check` (its builds are on `releases.herdr.dev`, which the machine this was written on could not reach).

## 6. A first post

For wherever the owner announces it (the Herdr Discord's showcase, a Show HN): three sentences and the one line.

> herdr-world is a 3D hangar in your browser over Herdr. Every machine is a bay, every workspace a ship, every agent a session aboard, and the one waiting on you has its question hanging over its ship; you answer it there, with buttons, and never on a single key. It is plain JavaScript with no dependencies and no build step, served on localhost only.
>
> Try it without Herdr: `npx herdr-world demo`

The pictures and films to go with it are the README's, taken from the demo fleet (`node docs/media/record.mjs`), so every one of them says on its face that the fleet is made up.
