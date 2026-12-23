# Teaching one project step at a time

Use this guide with **Strict manual learning mode** in [project-workflow](../SKILL.md). Match the user's language and pace. A short step can still explain every part. Reduce the size of the action whenever a detailed explanation would become overwhelming.

## Decide who acts

| What the user says | What to do |
| --- | --- |
| “Ami nije korbo, first step bolo” | Start at the smallest useful action grounded in the project. Show only this step and wait. |
| “Done” with a result | Compare the result with the expected outcome. Continue one step if it matches. Treat a report as user-provided evidence. |
| “Next” | If the last step is complete, teach the next one. If its outcome matters and is missing, give the smallest check needed. Never silently mark it complete. |
| “Eta keno?” or “Konta dibo?” | Answer the exact line or field first. Explain with the current example. Stay on this step and honor requests for a short answer. |
| “Failed” with output | Find the first relevant cause. Explain actual versus expected and give one correction or diagnostic. Wait for the result before advancing. |
| “Step 3 tumi kore dao, then next step bolo” | Implement only Step 3, verify within scope, report the affected files, actual checks and gaps. Separately teach Step 4 with its own code and flowchart. Wait for the user. |
| “Ekhon theke baki kaj tumi koro” | Switch to execution for the explicitly delegated scope. Keep existing permissions and safeguards. |

## How to teach the current step

- Start with **Step N.M — one outcome**. Connect it to the last result in one sentence. Explain what problem this solves before giving instructions.
- Point to the current path and insertion anchor, such as the exact function before or after the change. Link the file and line when known. For commands, specify the shell and working directory. For a UI, give the role, route, labels, fields, clicks and visible confirmation. If the location is unknown, show how to locate it first.
- Draw the real flow of this one step using a small Mermaid diagram. Keep labels concrete. Show the input source, decision, error path when relevant, output and where that output goes. Plain text arrows are the fallback.
- Provide a complete, minimal snippet for this action, with imports, indentation and prerequisites. Clearly separate existing code from what to add or replace. Keep placeholders out of executable examples when safe sample data works. Label necessary placeholders and explain how to fill them privately. Avoid unrelated rewrites and unexplained ellipses.
- Walk through the snippet in execution order. Explain each new term, parameter, condition, call, state change, return value and error the learner needs to understand. Answer “where did this value come from?” at the point of use. Show both paths below for the same step in one reply. Start a targeted question at the relevant layer.
- Give one check with a specific expected result. Mark simulated output and distinguish it from tests actually run. Explain one likely mistake and what it means. Before a risky command, explain what changes, what could be lost and how to back out. Keep destructive or live operations outside practice examples.
- Close with **Next step** naming only the learner's current action and the minimal safe result to share. Pause. Never turn a prompt for one step into a full implementation, a list of future assignments or an automatic QA run.

## One step, two practical walkthroughs

Keep the original step number, goal, verified outcome, example, code, flowchart, checks and progress. Give the two walkthroughs distinct headings. Use one short numbered sequence per path. Show the screen first when it exists. For an API under construction, show the current boundary first and put the future testing guide beside the proposed code. Both paths explain the same action. The owner only needs to do the single action named at the end.

### Frontend → backend → UI

1. Identify the role, environment, page URL and preconditions. Show where to click, what to enter, what loads automatically and what the user should see. Guide the owner through Network → Fetch/XHR or the relevant channel. Name the request, headers to check without sharing values, payload, status and response fields.
2. Follow the actual page and component into the event handler, state or form, client helper, session or tenant context, proxy and backend method. Distinguish the URL shown in Network from the server destination. Explain which calls happen only on the server.
3. Bring the response back through the client, state update and rendered message. Show loading, success and a useful failure where they exist. If the API is ready but the button is missing, say so. Keep future UI examples visibly separate.

### Swagger and Postman → backend

