# Syncfusion® React Workflow Designer Showcase

A standalone React showcase for the Syncfusion® Essential JS 2 Workflow Designer: template gallery (Inventory, Support ticket, Incident commander), Create from Scratch, AI Assist and an execution Monitor. The Fluent 2 theme comes from `@syncfusion/ej2-fluent2-theme` and is imported in `src/App.css`.

## Getting Started

Prerequisite: Node.js >= 18.0.0

```bash
npm install
npm start      # development
npm run build  # production build into dist/
```

## Configuring endpoints

All environment-specific URLs live in one file: `src/services/sample-config.ts`.

| Setting | Default | Purpose |
| --- | --- | --- |
| `backendBaseUrl` | `http://localhost:62870` on localhost, otherwise `https://ej2services.syncfusion.com` | ASP.NET Core API for the Inventory and Support templates |
| `aiAssistUrl` | empty | AI Assist service |

To change them, edit the defaults in that file, or set `BACKEND_BASE_URL` / `AI_ASSIST_URL` environment variables at build time (wired in `webpack.config.js`).

## Project structure

- `src/App.tsx` - routes (`#/`, `#/build/:templateId`, `#/monitor`) and app shell
- `src/components` - Header, Home (gallery), Studio (Workflow Designer via `@syncfusion/ej2-react-workflow-designer`), Monitor, Dialog, Feedback
- `src/templates` - Inventory, Support ticket and Incident commander templates (workflow JSON, step cards, dialogs)
- `src/services` - backend access, run recorder, storage, notifications
