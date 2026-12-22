# Khamara documentation

Written for developers working on the store. The long product spec is
[Khamara-store-documentation.md](../Khamara-store-documentation.md); these files describe what the code does today.

| File                                             | What it covers                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| [architecture.md](architecture.md)               | How the parts fit together, data flow, the money and stock rules                |
| [frontend.md](frontend.md)                       | The Next.js app: routes, folders, state, i18n and RTL, design tokens, mock mode |
| [api.md](api.md)                                 | The Express API: conventions, auth, every route, errors, rate limits            |
| [shared-and-database.md](shared-and-database.md) | `@abaya/shared` and `@abaya/db`: schemas, types, permissions, data model        |
| [admin.md](admin.md)                             | The admin dashboard: pages, permissions, the PIN, order editing, returns        |
| [development.md](development.md)                 | Setup, environment variables, scripts, tests, adding a feature, deploying       |

Start with `architecture.md`, then the file for the part you are changing.
