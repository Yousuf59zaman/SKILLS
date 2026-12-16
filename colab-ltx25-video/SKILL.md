---
name: colab-ltx25-video
description: Fastest Colab GPU video workflow via colab-mcp + Lightricks/LTX-2.5 headless runner (text/image-to-video with native audio) on Yousuf's Colab Pro A100. Use when Yousuf says "my colab GPU", asks to make/render a video on Colab, gives an image + "make her/him dancing" style prompt, asks Colab compute balance, or continues an LTX-2.5 job. Defaults: A100, exactly 1 variation (ONLY make N variations when Yousuf explicitly asks for N), Drive save, runtime auto-disconnect, local download, reply with Drive view links PLUS direct player/download links for every take.
---

# Colab LTX-2.5 Video — fastest proven workflow

Battle-tested live 2026-12-16 (first end-to-end job: cropped photo → dancing
video, take1_seed42.mp4 verified on PC). Owner standing rule (2026-12-16):
agent does everything; ask Yousuf ONLY at the few user-only moments listed
under "User-only moments". Bundle asks — never drip-feed step-by-step.

Canonical files (do not move):
- Runner: `C:\Users\User\Projects\colab-video-runner\ltx25_colab_runner.py`
- Manual notebook (optional): `C:\Users\User\Projects\colab-video-runner\LTX_2_5_Fast_Runner.ipynb`
- Downloader: `C:\Users\User\Projects\colab-video-runner\download_from_drive.ps1`
- Inputs: `C:\Users\User\Projects\colab-video-runner\inputs\`
- Drive staging: `gdrive:ColabVideos/LTX-2.5/_runner/` (runner .py + source image)
- Drive outputs: `MyDrive/ColabVideos/LTX-2.5/<job>/` (job = `<YYYYMMDD_HHMMSS>_<slug>`)
- Local outputs: `E:\Documents\My Videos\Colab-LTX25\<job>\`

## Mandatory defaults (user's latest explicit instruction overrides any of these)

- GPU: **A100 always** for video (runner auto: fp8-cast, offload=cpu on 40GB).
- Variations: **exactly count=1** by default (single take). ONLY generate N
  variations when Yousuf explicitly asks for N (e.g. "4 variations banao") —
  then count=N, no more, no less. (Owner override 2026-12-16, supersedes the
  earlier count=4 default.) If user says stop mid-job (e.g. "baki 3ta lagbena
  stop just show the one made"): kill rest, keep finished takes, disconnect,
  deliver what exists.
- `auto_disconnect=True` (runtime.unassign right after Drive sync; zero idle CU).
- Download takes to PC via `download_from_drive.ps1 -JobFolder <job>`.
- Final reply MUST include for EVERY delivered take, both links:
  - Drive view: `https://drive.google.com/file/d/<id>/view`
  - **Direct player/download (always include — owner preference 2026-12-16):**
    `https://drive.google.com/uc?export=download&id=<id>`
  - Folder link, local PC path, verified specs (size/duration/resolution/audio).
  - Note: Drive preview says "Video is still being processed" for the first
    minutes after upload — the direct download link plays immediately.

## User-only moments (the ONLY things to ask for)

1. HF login (password) — agent never asks for or handles passwords/tokens.
2. HF token: owner clicks Create + Copy on the token page in his own browser.
   Agent may prep the form (name `colab-ltx25`, type Read) and click the
   non-secret "Agree and Access" on Lightricks/LTX-2.5, but STOP before
   Create/Copy and never snapshot the token page afterwards. Token value must
   never appear in chat, logs, cells, or screenshots.
3. Colab tab: paste token into Secrets as `HF_TOKEN` + Notebook access ON.
   Secret is PER-NOTEBOOK: it must exist in the connected scratchpad notebook,
   a secret added in another notebook does not carry over.
4. Colab tab: Runtime -> Change runtime type -> **A100** -> Save.
5. Connect click: in the default-Chrome scratchpad tab opened by colab-mcp,
   click **Connect** within ~60s of the agent's open call.
6. Drive mount: click the authorization button/link in cell output + Allow.

## Connection (colab-mcp) — known quirks, fastest handling

- `open_colab_browser_connection` opens the scratchpad (`empty.ipynb#mcpProxyToken=...`)
  in the DEFAULT Chrome profile — NOT Muse Browser. Guarded browser tools only
  see Muse Browser tabs; logins do not transfer between profiles.
- The call blocks up to 60s waiting for the user Connect click. Protocol:
  tell user "ready", call open, user clicks Connect immediately. Success
  returns `{"result": true}` fast on later calls; notebook tools then unlock
  (get_cells/add_code_cell/update_cell/run_code_cell/delete/move, text cells).
  Code-Mode catalog (search) may lag the unlock — calling open again / waiting
  resolves it.
- Known upstream bugs: a timed-out wait permanently cancels the server start
  task (restart = fresh call after crash), orphan uvx/python colab-mcp
  processes pile up with stale tokens. If connect repeatedly fails: kill
  processes whose command line matches `colab-mcp` (keep none), close stale
  scratchpad tabs, ONE fresh open call with user ready to click Connect.
