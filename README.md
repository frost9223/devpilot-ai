# DevPilot AI

A debugging lab for practicing code review with GitHub Copilot. Reproduce a checkout bug, inspect the patch, and run the same inputs against both versions before drafting a pull request.

[Download the 28-second demo (MP4)](https://github.com/frost9223/devpilot-ai/raw/refs/heads/main/docs/checkout-demo.mp4) · [Try it locally](#run-the-dashboard) · [Copilot exercises](docs/copilot-lab.md) · [Test suite](#verify-a-change)

![DevPilot AI dashboard showing the MCP challenge and four sample checkout issues](docs/overview.png)

## The one order that changed

A store promises free shipping on orders of **$50 or more**. The original function charged a $5 fee at exactly the advertised threshold. A one-character change fixed it.

```diff
-    return 0 if subtotal > 5000 else 500
+    return 0 if subtotal >= 5000 else 500
```

| Order subtotal | Original fee | New fee |
| ---: | ---: | ---: |
| $49.99 | $5.00 | $5.00 |
| **$50.00** | **$5.00** | **$0.00** |
| $50.01 | $0.00 | $0.00 |

The [regression test](tests/test_lab.py) checks **10,001 subtotals** from $0 through $100 in one-cent steps. It checks each new fee against the store rule and verifies that only the $50 order changed. The [original](lab/store/shipping_before.py) stays available for replay alongside the [fix](lab/store/shipping.py).

Reproduce this check from the repository root with Python 3.12 alone.

```sh
python -m unittest discover -s tests -p test_lab.py -k shipping -v
```

## How the lab works

- **React and TypeScript** display the issue queue, test results, patch and editable Markdown PR draft. Try a new input to see where the two versions differ.
- **FastAPI and Python** run [four sample issues](lab/__init__.py) covering coupons, cart quantities, search and shipping. The lab executes 16 built-in comparisons and builds each diff from the functions it actually ran.
- **Model Context Protocol (MCP)** exposes three [read-only tools](devpilot_mcp.py) over standard input and output. The local check starts a separate server process and calls `list_issues`, `get_issue` and `investigate`.
- **GitHub Copilot in VS Code** can use the same tools through optional [triage](.github/agents/triage.agent.md) and [verification](.github/agents/verifier.agent.md) agents. The [prompt files](.github/prompts) define repeatable requests for both roles.

The sample issues and candidate fixes are prepared in advance. The dashboard works without an AI account or GitHub token. It runs only bundled functions, keeps drafts in your browser and leaves publishing to you. Copilot is optional and sends prompts and selected context to its service. Open tabs share saved progress; ordinary sequential edits preserve other investigations and drafts. Reset applies to open tabs and invalidates their pending results. This is local browser storage, not a collaborative editing system; avoid editing the same draft simultaneously.

## Run the dashboard

Use Python 3.12 and Node.js 24. From a terminal on macOS or Linux, run the following.

```sh
git clone https://github.com/frost9223/devpilot-ai.git
cd devpilot-ai
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn server:app --port 3000
```

On Windows, activate the environment in PowerShell with `./.venv/Scripts/Activate.ps1` in place of the `source` line. After setup, the dashboard runs offline.

1. Open [DevPilot AI](http://127.0.0.1:3000/) and select **Start challenge → Run MCP check**.
2. Open **View report #128**. Find the second subtraction that turns an $80 order with a $10 coupon into a $60 total. Compare the result with the corrected $70 total.
3. Under **Try your own case**, set the coupon to zero. Why does this input hide the bug? Try 11.99 next.
4. Choose **Prepare PR draft** to review and export the result. **Settings → Reset workspace** clears saved drafts, reports and quiz results in this browser.

To practice with Copilot, follow the [setup and challenges](docs/copilot-lab.md). The local MCP check verifies the server. Check the connection to VS Code separately by running `/investigate 128` in Copilot Chat and inspecting its tool calls.

## Verify a change

Run these from a second terminal with the virtual environment active and dashboard built.

```sh
python -m unittest discover -s tests -v
npx playwright install chromium
npm run test:e2e
```

The [GitHub Actions workflow](.github/workflows/verify.yml) builds the frontend and runs the Python and Playwright suites. Playwright starts its own server on port 3277. Set `CHROMIUM_PATH` to use a specific Chromium installation.

To run the same browser suite with six parallel workers on macOS or Linux, leave both ports 3277 and 3278 free and run the following command.

```sh
DEVPILOT_PARALLEL=1 npm run test:e2e
```

This mode gives the lessons their own local server on port 3278. The lesson and reset tests can then run their MCP checks concurrently without competing for the same server's single check slot. The default command and GitHub Actions keep their existing worker settings.

For hot reload, start the Python server on port 3101 and run `npm run dev` in another terminal. Open [the development dashboard](http://127.0.0.1:5173/).

Downloaded patches target the original examples. Apply them only in a disposable checkout. For issue #118 the patch targets `shipping_before.py`, since `shipping.py` already contains the fix.
