# Files.fm MCP Server

<p align="center"><img src="logo.png" alt="Files.fm logo" width="160" height="160"></p>

[![Glama MCP connector](https://glama.ai/mcp/connectors/fm.files/filesfm/badges/score.svg)](https://glama.ai/mcp/connectors/fm.files/filesfm)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Files.fm** is an EU-based cloud storage and file-sharing service that has been developing SaaS software and secure data storage since 2007. The official **Files.fm MCP connector** lets AI assistants such as ChatGPT, Claude, Cursor, Gemini CLI and Cline work with your Files.fm files and folders, and, for organizations that use them, with Files.fm DMS (document management) records and the Files.fm calendar.

Files.fm hosts the MCP server. There is nothing to deploy: add one address to your AI client and sign in.

- **MCP endpoint:** `https://files.fm/mcp`
- **Same server, alternate addresses:** `https://api.files.fm/api/mcp`, `https://files.fm/api/mcp`, and the Failiem.lv addresses `https://failiem.lv/mcp`, `https://api.failiem.lv/api/mcp`, `https://failiem.lv/api/mcp`
- **Transport:** Streamable HTTP (JSON-RPC 2.0 over `POST`)
- **Server version:** 1.2.0 (`filesfm-hosted-mcp`), 69 tools

Use one address per connection, because clients store the sign-in per URL. Opening the URL in a browser returns `405` with connection instructions; that is normal, because MCP clients use POST.

> **Note:** Files.fm (files.fm) is not affiliated with Files.com. This repository documents the official hosted Files.fm MCP server and contains a small optional stdio bridge for clients that cannot connect to remote servers.

## Contents

- [Hosted vs. local (stdio) use](#hosted-vs-local-stdio-use)
- [Authentication](#authentication)
- [Client setup](#client-setup)
- [Local stdio bridge](#local-stdio-bridge-filesfm-mcp-npm-package)
- [Tools](#tools)
- [Resources](#resources)
- [Security and limits](#security-and-limits)
- [Documentation](#documentation)
- [Repository contents](#repository-contents)
- [License and trademarks](#license-and-trademarks)

## Hosted vs. local (stdio) use

**Hosted (recommended).** Clients that support remote MCP servers over Streamable HTTP connect directly to `https://files.fm/mcp`. OAuth sign-in works in this mode.

**Local stdio bridge.** Some clients only launch local stdio servers. For them this repository ships `filesfm-mcp`, a thin TypeScript bridge that forwards stdio messages to the hosted server. The bridge authenticates with a Files.fm API key (see below); it does not perform OAuth.

## Authentication

Private tools need one of:

1. **OAuth sign-in (recommended, hosted connections).** Add the server without a credential header. The client discovers the Files.fm authorization server, registers itself, and opens the Files.fm sign-in and consent page. Any confirmed (email-activated) Files.fm account can connect, including free accounts.
   - Scopes: `files:read` (always included), `files:write`, `files:delete` (separate approval for moving to the recycle bin and replacing content), plus `dvs:*` for DMS and `calendar:*` for calendars.
   - You can review or remove connections in Account → Connected apps (`https://files.fm/account#connected_apps`).
2. **API key (fallback, and the method used by the stdio bridge).** Create a key of type `API` or `ALL` at `https://files.fm/account#api_keys` and send it as:

   ```http
   Authorization: Bearer <user_id>:<api_token>
   ```

   API keys are available on paid plans and business accounts. A key has your account's full rights, so keep it private and never put it in a URL.

The public documentation tools (`filesfm_search_docs`, `filesfm_get_doc`) and tool discovery work without any credentials.

In business accounts, the company administrator can turn MCP access or API keys off for some or all users.

## Client setup

### Claude (Claude.ai and Claude Desktop)

1. Open **Settings → Connectors** and add a **custom connector**.
2. Enter the URL `https://files.fm/mcp`.
3. Click **Connect** and sign in to Files.fm (OAuth).

Menu names can differ between Claude apps and plans.

### Claude Code

```bash
claude mcp add --transport http filesfm https://files.fm/mcp
```

Then run `/mcp`, choose **Authenticate** and finish the sign-in in your browser.

With an API key instead of sign-in:

```bash
claude mcp add --transport http filesfm https://files.fm/mcp \
  --header "Authorization: Bearer ${FILESFMMCP_BEARER_TOKEN}"
```

### Claude Desktop (local stdio config)

Claude Desktop connects to remote servers through the connector UI above. If you prefer the local config file (`claude_desktop_config.json`), use the stdio bridge:

```json
{
  "mcpServers": {
    "filesfm": {
      "command": "npx",
      "args": ["-y", "filesfm-mcp"],
      "env": {
        "FILESFM_USER_ID": "<user_id>",
        "FILESFM_API_TOKEN": "<api_token>"
      }
    }
  }
}
```

### Cursor

Add `https://files.fm/mcp` as a remote server without a credential header. Cursor opens the Files.fm sign-in when needed. In `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "filesfm": {
      "url": "https://files.fm/mcp"
    }
  }
}
```

API-key alternative:

```json
{
  "mcpServers": {
    "filesfm": {
      "url": "https://files.fm/mcp",
      "headers": {
        "Authorization": "Bearer ${env:FILESFMMCP_BEARER_TOKEN}"
      }
    }
  }
}
```

If private tools answer `401` and Cursor does not open the sign-in page, use the API-key configuration.

### VS Code (GitHub Copilot)

Create `.vscode/mcp.json` in your workspace, or run **MCP: Open User Configuration**:

```json
{
  "servers": {
    "filesfm": {
      "type": "http",
      "url": "https://files.fm/mcp"
    }
  }
}
```

VS Code prompts you to sign in to Files.fm. After adding or authenticating the server, run **Developer: Reload Window** if the Files.fm tools do not appear.

### ChatGPT

In ChatGPT, add a custom connector (MCP server) with the address `https://files.fm/mcp` and choose OAuth, then sign in to Files.fm and approve only the access you need. On Business and Enterprise plans a workspace admin may have to add it first. ChatGPT asks for confirmation before changes; after a connector update, refresh its tool list.

### Gemini CLI

Add the server to `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "filesfm": {
      "httpUrl": "https://files.fm/mcp"
    }
  }
}
```

Or install this repository as a Gemini CLI extension:

```bash
gemini extensions install https://github.com/filesdotfm/filesfm-mcp
```

### Cline

In Cline's MCP settings (`cline_mcp_settings.json`), add a remote server:

```json
{
  "mcpServers": {
    "filesfm": {
      "type": "streamableHttp",
      "url": "https://files.fm/mcp"
    }
  }
}
```

If your Cline version cannot complete the OAuth sign-in, use the stdio bridge (see [llms-install.md](llms-install.md)).

### Windsurf

In `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "filesfm": {
      "serverUrl": "https://files.fm/mcp"
    }
  }
}
```

### Generic Streamable HTTP client

Any MCP client that supports remote Streamable HTTP servers can connect with:

```text
URL:  https://files.fm/mcp
Auth: OAuth (recommended), or header  Authorization: Bearer <user_id>:<api_token>
```

## Local stdio bridge (filesfm-mcp npm package)

The `filesfm-mcp` package in this repository is a minimal stdio-to-Streamable-HTTP bridge built on the official MCP TypeScript SDK. It forwards every JSON-RPC message to `https://files.fm/mcp` and adds no tools of its own.

Requirements: Node.js 18 or newer.

```bash
npx -y filesfm-mcp
```

Environment variables:

| Variable | Purpose |
| --- | --- |
| `FILESFM_USER_ID` | Files.fm user ID of your API key |
| `FILESFM_API_TOKEN` | Files.fm API token (type `API` or `ALL`) |
| `FILESFM_MCP_URL` | Optional endpoint override (default `https://files.fm/mcp`) |

When both `FILESFM_USER_ID` and `FILESFM_API_TOKEN` are set, the bridge sends `Authorization: Bearer <FILESFM_USER_ID>:<FILESFM_API_TOKEN>`. Without them, only the public documentation tools work.

Generic stdio client configuration:

```json
{
  "mcpServers": {
    "filesfm": {
      "command": "npx",
      "args": ["-y", "filesfm-mcp"],
      "env": {
        "FILESFM_USER_ID": "<user_id>",
        "FILESFM_API_TOKEN": "<api_token>"
      }
    }
  }
}
```

### Docker

```bash
docker build -t filesfm-mcp https://github.com/filesdotfm/filesfm-mcp.git
```

```json
{
  "mcpServers": {
    "filesfm": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "-e", "FILESFM_USER_ID", "-e", "FILESFM_API_TOKEN", "filesfm-mcp"],
      "env": {
        "FILESFM_USER_ID": "<user_id>",
        "FILESFM_API_TOKEN": "<api_token>"
      }
    }
  }
}
```

Use `-i` and never `-t`.

### Development

```bash
npm ci
npm run build
npm run smoke   # initialize + tools/list + public docs search against the live server
```

## Tools

The hosted server exposes 69 tools (server version 1.2.0). Every tool has a title and `readOnlyHint` / `destructiveHint` annotations. Which tools you can use depends on the scopes you approved and your account permissions.

### Files and folders: read and search (9)

| Tool | Description |
| --- | --- |
| `filesfm_get_root_folder` | Metadata of your root folder |
| `filesfm_list_folder` | List files and child folders, with sorting, filtering and paging |
| `filesfm_get_folder_info` | Metadata of one folder |
| `filesfm_get_file_info` | Metadata of one file (photo size and camera data when known) |
| `filesfm_read_file` | Read file content (text inline, small binary as base64) |
| `filesfm_search_files` | Search visible files and folders by name, description, tags, text and more |
| `filesfm_get_file_feedback` | Likes and comments of one file |
| `filesfm_list_folder_feedback` | Files in a folder or gallery that viewers liked or commented on |
| `filesfm_list_recent_feedback` | Files most recently liked or commented |

### Files and folders: organize (11)

| Tool | Description |
| --- | --- |
| `filesfm_create_folder` | Create a folder (private by default) |
| `filesfm_upload_file` | Save a new file from text or base64 (up to 10 MiB); never overwrites |
| `filesfm_import_file` | Import a new file from a public HTTPS URL (up to 100 MiB) |
| `filesfm_rename_file` | Rename a file |
| `filesfm_rename_folder` | Rename a folder |
| `filesfm_move_file` | Move a file to another folder |
| `filesfm_move_folder` | Move a folder |
| `filesfm_move_items` | Move up to 100 files and folders in one call |
| `filesfm_delete_file` | Move a file to the recycle bin (needs `files:delete`) |
| `filesfm_delete_folder` | Move a folder to the recycle bin (needs `files:delete`) |
| `filesfm_replace_file` | Replace a file's content, keeping its name and hash (needs `files:delete`) |

The MCP connector cannot change file sharing settings or transfer ownership.

### Documentation (2, public)

| Tool | Description |
| --- | --- |
| `filesfm_search_docs` | Search the Files.fm REST, DMS, MCP and DAV documentation |
| `filesfm_get_doc` | Read one complete documentation page or the OpenAPI specification |

### DMS / DVS records (14)

For organizations that use Files.fm DMS: tasks, projects, contracts, invoices, CRM deals and other registers.

| Tool | Description |
| --- | --- |
| `filesfm_dvs_list_sections` | List available DMS registers |
| `filesfm_dvs_get_fields` | Fields, types and dropdown options of a register |
| `filesfm_dvs_get_users` | Users that can be assigned in a register |
| `filesfm_dvs_search_users` | Find organization users (for mentions) |
| `filesfm_dvs_list_documents` | List and filter records |
| `filesfm_dvs_get_document` | Read one record |
| `filesfm_dvs_get_comments` | Read record comments |
| `filesfm_dvs_get_history` | Change history of a record |
| `filesfm_dvs_create_document` | Create a record |
| `filesfm_dvs_update_document` | Update record fields |
| `filesfm_dvs_create_task` | Create a task |
| `filesfm_dvs_update_task` | Update a task |
| `filesfm_dvs_add_comment` | Add a comment |
| `filesfm_dvs_set_project_members` | Replace project managers and participants (needs `dvs:manage_access`) |

### DMS attachments (2)

| Tool | Description |
| --- | --- |
| `filesfm_dvs_upload_file` | Attach a new file to a DMS record |
| `filesfm_dvs_replace_file` | Replace the content of a file attached to a DMS record |

### DMS email mailings (20)

| Tool | Description |
| --- | --- |
| `filesfm_dvs_list_email_drafts` | List your drafts |
| `filesfm_dvs_get_email_draft` | Read a draft |
| `filesfm_dvs_save_email_draft` | Create or update a draft |
| `filesfm_dvs_list_email_preparations` | List paused preparations |
| `filesfm_dvs_get_email_preparation` | Read a paused preparation |
| `filesfm_dvs_save_email_preparation` | Update a preparation |
| `filesfm_dvs_count_email_recipients` | Count recipients of a draft |
| `filesfm_dvs_get_email_quota` | Monthly email limit and remaining count |
| `filesfm_dvs_search_email_addresses` | Search the address book |
| `filesfm_dvs_list_email_addresses` | List the address book |
| `filesfm_dvs_save_email_address` | Add an address-book entry |
| `filesfm_dvs_list_email_lists` | List recipient lists |
| `filesfm_dvs_save_email_list` | Create or rename a recipient list |
| `filesfm_dvs_set_email_list_members` | Replace the addresses of a list |
| `filesfm_dvs_list_email_mailings` | List mailings and their state |
| `filesfm_dvs_get_email_mailing` | Read one mailing with delivery counters |
| `filesfm_dvs_list_email_revisions` | Saved content versions of a mailing |
| `filesfm_dvs_send_email_test` | Send a draft to your own account email only |
| `filesfm_dvs_queue_email` | Queue a draft for sending (needs `dvs:email_send`) |
| `filesfm_dvs_cancel_email_mailing` | Cancel a mailing (needs `dvs:email_send`) |

### Calendar (11)

| Tool | Description |
| --- | --- |
| `filesfm_calendar_list_calendars` | Your calendars and calendars shared with you |
| `filesfm_calendar_list_events` | Events in a time range |
| `filesfm_calendar_get_event` | One event or occurrence |
| `filesfm_calendar_create_event` | Create an event |
| `filesfm_calendar_update_event` | Update an event |
| `filesfm_calendar_delete_event` | Delete an event or series |
| `filesfm_calendar_create_calendar` | Create a private calendar |
| `filesfm_calendar_update_calendar` | Rename or recolor a calendar |
| `filesfm_calendar_get_sharing` | Members and public link of a calendar |
| `filesfm_calendar_change_sharing` | Change calendar members or public link (needs `calendar:manage_access`) |
| `filesfm_calendar_delete_calendar` | Delete a calendar with all its events |

## Resources

- Documentation resources: `filesfm-docs://README.md`, `filesfm-docs://filesfm_api_v2.md` and other docs (public).
- Resource templates: `filesfm://folder/{folder_hash}` and `filesfm://file/{file_hash}`.

## Security and limits

- The assistant always works within your account permissions and the scopes you approved.
- Deleted files and folders go to the recycle bin; they are not destroyed.
- Password-protected folders that are not yours or shared with you cannot be opened.
- Inline uploads are limited to 10 MiB decoded; URL imports to 100 MiB.
- Rate limits apply per user/token for private tools and per IP for public tools.
- Content you ask an AI assistant to read is processed by your AI provider under its own terms.

## Documentation

- Files.fm MCP connector guide: <https://files.fm/api/docs/filesfm_mcp.md>
- Files.fm API and MCP overview: <https://files.fm/api.php>
- Glama connector listing: <https://glama.ai/mcp/connectors/fm.files/filesfm>
- Blog: [Your AI Assistant Can Now Work With Your Files and Tasks in Files.fm](https://files.fm/blog/ai-assistant-files-and-tasks-files-fm-mcp)
- Support: <https://files.fm/contacts>

## Repository contents

| File | Purpose |
| --- | --- |
| `README.md` | This document |
| `llms-install.md` | Install guide for Cline and other agents |
| `server.json` | Official MCP Registry metadata (`io.github.filesdotfm/filesfm`) |
| `mcp.json` | Remote server config used by the Cursor plugin |
| `.cursor-plugin/plugin.json` | Cursor plugin manifest |
| `.mcp.json` | MCP config used by the Claude Code plugin |
| `.claude-plugin/plugin.json` | Claude Code plugin manifest |
| `gemini-extension.json` | Gemini CLI extension manifest |
| `src/index.ts` | stdio bridge source |
| `Dockerfile` | Container image of the stdio bridge |
| `logo.png`, `logo.svg` | Files.fm logo |

## MCP Registry metadata

```
mcp-name: io.github.filesdotfm/filesfm
```

## License and trademarks

The contents of this repository (documentation, configuration and the stdio bridge) are released under the [MIT License](LICENSE). The hosted Files.fm MCP service itself is operated by Files.fm under the Files.fm terms of service and privacy policy. The Files.fm name and logo are trademarks of Files.fm.
