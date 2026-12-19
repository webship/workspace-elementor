@elementor
Feature: Saved templates and who may use the builder

  Scenario: A saved section inserted into a new page
    Given I am a logged in user with the "editor" user
    And I am editing a new page "Suite templates" in the builder
    When I open the template library in the builder
    And I open the "Templates" tab of the template library
    And I insert the template "Call to action"
    Then the "Heading" widget should show "Ready to start?"

  @js-off
  Scenario: The contributor is kept out of the builder
    Given I am a logged in user with the "contributor" user
    Then the posts list should not offer the builder for "Contributor draft"
    And the builder should be refused for the post "Contributor draft"
