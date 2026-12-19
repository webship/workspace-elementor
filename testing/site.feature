@elementor
Feature: A site made with the page builder
  The first feature of a site built with cmd-elementor-project.sh --install --add-users --sample-content: the
  page a visitor sees, the builder as the editor, and the contributor the role manager keeps out.

  @critical
  Scenario: A visitor sees the page made with the builder
    Given I am an anonymous user
    And I go to "/widgets/"
    Then the page should be made with the page builder
    And the "Heading" widget should show "Widgets"
    When I open the "Features" tab of the page
    Then the open tab should show "Drag, drop and publish."
    And the progress bar "Design" should be at 75%

  @critical
  Scenario: The editor opens a page in the builder
    Given I am a logged in user with the "editor" user
    Then the pages list should offer the builder for "Widgets"
    When I open the page "Builder Playground" in the builder
    Then I should see the page builder editing "Builder Playground"
    And the "Heading" widget should show "Playground heading"
    And the builder should not have unsaved changes

  Scenario: The author opens their own post in the builder
    Given I am a logged in user with the "author" user
    When I open the post "Author notes" in the builder
    Then I should see the page builder editing "Author notes"

  @js-off
  Scenario: The contributor is kept out of the builder
    Given I am a logged in user with the "contributor" user
    Then the posts list should not offer the builder for "Contributor draft"
    And the builder should be refused for the post "Contributor draft"
