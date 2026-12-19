import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

// Compiled, these tests run from dist/tests, so the package root is one folder further up.
const PKG = fs.existsSync(path.join(__dirname, '..', 'package.json')) ? path.join(__dirname, '..') : path.join(__dirname, '..', '..');
const FUNCTIONS = path.join(PKG, 'scripts', 'functions', 'fun-elementor.sh');

// The cucumber.js webship-js scaffolds, as far as the testing hook reads it.
const SCAFFOLD = `module.exports = {
  default: {
    requireModule: ['ts-node/register'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions.
      'tests/step-definitions/**/*.js',                                  // Your custom step definitions.
    ],
    paths: ['tests/features/**/*.feature'],
    worldParameters: {
      launchUrl: process.env.LAUNCH_URL || 'http://localhost:8080',
    },
  },
};
`;

// What the WordPress plugin's testing hook (@webship.co/workspace-wordpress 1.0.11) writes into that
// scaffold: its pack after webship-js's, and its users registry at the start of worldParameters.
const WORDPRESS_PART = `function testing_configure_wordpress() {
  echo "wordpress hook" >> "\${DDEV_LOG:-/dev/null}" ;
  python3 - "$1" <<'PY'
import re, sys, json
p = sys.argv[1]
pkg = json.load(open(p + '/package.json'))
pkg.setdefault('devDependencies', {})['@webship-js/wordpress-steps'] = '^2.2.0'
open(p + '/package.json', 'w').write(json.dumps(pkg, indent=2) + '\\n')
s = open(p + '/cucumber.js').read()
if 'wordpress-steps' not in s:
    s = s.replace("'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions.",
        "'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions.\\n      'node_modules/@webship-js/wordpress-steps/tests/step-definitions/**/*.js',")
    s = s.replace("    worldParameters: {\\n", "    worldParameters: {\\n      users: {\\n        admin: { username: process.env.WP_ADMIN_USER || 'administrator', password: process.env.WP_ADMIN_PASSWORD || 'dD.123123ddd' },\\n        editor: { username: process.env.WP_EDITOR_USER || 'editor', password: process.env.WP_EDITOR_PASSWORD || 'dD.123123ddd' },\\n      },\\n")
    open(p + '/cucumber.js', 'w').write(s)
PY
}`;

/** A project folder with the testing stack scaffolded, and the tooling folder the installer would have filled. */
function project(type: string, builder = true) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'elementor-plugin-'));
  const dir = path.join(root, 'dev', 'site1');
  fs.mkdirSync(path.join(dir, '.ddev'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ddev', 'config.yaml'), `name: site1\ntype: ${type}\ndocroot: ""\n`);
  fs.writeFileSync(path.join(dir, 'cucumber.js'), SCAFFOLD);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'site1', devDependencies: { 'webship-js': '^2.0.16' } }, null, 2));
  if (builder) {
    fs.mkdirSync(path.join(dir, 'wp-content', 'plugins', 'elementor'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'wp-content', 'plugins', 'elementor', 'elementor.php'), '<?php\n');
  }
  const scripts = path.join(root, 'core', 'scripts');
  fs.mkdirSync(path.join(scripts, 'plugins', 'elementor'), { recursive: true });
  fs.copyFileSync(path.join(PKG, 'testing', 'site.feature'), path.join(scripts, 'plugins', 'elementor', 'site.feature'));
  for (const f of fs.readdirSync(path.join(PKG, 'site'))) fs.copyFileSync(path.join(PKG, 'site', f), path.join(scripts, 'plugins', 'elementor', f));
  return { root, dir, scripts };
}

