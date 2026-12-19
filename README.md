# @webship.co/workspace-elementor

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship.co/workspace-elementor) · [GitHub](https://github.com/webship/workspace-elementor) · [Issues](https://github.com/webship/workspace-elementor/issues) · [Releases](https://github.com/webship/workspace-elementor/releases) · [Docs](https://webship.co/docs/webship-workspace/1.0.x/plugins/elementor) · [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x)
<!-- links:end -->

Elementor for the [Webship Workspace](https://github.com/webship/workspace) dashboard, on top of its
WordPress plugin ([`@webship.co/workspace-wordpress`](https://github.com/webship/workspace-wordpress)):
a builder that makes a real site in a container — WordPress with the free Elementor page builder and
its free companion theme, set up the way a site owner does once, with the test content the step pack
names — the default accounts, the [Elementor step pack](https://github.com/webship/elementor-steps) wired into the
workspace's testing setup next to the WordPress one it extends, and its AI items — two agents, a
skill, a command and two prompts — each listed in the workspace folder of its kind.

The workspace is container-based (DDEV by default): a site is a WordPress project like any other, so
the row menus the core draws (start, stop, launch, backup, clone, remove, tests) work on it
unchanged.
A site is also built on Docker Compose or on a Kubernetes cluster: see [Runtimes](#runtimes).

It is made from the reference platform plugin, `@webship.co/workspace-wordpress`, and builds on it:
the WordPress site is made by that plugin's builder, and the site's command line is that plugin's WP-CLI
tool (`cmd-tools-wordpress-cli.sh`, with the page builder's own `elementor` commands).

Only the free plugin: no Pro, no licence key, no account at the vendor, no cloud templates.

## Install

```bash
cd ~/workspace
bash core/scripts/plugins.sh --require @webship.co/workspace-elementor --with-needs   # npm install into the dashboard, with the WordPress plugin
bash core/scripts/plugins.sh --activate elementor --with-needs                         # plugins.elementor in settings.yml, and what it needs
bash core/scripts/plugins.sh --install elementor                                       # the builder, functions, args, AI items
bash core/scripts/plugins.sh --configure elementor                                     # nothing to configure: it has no settings file
```

Or the same steps with the core's command line, from the workspace: `webship-workspace plugin require elementor --with-needs`, then `plugin activate`, `plugin install` (and `plugin configure`) with the same name.

The same four steps are buttons on the dashboard's **Settings → Plugins** page. `--install` is
idempotent. `--uninstall` removes what it placed; an AI item you edited stays. The WordPress plugin
cannot be deactivated or uninstalled while this one is in use: take this one off first.

Everything the plugin carries lands in the folder it belongs to, when that folder is an active
workspace folder:

| What | Lands in |
| --- | --- |
| `cmd-elementor-project.sh` | every active sites folder: `dev/`, `test/`, `sandboxes/`, `demos/` |
| The site's first feature and the test content (with its importer) | `core/scripts/plugins/elementor/`, beside its functions |
| The agents `elementor-site-builder`, `elementor-tester` | `ai-agents/` |
| The skill `elementor-scenarios` | `ai-skills/` |
| The command `/elementor-test` | `ai-commands/` |
| The prompts `elementor-build-and-test`, `elementor-page-from-widgets` | `ai-prompts/` |

There they are listed like any other item of the folder, and installed into Claude Code from there.

## What it needs

A workspace starts empty, so the manifest says what else this plugin needs (`needs`):

- one sites folder, for the builder: `dev`, `test`, `sandboxes`, `demos` (`dev` is the one added when none is there). The folder also carries `cmd-tools-testing.sh` and the Users tools this plugin's hooks answer to.
- `wordpress`, the WordPress plugin: the WordPress site is made by its builder (`wordpress_build`), its testing hook runs first on a site (the WordPress step pack, its users registry), and the site's WP-CLI goes through its tool. `--with-needs` requires it from npm (`@webship.co/workspace-wordpress`), or from the folder beside this package when it was required from a path.
- `ai-agents`, `ai-skills`, `ai-commands` and `ai-prompts`: the AI folders its agents, its skill, its command and its prompts are placed in.

`--require` says so, `--activate` and `--install` stop until the workspace has them, and `--with-needs` adds what is missing first:

```bash
bash core/scripts/plugins.sh --activate elementor --with-needs   # dev, wordpress and the four AI folders are required, activated and installed first
bash core/scripts/plugins.sh --install elementor
```

Everything the builder runs for a site runs in the site's own container, through the container tool the workspace already needs: WP-CLI is in the web container. The plugin asks for no command of its own on the machine.

## What the package holds

| Path | What it is |
| --- | --- |
| `commands/cmd-elementor-project.sh` | The builder, in the Build list as **Elementor (page builder on WordPress)**, installed into every sites folder |
| `scripts/functions/fun-elementor.sh` | The bash functions behind it, sourced by bootstrap once installed; the names the core's tools look for (`set_elementor_users`, `add_elementor_users`, `cancel_elementor_users`, `testing_configure_elementor`) |
| `scripts/args/arg-elementor.sh` | Its argparse; the Build form draws the builder's flags from it |
| `testing/site.feature` | The first feature a site gets when testing is set up (as `tests/features/elementor-site.feature`) |
| `site/elementor-import.php`, `site/elementor-content-*.json` | The test content of `--sample-content` (the step pack's own) and the importer that writes it with the page builder's own document API |
| `ai/agents/elementor-site-builder.md` | The agent that builds and maintains sites with these commands |
| `ai/agents/elementor-tester.md` | The agent that writes and runs scenarios with the site's step pack |
| `ai/skills/elementor-scenarios/` | The skill: the step pack's phrases by area, the traps found on a real site, three example features |
| `ai/commands/elementor-test.md` | The slash command `/elementor-test <site>`: set up, match every step, run, report |
| `ai/prompts/elementor-build-and-test.md`, `elementor-page-from-widgets.md` | Two prompts: whole launch commands for a new session |
| `src/index.ts` | `register(api)`: what the assistant is told about Elementor here |
| `features/elementor.feature` | Scenarios for the dashboard's own browser suite |
| `features/elementor-runtimes.feature` | The row, the test users and the pages of a site built on Docker Compose and on Kubernetes |

The `workspacePlugin` block in `package.json` is the manifest the installer reads.

## The builder

Run it from a sites folder. `--help` is safe.

```bash
cd ~/workspace/dev
bash cmd-elementor-project.sh mysite --install --add-users --sample-content
```

| Flag | What it does |
| --- | --- |
| `--install` | Install WordPress with the workspace account as the administrator, then add the free Elementor plugin from the plugin directory and set it up as a site owner does once: its free companion theme (Hello Elementor), the first-run screens and notices put away, usage tracking off, and the role manager keeping contributors out of the builder. Without it, WordPress is downloaded and Elementor put in its plugins, to activate once the site is installed |
| `--add-users` | With `--install`: add the default accounts |
| `--sample-content` | With `--install` and `--add-users`: import the test content the step pack names — the "Widgets" page (tabs, an accordion, a counter, a progress bar, an alert, an icon list, a button), the "Builder Playground" page, the saved section "Call to action", the author's post "Author notes" and the contributor's draft "Contributor draft". A second run puts it back as it was |
| `--theme <slug>` | The theme to activate from the theme directory (`hello-elementor` by default; `none` keeps WordPress's default theme) |
| `--version <x>` | The Elementor release (`latest` by default) |
| `--wordpress-version <x>` | The WordPress release (`latest` by default) |
| `--locale <x>` | The language WordPress is downloaded in |
| `--php-version <x>` | The PHP of the project container |
| `--runtime <name>` | The container runtime to build on: `ddev` (the default), `docker`, `kubernetes` or `podman`. See [Runtimes](#runtimes) |
| `--launch` | Open the site when it is ready |

On DDEV the site answers at `https://mysite.ddev.site`, its administration at `/wp-admin`. The WordPress
plugin's builder runs `ddev config --project-type=wordpress` with the Node.js of the workspace (24) and
installs the site; the container tool writes the database settings, the builder writes none. A project
of the same name is deleted first.

Nothing paid and no account anywhere: the free plugin from the plugin directory and its free theme. The
site is never connected to an account of the vendor, and the paid widgets the free plugin advertises
with a lock are left alone.

### Runtimes

```bash
bash cmd-elementor-project.sh mysite --install --add-users --sample-content                        # DDEV, the default
bash cmd-elementor-project.sh mysite --install --add-users --sample-content --runtime docker       # Docker Compose
bash cmd-elementor-project.sh mysite --install --add-users --sample-content --runtime kubernetes   # a Kubernetes cluster
```

Without `--runtime` a build takes `container.runtime` of the workspace's `settings.yml`, then DDEV.
It needs a Webship Workspace with the container runtimes
([webship/workspace#694](https://github.com/webship/workspace/issues/694)) and the WordPress plugin
1.0.12 or later, whose builder makes the site there; on an older one the builder says so and stops.

| | DDEV | Docker Compose | Kubernetes | Podman |
| --- | --- | --- | --- | --- |
| Build and install, with the default accounts and the test content | Yes | In the plugin's CI (the reusable browser suite) | The same code as Docker Compose, not yet run | The same code as Docker Compose, not yet run |
| The page made with the builder, the login page | Yes | In the plugin's CI | Not yet run | Not yet run |
| The row in the dashboard, with the site's test users in its Tests menu | Yes (the claim `.ddev/config.elementor.yaml`) | In the plugin's CI | Not yet run | Not yet run |
| The testing setup and the suite, with the pack's features | Yes | Not yet run | Not yet run | Not yet run |

"Yes" means it was run on a real site of that runtime; the plugin builds on the WordPress plugin's runtime support, which is proven there.

| Runtime | The site's address | What the project carries |
| --- | --- | --- |
| DDEV | `https://mysite.ddev.site` | `.ddev/config.yaml`, the project type `wordpress` |
| Docker Compose | `http://127.0.0.1:<port>`, printed by the build | `compose.yaml` (the type `wordpress`, and `platform: elementor`), `.webship/runtime/Dockerfile` |
| Kubernetes | `http://<node address>:<port>`, printed by the build | The same, and `k8s/` (the namespace `ws-mysite`) |

What differs on Docker Compose and Kubernetes:

- **The site** is the WordPress plugin's to make there: `wp-config.php` with the database of the
  project's own stack, WordPress's `.htaccess` for Apache, and an address that follows the request.
  This plugin writes no database settings on any runtime.
- **The claim:** the project type is `wordpress` there too, and the builder writes
  `platform: elementor` in the `x-webship:` block of `compose.yaml`. The dashboard then knows a
  site of the page builder: the row's Tests menu adds and cancels the site's accounts, not the WordPress plugin's list.
  The WordPress plugin's tool (`cmd-tools-wordpress-cli.sh`) still works on it.
- **The suite** runs in the Workspace's tests container, against the site's address.
- **Not there yet:** HTTPS and a host name are DDEV's. Podman runs the same code as Docker Compose
  and was not run yet.

The same commands work on every runtime: `cmd-tools-wordpress-cli.sh`, `cmd-tools-add-users.sh`,
`cmd-tools-testing.sh`. The pattern is the reference plugin's:
[On Docker Compose and Kubernetes](https://github.com/webship/workspace-wordpress/blob/1.0.x/docs/cms-plugin-pattern.md#on-docker-compose-and-kubernetes).

### The site's command line

The site's CLI is WP-CLI, with the page builder's own `elementor` commands, through the WordPress plugin's tool.

```bash
bash cmd-tools-wordpress-cli.sh mysite                                                    # WordPress, plugins, themes, accounts
bash cmd-tools-wordpress-cli.sh mysite --run "elementor flush-css"                        # regenerate the builder's CSS
bash cmd-tools-wordpress-cli.sh mysite --run "post list --post_type=elementor_library --fields=ID,post_title"
bash cmd-tools-wordpress-cli.sh mysite --update                                           # WordPress, its plugins, themes
```

### The default accounts

| Account | Address | Role | Handle in the tests |
| --- | --- | --- | --- |
| `administrator` | `administrator@example.com` | the site's administrator | `admin` |
| `editor` | `editor@example.com` | edits every page with the builder | `editor` |
| `author` | `author@example.com` | edits their own posts with the builder | `author` |
| `contributor` | `contributor@example.com` | kept out of the builder by its role manager | `contributor` |

One account per role of the site, each named after its role, with the password of the workspace's
other default lists. They are for local sites and for tests; the site's first account is the
workspace account and is never written into a test. `bash cmd-tools-add-users.sh mysite elementor`
adds the same list (`bash cmd-tools-cancel-users.sh mysite elementor` deletes it, and gives what they
wrote to the site's first administrator, so the test content stays); adding them again gives them back
their role. A site is a project of the DDEV type `wordpress`; the builder leaves the plugin's claim on it
(`.ddev/config.elementor.yaml` on DDEV, `platform: elementor` in `compose.yaml` on Docker Compose and
Kubernetes), so the row's Tests menu on the dashboard adds and cancels this plugin's accounts, not the
WordPress plugin's list.

### Test a site

```bash
bash cmd-tools-testing.sh mysite                 # webship-js, both step packs, the users registry, the first features
bash cmd-tools-testing.sh mysite --run           # run the suite in the container
bash cmd-tools-testing.sh mysite --run --path tests/features/elementor-site.feature
bash cmd-tools-testing.sh mysite --list-steps    # the step packs the project has, in one profile
```

`cmd-tools-testing.sh` is the workspace's own. For a site, this plugin's hook first runs the WordPress
plugin's (the WordPress step pack, its users registry and `tests/features/site.feature`), whichever
order the core calls the hooks in, then adds `@webship-js/elementor-steps` to `package.json`, lists
its step definitions in `cucumber.js` right after the WordPress pack's, in the same profile (the site's
pack is an extension of the WordPress one and loads it itself), adds the tags that keep the pack's
assertions that must fail out of a normal run, the console noise that is not the site's fault
(`javascript.ignore`: the cloud templates' "Not connected", a route only an administrator may read), the
handles `editor`, `author` and `contributor` in the users registry (overridable with
`WP_<HANDLE>_USER` and `WP_<HANDLE>_PASSWORD`), places `tests/features/elementor-site.feature` when the
project has none, and makes sure the default accounts are on the site. Run it again and it adds what is missing and keeps what you changed.

## The AI items

`ai/` in the package holds one folder per kind, the manifest's `ai` block names each item, and
`--install` places it in the workspace folder of that kind.

| Kind | Item | Use it to |
| --- | --- | --- |
| Agent | `elementor-site-builder` | Build, update, maintain or remove a site with the builder and the WP-CLI tool, in containers only, with the free plugin only |
| Agent | `elementor-tester` | Set the testing stack up, look at the site in the Playwright MCP browser first, write scenarios from the packs' steps and run them; it never creates an account in a suite and never writes a platform name into a step phrase |
| Skill | `elementor-scenarios` | Write a scenario from phrases that exist: the packs' steps by area, the handles of the users registry, the traps found on a real site, and three features that pass on a fresh site with the test content |
| Command | `/elementor-test <site> [feature or @tag]` | Run the suite of a site from inside a session: set up when missing, match every step, run, report what failed and why |
| Prompt | `elementor-build-and-test` | Start a session that builds a site, says what it is, sets the testing stack up and runs the first feature |
| Prompt | `elementor-page-from-widgets` | Start a session that writes and runs the scenario of a page built from widgets, from a new page to what a visitor sees |

After `--install` each is in its folder on the dashboard. **Install** there puts an agent, a skill
or a command into Claude Code (`~/.claude/agents`, `~/.claude/skills`, `~/.claude/commands`), or
from the command line:

```bash
cd ~/workspace/ai-agents   && bash cmd-tools-ai-items.sh elementor-tester --install
cd ~/workspace/ai-skills   && bash cmd-tools-ai-items.sh elementor-scenarios --install
cd ~/workspace/ai-commands && bash cmd-tools-ai-items.sh elementor-test --install
```

A prompt is not installed: it is the whole `claude …` launch command of a new session, and the
dashboard's **New screen** form lists it as a template. By hand, fill the placeholders in and run
the command of the file from the folder it names.

The items are written for any AI CLI, with Claude Code as the default shape: the frontmatter and
the file layout are Claude Code's, the body of each item is plain Markdown that names no tool or
feature of one CLI, a command says in words what its arguments are, and the text between the
triple quotes of a prompt can be given to another AI CLI as it is.

Every step phrase the items show is checked against the definitions of the site's step pack, of the
WordPress pack it brings and of webship-js (`tests/fixtures/step-definitions.txt`), and every command
and flag against the plugin's own, the WordPress plugin's and the workspace's.

## Develop it

```bash
npm install     # builds dist/ (TypeScript)
npm run lint
npm test        # the manifest, the builder, the AI items, the functions against a scaffolded project
```

CI runs the same on Node.js 24 and 26, parses every shell script, and runs the plugin's
`features/elementor.feature` against a dashboard with this plugin (and the WordPress plugin it
needs) installed (`webship/workspace/.github/workflows/plugin-browser-suite.yml`).

When the step pack's release line changes, refresh the fixture from a project whose testing stack is
set up: `node <this plugin>/tests/fixtures/refresh-step-definitions.js > <this plugin>/tests/fixtures/step-definitions.txt`.

## Languages

The strings this plugin draws are in `i18n/en.json`, written from the sources by the core's extractor, and translated in `i18n/ar.json`, which the manifest's `translations` ships. On a dashboard drawn in Arabic the plugin's menus, pages and settings labels are in Arabic; an older dashboard shows the English text.

After changing a text a person reads, run `WORKSPACE_APP=<core>/core/workspace-app npm run i18n` and add its translation to each catalog: `npm test` fails on a string that is not in the catalogs.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## Users and roles

The accounts the plugin makes on a site, the ones a scenario signs in as, each with a real role of WordPress (the build makes them with WP-CLI); the page builder's role manager decides who may use it.

| User | Role | What they can do with the page builder |
| --- | --- | --- |
| `administrator` | administrator | Everything: every page, the site settings, the role manager, saved templates |
| `editor` | editor | Build and publish every page and post |
| `author` | author | Build and publish their own posts |
| `contributor` | contributor | Nothing: the role manager keeps contributors out of the builder |
