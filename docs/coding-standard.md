# Coding standard
A document for the coding standard of the project

## General
- Write tests that fail before implementing new or changed logic or a bug fix. Text, name, description and styling changes do not need tests. See docs/testing.md
- Try to build the codebase that is good for testing, dependency injection, pure function,....
- Any code that is  a constant variable, please put them into a general file  for easier configuration if they are used in multiple places.
- Function that is used only in a single class must be written within the class, do not move them outside if they are not used by multiple files/classes/method
- When we have properties, filters, or any parmeters that are predefined set of value, like sorting: alphabetical, reverseaplhabetical,... Please put them in an enum, record, or anything like that. Do not turn them to a string or anything variable like that.
- When coding don't try to overengineer it, try to make ita easeier to read and change in the future
- Please use descriptive wording to name variable and functions, do not use things like "kind" as a name, use "type"

## Frontend:

### Do not use type 'any':
    - When implementing code on the frontend do not use type 'any', instead try to create or reuse any type that is fit for the situation

### Styling:
    - Please use the existing styling and not make your own, even when trying to use a 3rd party library, please try a way to style them like our own