- Changing runtime type (e.g. to A100) DROPS the MCP connection. Normal:
  user finishes runtime change -> agent calls open again -> user clicks
  Connect in the new tab -> tools relock.
- `run_code_cell` may return "Request timed out" for long cells while the
  cell keeps running server-side. NEVER re-run blindly — poll state with
  `get_cells(includeOutputs:true)` and log files instead.

## Step 0 — Verify (one quick cell, boolean-only secrets)

Cell (update cell 0 or add new):
```python
import shutil, subprocess, sys
print("python:", sys.version.split()[0])
try:
    out = subprocess.run(["nvidia-smi","-L"], capture_output=True, text=True, timeout=20)
    print(out.stdout.strip() or out.stderr.strip()[:300])
except Exception as e:
    print("nvidia-smi error:", type(e).__name__)
print("free disk /content GB:", round(shutil.disk_usage('/content').free/1024**3, 1))
try:
    from google.colab import userdata
    t = userdata.get("HF_TOKEN")
    print("HF_TOKEN present:", bool(t and str(t).strip()))
except Exception as e:
    print("HF_TOKEN check error:", type(e).__name__)
```
Expected healthy: `NVIDIA A100-SXM4-40GB`, ~235GB free disk, token present True.
If GPU missing or token missing: ask user for ONLY the missing user-only items
(found above), bundle them, wait for "done", reconnect, re-run this cell.

