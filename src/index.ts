/**
 * Elementor for Webship Workspace: a platform plugin, on top of the WordPress plugin.
 *
 * What the package carries is placed by the installer from the manifest: the builder in the sites folders,
 * its functions and argparse under core/scripts/plugins/elementor/, the site's first feature and the test content
 * the step pack names beside them, and its AI items (ai/ in this package) in the folder of their kind: the agents in
 * AI Agents, the skill in AI Skills, the command in AI Commands, the prompts in AI Prompts. The plugin needs
 * the WordPress plugin (the manifest's `needs`): its builder starts from that plugin's, and the site's CLI is
 * that plugin's WP-CLI tool. The dashboard needs nothing drawn for it: the builder is in the Build list
 * because it is a cmd-*-project.sh, the row menus are the core's, the AI items are listed like any other.
 * What register() adds is what the assistant is told.
 *
 * Everything the dashboard is asked for goes through `api`; this package requires nothing from the
 * dashboard's own files, so it can be installed from npm and removed without a trace.
 */

import type { PluginApi } from '@webship.co/workspace-plugin-api';

/** The plugin's name: the folder of its scripts and the name its functions carry. */
export const PLATFORM = 'elementor';

/** The plugin it builds on (a need of the manifest): its builder makes the site, its CLI tool runs WP-CLI. */
export const BASE = 'wordpress';

/** The commands the installer places in every sites folder. */
export const COMMANDS = ['cmd-elementor-project.sh'];

/** The agents the installer places in the AI Agents folder. */
export const AGENTS = ['elementor-site-builder', 'elementor-tester'];

/** The skill the installer places in the AI Skills folder (a folder each, with its SKILL.md). */
export const SKILLS = ['elementor-scenarios'];

/** The slash command the installer places in the AI Commands folder. */
export const AI_COMMANDS = ['elementor-test'];

/** The prompts the installer places in the AI Prompts folder: each a whole launch command for a new session. */
export const PROMPTS = ['elementor-build-and-test', 'elementor-page-from-widgets'];

/** What the assistant is told about Elementor in this workspace. */
export function assistantContext(): string {
  return [
    'Elementor (a plugin, @webship.co/workspace-elementor, on top of the WordPress plugin): a WordPress site with the free Elementor page builder is built with',
    '`bash cmd-elementor-project.sh <name> --install --add-users --sample-content` from a sites folder (dev, test, sandboxes, demos):',
    'the WordPress plugin\'s builder makes the site, then the free Elementor plugin is added and set up as a site owner does once',
    '(its free companion theme Hello Elementor, the first-run screens put away, tracking off, contributors kept out of the builder by its role manager),',
    'in a container like every other project: on DDEV by default, at https://<name>.ddev.site, or with `--runtime docker` or `--runtime kubernetes`',
    'on Docker Compose or a Kubernetes cluster, at the address the build prints; `--add-users` adds the default accounts (administrator, editor, author,',
    'contributor), `--sample-content` the test content the step pack names (the "Widgets" and "Builder Playground" pages, the saved section "Call to action").',
    'The site\'s CLI is WP-CLI with the builder\'s own commands, through the WordPress plugin\'s tool: `bash cmd-tools-wordpress-cli.sh <name> --run "elementor flush-css"`.',
    '`bash cmd-tools-testing.sh <name>` sets up webship-js with the Elementor step pack and the WordPress pack it extends; `--run` runs the suite.',
    `For Elementor work, hand over to the agents ${AGENTS.map((a) => `\`${a}\``).join(' and ')}.`,
    `The plugin also places the skill ${SKILLS.map((a) => `\`${a}\``).join(', ')} (the step pack's phrases, by area) in ai-skills/,`,
    `the command ${AI_COMMANDS.map((a) => `\`/${a} <site>\``).join(', ')} in ai-commands/ and the prompts ${PROMPTS.map((a) => `\`${a}\``).join(' and ')} in ai-prompts/.`,
    'The same commands work on every runtime. Never run php, wp or composer on the host for a project; only the free plugin: never Pro, a licence key, or an account of the vendor.',
  ].join(' ');
}

export function register(api: PluginApi): void {
  api.addAssistantContext(assistantContext);
}
