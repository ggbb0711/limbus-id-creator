# Coding standard
A document for the coding standard of the project

## General
- Write tests that fail before implementing new or changed logic or a bug fix. Text, name, description and styling changes do not need tests. See docs/testing.md
- Try to build the codebase that is good for testing, dependency injection, pure function,....
- Any code that is  a constant variable, please put them into a general file  for easier configuration if they are used in multiple places.
- Function that is used only in a single class must be written within the class, do not move them outside if they are not used by multiple files/classes/method
- When we have properties, filters, or any parmeters that are predefined set of value, like sorting: alphabetical, reverseaplhabetical,... Please put them in an enum, record, or anything like that. Do not turn them to a string or anything variable like that.
- Do not over-engineer. Write code that is easy to read and easy to change later.
- Use descriptive names for variables and functions. Do not use vague words like "kind" as a name, use "type" instead.
- Keep one source of truth for shared data. When something is used in many places (a custom status effect, an image), store it once and store only its id or url everywhere else. Do not copy its data into each place that uses it.
- Compute data that can be derived from other data (for example where a custom effect is used) when it is needed, instead of storing it and keeping it in sync.

## Frontend:

### Do not use type 'any':
    - When implementing code on the frontend do not use type 'any', instead try to create or reuse any type that is fit for the situation

### Shared constants:
    - Constants shared across features go in `config/` (for example `config/cardHtml.ts` for the `data-*` attribute names used in card html). Constants of a single feature go in that feature's `constants.ts`.

### Shared data in components:
    - Give components shared data through a context or a Redux selector, and look it up by id where it is shown. For example status effects in skill text are stored as ids and drawn from `StatusEffectContext`.

### Styling:
    - Please use the existing styling and not make your own, even when trying to use a 3rd party library, please try a way to style them like our own
    - A component rendered outside the page tree (a portal into `document.body`, such as a dialog) does not inherit page styles. Set its font and other base styles on the component itself.

### Accessibility:
    - Every input and editor must have an accessible name (a label or `aria-labelledby`), so it can be used with a screen reader and queried by role in tests.
