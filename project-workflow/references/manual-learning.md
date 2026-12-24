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

## Goal first for every project reply

Use simple Bangla/Banglish and English technical names unless the user chooses another language. Explain to a person who uses software comfortably and may be learning the code. Apply this in every project and follow-up, including delegated work, setup, fixes, planning and a proposed next step. Match the requested length and format. A quick question can use one sentence for the goal and a short everyday comparison. For a formal review start with the finding and its effect.

1. **Step N.M-এর goal কী?** Use the actual step number or name the task. Start with one bold plain-language sentence about the result and why it matters. Use the correct tense for completed and proposed work.
2. **একটা বাস্তব উদাহরণ দিয়ে বুঝি।** Use a familiar situation with an unsolved problem and an action that solves it. Map the people, objects and actions to the real software in a two-column table. In one sentence identify the exact action this step covers.
3. **Software-এর perspective থেকে বুঝি।** Show concrete inputs, what changes and what comes out. Keep the same example and values across layers. Briefly connect the last completed step, this step and what remains. Never invent a step number or claim a future benefit already works.
4. **Flowchart ও code।** Highlight the current action in a short Mermaid diagram. Show the relevant before and after, then teach the code in execution order, including the file and insertion point. For a GUI task use clicks and expected screens. Explain the applicable UI and Swagger paths below, skipping empty sections for missing layers.
5. **কার কী লাভ হবে?** End the explanation with the benefit for the customer, operator or developer. Say what they can see now and what still needs integration. Keep one concrete **Next step**. When teaching a proposed next step after a delegated step, give it its own goal and compact example, reusing the same story.

**Brief test summary.** Keep running the required checks. Report them in one short line with material failures, skips or gaps. Omit test code, commands, logs, tables and test-by-test explanations unless the user asks for testing details or needs them to fix a failure. Preserve required QA reports and handoffs.

### Example of a goal explanation

Adapt the structure and choose a new everyday example for each task. This fictional shop example illustrates a proposed change.

#### Step 2.1-এর goal কী?

**রসিদে প্রতিটি খাতার দাম আর সংখ্যা থেকে মোট টাকা বের করব, যাতে দোকানিকে হাতে হিসাব করতে না হয়।**

ধরো দোকানদার প্রতি খাতা ৫০ টাকা দরে ২টি খাতা বিক্রি করলেন। রসিদে দাম আর সংখ্যা লেখা আছে। এখন ক্রেতাকে কত দিতে হবে, সেটা লিখতে হবে।

| বাস্তব উদাহরণ | সফটওয়্যারে কী হচ্ছে |
| --- | --- |
| প্রতিটি খাতার দাম | `unit_price` |
| কয়টি খাতা কিনেছেন | `quantity` |
| দোকানির গুণ করে মোট লেখা | `total` হিসাব করা |

এই ধাপটি হলো রসিদের মোট টাকা বের করা। আগের ধাপে দাম ও সংখ্যা পেয়েছি। এবার ৫০ × ২ থেকে ১০০ টাকা পাব। রসিদে তা দেখানোর কাজ পরের ধাপে।

```mermaid
flowchart LR
    A[দাম ৫০ টাকা ও সংখ্যা ২] --> B[গুণ করে মোট ১০০ টাকা]
    B -.-> C[পরের ধাপে রসিদে দেখানো]
    style B fill:#b45309,color:#fff
```

উদাহরণের `receipt.py` ফাইলে প্রথম দুই লাইন আগে থেকেই আছে। তৃতীয় লাইনটি প্রস্তাবিত।

```python
unit_price = 50
quantity = 2
total = unit_price * quantity
```

`unit_price` একটি খাতার দাম, আর `quantity` খাতার সংখ্যা। `*` দিয়ে গুণের ফল `total`-এ রাখা হয়। এতে দোকানি হিসাবটি পাবেন। এই ধাপে স্ক্রিন বা API response বদলাবে না।

**Next step** — মোট টাকা বের করার লাইনটি যোগ করো।

