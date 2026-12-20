# DevPilot AI

Why does a $10 coupon reduce an $80 order to $60? Investigate a checkout bug, compare the same tests before and after a proposed fix, then prepare a pull request draft for review.

![DevPilot AI showing the issue queue and first local challenge](docs/overview.png)

## Start locally

Use Python 3.12 and an activated virtual environment. Run the following from the project folder.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

In Windows PowerShell, activate with `./.venv/Scripts/Activate.ps1` in place of the `source` line. The download includes a prebuilt dashboard in `dist/`. When working from source without that folder, or after editing the interface, use Node.js 24 to build it.

```sh
npm ci
npm run build
```

Start the app with the virtual environment active.

```sh
python -m uvicorn server:app --port 3000
```

Open [DevPilot AI](http://127.0.0.1:3000/) in your browser. After installing dependencies the dashboard can run offline. To make UI changes with hot reload, start the Python process on port 3101 instead, run `npm run dev` in a second terminal and open http://127.0.0.1:5173/.

## First challenge

1. Choose **Start challenge → Run MCP check**. A Python client starts a local Model Context Protocol server. Inspect its three tool names.
2. Open report #128. Find the expression that deducts the coupon twice. Compare the original and patched results, then look at the one-line diff.
3. Under **Try your own case**, set the coupon to zero. Predict whether the two results will differ. Try $11.99 next. Explain which test exposes the bug.
4. Return to **Copilot challenges** and answer the knowledge check. Open the report again to export the patch or edit a Markdown PR draft.

For the Copilot portion, launch VS Code from the activated environment with `code .`. Start **devpilot-lab** under **MCP: List Servers**. Run `/investigate 128` in Chat and verify the tool calls. The [Copilot practice guide](docs/copilot-lab.md) covers setup, troubleshooting, prompt customization and the verifier handoff.

## What runs where

| Component | Role |
| --- | --- |
| React + TypeScript | Issue search, reports, patch download, editable drafts and local quizzes |
| FastAPI | Runs the Python lab, validates new test inputs and starts the local MCP check |
| Python lab | Four curated bug reports with original and candidate implementations and 16 reproducible comparisons |
| MCP server | Exposes read-only `list_issues`, `get_issue` and `investigate` over standard input and output |
| VS Code + Copilot | Optional AI reasoning through two custom agents, project instructions and reusable prompts |

The application uses prepared examples and executes real local functions. It does not call an AI model directly, load live GitHub issues, run submitted code or publish changes. Copilot requires a separate sign-in and can send the prompt and selected context to its service. Dashboard practice is separate from official GitHub Skills exercises and certifications.

Reports, quiz results and draft edits are stored in the current browser profile. **Settings → Reset workspace** removes them. Issue #118 compares the pre-fix [shipping example](lab/store/shipping_before.py) with the [store implementation](lab/store/shipping.py). Its downloadable patch targets the example so you can replay the fix. Apply downloaded patches only in a disposable copy.

## Verify

With Python dependencies installed and the dashboard built, run the following from the project directory.

```sh
python -m unittest discover -s tests -v
npx playwright install chromium
npm run test:e2e
```

The browser suite starts a separate server on port 3277. Set `CHROMIUM_PATH` to test with a particular Chromium installation. The included [GitHub Actions workflow](.github/workflows/verify.yml) runs the same checks if the project is later pushed to GitHub with Actions enabled.
