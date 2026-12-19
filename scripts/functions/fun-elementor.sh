#!/usr/bin/env bash

# Elementor for the Webship Workspace: build a WordPress site with the free Elementor page builder, add
# its default accounts, and wire its step pack into the testing setup, next to the WordPress step pack it
# extends.
#
# Placed by `plugins.sh --install elementor` in core/scripts/plugins/elementor/functions/, where bootstrap
# sources it with the core's own functions and the WordPress plugin's: this plugin needs
# @webship.co/workspace-wordpress, and its builder starts from that plugin's wordpress_build. Everything
# runs in the project's container (DDEV by default: `ddev wp …`), never on the host. DDEV writes
# wp-config-ddev.php for the database, so nothing here writes database settings.
#
# The runtimes: a site is built on DDEV, or with --runtime on Docker Compose, Podman or Kubernetes. The
# commands are the same on each: `ddev <verb>` is DDEV itself on a DDEV project, and on another runtime
# the core's layer (fun-runtime.sh) gives the verb its meaning there. What is the site's own is behind
# elementor_runtime: the address (elementor_url), and the claim of the plugin on the project (rt_claim).
#
# Only the free plugin: no Pro, no licence key, no account at the vendor, no connection to its cloud.
#
# The site's CLI is WP-CLI with the builder's own commands, through the WordPress plugin's tool:
#   bash cmd-tools-wordpress-cli.sh <site> --run "elementor flush-css"
#
# Four names are the ones the core's tools look for:
#   set_elementor_users          the default accounts        (cmd-tools-add-users.sh <project> elementor)
#   add_elementor_users          create them with WP-CLI     (the same tool, and --add-users of the builder)
#   cancel_elementor_users       delete them                 (cmd-tools-cancel-users.sh <project> elementor)
#   testing_configure_elementor  the step pack in the testing stack (cmd-tools-testing.sh <project>)
# A site is a project of the type `wordpress`. The builder leaves the claim of this plugin on the project, by
# which the core's tools take this plugin's test users for it instead of the WordPress list:
# .ddev/config.elementor.yaml on DDEV, `platform: elementor` in the x-webship block on another runtime.

# The step pack a site is tested with, and the release line it is required at. It brings the WordPress
# step pack along; the WordPress plugin's hook adds that one too.
readonly ELEMENTOR_STEPS_PACKAGE='@webship-js/elementor-steps';
readonly ELEMENTOR_STEPS_VERSION='^2.0.0';

# The default accounts: one per role, the ones a scenario logs in as. Accounts are configuration, created
# once on the site; a test suite never creates or deletes one.
#   administrator  the site's administrator (a second one: the installer's is the workspace account)
#   editor         edits every page with the builder
#   author         edits their own posts with the builder
#   contributor    kept out of the builder by its role manager (the refusal)
function set_elementor_users() {
  users=(administrator editor author contributor);
  local user ;
  for user in "${users[@]}" ; do
    printf -v "user_${user}_name" '%s' "${user}" ;
    printf -v "user_${user}_mail" '%s' "${user}@example.com" ;
    printf -v "user_${user}_password" '%s' 'dD.123123ddd' ;
    printf -v "user_${user}_role" '%s' "${user}" ;
  done
}

# The runtime of the project in this folder, or of a new build (--runtime, else the workspace's
# setting, else DDEV). A core without the runtime layer has DDEV only.
function elementor_runtime() {
  if declare -f runtime_of > /dev/null ; then runtime_of ; else echo 'ddev' ; fi
}

# The address of the site in this folder: https://<name>.ddev.site on DDEV, http://127.0.0.1:<port>
# on Docker Compose and Podman, the node's address and a port on Kubernetes. Asked after `ddev config`.
function elementor_url() {
  if declare -f rt_url > /dev/null ; then rt_url ; else echo "https://${PROJECT_NAME}.ddev.site" ; fi
}

# The docroot of a project, from its own container configuration: .ddev/config.yaml, or, on another
# runtime, the x-webship block of compose.yaml.
function elementor_docroot() {
  local project_path="$1" ;
  if [ ! -f "${project_path}/.ddev/config.yaml" ] && [ -f "${project_path}/compose.yaml" ] ; then
    sed -n '/^x-webship:/,/^[^ x]/s/^  docroot:[[:space:]]*//p' "${project_path}/compose.yaml" | head -1 | sed -E 's/^"?([^"]*)"?[[:space:]]*$/\1/' ;
  else
    grep -E '^docroot:' "${project_path}/.ddev/config.yaml" 2>/dev/null | head -1 | sed -E 's/^docroot:[[:space:]]*"?([^"]*)"?[[:space:]]*$/\1/' ;
  fi
}

