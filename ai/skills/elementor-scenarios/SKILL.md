---
name: elementor-scenarios
description: Write and run webship-js scenarios for a WordPress site with the free Elementor page builder in the Webship Workspace with the Elementor step pack (`@webship-js/elementor-steps`, which brings the WordPress step pack along) — the phrases of the packs by area (opening a page in the builder, the widgets panel, adding and selecting widgets, the panel's controls, duplicate, delete, undo and the history, the responsive views, the page settings, publishing and the preview, saved templates and the library, the site settings, the role manager, and the free widgets on the page a visitor sees), the handles of the users registry, and the workspace command that runs them in the site's container. Use when asked to "write a scenario for the page builder", "test the tabs widget", "which step is there for a control", "add a feature for the templates", or when a `.feature` file of such a site is being written or fixed.
argument-hint: '<site> [what to cover]'
---

# elementor-scenarios

Scenarios for a WordPress site made with the free Elementor page builder in a Webship Workspace
(`~/workspace`, container-based, DDEV by default), written from the steps of
[`@webship-js/elementor-steps`](https://github.com/webship/elementor-steps), of the WordPress step pack it
brings along and of [webship-js](https://github.com/webship/webship-js) itself, and run in the site's
container by the workspace's own command. It comes with the Elementor plugin
(`@webship.co/workspace-elementor`), like the builder (`cmd-elementor-project.sh`) and the agents
`elementor-site-builder` and `elementor-tester`.

## Where everything is

| What | Where |
| --- | --- |
| The site | `~/workspace/<folder>/<site>`, at `https://<site>.ddev.site` (`<folder>` is a sites folder: `dev`, `test`, `sandboxes`, `demos`) |
| The suite's configuration | `<site>/cucumber.js`: the step definitions it loads, the users registry (`worldParameters.users`), the console noise it ignores |
| The features | `<site>/tests/features/*.feature` (`elementor-site.feature` and `site.feature` are the first ones the setup wrote) |
| The page builder's steps | `<site>/node_modules/@webship-js/elementor-steps/tests/step-definitions/*.steps.js` |
| The login and the administration | `<site>/node_modules/@webship-js/wordpress-steps/tests/step-definitions/*.steps.js` |
| The test content | built by `cmd-elementor-project.sh <site> --install --add-users --sample-content`: the pages "Widgets" and "Builder Playground", the saved section "Call to action", the posts "Author notes" (author) and "Contributor draft" (contributor) |

## The order of work

1. Set the stack up once: `bash cmd-tools-testing.sh <site>` (webship-js, both packs, the users
   registry with the site's handles, `tests/features/site.feature` and `tests/features/elementor-site.feature`).
2. Read the steps installed in the project (`grep -n "^\(Given\|When\|Then\)"` on the step files above).
3. Look at the page in the Playwright MCP browser, in a tab of your own, before you write a step.
4. Write the feature; then `--dry-run` and `--run` it with `cmd-tools-testing.sh` (below).

## The phrases, by area

| Area | Phrases |
| --- | --- |
| Open and leave | `When I open the page "Widgets" in the builder`, `Given I am editing a new page "Suite landing" in the builder`, `Then I should see the page builder editing "Widgets"`, `When I exit the builder` |
| Widgets panel | `When I search the widgets panel for "Count"`, `Then the widgets panel should list "Counter"`, `When I add the "Heading" widget to the page`, `When I add the "Heading" widget from the "Basic" group to the page` |
| A widget | `When I select the "Heading" widget with "Playground heading"`, `Then the panel should edit the "Heading" widget`, `When I duplicate the "Counter" widget`, `When I delete the "Counter" widget` |
| Its controls | `When I open the "Style" tab of the panel`, `When I open the "Motion Effects" section of the panel`, `When I set the "Title" control to "Hello"`, `When I set the "Alignment" control to "Center"`, `When I set the "Hide Title" control to "on"`, `Then the "Title" control should be "Hello"` |
| The page | `Then the page should have 1 "Heading" widget`, `Then the "Heading" widget should show "Hello"`, `Then the "Heading" widget should have "text-align" set to "center"` |
| History | `When I undo the last change in the builder`, `When I redo the last change in the builder`, `Then the builder history should list "Heading Added"` |
| Views | `When I switch the builder to the "Tablet" view`, `Then the builder should show the "Mobile" view` |
| Settings | `When I open the page settings in the builder`, `When I open the "Global Colors" site settings in the builder`, `Then the global colors should include "Primary" with the value "#6EC1E4"` |
| Save | `When I publish the page in the builder`, `When I save the changes in the builder`, `When I save the page as a draft in the builder`, `Then the builder should not have unsaved changes`, `Then the page should be "Published" in the builder`, `Then I should see the builder message "Your Page is live"`, `Then the preview of the changes should show "Hello"`, `When I view the page from the builder` |
| Templates | `When I save the page as a template named "Suite saved page"`, `When I open the template library in the builder`, `When I open the "Templates" tab of the template library`, `Then the template library should list "Call to action"`, `When I insert the template "Call to action"`, `Then the saved templates should list "Call to action" as a "Section"` |
| Access | `Then the pages list should offer the builder for "Widgets"`, `Then the builder should be refused for the post "Contributor draft"`, `Then the role manager should keep "Contributor" out of the builder` |
| Visitors | `Then the page should be made with the page builder`, `When I open the "Features" tab of the page`, `Then the open tab should show "..."`, `When I open the "Returns" accordion item`, `Then the counter "Projects finished" should reach "250+"`, `Then the progress bar "Design" should be at 75%`, `When I dismiss the "Planned maintenance" alert box`, `Then the icon list item "Read the guide" should link to "/sample-page/"` |

A whole scenario, from a new page in the builder to the page a visitor sees:

```gherkin
Feature: A page built from widgets
  Scenario: The editor builds a page, the visitor reads it
    Given I am a logged in user with the "editor" user
    And I am editing a new page "Suite landing" in the builder
    When I search the widgets panel for "Count"
    Then the widgets panel should list "Counter"
    And the widgets panel should not list "Countdown"
    When I add the "Heading" widget to the page
    Then the panel should edit the "Heading" widget
    When I set the "Title" control to "Welcome to the suite"
    And I set the "HTML Tag" control to "H1"
    And I open the "Style" tab of the panel
    And I set the "Alignment" control to "Center"
    Then the "Heading" widget should show "Welcome to the suite"
    And the "Heading" widget should have "text-align" set to "center"
    And the "Title" control should be "Welcome to the suite"
    When I add the "Counter" widget to the page
    And I open the "Content" tab of the panel
    And I set the "Ending Number" control to "42"
    And I duplicate the "Counter" widget
    Then the page should have 2 "Counter" widgets
    When I delete the "Counter" widget
    Then the page should have 1 "Counter" widget
    And the builder history should list "Heading Added"
    When I switch the builder to the "Mobile" view
    Then the builder should show the "Mobile" view
    When I switch the builder to the "Desktop" view
    And I publish the page in the builder
    Then I should see the builder message "Your Page is live"
    And the builder should not have unsaved changes
    And the page should be "Published" in the builder
    When I view the page from the builder
    Then the page should be made with the page builder
    And the "Heading" widget should show "Welcome to the suite"
```

The test content, as a visitor and in the administration:

```gherkin
Feature: The test content
  Scenario: The widgets of the "Widgets" page
    Given I am an anonymous user
    And I go to "/widgets/"
    Then the "Overview" tab should be open
    When I open the "Pricing" tab of the page
    Then the open tab should show "Free for every site."
    When I open the "Support" accordion item
    Then the "Support" accordion item should be open with "Write to us any day of the week."
    And the counter "Projects finished" should reach "250+"
    And the icon list item "Read the guide" should link to "/sample-page/"

  Scenario: The saved templates and the role manager
    Given I am a logged in user with the "admin" user
    Then the saved templates should list "Call to action" as a "Section"
    And the role manager should keep "Contributor" out of the builder
    And the pages list should offer the builder for "Widgets"
```

The handles of the default accounts: `admin` (the site's `administrator`), `editor`, `author` and
`contributor` (kept out of the builder). A visitor is `Given I am an anonymous user`. Never create an
account in a scenario and never write a password in a feature.

Three example features, which pass on a fresh site with the test content:

| File | What it shows |
| --- | --- |
| `examples/build-a-page.feature` | A new page built from a heading and a counter, styled, published and seen by a visitor |
| `examples/widgets-for-visitors.feature` | The tabs, the accordion, the progress bar and the alert of the "Widgets" page |
| `examples/templates-and-roles.feature` | A saved section inserted into a page, and the contributor kept out of the builder |

## Run them

```bash
cd ~/workspace/<folder>
bash cmd-tools-testing.sh <site> --dry-run --path tests/features/<name>.feature
bash cmd-tools-testing.sh <site> --run --path tests/features/<name>.feature
bash cmd-tools-testing.sh <site> --run --tags "@critical"
```

## Traps found on a real site

- **The page is locked while somebody edits it.** A page another account opened a moment before asks
  to "Take Over": the pack answers it. Do not open the same page in two scenarios at once.
- **Change new pages, not the test content.** `Given I am editing a new page "Suite <x>" in the
  builder` makes a draft and deletes it after the scenario.
- **Two widgets share a name.** The panel has a plain "Heading" and one of the new kind; the plain one
  is taken unless the step names the group.
- **The counter counts when it is seen.** `the counter ... should reach` scrolls it into view and waits
  for its end value.
- **Paid widgets are listed with a lock.** `the widgets panel should not list "Countdown"` passes on the
  free plugin: a locked widget does not count.

## The book

For any automated functional testing in this work (a Gherkin feature, a step definition, choosing a
step, a test run and its failures), read the book *Automated Functional Testing Recipes* first.

- **Where.** Use the first that exists: `.claude/automated-functional-testing-recipes/` in the project,
  `~/.claude/automated-functional-testing-recipes/` (installed by webship/webship-js-ai-agent,
  webship/webship-js-skills or webship/ai-agents), or
  https://github.com/webship/webship-js-ai-agent/tree/2.0.x/automated-functional-testing-recipes
- **How.** Its `README.md` first, then the chapter that matches the task (one file per chapter,
  named by its subject), not the single complete file.
- **Which wins.** The installed webship-js package and the step pack are the source of truth for
  step phrasing. When they differ from the book, follow them and say so.
- **For Elementor.** Start with `ch37-iframe-testing.md` (the page in the builder is a frame),
  `ch42-pointer-actions.md` (a widget is dragged into the page), `ch07-waiting-dynamic-content.md` (the
  builder loads and saves in place) and `ch10-authentication-authorization.md` (the accounts and the
  role manager).
