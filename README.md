# FileMaker MCP Server

Production MCP bridge that lets AI tools inspect and operate FileMaker databases through the FileMaker Data API.

## What This Proves

- Practical AI tooling integration: Claude Desktop or any MCP client can discover FileMaker layouts, scripts, schema, record counts, and records through typed tool contracts.
- Legacy system bridge: a Node.js/TypeScript MCP server wraps FileMaker Data API sessions, find/create/update/delete calls, script execution, metadata, bulk operations, and defensive error messages.
- Operator-ready packaging: local `npx`, Docker, Docker Compose, TypeScript build, Jest smoke gate, and environment-only auth with no secrets committed.

![FileMaker MCP Server workflow](docs/assets/filemaker-mcp-server-workflow-poster.png)

[Watch the 8-second workflow video](docs/assets/filemaker-mcp-server-workflow.mp4)

![FileMaker MCP bridge architecture](docs/assets/filemaker-mcp-bridge.svg)

## Fast Run

```bash
npm install
npm run build

FILEMAKER_HOST="https://filemaker.example.com" \
FILEMAKER_DATABASE="ExampleCRM" \
FILEMAKER_USERNAME="api-reader" \
FILEMAKER_PASSWORD="use-a-secret-manager" \
npm start
```

The server runs over stdio for MCP clients. It does not expose your FileMaker credentials to the model as prompts; credentials stay in the process environment or MCP client config.

## Demo

Install directly in Claude Desktop, Cursor, or another MCP client:

```json
{
  "mcpServers": {
    "filemaker": {
      "command": "npx",
      "args": ["-y", "@maxpetrusenko/filemaker-mcp-server@latest"],
      "env": {
        "FILEMAKER_HOST": "https://filemaker.example.com",
        "FILEMAKER_DATABASE": "ExampleCRM",
        "FILEMAKER_USERNAME": "api-reader",
        "FILEMAKER_PASSWORD": "stored-outside-git"
      }
    }
  }
}
```

High-signal prompts to run from the MCP client:

```text
List FileMaker layouts, then get field metadata and record counts for the Customer and Invoice layouts.

Find active customer records in the Customer layout where Status is Active. Return only Company, Email, and UpdatedAt.

List scripts, discover hidden scripts, then explain which scripts look safe to execute for read-only reporting.
```

Expected tool path:

```text
fm_list_layouts
fm_get_field_metadata {"layout":"Customer"}
fm_get_record_count {"layout":"Customer"}
fm_list_scripts
fm_discover_hidden_scripts
fm_find_records {"layout":"Customer","query":{"Status":"Active"},"limit":10}
```

More reproducible demo notes: [docs/demo.md](docs/demo.md).

## Architecture

```mermaid
flowchart LR
  Client["AI client\nClaude Desktop, Cursor, Codex"] --> MCP["FileMaker MCP Server\nstdio transport"]
  MCP --> Auth["Session auth\n/fmi/data/v1/databases/:db/sessions"]
  MCP --> Tools["MCP tools\nCRUD, discovery, scripts, metadata"]
  Tools --> API["FileMaker Data API"]
  API --> DB["FileMaker Server\nlayouts, records, scripts"]
  Tools --> OptionalGit["Optional Git export\nlayout/script snapshots"]
  MCP --> Runtime["Runtime gates\nTypeScript, Jest, Docker"]
```

Request lifecycle:

1. MCP client starts the server with FileMaker host, database, username, and password in environment variables.
2. The model requests available tools through MCP `tools/list`.
3. The user asks for a database task, for example schema discovery or record count analysis.
4. The server authenticates against the FileMaker Data API and stores the session token in memory.
5. The chosen tool calls the FileMaker Data API endpoint for layouts, scripts, metadata, records, or script execution.
6. The server returns structured JSON/text back through MCP.
7. Optional Git tools can export FileMaker components into a repo for diff and version review.

## Core Workflows

