@elementor
Feature: A page built from widgets
  The editor builds a new page in the page builder and a visitor sees it.

  Scenario: A heading and a counter, published and seen
    Given I am a logged in user with the "editor" user
    And I am editing a new page "Suite landing" in the builder
    When I add the "Heading" widget to the page
    And I set the "Title" control to "Welcome to the suite"
    And I open the "Style" tab of the panel
    And I set the "Alignment" control to "Center"
    Then the "Heading" widget should have "text-align" set to "center"
    When I add the "Counter" widget to the page
    And I open the "Content" tab of the panel
    And I set the "Ending Number" control to "42"
    And I set the "Title" control to "Suite counter"
    And I publish the page in the builder
    Then I should see the builder message "Your Page is live"
    When I view the page from the builder
    Then the page should be made with the page builder
    And the counter "Suite counter" should reach "42"