# Is this folder a site of the page builder? A WordPress project (its project type, which the core's
# rt_is_platform reads on every runtime) with Elementor in its plugins.
function elementor_is_project() {
  local project_path="$1" docroot ;
  [ -f "${project_path}/.ddev/config.elementor.yaml" ] && [ -f "${project_path}/wp-content/plugins/elementor/elementor.php" ] && return 0 ;
  if declare -f rt_is_platform > /dev/null ; then
    rt_is_platform "${project_path}" wordpress || return 1 ;
  else
    grep -qE '^type:[[:space:]]*"?wordpress"?[[:space:]]*$' "${project_path}/.ddev/config.yaml" 2>/dev/null || return 1 ;
  fi
  docroot="$(elementor_docroot "${project_path}")" ;
  [ -f "${project_path}/${docroot:+${docroot}/}wp-content/plugins/elementor/elementor.php" ] ;
}

# Go to the project a tool was asked about, or say why not.
function elementor_enter_project() {
  local project_path="${WORKSPACE_ROOT}/${doc_name}/${PROJECT_NAME}";
  if [ ! -d "${project_path}" ] ; then
    echo "No project ${PROJECT_NAME} in ${WORKSPACE_ROOT}/${doc_name}." ;
    return 1 ;
  fi
  if ! elementor_is_project "${project_path}" ; then
    echo "${doc_name}/${PROJECT_NAME} is not a site of the page builder: a WordPress project (type: wordpress) with Elementor in its plugins." ;
    return 1 ;
  fi
  cd "${project_path}" || return 1 ;
}

# The claim of this plugin on a DDEV project: a DDEV config overlay named after the plugin. The core's tools
# (the Tests menu's "Add the test users", cmd-tools-add-users.sh) take this plugin's list for a project that
# carries it. Its one key is in the environment of the web container from its next start; nothing of the site
# reads it.
function elementor_write_claim() {
  local project_path="$1" ;
  mkdir -p "${project_path}/.ddev" || return 1 ;
  cat > "${project_path}/.ddev/config.elementor.yaml" <<'YAMLEOF'
# Written by the Elementor plugin of the Webship Workspace (cmd-elementor-project.sh).
#
# It is the plugin's claim on this project: the workspace's tools take the test users of the page builder
# (cmd-tools-add-users.sh <project> elementor) instead of the WordPress list. The key below is in the
# environment of the web container from its next start; nothing of the site reads it.
web_environment:
  - WEBSHIP_WORKSPACE_PLATFORM=elementor
YAMLEOF
}

# Set a fresh page builder up as a site owner does once, in the project folder: its free companion theme
# (Hello Elementor, GPL, from the theme directory), the first-run screens and notices put away, usage
# tracking off, the promotion of its AI assistant marked as seen, and the role manager keeping contributors
# out of the builder.
function elementor_set_up_site() {
  if [ "${THEME:-hello-elementor}" != 'none' ] ; then
    ddev wp theme install "${THEME:-hello-elementor}" --activate > /dev/null || return 1 ;
  fi
  ddev wp transient delete elementor_activation_redirect > /dev/null 2>&1 ;
  ddev wp option update elementor_onboarded 1 > /dev/null ;
  ddev wp option update elementor_tracker_notice 1 > /dev/null ;
  ddev wp option update elementor_allow_tracking no > /dev/null ;
  ddev wp option delete elementor_onboarding_pending > /dev/null 2>&1 ;
  # Its AI assistant's promotion, which it shows once per site on a later visit of the builder, marked as seen.
  ddev wp option update elementor_angie_guide_auto_shown yes > /dev/null ;
  ddev wp option update elementor_exclude_user_roles '["contributor"]' --format=json > /dev/null ;
}