HF prerequisites (one-time per HF account, owner does login/token):
agree at `https://huggingface.co/Lightricks/LTX-2.5` ("You have been granted
access"), create Read token at `https://huggingface.co/settings/tokens`
(fine-grained alternative: enable "Read access to contents of all public
gated repos you can access"). Existing token values are never re-displayable
— create a new one if lost.

## Step 1 — Inputs to Drive (from PC, before mounting)

- Image-to-video: if the image arrived as a chat attachment it may only exist
  as base64 in the OpenCode session DB. Read-only extraction (current session
  only, never print the data): sqlite `session_message.data` JSON →
  `files[0].data` base64 → decode to `inputs\<name>.jpg`. If that fails, ask
  user for the local file path.
- Crop screenshot artifacts with PIL (remove top ~10% text/emoji overlay,
  side/bottom borders; keep subject fully framed). Save `inputs\<slug>_crop.jpg`
  and record its pixel size for aspect choice.
- Upload latest runner + image (idempotent):
```powershell
rclone copyto "C:\Users\User\Projects\colab-video-runner\ltx25_colab_runner.py" "gdrive:ColabVideos/LTX-2.5/_runner/ltx25_colab_runner.py"
rclone copyto "<crop.jpg>" "gdrive:ColabVideos/LTX-2.5/_runner/<crop.jpg>"
rclone lsjson "gdrive:ColabVideos/LTX-2.5/_runner"
```

## Step 2 — Mount + stage into VM (cell)

Use the LONG mount timeout (default 120s is too short while the user
authorizes; once authorized in the session, mounts are instant):
```python
from google.colab import drive
drive.mount('/content/drive', timeout_ms=600000)
import shutil, pathlib, sys
src = pathlib.Path('/content/drive/MyDrive/ColabVideos/LTX-2.5/_runner')
shutil.copy(src/'ltx25_colab_runner.py', '/content/ltx25_colab_runner.py')
shutil.copy(src/'<crop.jpg>', '/content/<crop.jpg>')
sys.path.insert(0, '/content')
import ltx25_colab_runner as runner
print(runner.inspect_hardware())
print("token ok:", bool(runner.get_hf_token()))
```
If it times out client-side, the mount button is waiting in the browser tab —
ask user to click authorize, then poll get_cells; do not re-run until the
previous execution finished/failed.

## Step 3 — Setup once per VM (background subprocess + log poll)

Never run long jobs as a plain cell (client timeout). Launch detached, poll log:
```python
import subprocess, sys, pathlib
script = "import sys; sys.path.insert(0,'/content'); import ltx25_colab_runner as r; print(r.setup_ltx25(), flush=True)\n"
pathlib.Path('/content/run_setup.py').write_text(script)
log = open('/content/setup.log','w')
p = subprocess.Popen([sys.executable,'/content/run_setup.py'], stdout=log, stderr=subprocess.STDOUT)
print("setup started pid:", p.pid)
```
Poll cell: `ps -p <pid>`, tail `/content/setup.log`, models GB under
`/content/models/ltx-2.5`, free disk. Observed 2026-12-16: A100-40GB, driver
CUDA 13.0 (<13.2 → runner's system-Colab-torch path, transformers pinned
<5.15), setup complete in 203s, ~66GB weights. `hf_transfer` extra is
deprecated in current huggingface_hub (Xet transfer) — downloads still fast;
ignore that warning. Setup is idempotent (marker file + cached files).

## Step 4 — Render (background subprocess + log/Drive poll)

Prompt rules: preserve the image subject's face/outfit when I2V; describe
motion explicitly (steps, arm/hand movement, sway, hair motion); keep it
wholesome/modest ("joyful graceful traditional steps, wholesome modest
dance"); always add synced audio ("cheerful music ... playing in sync").
Aspect: snap width/height to 64 and match source (portrait phone 640x1280;
landscape runner default 1280x704). Frames: 121 = 5.0s @24fps (must be 8k+1).
```python
import subprocess, sys, pathlib
script = (
    "import sys\n"
    "sys.path.insert(0,'/content')\n"
    "import ltx25_colab_runner as r\n"
    "prompt = ('<prompt>')\n"
    "result = r.generate_variations(prompt=prompt, name='<slug>', count=1, width=640, height=1280, "
    "num_frames=121, fps=24.0, image_path='/content/<crop.jpg>', image_frame_idx=0, "
    "image_strength=1.0, auto_disconnect=True)\n"
    "print(result, flush=True)\n"
)
pathlib.Path('/content/run_generate.py').write_text(script)
log = open('/content/generate.log','w')
p = subprocess.Popen([sys.executable,'/content/run_generate.py'], stdout=log, stderr=subprocess.STDOUT)
print("generate started pid:", p.pid)
```
Omit image_path args for text-to-video. Poll: ps, tail `/content/generate.log`,
Drive job folder listing (each take copies to Drive as it finishes; take1
includes lazy model loads — observed 336.8s for take1 at 640x1280 A100-40GB
CPU-offload, warm takes faster). Completion = `manifest.json` in the Drive
job folder. With auto_disconnect=True the runtime unassigns right after —
VM log dies, so confirm completion from Drive (rclone lsjson), not the log.

User-stop override (any time): update a spare cell to
```python
import subprocess, time
subprocess.run(["pkill","-9","-f","_warm_variations_worker"], capture_output=True)
subprocess.run(["pkill","-9","-f","run_generate.py"], capture_output=True)
```
then list finished takes in the Drive job folder and deliver only those.

## Step 5 — Disconnect immediately (zero idle CU)

If auto_disconnect did not fire (user-stop/killed job), run:
```python
from google.colab import runtime
runtime.unassign()
```
Do this before any long chat/polling gaps. Runtime disconnect also drops the
MCP connection — expected at job end.

## Step 6 — Download to PC + verify (mandatory)

```powershell
& "C:\Users\User\Projects\colab-video-runner\download_from_drive.ps1" -JobFolder "<job>"
```
Writes `E:\Documents\My Videos\Colab-LTX25\<job>\` + `phone_links.json`
(contains per-file drive_id). Then verify every delivered mp4 locally:
```powershell
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,duration -show_entries format=duration,size -of default=noprint_wrappers=1 "<file>.mp4"
ffmpeg -y -v error -ss 2 -i "<file>.mp4" -frames:v 1 "<job>\frame_2s.jpg"
```
Read the extracted frame and confirm the subject/motion actually rendered
(not black/corrupt). Expect h264 video + aac audio (native synced audio).

## Step 7 — Final reply (template)

- Stop/finish state in one line (takes delivered, runtime disconnected).
- Per take: name + MB, Drive view link, **direct download link**
  (`uc?export=download&id=<id>` from phone_links.json drive_id), local path.
- Folder link. Specs line (e.g. 640x1280, 5.0s, h264+aac).
- Drive-processing note if preview lags. Offer Telegram send only if user
  wants instant phone playback (`download_from_drive.ps1 -SendTelegram`).

## Compute balance check (when asked "koto compute baki")

Muse Browser (guarded) → open any notebook WITHOUT connecting a runtime →
menu "Additional connection options" (⋯ next to Connect) → "View resources":
Resources pane shows `Available: X compute units`, usage rate, active
sessions. Homepage/account dialogs do not reliably show CU. Opening the
notebook page alone burns 0 CU — do not click Connect for a balance check.
Report the exact available number + active session count (0 = not burning).

## Pitfalls (learned the hard way)

- Two Chrome profiles: Muse Browser (agent-controlled, guarded) vs default
  Chrome (colab-mcp tab + user clicks). Logins/Connect clicks must happen in
  the profile/tab that owns the action.
- HF token secret lives on the NOTEBOOK. After switching notebooks/runtimes,
  re-verify presence (boolean) before setup.
- drive.mount default 120s timeout silently fails while user authorizes —
  always `timeout_ms=600000` on first mount of a session.
- MCP "Request timed out" ≠ cell failed. Poll get_cells outputs / VM logs.
- Don't leave A100 connected while waiting for user replies — disconnect
  first, reconnect later (reconnect = open call + user Connect click).
- auto_disconnect kills the VM log tail; Drive manifest + PC download are
  the ground truth for completion.
- Narrate only milestones to the user (connected / setup done / take saved /
  stopped / downloaded + links). Long silent polling with no status loses trust.
