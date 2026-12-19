#!/usr/bin/env bash

# workspace-name: Elementor (page builder on WordPress)

# Installed by the Elementor plugin (plugins.sh --install elementor); __WORKSPACE__ is the workspace it was installed into.
#
# Build a WordPress site with the free Elementor page builder in a container: on DDEV (the default) at
# https://<name>.ddev.site, and with --runtime docker, podman or kubernetes on that runtime, at the address the
# build prints. The WordPress plugin's builder makes the site (the latest WordPress, or the one
# --wordpress-version names), then the free Elementor plugin is added from the plugin directory. With
# --install the page builder is set up the way a site owner does once (its free companion theme, the first-run
# screens put away, tracking off, contributors kept out of the builder by its role manager); with --add-users
# the default accounts; with --sample-content the test content the step pack's scenarios name. Only the free
# plugin: no Pro, no licence, no account at the vendor. The site's CLI is WP-CLI with the builder's own
# commands, through the WordPress plugin's tool: bash cmd-tools-wordpress-cli.sh <name> --run "elementor flush-css".

# Bootstrap.
# Find the workspace tooling from this script, so a fresh clone needs no setup.
WORKSPACE_SCRIPTS="${WORKSPACE_SCRIPTS:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../core/scripts" && pwd)}";
source ${WORKSPACE_SCRIPTS}/bootstrap.sh || exit 1 ;

# Load workspace settings.
eval $(parse_yaml ${WORKSPACE_CONFIG}/workspace.__WORKSPACE__.settings.yml);

# Set the versions: of Elementor (--version) and of WordPress (--wordpress-version).
site_version="latest";
wordpress_version="latest";

# Distribution.
distribution_name="elementor";
distribution_title="Elementor";
distribution_webroot="";

ARGPARSE_DESCRIPTION="Build a WordPress site with the ${distribution_title} page builder in __WORKSPACE__"
# The args file comes with the plugin: core/scripts/plugins/elementor/ is where plugins.sh --install puts it.
source ${WORKSPACE_SCRIPTS}/plugins/elementor/args/arg-elementor.sh || exit 1 ;

shift $#;

elementor_build ;
