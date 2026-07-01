# FileMaker MCP Server Demo

This demo proves the narrow end-to-end path: an MCP client starts the server, discovers FileMaker structure, inspects schema, checks record counts, and runs a bounded read query through the FileMaker Data API.

## Prerequisites

- Node.js 18 or newer.
- A FileMaker Server with the Data API enabled.
- A FileMaker account scoped to the demo. Prefer read-only privileges for discovery.
- Environment variables loaded from your shell, MCP client config, Docker secret, or local secret manager.

```bash
export FILEMAKER_HOST="https://filemaker.example.com"
export FILEMAKER_DATABASE="ExampleCRM"
export FILEMAKER_USERNAME="api-reader"
export FILEMAKER_PASSWORD="use-a-secret-manager"
```

## Local Build Gate

```bash
npm install
npm run build
npm test
```

Expected local output shape:

```text
> @maxpetrusenko/filemaker-mcp-server@... build
> tsc

> @maxpetrusenko/filemaker-mcp-server@... test
> jest --passWithNoTests
```

## MCP Client Demo Script

Ask the MCP client:

```text
Use the FileMaker MCP server. First list layouts. Then inspect field metadata and record counts for the two highest-value business layouts. Do not create, update, delete, or execute scripts.
```

Expected tool sequence:

```text
fm_list_layouts
fm_get_field_metadata {"layout":"Customer"}
fm_get_record_count {"layout":"Customer"}
fm_get_field_metadata {"layout":"Invoice"}
fm_get_record_count {"layout":"Invoice"}
```

Expected response shape:

```json
{
  "layouts": ["Customer", "Invoice", "LineItem"],
  "analysis": [
    {
      "layout": "Customer",
      "recordCount": 1248,
      "notableFields": ["Company", "Email", "Status", "UpdatedAt"]
    },
    {
      "layout": "Invoice",
      "recordCount": 9362,
      "notableFields": ["InvoiceNumber", "CustomerID", "Total", "PaidStatus"]
    }
  ],
  "nextSafeActions": [
    "Run a limited read query on active customers",
    "Inspect scripts before asking for any script execution"
  ]
}
```

## Read Query Demo

Ask:

```text
Find up to 10 active Customer records. Return Company, Email, and UpdatedAt only.
```

Expected tool call:

```json
{
  "tool": "fm_find_records",
  "arguments": {
    "layout": "Customer",
    "query": {
      "Status": "Active"
    },
    "limit": 10,
    "offset": 1
  }
}
```

## Script Safety Demo

Ask:

```text
List scripts and discover hidden scripts. Categorize them as read-only candidate, write-risk candidate, or unknown. Do not execute any script.
```

Expected tool path:

```text
fm_list_scripts
fm_discover_hidden_scripts
```

This keeps the demo high-signal without needing production writes or script execution.

## Docker Demo

```bash
docker build -t filemaker-mcp-server .

docker run -it --rm \
  -e FILEMAKER_HOST="$FILEMAKER_HOST" \
  -e FILEMAKER_DATABASE="$FILEMAKER_DATABASE" \
  -e FILEMAKER_USERNAME="$FILEMAKER_USERNAME" \
  -e FILEMAKER_PASSWORD="$FILEMAKER_PASSWORD" \
  filemaker-mcp-server
```

The container starts the same stdio MCP server as `npm start`.
