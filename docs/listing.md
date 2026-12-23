# Listing texts

Drafts for the places people find Herdr tools. Nothing here has been submitted. `<owner>` is the GitHub account the repository is under.

## Herdr plugin marketplace

[herdr.dev/plugins](https://herdr.dev/plugins/) takes no submission. It lists every public repository that has the GitHub topic `herdr-plugin` and a `herdr-plugin.toml` it can read on its default branch, and looks again every 30 minutes. The card shows GitHub's own description, stars and language, and the plugin's name and version from the manifest.

1. Have `herdr-plugin.toml` on the default branch.
2. Set the repository description:

   > Every coding agent on every machine in one 3D hangar in the browser, with the one waiting on you in plain sight.

3. Add the topics `herdr-plugin`, `herdr`, `herdr-core`, `hc`, `coding-agents`, `threejs`.

## awesome-herdr

[yigitkonur/awesome-herdr](https://github.com/yigitkonur/awesome-herdr) takes a pull request that adds one row to a file in `catalog/` (its README is generated). It accepts only projects that work with herdr-core or the desktop app, which herdr-world does through `hc`.

File `catalog/06-apps-and-installation.md`, subcategory "Web workbenches and agent boards", in star order. The columns are project, stars, what it does, core views, hosts and stack:

```markdown
| [**<owner>/herdr-world**](https://github.com/<owner>/herdr-world) | 0 | Shows every agent on local and SSH Herdr machines as ships in a 3D hangar and answers the ones waiting from the browser. Works with `hc` and Herdr TUI, and has a made-up demo fleet that needs no Herdr. | 3D hangar, session window, search | Local + SSH (Mac/Linux) | JavaScript / Node.js 22+ |
```

That list already has another project called herdr-world, in the same subcategory, so the row reads apart only by its owner.

Its pull request checklist also asks for `python3 scripts/sync-counts.py` and `npx markdownlint-cli2 "**/*.md"` to pass, run in that repository.

## npm

`package.json` has `"private": true`, so `npm publish` refuses. Before publishing: choose a name that is free on npm, remove that line, and add `repository`.

The release workflow (`.github/workflows/release.yml`) publishes a tag's tarball to npm only when the repository variable `NPM_PUBLISH` is `yes` and there is a secret `NPM_TOKEN` (Settings, Secrets and variables, Actions). Until the owner sets both, a release is the GitHub release and its tarball and nothing more.
