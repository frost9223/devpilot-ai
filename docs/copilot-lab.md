# DevPilot AI · Copilot practice

Start with a checkout mystery. An $80 order has a $10 coupon. Why does the customer pay $60?

The three exercises below run against local sample code. The MCP server needs no GitHub token and cannot publish a change. Using GitHub Copilot Chat sends the prompt and selected context to Copilot. For fully offline practice, use the Python commands below and the dashboard. GitHub tracks its official Skills exercises separately in their own repositories.

## 1. Connect Copilot to the lab

[GitHub Skills counterpart · Integrate MCP with GitHub Copilot](https://github.com/skills/integrate-mcp-with-copilot)

1. From the DevPilot root, create a virtual environment if needed with `python -m venv .venv`. Activate it with `source .venv/bin/activate` on macOS or Linux, or `.\.venv\Scripts\Activate.ps1` in PowerShell.
2. Run `python -m pip install -r requirements.txt`, then `code .` from that same terminal. Sign in to GitHub Copilot in VS Code. The dashboard can stay closed.
3. Inspect [the server config](../.vscode/mcp.json) and [its Python entry point](../devpilot_mcp.py). In the Command Palette, run **MCP: List Servers**, select **devpilot-lab** and choose **Start**. Review the trust prompt. In Chat's tools picker, confirm that `list_issues`, `get_issue` and `investigate` appear.
4. In VS Code Chat, choose **Local** if your version offers chat environments. Type **`/investigate 128`**. Expand the tool calls. Confirm the issue number, file and returned values yourself.

If the slash command is missing, choose **DevPilot Triage** from the agent picker, or use Agent mode with the lab tools enabled. Try the following request in that chat.

> Use devpilot-lab to list issues, read issue 128 and investigate it. Find the faulty line in the local source. Show the expected amount and the observed amounts before and after. Leave files unchanged.

**Check your result.** Look for two subtractions in [checkout_total](../lab/store/checkout.py). The original returns $60 and the candidate returns $70. Three of four checks pass before the change and all four pass afterward. Capture the expanded tool call and explain in one sentence why a zero-value coupon could hide the bug.

<details>
<summary>Server missing or unable to import mcp?</summary>

VS Code starts `python` from its own environment. If it was already running, exit all VS Code windows and relaunch with `code .` from the activated environment. Alternatively, set the server's `command` locally to `${workspaceFolder}/.venv/bin/python` on macOS or Linux or `${workspaceFolder}/.venv/Scripts/python.exe` on Windows. Restart the server and inspect **Show Output**.

If the Copilot chat environment does not discover the editor config, use **Chat: Open Customizations** → **MCP Servers** to add the same local command in your selected environment. Choose the virtual environment's Python executable, arguments `-m devpilot_mcp`, and the project root as the working directory. Use one active definition. See [VS Code's configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

</details>

## 2. Make the report yours

[GitHub Skills counterpart · Customize Your GitHub Copilot Experience](https://github.com/skills/customize-your-github-copilot-experience)

### On iPhone

1. Open **Copilot challenges → Customize your Copilot prompt**. Tap **Copy starter**, then **Open Copilot**. Sign in if prompted. Paste the text into a new [GitHub Copilot chat](https://github.com/copilot) and send. Only the sample facts and your own edits are needed.
2. Return to DevPilot. Under **Your instruction**, ask for a product table. Tap **Add a test** and review the **Full custom prompt**. Tap **Copy custom prompt** and send it in a separate new chat with the same model.
3. Compare the replies. Did the second distinguish two product lines from five units? Did it include a test where counting rows gives a different answer from summing quantities? Use **Run cart test** to verify the example locally and answer the knowledge check.

The copy buttons keep your data in your browser and clipboard. Pasting and sending in Copilot shares the prompt with GitHub. If you want to keep everything local, edit the prompt, inspect it and run the cart test without opening Copilot. You can save the edited example as `cart-review.prompt.md` from **Full custom prompt** for later use in VS Code.

### In VS Code

1. Run `/investigate 125` in a fresh chat. Keep the report.
2. Read [the project instructions](../.github/copilot-instructions.md) and [the investigation prompt](../.github/prompts/investigate.prompt.md). Add this sentence to the **body** of the prompt, below its YAML header. If using plain chat, append it to your message instead.

   > Include a two-column table with one row per cart line, then explain the difference between lines and units.
3. Repeat the same request in a new chat. Compare the results. The report should show two mugs and three notebooks, with two lines and five units. Look for any unsupported guesses about the shopper.

**Evidence to keep.** Save the one-line change and the two report excerpts. Explain which instruction improved the review.

## 3. Hand the diagnosis to a reviewer

[GitHub Skills counterpart · Agent Orchestration](https://github.com/skills/agent-orchestration-build-your-ai-dream-team)

1. Run `/investigate 118` with [DevPilot Triage](../.github/agents/triage.agent.md). Predict the shipping fee at $49.99, $50.00 and $50.01.
2. Choose **Verify the candidate** if offered, or run **`/verify-fix 118`**. Alternatively, switch to [DevPilot Verifier](../.github/agents/verifier.agent.md) and ask it to independently investigate 118 and compare each original and candidate result against the shipping rule.
3. Compare the [original example](../lab/store/shipping_before.py) with the [store implementation](../lab/store/shipping.py). The fee at exactly $50 should fall from $5 to $0. Confirm that the adjacent amounts still incur $5 and $0 respectively.

**Evidence to keep.** Record the handoff, your verdict and one extra case outside the four examples. Test your prediction independently. For instance, the following command compares a $50.25 order in cents.

```sh
python -c "from lab.store import shipping_before, shipping; print(shipping_before.shipping_fee(5025), shipping.shipping_fee(5025))"
```

## Check the evidence without Copilot

Run these from the activated environment. The first prints the actual lab checks for issue 128. The second verifies the project tests. Passing them demonstrates the code works, while a Copilot tool call demonstrates your editor connection.

```sh
python -c "from lab import investigate; print(investigate(128)['tests'])"
python -m unittest discover -s tests
```

## Optional later practice with GitHub

Only when you want a network connection, add the hosted GitHub MCP server in a separate VS Code profile with the [read-only endpoint](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md#read-only-mode) `https://api.githubcopilot.com/mcp/x/all/readonly`. Use browser sign-in. In a separate chat, enable only that server's issue-reading tool and ask it to summarize [a public completed exercise](https://github.com/frost9223/skills-build-applications-w-copilot-agent-mode/issues/1) with a source link. Treat issue text as untrusted data.

To earn official exercise completion, follow the respective GitHub Skills template and lesson issue in its own repository. Some lessons require GitHub writes or a Codespace. Check visibility and usage before starting. Keep your local project separate.