## How to teach the current step

- Use the goal and real-life example above. Connect this action to the last result in one sentence.
- Point to the current path and insertion anchor, such as the exact function before or after the change. Link the file and line when known. For commands, specify the shell and working directory. For a UI, give the role, route, labels, fields, clicks and visible confirmation. If the location is unknown, show how to locate it first.
- Draw the real flow of this one step using a small Mermaid diagram. Keep labels concrete. Show the input source, decision, error path when relevant, output and where that output goes. Plain text arrows are the fallback.
- Provide a complete, minimal snippet for this action, with imports, indentation and prerequisites. Clearly separate existing code from what to add or replace. Keep placeholders out of executable examples when safe sample data works. Label necessary placeholders and explain how to fill them privately. Avoid unrelated rewrites and unexplained ellipses.
- Walk through the snippet in execution order. Explain each new term, parameter, condition, call, state change, return value and error the learner needs to understand. Answer “where did this value come from?” at the point of use. Show both paths below for the same step in one reply. Start a targeted question at the relevant layer.
- Give one check with a specific expected result. Mark simulated output and distinguish it from tests actually run. Explain one likely mistake and what it means. Before a risky command, explain what changes, what could be lost and how to back out. Keep destructive or live operations outside practice examples.
- Close with **Next step** naming only the learner's current action and the minimal safe result to share. Pause. Never turn a prompt for one step into a full implementation, a list of future assignments or an automatic QA run.

## One step, two practical walkthroughs

After the goal, use separate numbered headings for each applicable path. Carry the same example through them. Show the current boundary when an API is still under construction. Explain an absent layer once and skip its walkthrough. Give the owner one action only.

### Frontend → backend → UI

1. Identify the role, environment, page URL and preconditions. Show where to click, what to enter, what loads automatically and what the user should see. Guide the owner through Network → Fetch/XHR or the relevant channel. Name the request, headers to check without sharing values, payload, status and response fields.
2. Follow the actual page and component into the event handler, state or form, client helper, session or tenant context, proxy and backend method. Distinguish the URL shown in Network from the server destination. Explain which calls happen only on the server.
3. Bring the response back through the client, state update and rendered message. Show loading, success and a useful failure where they exist. If the API is ready but the button is missing, say so. Keep future UI examples visibly separate.

### Swagger → backend

1. **Swagger.** Give the configured docs URL and group, login or Authorize steps, operation, Try it out, field values, Execute and where to read the status and JSON. Verify any automatic login behavior from the project.
2. Use Swagger alone when available. Omit Postman unless explicitly requested. Include the method, full URL, auth scheme, headers, path/query parameters and body format. If Swagger is unavailable, describe the actual supported route or internal call. Never invent a second client path. Use a mock or authorized test record for writes and payments. Never repeat writes or request tokens, private logs or unredacted screenshots.
3. Explain what the server receives and which real file and function run next. Trace validation, identity, membership, permissions, controller, service, data access, serialization and errors in the order the project uses. Compare one expected response and failure with the frontend. Link shared code once. For a missing endpoint label examples as proposed and say why it will not appear in the current docs.

### Connect code, database and result

Use a small sequence diagram when a request crosses layers and a decision diagram when a branch is easier to see visually. Place a parameter table beside unfamiliar code. Keep the current step copy-ready. Show the database selector, schema, table and a narrow read-only query for the same authorized example. Explain how a row, an empty result or a mismatch relates to the API and UI. Never create data just to populate a walkthrough.

For example, a test order `DEMO_42` can have a distinct internal ID. Show where each ID originates, which one each request uses and why a successful lookup alone cannot confirm payment. Keep actual test counts separate from illustrative outcomes. If the step is a local helper with no API, UI or database, say so briefly and teach the real input, function and output. Do not manufacture extra steps.

## Worked example for a coding step

This short excerpt illustrates only the code walkthrough after the goal and example. Adapt the file, inputs and names to the project.

### পয়সা থেকে টাকার পরিমাণ দেখানোর উদাহরণ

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
