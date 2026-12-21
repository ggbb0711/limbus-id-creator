# Testing

A document on when and how to write tests in the project

Tests are there to protect logic and behavior, not to raise coverage. Do not write a test for every change. Write tests for the core logic and its edge cases.

## When to write a test

- New or changed logic: branching, calculations, parsing, formatting, validation, state transitions (slices, hooks), service and repository rules, permission checks, error handling.
- Bug fixes: write a test that fails because of the bug before fixing it.
- Edge cases of that logic: empty, null or undefined input, limits and boundaries, duplicates, invalid input, not found, forbidden, ordering where it matters.

## When not to write a test

- Changing text, titles, names, labels, descriptions, copy, blog content or metadata strings.
- Styling, CSS or layout changes.
- Renames or moves that do not change behavior. Update the existing tests so they still pass, do not add new ones.
- Constants or config values, unless some logic depends on them.
- Plain markup with no logic, simple pass-through wiring, DTOs and types.
- Behavior of third-party libraries.

## How to write tests

- Test behavior through the public API, not private details.
- One behavior per test, with a name that says what it checks.
- Keep the number of tests small: one for the normal path, then one per edge case. Use `it.each` (Jest) or `[Theory]` (xUnit) for input variations instead of copying tests.
- Do not assert on exact copy, CSS classes or snapshots. Query elements by role or label.
- Only mock the boundaries: APIs, repositories, storage, time.
- If code is hard to test, make it easier to test (pure functions, dependency injection) as described in docs/coding-standard.md.

## Where tests go and how to run them

Frontend: Jest with Testing Library, co-located next to the source as `X.test.ts(x)`. Example: `id-creator/src/utils/canAddTag.test.ts`.

Backend: xUnit with Moq in `id-creator-server/Server.Tests/`, mirroring the `Server/` path, named `<ClassName>Test.cs`. Example: `Server.Tests/Features/Post/Service/PostServiceTest.cs`.

See docs/folder-structure.md for placement.

Run a single file or class from the repo root:

    npm run frontend:test -- path/to/file.test.ts
    npm run backend:test -- --filter "FullyQualifiedName~ClassOrMethodName"