# The test content the step pack's scenarios name: a "Widgets" page made with the builder (tabs, an
# accordion, a counter, a progress bar, an alert, an icon list, a button), a "Builder Playground" page, a
# saved section "Call to action", an author's post made with the builder and a contributor's draft. The
# JSON files and the importer come with the plugin (site/content, the step pack's own); a page or template
# of the same title is replaced, so a second run puts the content back as it was. It needs the accounts.
function elementor_import_sample_content() {
  local source="${WORKSPACE_SCRIPTS}/plugins/elementor" ;
  if [ ! -f "${source}/elementor-import.php" ] ; then
    echo "The test content of the plugin is missing (${source}/elementor-import.php): install the plugin again." ;
    return 1 ;
  fi
  mkdir -p wp-content/webship-test || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-import.php" wp-content/webship-test/import.php || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-content-widgets.json" wp-content/webship-test/ || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-content-builder-playground.json" wp-content/webship-test/ || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-content-call-to-action-template.json" wp-content/webship-test/ || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-content-author-notes.json" wp-content/webship-test/ || return 1 ;
  cp "${WORKSPACE_SCRIPTS}/plugins/elementor/elementor-content-contributor-draft.json" wp-content/webship-test/ || return 1 ;
  ddev wp eval-file wp-content/webship-test/import.php ;
  local status=$? ;
  rm -rf wp-content/webship-test ;
  ddev wp elementor flush-css > /dev/null 2>&1 ;
  return ${status} ;
}

# Build a site from nothing: the WordPress plugin's builder makes the site, then the page builder is added.
function elementor_build() {
  trim_project_name ;
  local base_url runtime ;
  runtime="$(elementor_runtime)" ;
  if [ "${RUNTIME:-_none_}" != '_none_' ] && [ "${RUNTIME}" != "${runtime}" ] ; then
    echo "--runtime ${RUNTIME} needs a Webship Workspace with the container runtimes (webship/workspace#694): update the workspace, or build on DDEV." ;
    exit 1 ;
  fi
  local elementor_version="${VERSION:-${site_version:-latest}}" ;
  local add_users="${ADD_USERS}" launch="${LAUNCH}" ;

  if ! declare -f wordpress_build > /dev/null ; then
    echo "The Elementor plugin builds on the WordPress plugin, which is not installed here:" ;
    echo "  bash core/scripts/plugins.sh --install wordpress" ;
    exit 1 ;
  fi
  if [ "${runtime}" != 'ddev' ] && ! declare -f wordpress_runtime_config > /dev/null ; then
    echo "A site on ${runtime} needs the WordPress plugin 1.0.12 or later, which builds there. Update it:" ;
    echo "  bash core/scripts/plugins.sh --require @webship.co/workspace-wordpress && bash core/scripts/plugins.sh --install wordpress" ;
    exit 1 ;
  fi
  if [ "${SAMPLE_CONTENT}" == 'yes' ] && [ "${ADD_USERS}" != 'yes' ] ; then
    echo "--sample-content needs --add-users: the test content belongs to the default accounts." ;
    exit 1 ;
  fi

  # The site, by the WordPress plugin's builder: the container, WordPress, and with --install the site
  # with the workspace account as its administrator. Its --version is WordPress's; the accounts and the
  # browser come after the page builder is set up.
  VERSION="${WORDPRESS_VERSION:-${wordpress_version:-latest}}" ;
  ADD_USERS='no' ; LAUNCH='no' ;
  ( wordpress_build ) || exit 1 ;
  ADD_USERS="${add_users}" ; LAUNCH="${launch}" ;

  cd "${WORKSPACE_ROOT}/${doc_name}/${PROJECT_NAME}" || exit 1 ;
  base_url="$(elementor_url)" ;
  # The claim: a file of the container tool's on DDEV, the x-webship block on another runtime.
  if [ "${runtime}" != 'ddev' ] ; then
    rt_claim elementor || { echo "The plugin's claim on the project could not be written." ; exit 1 ; } ;
  else
    elementor_write_claim "${WORKSPACE_ROOT}/${doc_name}/${PROJECT_NAME}" || { echo "The plugin's claim on the project could not be written." ; exit 1 ; } ;
  fi

  local zip="elementor.latest-stable.zip" ;
  [ "${elementor_version}" != 'latest' ] && zip="elementor.${elementor_version}.zip" ;
  if [ "${INSTALL}" != 'yes' ] ; then
    # No site yet: the page builder goes into the plugins, to activate once WordPress is installed.
    ddev exec "curl -fsSL https://downloads.wordpress.org/plugin/${zip} -o /tmp/elementor.zip && unzip -oq /tmp/elementor.zip -d wp-content/plugins && rm -f /tmp/elementor.zip" \
      || { echo "Elementor could not be downloaded." ; exit 1 ; } ;
    [ "${ADD_USERS}" == 'yes' ] && echo "--add-users needs --install: there is no site to add accounts to yet." ;
    echo "${doc_name} ${PROJECT_NAME} is ready to install, with Elementor in its plugins.";
    echo "Go to ${base_url}";
    cd ${WORKSPACE_ROOT}/${doc_name};
    return 0 ;
  fi

  ddev wp rewrite structure '/%postname%/' > /dev/null ;
  ddev wp plugin install elementor $( [ "${elementor_version}" != 'latest' ] && echo "--version=${elementor_version}" ) --activate \
    || { echo "Elementor could not be installed." ; exit 1 ; } ;
  elementor_set_up_site || { echo "The page builder could not be set up." ; exit 1 ; } ;

  if [ "${ADD_USERS}" == 'yes' ] ; then
    set_elementor_users ;
    add_elementor_users ;
    cd ${WORKSPACE_ROOT}/${doc_name}/${PROJECT_NAME} || exit 1 ;
  fi

  if [ "${SAMPLE_CONTENT}" == 'yes' ] ; then
    elementor_import_sample_content || { echo "The test content could not be imported." ; exit 1 ; } ;
  fi

  ddev wp rewrite flush > /dev/null 2>&1 ;
  echo "${doc_name} ${PROJECT_NAME} has been installed: WordPress $(ddev wp core version 2>/dev/null), Elementor $(ddev wp plugin get elementor --field=version 2>/dev/null), theme $(ddev wp theme list --status=active --field=name 2>/dev/null).";
  echo "Go to ${base_url}, and ${base_url}/wp-admin as ${account_name}";

  if [ "${LAUNCH}" == 'yes' ] ; then
    ddev launch / ;
  fi

  cd ${WORKSPACE_ROOT}/${doc_name};
}