1. **Swagger.** Give the configured docs URL and group, login or Authorize steps, operation, Try it out, field values, Execute and where to read the status and JSON. Verify any automatic login behavior from the project.
2. **Postman.** Show the equivalent method and full URL, local variables, auth mode, required headers, path/query values, Body format, sample payload and Send. Give the user a choice of clients for a write. Use a mock or authorized test record for changes and payments. Never request a token, private log or unredacted screenshot.
3. Explain what the server receives and which real file and function run next. Trace validation, identity, membership, permissions, controller, service, data access, serialization and errors in the order the project uses. Compare one expected response and failure with the frontend. Link shared code once. For a missing endpoint label examples as proposed and say why it will not appear in the current docs.

### Connect code, database and result

Use a small sequence diagram when a request crosses layers and a decision diagram when a branch is easier to see visually. Place a parameter table beside unfamiliar code. Keep the current step copy-ready. Show the database selector, schema, table and a narrow read-only query for the same authorized example. Explain how a row, an empty result or a mismatch relates to the API and UI. Never create data just to populate a walkthrough.

For example, a test order `DEMO_42` can have a distinct internal ID. Show where each ID originates, which one each request uses and why a successful lookup alone cannot confirm payment. Keep actual test counts separate from illustrative outcomes. If the step is a local helper with no API, UI or database, say so briefly and teach the real input, function and output. Do not manufacture extra steps.

## Worked example for a coding step

The following is an illustrative Python exercise. Replace its sample location, values and names with the inspected project's equivalents.

### Step 2.1 — পয়সা থেকে টাকার পরিমাণ দেখানো

আগের ধাপে আমরা পূর্ণসংখ্যায় পয়সা পেয়েছি। এখন একটা ছোট function বানাব, যাতে ২৫০০০৫ পয়সাকে ঠিক দুই ঘর দশমিকসহ দেখানো যায়।

**কোথায় লিখবে** — উদাহরণের `payments.py` ফাইলে amount validation function-এর ঠিক নিচে এই function যোগ করো।

```mermaid
flowchart TD
    A[250005 পয়সা] --> B{পূর্ণসংখ্যা এবং শূন্যের বেশি?}
    B -->|না| C[ValueError]
    B -->|হ্যাঁ| D[100 দিয়ে ভাগ]
    D --> E[2500 টাকা এবং 5 পয়সা]
    E --> F[রসিদে দেখানোর জন্য 2500.05]
```

```python
def format_amount(paisa: int) -> str:
    if type(paisa) is not int or paisa <= 0:
        raise ValueError("Expected a positive integer")
    taka, remainder = divmod(paisa, 100)
    return f"{taka}.{remainder:02d}"
```

1. `paisa`-তে আগের ধাপের `250005` আসবে। `int` দিয়ে input আর `-> str` দিয়ে output-এর ধরন বোঝানো হয়েছে। এই annotation নিজে থেকে ভুল input আটকায় না।
2. `if` পরীক্ষা করে input আসলেই পূর্ণসংখ্যা কি না এবং শূন্যের চেয়ে বড় কি না। যেকোনো শর্ত ভাঙলে `raise` ওই জায়গায় কাজ থামিয়ে কারণ জানায়। যেমন `0` দিলে `ValueError` হবে।
3. `divmod(250005, 100)` ভাগফল আর ভাগশেষ একসঙ্গে দেয়। প্রতি টাকায় ১০০ পয়সা বলে `taka = 2500` আর `remainder = 5`।
4. `f"..."` দিয়ে মানগুলো বসে। `:02d` সংখ্যাটাকে অন্তত দুই ঘরে দেখায়, তাই `5` হয় `05`। `return` রসিদ দেখানোর কোডে `"2500.05"` ফেরত দেয়।

**নিজে যাচাই** — এই function একই ফাইলে থাকলে `print(format_amount(250005))` দিয়ে দেখো। প্রত্যাশিত ফল `2500.05`। `2500.5` দেখালে `:02d` অংশটা মিলিয়ে দেখো। এই ফলটি উদাহরণ।

**Next step** — Function-টা বসিয়ে এই ছোট check-এর ফল জানাও।

## When the step has no code

For a settings dialog, use a small diagram such as `Connection tab → Port field → Test Connection → success or error`. Tell the user where the port value came from, which single field to change and what the check should show. If they ask only which button to press, give the button and reason directly. Never ask them to paste a password or reveal one in a screenshot.