/** Run bash with the plugin's functions sourced and `ddev` replaced by a recorder. */
function bash(script: string, env: Record<string, string> = {}) {
  const r = spawnSync('bash', ['-c', `ddev() { echo "ddev $*" >> "\${DDEV_LOG:-/dev/null}" ; [ "$1 $2" = "wp eval" ] && echo "wp eval got $(( $# - 2 )) argument(s)" >> "\${DDEV_LOG:-/dev/null}" ; case "$*" in "wp user list"*) echo admin1 ;; "wp user get customer --field=ID") echo 7 ;; "wp option get stylesheet") echo twentytwentyfive ;; "wp post create"*) echo 42 ;; esac ; return 0 ; }\nsource ${FUNCTIONS}\n${script}`],
    { encoding: 'utf8', env: { ...process.env, ...env } });
  return r;
}

test('the default accounts are one per role of the site, with example addresses', () => {
  const r = bash('set_elementor_users ; for u in "${users[@]}" ; do n="user_${u}_name" ; m="user_${u}_mail" ; p="user_${u}_password" ; l="user_${u}_role" ; echo "${!n}|${!m}|${!p}|${!l}" ; done');
  assert.strictEqual(r.status, 0, r.stderr);
  const rows = r.stdout.trim().split('\n').map((l) => l.split('|'));
  assert.deepStrictEqual(rows.map((x) => x[0]), ['administrator', 'editor', 'author', 'contributor']);
  assert.deepStrictEqual(rows.map((x) => x[3]), ['administrator', 'editor', 'author', 'contributor'], 'each named after its role');
  for (const [name, mail, password] of rows) {
    assert.strictEqual(mail, `${name}@example.com`);
    assert.ok(password.length >= 8);
  }
});

test('a site of the page builder is a WordPress project with the builder in its plugins; a plain WordPress site is not', () => {
  const site = project('wordpress');
  const plain = project('wordpress', false);
  const other = project('drupal11');
  assert.strictEqual(bash(`elementor_is_project ${site.dir}`).status, 0);
  assert.strictEqual(bash(`elementor_is_project ${plain.dir}`).status, 1);
  assert.strictEqual(bash(`elementor_is_project ${other.dir}`).status, 1);
});