# Create the default accounts with WP-CLI, with their roles; an account that is already there keeps its
# password and gets its role. The list is loaded by the caller (set_elementor_users): the core's
# add_users, the builder, the testing setup.
function add_elementor_users() {
  elementor_enter_project || return 1 ;
  local user user_name user_mail user_password user_role ;
  for user in "${users[@]}" ; do
    user_name="user_${user}_name"; user_mail="user_${user}_mail";
    user_password="user_${user}_password"; user_role="user_${user}_role";

    echo " ---------------------------------------------------------------- ";
    echo "      User name: ${!user_name}";
    echo "      User mail: ${!user_mail}";
    echo "  User password: ${!user_password}";
    echo "      User role: ${!user_role}";
    echo " ================================================================= ";

    if ddev wp user get "${!user_name}" --field=ID > /dev/null 2>&1 ; then
      echo "   ${!user_name} is already there." ;
      ddev wp user set-role "${!user_name}" "${!user_role}" > /dev/null ;
    else
      ddev wp user create "${!user_name}" "${!user_mail}" --role="${!user_role}" --user_pass="${!user_password}" ;
    fi
  done
  # The test content of --sample-content belongs to two of the accounts: "Author notes" to the author (who edits
  # their own posts with the builder) and "Contributor draft" to the contributor. An account that was deleted and
  # made again (Cancel, then Add the test users) gets its post back.
  if [[ " ${users[*]} " == *" author "* ]] && [[ " ${users[*]} " == *" contributor "* ]] ; then
    ddev wp eval 'foreach ( array( "Author notes" => "'"${user_author_name:-author}"'", "Contributor draft" => "'"${user_contributor_name:-contributor}"'" ) as $t => $l ) { $u = get_user_by( "login", $l ); if ( ! $u ) { continue; } foreach ( get_posts( array( "post_type" => "post", "title" => $t, "post_status" => "any", "fields" => "ids", "posts_per_page" => -1 ) ) as $id ) { wp_update_post( array( "ID" => $id, "post_author" => $u->ID ) ); } }' > /dev/null ;
  fi
  cd ${WORKSPACE_ROOT}/${doc_name};
}

