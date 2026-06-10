# Code Style Rules

These are the code-style rules for SellSnap. They exist so the codebase reads the same way no matter who (or which agent) wrote a given file. Consistency matters more than personal preference.

## Language

TypeScript everywhere. No JavaScript files in `app/`, `components/`, or `lib/`. Configuration files like `next.config.mjs` are the only exceptions.

Strict mode is on. Do not disable `strict`, `noImplicitAny`, or `strictNullChecks` to make an error go away. Fix the type instead.

## Naming

- Components are `PascalCase` in `PascalCase.tsx` files. `ProductCard.tsx` exports `ProductCard`.
- Hooks start with `use` and live in `hooks/` or alongside the component that uses them if scoped.
- Utility functions are `camelCase` in `camelCase.ts` files.
- Constants are `SCREAMING_SNAKE_CASE` when they represent fixed configuration values, `camelCase` otherwise.
- Database models in Prisma are `PascalCase` singular: `User`, `Product`, `Order`, `Payment`. Table columns are `snake_case` in the database, mapped to `camelCase` in the Prisma client.
- Boolean variables read as yes/no questions: `isLoading`, `hasError`, `canPublish`, not `loading`, `error`, `publish`.

## File Organization

One component per file. If a helper function is only used inside one component, define it in the same file below the component. If it gets used anywhere else, lift it to `lib/`.

Order inside a component file:
1. Imports (React first, third-party next, local last, separated by blank lines)
2. Types and interfaces
3. Constants
4. The component itself
5. Helper functions used only by this component

## TypeScript

Prefer `type` over `interface` unless you need declaration merging. Keep types close to where they are used. When a type is shared across the app, put it in `types/index.ts` or a domain-specific types file.

Do not use `any`. If you genuinely do not know the shape of something, use `unknown` and narrow it with a type guard. `any` is a last resort.

Use zod for anything that comes from outside the app: form inputs, API request bodies, webhook payloads, environment variables. Do not trust the compiler's types at these boundaries, because the data comes from outside TypeScript's reach.

## React

Write function components, not class components. Use hooks. Destructure props in the function signature. Give every component an explicit return type only when it improves clarity; most of the time inference is fine.

Server components are the default. Add `"use client"` only when the component actually needs interactivity, browser APIs, or client state. If a component is marked `"use client"` but has no `useState`, `useEffect`, `onClick`, or browser-only code, it should not be a client component.

Keep components small. If a component file is longer than about 200 lines, look for pieces to extract.

## Formatting

Prettier handles formatting. Do not argue with it. The config lives at the project root. Two-space indentation, single quotes for strings, semicolons required, trailing commas where valid.

Imports are sorted: Node built-ins, then third-party packages, then local imports (aliased with `@/`), with a blank line between each group. The ESLint config enforces this.

## Comments

Do not add comments unless explicitly requested by the developer. The code should be self-explanatory.

## Error Handling

Use try/catch around anything that can throw: database calls, network calls, JSON parsing. Catch the error, log it with enough context to debug, and return the structured error response defined in `architecture.md`.

Never swallow errors silently. A bare `catch (e) {}` with no log and no rethrow is a bug waiting to happen.

Never expose raw error messages to the end user. They may contain stack traces, file paths, or database details that should not leak.

## Async Code

Prefer `async`/`await` over `.then()` chains. It reads better and makes error handling cleaner.

Do not fire off a promise without awaiting it unless you mean to run something in the background.

## Imports

Use the `@/` alias for local imports. `import { Button } from '@/components/ui/Button'`, not `import { Button } from '../../../components/ui/Button'`.

Do not import from `app/` into `components/` or `lib/`. Dependencies flow one way: `lib` is the foundation, `components` sits on top of `lib`, and `app` sits on top of both.

## Styling

Use CSS Modules with design tokens. Each component has a corresponding `.module.css` file that consumes the design tokens from `tokens/colors.css` and `tokens/typography.css`.

Example: `ProductCard.tsx` imports styles from `ProductCard.module.css`.

Use CSS custom properties for colors, spacing, and typography from the design tokens. Never hardcode values.

## What Not to Do

- Do not add Lodash. Modern JavaScript handles most of what people used Lodash for.
- Do not add Moment. Use `date-fns` if you need date handling.
- Do not add Tailwind. Use CSS Modules with design tokens.
- Do not add a component library (MUI, Chakra, Ant). We build our own with CSS Modules following `design-system.md`.
- Do not add dependencies without discussing with the developer. Every dependency is a long-term cost.