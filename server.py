"""Run with python -m uvicorn server:app after building the dashboard."""

import logging
import sys
from pathlib import Path
from threading import Lock

import anyio
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

import lab
from lab.probe import run_probe

ROOT = Path(__file__).resolve().parent
MCP_TIMEOUT_SECONDS = 15
_mcp_lock = Lock()
logger = logging.getLogger(__name__)
app = FastAPI(title="DevPilot AI")


@app.get("/api/issues")
def issues() -> list[dict]:
    return lab.list_issues()


@app.post("/api/investigate/{number}")
def investigate(number: int) -> dict:
    try:
        return lab.investigate(number)
    except KeyError:
        raise HTTPException(404, "Unknown lab issue.") from None


@app.post("/api/probe/{number}")
async def probe(number: int, request: Request) -> dict[str, str]:
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 8192:
            raise HTTPException(422, "Keep the JSON request under 8 KiB.")
        body.extend(chunk)
    try:
        return run_probe(number, body)
    except KeyError:
        raise HTTPException(404, "Unknown lab issue.") from None
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None


async def _check_tools() -> dict:
    """Use a separate MCP process so the check exercises the actual wire protocol."""
    process = StdioServerParameters(
        command=sys.executable, args=["-m", "devpilot_mcp"], cwd=ROOT
    )
    async with stdio_client(process) as (reader, writer):
        async with ClientSession(reader, writer) as client:
            hello = await client.initialize()
            tools = [tool.name for tool in (await client.list_tools()).tools]
            if not {"list_issues", "get_issue", "investigate"}.issubset(tools):
                raise RuntimeError("Missing required lab tools")

            async def call(name: str, arguments: dict | None = None) -> dict:
                response = await client.call_tool(name, arguments)
                if response.isError or not response.structuredContent:
                    raise RuntimeError(f"Lab tool {name} returned no usable result")
                return response.structuredContent

            listing = (await call("list_issues"))["result"]
            if not any(row["number"] == 128 for row in listing):
                raise RuntimeError("Issue #128 is missing from the lab")
            issue = await call("get_issue", {"number": 128})
            report = await call("investigate", {"number": 128})
            if issue["number"] != 128 or issue["path"] != report["path"]:
                raise RuntimeError("Unexpected lab investigation result")
            return {
                "server": hello.serverInfo.name,
                "protocol": hello.protocolVersion,
                "tools": tools,
                "issue": issue,
                "report": report,
            }


@app.post("/api/mcp/check")
async def check_mcp() -> dict:
    # Only one server subprocess per API worker. Never queue duplicate checks.
    if not _mcp_lock.acquire(blocking=False):
        raise HTTPException(429, "An MCP check is already running. Try again shortly.")
    try:
        with anyio.fail_after(MCP_TIMEOUT_SECONDS):
            return await _check_tools()
    except Exception as exc:
        logger.exception("Local MCP check failed")
        raise HTTPException(503, "Could not verify the local MCP server.") from exc
    finally:
        _mcp_lock.release()


if (ROOT / "dist").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="dashboard")
