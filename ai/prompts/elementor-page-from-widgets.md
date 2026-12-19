Write and run the webship-js scenario of a page built from widgets in the page builder, from a new page to what a visitor sees.

The launch command below is for Claude Code, the default; the text between the triple quotes can be given to another AI CLI as it is.

```
claude --permission-mode bypassPermissions """
Write the scenario of a page built from widgets on this site, from a new page in the builder to the page a visitor sees, and run it
# ~/workspace/<dev|test|sandboxes|demos>/<site> · container-based (DDEV by default) · built with cmd-elementor-project.sh --install --add-users --sample-content · the testing stack from cmd-tools-testing.sh
# look at the builder first: in the Playwright MCP browser, in a tab of your own, build the page by hand once before you write a step
# a feature to write or a run to read: the book Automated Functional Testing Recipes first (its README.md, then the matching chapter), from .claude/automated-functional-testing-recipes/ in the project, ~/.claude/automated-functional-testing-recipes/ or https://github.com/webship/webship-js-ai-agent/tree/2.0.x/automated-functional-testing-recipes

The page: the editor makes a new page "Suite <what>", drags in <the widgets: Heading, Text Editor, Button, Counter, Progress Bar, ...>,
sets <their controls, by the labels the panel shows> on the Content and Style tabs, checks the page on the Tablet and Mobile views,
publishes it, then views it as a visitor and checks what each widget shows.

Write it in tests/features/<name>.feature from the steps of @webship-js/elementor-steps and @webship-js/wordpress-steps:
Given I am a logged in user with the "editor" user, Given I am editing a new page "Suite <what>" in the builder,
When I add the "<widget>" widget to the page, When I set the "<label>" control to "<value>", When I publish the page in the builder,
When I view the page from the builder, Then the "<widget>" widget should show "<text>".
Log in by the handle of the users registry (admin, editor, author, contributor):
no password in the feature, no account created by a scenario, no platform name in a step phrase.
The new page and any template the scenario saves are deleted after it by the pack itself.

Then: bash cmd-tools-testing.sh <site> --dry-run --path tests/features/<name>.feature, and --run the same.
For each failure, look at the builder again in the MCP browser before you change the scenario.
Report the feature, the counts that passed, and anything the site did that you did not expect.
"""
```