| Workflow | Tools | What an AI assistant can do |
| --- | --- | --- |
| Database discovery | `fm_list_layouts`, `fm_list_scripts`, `fm_discover_hidden_scripts`, `fm_list_value_lists` | Build a map of a FileMaker solution before touching data. |
| Schema and metadata | `fm_get_layout_metadata`, `fm_get_field_metadata`, `fm_global_search_fields` | Explain fields, portals, relationships, and layout-specific data shape. |
| Record counts and search | `fm_get_record_count`, `fm_find_records`, `fm_search_across_fields`, `fm_global_search_data` | Size tables, inspect data, and answer operational questions. |
| Script operations | `fm_execute_script`, `fm_discover_hidden_scripts` | Run named scripts when the operator grants permission. |
| Data API operations | `fm_create_record`, `fm_update_record`, `fm_delete_record`, `fm_api_batch_operations`, `fm_api_paginated_query`, `fm_api_bulk_import`, `fm_api_bulk_export`, `fm_api_data_sync` | Move from read-only discovery to controlled write or sync flows. |
| Performance and debug | `fm_analyze_performance`, `fm_analyze_portal_data`, `fm_debug_*`, `fm_api_performance_monitor`, `fm_api_rate_limit_handler`, `fm_api_cache_management` | Diagnose slow layouts, script risk, and Data API behavior. |
| Version control bridge | `fm_git_export_layout`, `fm_git_export_script`, `fm_git_status`, `fm_git_diff`, `fm_git_commit_changes`, `fm_git_push_changes`, `fm_git_pull_changes` | Snapshot FileMaker artifacts into Git for reviewable change history. |

## Safe Auth Setup

Use a FileMaker account scoped for the job. For exploration demos, prefer a read-only privilege set that can access only the layouts and scripts needed.

Required variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `FILEMAKER_HOST` | yes | FileMaker Server base URL, for example `https://filemaker.example.com`. |
| `FILEMAKER_DATABASE` | yes | Hosted database name. |
| `FILEMAKER_USERNAME` | yes | FileMaker Data API user. |
| `FILEMAKER_PASSWORD` | yes | Password loaded from your MCP client, shell, Docker secret, or secret manager. |
| `FILEMAKER_GIT_REPO_PATH` | no | Local repo path for optional FileMaker layout/script export tools. |

Do not put real passwords in README examples, screenshots, prompts, or committed config files.

## Docker

```bash
docker build -t filemaker-mcp-server .

docker run -it --rm \
  -e FILEMAKER_HOST="https://filemaker.example.com" \
  -e FILEMAKER_DATABASE="ExampleCRM" \
  -e FILEMAKER_USERNAME="api-reader" \
  -e FILEMAKER_PASSWORD="use-a-secret-manager" \
  filemaker-mcp-server
```

Docker Compose reads the same environment variables:

```bash
FILEMAKER_HOST="https://filemaker.example.com" \
FILEMAKER_DATABASE="ExampleCRM" \
FILEMAKER_USERNAME="api-reader" \
FILEMAKER_PASSWORD="use-a-secret-manager" \
docker compose up --build
```

## Development

```bash
npm install
npm run build
npm test
```

Package scripts:

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile TypeScript to `dist/`. |
| `npm start` | Run the built MCP server over stdio. |
| `npm run dev` | Run `src/index.ts` through `ts-node`. |
| `npm test` | Run Jest. Current config allows a smoke pass when no tests exist. |

## Evidence

- Demo script: [docs/demo.md](docs/demo.md)
- Workflow poster: [docs/assets/filemaker-mcp-server-workflow-poster.png](docs/assets/filemaker-mcp-server-workflow-poster.png)
- Workflow video: [docs/assets/filemaker-mcp-server-workflow.mp4](docs/assets/filemaker-mcp-server-workflow.mp4)
- Runtime entrypoint: `src/index.ts`
- Main MCP implementation: `src/filemaker-mcp.ts`
- Docker package: `Dockerfile`, `docker-compose.yml`
- TypeScript/Jest setup: `package.json`, `tsconfig.json`, `jest.config.js`

## Tradeoffs

- The MCP server is stdio-first, which fits desktop AI tools. The Dockerfile exposes port `3000` for future web transport work, but current MCP operation does not require an HTTP server.
- The best first demo is read-only discovery. Write tools exist, but operators should use least-privilege FileMaker accounts and explicit approval before create/update/delete or script execution.
- Jest currently provides a smoke gate through `--passWithNoTests`; production hardening should add regression tests around tool schemas, auth failures, and Data API request builders.

## License

MIT