test('the accounts are created with their roles, and deleted again with their content kept on the site', () => {
  const p = project('wordpress');
  const log = path.join(p.root, 'ddev.log');
  const env = { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1', DDEV_LOG: log };
  let r = bash('set_elementor_users ; add_elementor_users', env);
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  const written = fs.readFileSync(log, 'utf8');
  // The recorder answers "wp user get" with success: each account is there already and gets its role.
  for (const role of ['administrator', 'editor', 'author', 'contributor']) assert.match(written, new RegExp(`^ddev wp user set-role ${role} ${role}$`, 'm'));
  // The test content goes back to the accounts it belongs to, in one wp eval.
  assert.match(written, /^ddev wp eval .*"Author notes" => "author", "Contributor draft" => "contributor"/m);
  for (const line of written.match(/^wp eval got \d+ argument\(s\)$/gm) || []) assert.strictEqual(line, 'wp eval got 1 argument(s)');
  fs.writeFileSync(log, '');
  r = bash('set_elementor_users ; cancel_elementor_users', env);
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  // What they wrote goes to the site's first administrator (the recorder answers admin1), so the test content stays.
  for (const name of ['administrator', 'editor', 'author', 'contributor']) assert.match(fs.readFileSync(log, 'utf8'), new RegExp(`^ddev wp user delete ${name} --yes --reassign=admin1$`, 'm'));
});

test('the builder makes the site with the WordPress plugin\'s builder, then sets the page builder up, adds the accounts and imports the test content', () => {
  const p = project('wordpress');
  const log = path.join(p.root, 'ddev.log');
  const env = { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1', DDEV_LOG: log, account_name: 'webmaster' };
  const r = bash(`trim_project_name() { :; } ; wordpress_build() { echo "wordpress_build VERSION=$VERSION ADD_USERS=$ADD_USERS LAUNCH=$LAUNCH" >> "$DDEV_LOG" ; } ; INSTALL=yes ADD_USERS=yes SAMPLE_CONTENT=yes LAUNCH=no VERSION=4.4.3 WORDPRESS_VERSION=7.2 elementor_build`, env);
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  const written = fs.readFileSync(log, 'utf8');
  const lines = written.split('\n');
  const at = (re: RegExp) => lines.findIndex((l) => re.test(l));
  assert.match(written, /^wordpress_build VERSION=7\.2 ADD_USERS=no LAUNCH=no$/m, 'the WordPress builder gets WordPress\'s version, and leaves the accounts and the browser to this builder');
  assert.ok(at(/wp plugin install elementor --version=4\.4\.3 --activate/) > at(/^wordpress_build/), 'the page builder comes after the site');
  assert.ok(at(/wp theme install hello-elementor --activate/) > at(/wp plugin install elementor/), 'then its companion theme');
  for (const option of [/wp option update elementor_onboarded 1/, /wp option update elementor_allow_tracking no/, /wp option update elementor_exclude_user_roles \["contributor"\] --format=json/]) {
    assert.ok(at(option) > at(/wp plugin install elementor/), String(option));
  }
  assert.ok(at(/wp user set-role contributor contributor/) > at(/elementor_exclude_user_roles/), 'the accounts after the set-up');
  assert.ok(at(/wp eval-file wp-content\/webship-test\/import\.php/) > at(/wp user set-role contributor contributor/), 'the test content after the accounts it belongs to');
  assert.ok(at(/wp elementor flush-css/) > at(/wp eval-file/), 'the CSS of the imported pages');
  assert.ok(!fs.existsSync(path.join(p.dir, 'wp-content', 'webship-test')), 'the importer and its files are gone from the project');
  // The claim of the plugin on the DDEV project: the core's tools take this plugin's test users for it.
  const claim = fs.readFileSync(path.join(p.dir, '.ddev', 'config.elementor.yaml'), 'utf8');
  assert.match(claim, /^web_environment:\n  - WEBSHIP_WORKSPACE_PLATFORM=elementor$/m);
  assert.match(r.stdout, /Go to https:\/\/site1\.ddev\.site, and https:\/\/site1\.ddev\.site\/wp-admin as webmaster/);
});

test('the test content needs the accounts: --sample-content without --add-users is refused', () => {
  const p = project('wordpress');
  const r = bash(`trim_project_name() { :; } ; wordpress_build() { :; } ; INSTALL=yes ADD_USERS=no SAMPLE_CONTENT=yes elementor_build`, { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /--sample-content needs --add-users/);
});

test('the builder says so, and stops, when the WordPress plugin is not here', () => {
  const p = project('wordpress');
  const r = bash('trim_project_name() { :; } ; INSTALL=yes elementor_build', { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /builds on the WordPress plugin, which is not installed here/);
  assert.match(r.stdout, /plugins\.sh --install wordpress/);
});

test('the testing hook runs the WordPress plugin\'s part first, then adds the page builder\'s pack and handles to its registry, once', () => {
  const p = project('wordpress');
  const log = path.join(p.root, 'ddev.log');
  const run = () => bash(`${WORDPRESS_PART}\ncd ${p.dir} && testing_configure_elementor ${p.dir}`, { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1', DDEV_LOG: log });
  const r = run();
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.match(fs.readFileSync(log, 'utf8'), /^wordpress hook$/m, 'the WordPress plugin\'s hook ran');
  const pkg = JSON.parse(fs.readFileSync(path.join(p.dir, 'package.json'), 'utf8'));
  assert.strictEqual(pkg.devDependencies['@webship-js/elementor-steps'], '^2.0.0');
  assert.strictEqual(pkg.devDependencies['@webship-js/wordpress-steps'], '^2.2.0', 'the base pack stays');
  const cucumber = fs.readFileSync(path.join(p.dir, 'cucumber.js'), 'utf8');
  const lines = cucumber.split('\n');
  const base = lines.findIndex((l) => l.includes('node_modules/@webship-js/wordpress-steps/tests/step-definitions'));
  assert.strictEqual(lines[base + 1], "      'node_modules/@webship-js/elementor-steps/tests/step-definitions/**/*.js',", 'the page builder\'s pack right after the WordPress pack, in the same profile');
  assert.doesNotMatch(cucumber, /webship-workspace profile/, 'no profile of its own: the extension goes with its base');
  assert.match(cucumber, /author: \{ username: process\.env\.WP_AUTHOR_USER \|\| 'author', password: process\.env\.WP_AUTHOR_PASSWORD \|\| '[^']+', email: 'author@example\.com' \},/);
  assert.match(cucumber, /contributor: \{ username: process\.env\.WP_CONTRIBUTOR_USER \|\| 'contributor'/);
  assert.strictEqual((cucumber.match(/^\s*editor: \{/gm) || []).length, 1, 'the WordPress plugin\'s editor stays the only one');
  assert.strictEqual((cucumber.match(/^\s*admin: \{/gm) || []).length, 1, 'the WordPress plugin\'s admin stays the only one');
  assert.doesNotMatch(cucumber, /mailUrl/, 'no mailbox: the pack reads no mail');
  assert.match(cucumber, /tags: process\.env\.CUCUMBER_TAGS \|\| 'not @wip and not @must-fail',/);
  assert.match(cucumber, /ignore: 'Permissions policy violation: unload is not allowed\|Not connected\|global-classes\/usage'/, 'the noise that is not the site\'s fault is named and left out');
  // Still a module node can load, with one registry where webship-js reads it.
  const loaded = spawnSync(process.execPath, ['-e', `const c = require(${JSON.stringify(path.join(p.dir, 'cucumber.js'))}).default; console.log(JSON.stringify([c.require, Object.keys(c.worldParameters.users), c.tags, typeof c.worldParameters.javascript]))`], { encoding: 'utf8', env: { ...process.env, LAUNCH_URL: 'https://site1.ddev.site' } });
  assert.strictEqual(loaded.status, 0, loaded.stderr);
  const [requires, handles, tags, mail] = JSON.parse(loaded.stdout);
  assert.strictEqual(requires.length, 4);
  assert.deepStrictEqual(handles.sort(), ['admin', 'author', 'contributor', 'editor']);
  assert.match(tags, /not @must-fail/);
  assert.strictEqual(mail, 'object');
  assert.ok(fs.existsSync(path.join(p.dir, 'tests', 'features', 'elementor-site.feature')));
  // Again, after a person changed the feature: nothing is doubled, nothing is reset.
  fs.writeFileSync(path.join(p.dir, 'tests', 'features', 'elementor-site.feature'), 'Feature: mine\n');
  assert.strictEqual(run().status, 0);
  assert.strictEqual(fs.readFileSync(path.join(p.dir, 'cucumber.js'), 'utf8'), cucumber);
  assert.strictEqual(fs.readFileSync(path.join(p.dir, 'tests', 'features', 'elementor-site.feature'), 'utf8'), 'Feature: mine\n');
});

test('without the WordPress plugin\'s hook, the testing hook writes the whole registry itself', () => {
  const p = project('wordpress');
  const r = bash(`cd ${p.dir} && testing_configure_elementor ${p.dir}`, { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1' });
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  const cucumber = fs.readFileSync(path.join(p.dir, 'cucumber.js'), 'utf8');
  const lines = cucumber.split('\n');
  const core = lines.findIndex((l) => l.includes('node_modules/webship-js/tests/step-definitions'));
  assert.strictEqual(lines[core + 1], "      'node_modules/@webship-js/elementor-steps/tests/step-definitions/**/*.js',", 'after webship-js: the pack loads the WordPress pack itself');
  const loaded = spawnSync(process.execPath, ['-e', `console.log(Object.keys(require(${JSON.stringify(path.join(p.dir, 'cucumber.js'))}).default.worldParameters.users).join(','))`], { encoding: 'utf8' });
  assert.strictEqual(loaded.stdout.trim(), 'admin,editor,author,contributor');
});

test('the testing hook leaves a project that is not a site of the page builder alone', () => {
  for (const p of [project('drupal11'), project('wordpress', false)]) {
    const r = bash(`cd ${p.dir} && testing_configure_elementor ${p.dir}`, { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1' });
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.stdout, '');
    assert.strictEqual(fs.readFileSync(path.join(p.dir, 'cucumber.js'), 'utf8'), SCAFFOLD);
    assert.ok(!fs.existsSync(path.join(p.dir, 'tests')));
  }
});

test('the user tools refuse a project that is not a site of the page builder', () => {
  const p = project('wordpress', false);
  const r = bash('set_elementor_users ; add_elementor_users', { WORKSPACE_ROOT: p.root, doc_name: 'dev', PROJECT_NAME: 'site1' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /is not a site of the page builder/);
});

test('the first feature names no platform in a step, and no password', () => {
  const feature = fs.readFileSync(path.join(PKG, 'testing', 'site.feature'), 'utf8');
  const steps = feature.split('\n').filter((l) => /^\s*(Given|When|Then|And|But) /.test(l));
  assert.ok(steps.length >= 12);
  for (const s of steps) assert.doesNotMatch(s, /elementor|wordpress|woo\b/i, s);
  assert.doesNotMatch(feature, /password "/);
  assert.doesNotMatch(feature, /user create|I register/i, 'a suite never creates an account');
});

// ---- The runtimes: DDEV as before, and Docker Compose, Podman and Kubernetes through the core's layer ----

/**
 * Run the builder's function in a throwaway workspace with `ddev` replaced by the recorder, the WordPress plugin's
 * builder by a stand-in that makes the project folder, and the core's layer by stand-ins. `layer` is the runtime
 * the layer answers with (runtime_of, rt_url, rt_claim), or '' for a core that has no layer yet; `wordpress` is the
 * WordPress plugin: 'runtimes' for one that builds on every runtime (1.0.12), 'ddev' for one from before it.
 */
function build(layer: string, env: Record<string, string> = {}, wordpress = 'runtimes') {
  const p = project('wordpress');
  fs.rmSync(p.dir, { recursive: true });
  const log = path.join(p.root, 'ddev.log');
  const address = layer === 'kubernetes' ? 'http://172.18.0.2:30080' : 'http://127.0.0.1:41234';
  const prelude = [
    'trim_project_name() { :; }',
    `wordpress_build() { echo "wordpress_build RUNTIME=$RUNTIME VERSION=$VERSION ADD_USERS=$ADD_USERS LAUNCH=$LAUNCH" >> "$DDEV_LOG" ; mkdir -p "${p.dir}" ; }`,
    wordpress === 'runtimes' ? 'wordpress_runtime_config() { :; }' : '',
    layer ? `runtime_of() { echo "\${RUNTIME_ANSWER}" ; } ; rt_url() { [ "\${RUNTIME_ANSWER}" == ddev ] && echo "https://\${PROJECT_NAME}.ddev.site" || echo "${address}" ; } ; rt_claim() { echo "rt_claim $* in $(basename "$PWD")" >> "$DDEV_LOG" ; }` : '',
    'elementor_build',
  ].join('\n');
  const r = bash(prelude, { WORKSPACE_ROOT: p.root, WORKSPACE_SCRIPTS: p.scripts, doc_name: 'dev', PROJECT_NAME: 'site1', DDEV_LOG: log, account_name: 'webmaster',
    INSTALL: 'yes', ADD_USERS: 'no', SAMPLE_CONTENT: 'no', LAUNCH: 'no', VERSION: 'latest', RUNTIME: '_none_', RUNTIME_ANSWER: layer || 'ddev', ...env });
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [];
  return { r, calls, dir: p.dir, root: p.root };
}

test('on DDEV the build is what it was: the same commands with the runtime layer and without it, and the ddev.site address', () => {
  const without = build('');
  const withLayer = build('ddev');
  assert.strictEqual(without.r.status, 0, without.r.stderr + without.r.stdout);
  assert.strictEqual(withLayer.r.status, 0, withLayer.r.stderr + withLayer.r.stdout);
  // With the layer the claim is asked for, and it does nothing on a DDEV project (the core's rt_claim).
  assert.deepStrictEqual(withLayer.calls.filter((c) => !c.startsWith('rt_claim ')), without.calls);
  assert.deepStrictEqual(without.calls.slice(0, 4), [
    'wordpress_build RUNTIME=_none_ VERSION=latest ADD_USERS=no LAUNCH=no',
    'ddev wp rewrite structure /%postname%/',
    'ddev wp plugin install elementor --activate',
    'ddev wp theme install hello-elementor --activate',
  ]);
  assert.strictEqual(without.calls[without.calls.length - 4], 'ddev wp rewrite flush');
  for (const b of [without, withLayer]) assert.match(b.r.stdout, /Go to https:\/\/site1\.ddev\.site, and https:\/\/site1\.ddev\.site\/wp-admin as webmaster/);
});

test('on Docker Compose, Podman and Kubernetes the WordPress builder builds there, the plugin claims the site, and the address is the runtime\'s', () => {
  const ddev = build('ddev').calls.filter((c) => !c.startsWith('rt_claim '));
  for (const [runtime, address] of [['docker', 'http://127.0.0.1:41234'], ['podman', 'http://127.0.0.1:41234'], ['kubernetes', 'http://172.18.0.2:30080']]) {
    const b = build(runtime, { RUNTIME: runtime });
    assert.strictEqual(b.r.status, 0, b.r.stderr + b.r.stdout);
    // The WordPress plugin's builder is handed the runtime, and the claim comes right after it, in the project.
    assert.deepStrictEqual(b.calls.slice(0, 2), [`wordpress_build RUNTIME=${runtime} VERSION=latest ADD_USERS=no LAUNCH=no`, 'rt_claim elementor in site1'], runtime);
    // The site is then set up with the very commands of a DDEV build: the database is the WordPress builder's to write.
    assert.deepStrictEqual(b.calls.slice(2), ddev.slice(1), runtime);
    assert.match(b.r.stdout, new RegExp(`Go to ${address.replace(/[.]/g, '\\.')}, and ${address.replace(/[.]/g, '\\.')}/wp-admin as webmaster`));
    assert.doesNotMatch(b.r.stdout, /ddev\.site/);
  }
  // Without --install the page builder is put in the plugins, and the address is still the runtime's.
  const ready = build('docker', { RUNTIME: 'docker', INSTALL: 'no' });
  assert.match(ready.r.stdout, /Go to http:\/\/127\.0\.0\.1:41234$/m);
  assert.ok(ready.calls.includes('rt_claim elementor in site1'));
});

test('--runtime on a workspace without the runtime layer is refused, never built on DDEV in silence', () => {
  const b = build('', { RUNTIME: 'docker' });
  assert.strictEqual(b.r.status, 1);
  assert.match(b.r.stdout, /--runtime docker needs a Webship Workspace with the container runtimes/);
  assert.deepStrictEqual(b.calls, [], 'the WordPress builder was not called: nothing was configured or started');
  // Asking for DDEV by name is fine there.
  assert.strictEqual(build('', { RUNTIME: 'ddev' }).r.status, 0);
});

test('a site on another runtime needs a WordPress plugin that builds there, and the builder says which', () => {
  const b = build('docker', { RUNTIME: 'docker' }, 'ddev');
  assert.strictEqual(b.r.status, 1);
  assert.match(b.r.stdout, /A site on docker needs the WordPress plugin 1\.0\.12 or later/);
  assert.deepStrictEqual(b.calls, [], 'nothing was built');
  // On DDEV the older WordPress plugin builds as it always did.
  assert.strictEqual(build('ddev', {}, 'ddev').r.status, 0);
});

test('the builder takes --runtime, with the runtimes of the core\'s own builders', () => {
  const args = fs.readFileSync(path.join(PKG, 'scripts', 'args', 'arg-elementor.sh'), 'utf8');
  assert.match(args, /parser\.add_argument\('--runtime',\s+dest='RUNTIME',\s+default="_none_",\s+choices=\['ddev', 'docker', 'podman', 'kubernetes'\],/);
});

/** A site of another runtime: compose.yaml with the type and the plugin's claim, and no .ddev folder. */
function runtimeSite(builder = true) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'elementor-rt-'));
  const dir = path.join(root, 'dev', 'site1');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'compose.yaml'), 'name: site1\nx-webship:\n  platform: elementor\n  runtime: docker\n  stack: php\n  type: wordpress\n  docroot: ""\n  port: 41234\nservices:\n  web:\n    image: x\n');
  if (builder) {
    fs.mkdirSync(path.join(dir, 'wp-content', 'plugins', 'elementor'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'wp-content', 'plugins', 'elementor', 'elementor.php'), '<?php\n');
  }
  return { root, dir };
}
// The core's rt_is_platform, as far as these tests need it: the type of the x-webship block.
const LAYER = 'rt_is_platform() { echo "asked $1 $2" >> "${ASKED:-/dev/null}" ; grep -q "^  type: $2$" "$1/compose.yaml" 2>/dev/null || grep -qE "^type: \\"?$2\\"?$" "$1/.ddev/config.yaml" 2>/dev/null ; } ; ';

test('a site of the page builder is known on every runtime: the core\'s layer is asked for the project type, the page builder is looked for in its docroot', () => {
  const rt = runtimeSite();
  const asked = path.join(rt.root, 'asked.log');
  assert.strictEqual(bash(`${LAYER} elementor_is_project ${rt.dir}`, { ASKED: asked }).status, 0);
  assert.strictEqual(fs.readFileSync(asked, 'utf8'), `asked ${rt.dir} wordpress\n`);
  assert.strictEqual(bash(`${LAYER} elementor_is_project ${runtimeSite(false).dir}`).status, 1, 'a WordPress site without the page builder is not one');
  // A DDEV site, with the layer and without it, as before.
  assert.strictEqual(bash(`${LAYER} elementor_is_project ${project('wordpress').dir}`).status, 0);
  assert.strictEqual(bash(`${LAYER} elementor_is_project ${project('drupal11').dir}`).status, 1);
  assert.strictEqual(bash(`elementor_is_project ${project('wordpress').dir}`).status, 0);
  // A project of a runtime that no layer reads (an older core) is not one.
  assert.strictEqual(bash(`elementor_is_project ${rt.dir}`).status, 1);
});

test('the test users work on a site of a runtime: no .ddev folder is asked for', () => {
  const rt = runtimeSite();
  const log = path.join(rt.root, 'ddev.log');
  const r = bash(`${LAYER} set_elementor_users ; add_elementor_users`, { WORKSPACE_ROOT: rt.root, doc_name: 'dev', PROJECT_NAME: 'site1', DDEV_LOG: log });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(fs.readFileSync(log, 'utf8'), /^ddev wp user set-role editor editor$/m);
});

test('the feature of the runtimes drives a site the plugin claims, and names no platform in a step', () => {
  const feature = fs.readFileSync(path.join(PKG, 'features', 'elementor-runtimes.feature'), 'utf8');
  const scenarios = feature.split(/\n(?=  @needs-runtime-)/).slice(1);
  assert.strictEqual(scenarios.length, 6);
  for (const s of scenarios) assert.match(s, /^  @needs-runtime-(docker|kubernetes) @needs-platform-elementor\n  Scenario: /);
  const steps = feature.split('\n').filter((l) => /^\s*(Given|When|Then|And|But) /.test(l));
  for (const s of steps) assert.doesNotMatch(s, /elementor|wordpress/i, s);
  assert.doesNotMatch(feature, /ddev\.site|127\.0\.0\.1/);
  const manifest = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).workspacePlugin;
  assert.ok(manifest.features.includes('features/elementor-runtimes.feature'));
  assert.match(manifest.featuresSite, /^cmd-elementor-project\.sh ci-elementor( [A-Za-z0-9._=-]+)* --runtime docker$/);
});
