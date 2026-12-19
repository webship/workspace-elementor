@elementor
Feature: The free widgets on the page a visitor sees

  Scenario: Tabs, the accordion, the progress bar and the alert
    Given I am an anonymous user
    And I go to "/widgets/"
    When I open the "Features" tab of the page
    Then the "Features" tab should be open
    And the open tab should show "Drag, drop and publish."
    When I open the "Returns" accordion item
    Then the "Returns" accordion item should be open with "Returns are free for thirty days."
    And the progress bar "Design" should be at 75%
    When I dismiss the "Planned maintenance" alert box
    Then I should not see the "Planned maintenance" alert box