# Delete the default accounts. What they wrote goes to the site's first administrator, so the test
# content stays on the site.
function cancel_elementor_users() {
  elementor_enter_project || return 1 ;
  local user user_name keeper ;
  keeper="$(ddev wp user list --role=administrator --field=ID --orderby=ID --order=ASC --number=1 2>/dev/null | head -1)" ;
  for user in "${users[@]}" ; do
    user_name="user_${user}_name";
    echo " ---------------------------------------------------------------- ";
    echo "      User name: ${!user_name}";
    echo " ================================================================= ";
    if ddev wp user get "${!user_name}" --field=ID > /dev/null 2>&1 ; then
      if [ "$(ddev wp user get "${!user_name}" --field=ID)" == "${keeper}" ] ; then
        echo "   ${!user_name} is the site's first administrator: kept." ;
        continue ;
      fi
      ddev wp user delete "${!user_name}" --yes ${keeper:+--reassign="${keeper}"} ;
    else
      echo "   ${!user_name} is not there." ;
    fi
  done
  cd ${WORKSPACE_ROOT}/${doc_name};
}

# The step pack in the testing stack of a site of the page builder. The core's testing_configure calls this
# in the project folder once webship-js is scaffolded and before the dependencies are installed; for a
# project that is not such a site it changes nothing.
#
# The pack extends the WordPress pack, and both go in the same profile: the WordPress plugin's hook runs
# first (its pack, its users registry, its first feature), whichever order the core calls the hooks in;
# then this one adds its pack to package.json and its step definitions to cucumber.js, the tags that keep
# its assertions that must fail out of a normal run, the console noise that is not the site's fault, the
# site's handles in the users registry, and a first feature for the site when the project has none. Every
# part is skipped when it is already there, so a second run adds what the first missed and never resets a
# suite.
function testing_configure_elementor() {
  local project_path="$1";
  elementor_is_project "${project_path}" || return 0 ;
  if [ ! -f "${project_path}/cucumber.js" ] || [ ! -f "${project_path}/package.json" ] ; then
    echo "  Elementor: cucumber.js is not here yet — run the testing setup again once webship-js is scaffolded." ;
    return 1 ;
  fi

  if declare -f testing_configure_wordpress > /dev/null ; then
    testing_configure_wordpress "${project_path}" || return 1 ;
  fi

  echo "Adding the Elementor step pack (${ELEMENTOR_STEPS_PACKAGE} ${ELEMENTOR_STEPS_VERSION}).";
  set_elementor_users ;
  local registry="" user user_name user_mail user_password handle ;
  for user in "${users[@]}" ; do
    user_name="user_${user}_name"; user_mail="user_${user}_mail"; user_password="user_${user}_password";
    # The WordPress pack's features call the administrator "admin".
    handle="${user}" ; [ "${user}" == 'administrator' ] && handle="admin" ;
    registry="${registry}${handle}|${!user_name}|${!user_password}|${!user_mail}"$'\n' ;
  done

  python3 - "${project_path}" "${ELEMENTOR_STEPS_PACKAGE}" "${ELEMENTOR_STEPS_VERSION}" 'WP' "${registry}" <<'PYEOF' || return 1
import json, re, sys

project, pack, version, prefix, registry = sys.argv[1:6]

# package.json: the pack as a dev dependency, at the release line this plugin was proven on.
pkg_file = project + '/package.json'
pkg = json.load(open(pkg_file))
if pack not in pkg.get('dependencies', {}) and pack not in pkg.get('devDependencies', {}):
    pkg.setdefault('devDependencies', {})[pack] = version
    open(pkg_file, 'w').write(json.dumps(pkg, indent=2) + '\n')
    print('  package.json: %s %s' % (pack, version))

cucumber_file = project + '/cucumber.js'
src = open(cucumber_file).read()
before = src

# The pack's step definitions, after webship-js's own (and the WordPress pack's, which it loads itself).
if ('node_modules/%s/' % pack) not in src:
    line = "'node_modules/%s/tests/step-definitions/**/*.js'," % pack
    anchor = re.search(r"^([ \t]*)'node_modules/@webship-js/wordpress-steps/tests/step-definitions/[^']*',.*$", src, re.M) \
        or re.search(r"^([ \t]*)'node_modules/webship-js/tests/step-definitions/[^']*',.*$", src, re.M)
    opening = re.search(r"^([ \t]*)require:[ \t]*\[[ \t]*$", src, re.M)
    if anchor:
        src = src[:anchor.end()] + '\n' + anchor.group(1) + line + src[anchor.end():]
    elif opening:
        src = src[:opening.end()] + '\n' + opening.group(1) + '  ' + line + src[opening.end():]
    else:
        sys.exit("  cucumber.js has no require list this can add to. Add this line to it:\n    " + line)
    print('  cucumber.js: the step definitions of %s' % pack)

# The pack's assertions that must fail are no part of a normal run.
if not re.search(r"^[ \t]*tags:", src, re.M):
    default = re.search(r"^([ \t]*)default:[ \t]*\{[ \t]*$", src, re.M)
    if default:
        pad = default.group(1) + '  '
        src = src[:default.end()] + '\n' + pad + "// Work in progress and the assertions that must fail (@must-fail) stay out of a normal run.\n" \
            + pad + "tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail'," + src[default.end():]
        print('  cucumber.js: the tags that keep the assertions that must fail out of a normal run')

world = re.search(r"^([ \t]*)worldParameters:[ \t]*\{[ \t]*$", src, re.M)
if not world:
    sys.exit("  cucumber.js has no worldParameters block to add the users registry to.")
pad = world.group(1) + '  '

# Console noise that is not the site's fault: Chromium logs a permissions policy violation for the unload
# handlers of the administration's classic screens; the builder's template library raises "Not connected" for
# the cloud templates of an account the site never connects; and the builder asks a REST route only an
# administrator may read (global-classes/usage), which answers 403 to an editor or an author.
if not re.search(r"^[ \t]*javascript:", src, re.M):
    block = pad + "// Not faults of the site: Chromium's unload policy notice on the classic administration screens, the\n" \
        + pad + "// template library's \"Not connected\" (cloud templates need an account at the vendor), and the 403 of a\n" \
        + pad + "// route of the builder that only an administrator may read (global-classes/usage).\n" \
        + pad + "javascript: { mode: process.env.WEBSHIP_JS_ERROR_MODE || 'warn', levels: ['error'], ignore: 'Permissions policy violation: unload is not allowed|Not connected|global-classes/usage' },"
    src = src[:world.end()] + '\n' + block + src[world.end():]
    print('  cucumber.js: the console noise that is not the site\'s fault')
    world = re.search(r"^([ \t]*)worldParameters:[ \t]*\{[ \t]*$", src, re.M)

rows = [r.split('|') for r in registry.splitlines() if r.strip()]
entry = lambda handle, name, password, mail: "%s: { username: process.env.%s_%s_USER || '%s', password: process.env.%s_%s_PASSWORD || '%s', email: '%s' }," % (
    handle, prefix, handle.upper(), name, prefix, handle.upper(), password, mail)
users = re.search(r"^([ \t]*)users:[ \t]*\{[ \t]*$", src, re.M)
if users:
    # The registry the WordPress plugin wrote: the site's handles it does not have go in at its start.
    missing = [r for r in rows if not re.search(r"^[ \t]*%s:[ \t]*\{" % re.escape(r[0]), src, re.M)]
    if missing:
        inner = users.group(1) + '  '
        src = src[:users.end()] + '\n' + '\n'.join(inner + entry(*r) for r in missing) + src[users.end():]
        print('  cucumber.js: the site\'s accounts in the users registry (%s)' % ', '.join(r[0] for r in missing))
else:
    block = [
        pad + "// The users registry: a handle a scenario reads, mapped to an account of this site (the default",
        pad + "// accounts: cmd-tools-add-users.sh <project> elementor). Override one with %s_<HANDLE>_USER and %s_<HANDLE>_PASSWORD." % (prefix, prefix),
        pad + "users: {",
    ] + [pad + '  ' + entry(*r) for r in rows] + [pad + "},"]
    src = src[:world.end()] + '\n' + '\n'.join(block) + src[world.end():]
    print('  cucumber.js: the users registry (%s)' % ', '.join(r[0] for r in rows))

if src != before:
    open(cucumber_file, 'w').write(src)
PYEOF

  # A first feature for the site, when the project has none: the front page, the builder as the editor,
  # the refusal of the contributor.
  local feature="${WORKSPACE_SCRIPTS}/plugins/elementor/site.feature" ;
  if [ -f "${feature}" ] && [ ! -f "${project_path}/tests/features/elementor-site.feature" ] ; then
    mkdir -p "${project_path}/tests/features" && cp "${feature}" "${project_path}/tests/features/elementor-site.feature" \
      && echo "  tests/features/elementor-site.feature: a first feature for the site" ;
  fi

  # The scenarios log in as the default accounts: make sure an installed site has them.
  if ddev wp core is-installed > /dev/null 2>&1 ; then
    ( add_elementor_users > /dev/null ) && echo "  the site's default accounts are on the site (${users[*]})" ;
  fi
}
