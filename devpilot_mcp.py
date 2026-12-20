"""Local MCP tools for the checkout lab. Run with python -m devpilot_mcp."""

from typing import Any

from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

import lab

server = FastMCP(
    "devpilot-lab",
    instructions=(
        "Work with the local checkout-demo fixtures. List issues to discover valid "
        "numbers, inspect the report, then investigate to compare baseline and "
        "candidate results. Nothing is changed or submitted to GitHub."
    ),
    log_level="WARNING",
)
READ_ONLY = ToolAnnotations(
    readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False
)


@server.tool(annotations=READ_ONLY)
def list_issues() -> list[dict[str, Any]]:
    """List all checkout-demo issue reports available offline."""
    return lab.list_issues()


@server.tool(annotations=READ_ONLY)
def get_issue(number: int) -> dict[str, Any]:
    """Read the report, priority and affected file for a local issue number."""
    for issue in lab.list_issues():
        if issue["number"] == number:
            return issue
    raise ValueError(f"Unknown lab issue #{number}. Call list_issues for valid numbers.")


@server.tool(annotations=READ_ONLY)
def investigate(number: int) -> dict[str, Any]:
    """Run bundled checks and return the diagnosis, candidate diff, results and PR draft."""
    get_issue(number)
    return lab.investigate(number)


if __name__ == "__main__":
    server.run(transport="stdio")
