// Per-worker stdio guard for the installed OpenCode Browse Chrome extension.
// No CDP, profile launch, global preference changes, or browser selection by order.
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const exe = join(homedir(), '.local', 'bin', 'browse.exe');
const unavailable = 'Personal Chrome is unavailable or its pairing changed. Stop and ask the owner to check OpenCode Browse in the paired personal profile.';
const denied = 'Only tabs opened by this personal Chrome worker are available. Do not switch profiles or replay actions.';
const digest = id => createHash('sha256').update(id).digest('hex');

export function selectPersonal(status, fingerprint) {
  const ext = status?.extension;
  const matches = (ext?.browsers ?? []).filter(b => typeof b.id === 'string' && b.id &&
    digest(b.id) === fingerprint && b.connected && b.driver === 'cdp-extension' &&
    b.transport === 'extension' && b.name !== 'Muse Browser');
  if (!ext?.protocolCompatible || !ext.connected || matches.length !== 1 ||
      ext.browsers.some(b => b !== matches[0] && (b.id === matches[0].id || b.name === matches[0].id))) {
    throw Error(unavailable);
  }
  return matches[0].id;
}

function connection() {
  const cfg = JSON.parse(readFileSync(new URL('./personal-chrome.binding.local.json', import.meta.url), 'utf8'));
  const state = execFileSync(exe, ['status', '--json'], {
    encoding: 'utf8', windowsHide: true, timeout: 10000, stdio: ['ignore', 'pipe', 'ignore']
  });
  return selectPersonal(JSON.parse(state), cfg.browserFingerprint);
}

const supported = new Set(('status tabs navigate snapshot click fill type press select hover drag scroll ' +
  'eval wait_for dialog upload emulate webmcp screenshot screenshot_diff network console recording handoff demonstrate').split(' '));
const popupSources = new Set('navigate click fill type press select hover drag scroll upload'.split(' '));
const reply = data => ({content: [{type: 'text', text: JSON.stringify(data)}], structuredContent: data});
const fail = text => ({isError: true, content: [{type: 'text', text}]});

export function createGuard(browser, check = connection) {
  const owned = new Set();
  const group = 'Personal task ' + randomUUID();
  const mine = id => (typeof id === 'number' || (typeof id === 'string' && /^\d+$/.test(id))) &&
    Number.isSafeInteger(Number(id)) && owned.has(Number(id));

  function prepare(name, input = {}) {
    if (!supported.has(name)) throw Error(denied);
    if (check() !== browser) throw Error(unavailable);
    const args = {...input};
    const tabs = () => Array.from(owned, tab => ({tab}));
    if (name === 'status') return {local: reply({connected: true, pairingState: 'connected', tabs: tabs()})};
    if (name === 'tabs' && (args.action ?? 'list') === 'list') return {local: reply({tabs: tabs()})};
    const opening = (name === 'navigate' && args.tab == null && (args.action ?? 'goto') === 'goto') ||
      (name === 'tabs' && args.action === 'new');
    if (opening) {
      // User-chosen ids may alias an existing tab. Never inherit a relay default or window.
      if (args.id != null || args.windowOf != null || args.tab != null || args.tabs != null) throw Error(denied);
      args.browser = browser;
      args.group = group;
    } else {
      if (!mine(args.tab) || args.tabs != null || args.windowOf != null || args.id != null) throw Error(denied);
      args.tab = Number(args.tab);
      delete args.browser;
      delete args.group;
      if (name === 'tabs' && args.action !== 'close') throw Error(denied);
    }
    return {name, args, opening};
  }
  function finish(call, result) {
    if (!result || result.isError) return result;
    let data = result.structuredContent;
    if (!data) {
      try { data = JSON.parse(result.content?.find(c => c.type === 'text')?.text); } catch {}
    }
    if (data?.browser != null && data.browser !== browser) return fail(denied);
    if (call.opening) {
      if (data?.browser !== browser || !Number.isSafeInteger(data.tab) || data.existed) return fail(denied);
      owned.add(data.tab);
    }
    if (call.name === 'tabs' && call.args.action === 'close') owned.delete(call.args.tab);
    // Only popups returned by an owned operation, never ids supplied by page text.
    if (popupSources.has(call.name) && Array.isArray(data?.newTabs)) {
      for (const child of data.newTabs) {
        const tab = child?.tab ?? child?.id ?? child;
        if (Number.isSafeInteger(tab) && (!child?.browser || child.browser === browser)) owned.add(tab);
      }
    }
    return result;
  }
  return {prepare, finish};
}

function serve(browser) {
  const guard = createGuard(browser);
  const mcp = spawn(exe, ['mcp', '--tools', 'plain'], {windowsHide:true, stdio:['pipe','pipe','inherit']});
  const pending = new Map();
  const send = msg => process.stdout.write(JSON.stringify(msg) + '\n');
  const input = createInterface({input:process.stdin});
  input.on('line', line => {
    const msg = JSON.parse(line);
    if (msg.method === 'tools/call') {
      try {
        const call = guard.prepare(msg.params.name, msg.params.arguments);
        if (call.local) return send({jsonrpc:'2.0', id:msg.id, result:call.local});
        pending.set(msg.id, call);
        msg.params.arguments = call.args;
      } catch (e) {
        return send({jsonrpc:'2.0', id:msg.id, result:fail(e.message === denied ? denied : unavailable)});
      }
    } else if (msg.method === 'tools/list') {
      pending.set(msg.id, {list:true});
    } else if (!['initialize','notifications/initialized','notifications/cancelled','notifications/progress','ping'].includes(msg.method)) {
      if (msg.id != null) send({jsonrpc:'2.0', id:msg.id, error:{code:-32601,message:'Unsupported method'}});
      return;
    }
    mcp.stdin.write(JSON.stringify(msg) + '\n');
  });
  createInterface({input:mcp.stdout}).on('line', line => {
    const msg = JSON.parse(line);
    const call = pending.get(msg.id);
    pending.delete(msg.id);
    if (call?.list && msg.result?.tools) {
      msg.result.tools = msg.result.tools.filter(t => supported.has(t.name));
    } else if (call && !call.list && msg.result) {
      msg.result = guard.finish(call, msg.result);
    }
    send(msg);
  });
  input.on('close', () => mcp.stdin.end());
  mcp.on('close', code => { input.close(); process.stdin.unref?.(); process.exitCode = code ?? 1; });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const browser = connection();
    if (process.argv[2] === '--check') console.log('Personal Chrome pairing verified');
    else if ((process.env.OPENCODE_MUSE_WORKER === '1' || process.env.OPENCLAW_MUSE_WORKER === '1') && process.env.MUSE_PERSONAL_CHROME === '1') serve(browser);
    else throw Error(denied);
  } catch {
    console.error(unavailable);
    process.exitCode = 1;
  }
}
