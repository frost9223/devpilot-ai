"""Exercise the exact stdio transport and module used by Copilot."""

import sys
import unittest
from datetime import timedelta
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


class LabMcpTests(unittest.IsolatedAsyncioTestCase):
    async def test_local_investigation(self):
        process = StdioServerParameters(
            command=sys.executable,
            args=["-m", "devpilot_mcp"],
            cwd=Path(__file__).resolve().parents[1],
        )
        async with stdio_client(process) as (reader, writer):
            async with ClientSession(reader, writer, timedelta(seconds=15)) as client:
                hello = await client.initialize()
                self.assertEqual(hello.serverInfo.name, "devpilot-lab")
                tools = (await client.list_tools()).tools
                self.assertEqual(
                    {tool.name for tool in tools},
                    {"list_issues", "get_issue", "investigate"},
                )
                for tool in tools:
                    self.assertTrue(tool.annotations.readOnlyHint)
                    self.assertFalse(tool.annotations.openWorldHint)

                listing = await client.call_tool("list_issues")
                self.assertFalse(listing.isError)
                issues = listing.structuredContent["result"]
                report = await client.call_tool("get_issue", {"number": 128})
                self.assertFalse(report.isError)
                self.assertIn(report.structuredContent, issues)
                self.assertEqual(report.structuredContent["number"], 128)
                self.assertIn("discount", report.structuredContent["title"].lower())

                for tool in ("get_issue", "investigate"):
                    error = await client.call_tool(tool, {"number": -1})
                    self.assertTrue(error.isError)
                    self.assertIn("Unknown lab issue", error.content[0].text)

                result = await client.call_tool("investigate", {"number": 128})
                self.assertFalse(result.isError)
                evidence = result.structuredContent
                self.assertIn(report.structuredContent["path"], evidence["diff"])
                self.assertTrue(any(not t["before"] for t in evidence["tests"]))
                self.assertTrue(all(t["after"] for t in evidence["tests"]))
                self.assertTrue(evidence["prBody"])
