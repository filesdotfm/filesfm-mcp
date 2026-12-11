# Installing the Files.fm MCP server

The official Files.fm MCP server is hosted by Files.fm at `https://files.fm/mcp` (Streamable HTTP). Nothing needs to be downloaded or built to use it.

## Option 1: remote server (recommended)

Add a remote MCP server with this configuration:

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

Then start the Files.fm sign-in (OAuth) from the client if it does not open automatically, and approve the requested access.

If the client cannot complete OAuth, add an API key header instead (API keys are available on paid plans and business accounts, created at https://files.fm/account#api_keys):

```json
{
  "mcpServers": {
    "filesfm": {
      "type": "streamableHttp",
      "url": "https://files.fm/mcp",
      "headers": {
        "Authorization": "Bearer <user_id>:<api_token>"
      }
    }
  }
}
```

## Option 2: local stdio bridge

For clients that only run local stdio servers, use the `filesfm-mcp` npm package from this repository. It needs Node.js 18 or newer:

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

Without `FILESFM_USER_ID` and `FILESFM_API_TOKEN`, only the public documentation tools (`filesfm_search_docs`, `filesfm_get_doc`) work.

## Verify

Ask the assistant to search the Files.fm documentation (public), or, after signing in, to list your root folder. Setup details for each client: https://files.fm/api/docs/filesfm_mcp.md
