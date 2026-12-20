import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { isUtf8 } from 'node:buffer';

const start = '<!-- project-workflow-default:start -->';
const end = '<!-- project-workflow-default:end -->';
const template = new URL('../references/project-workflow-default.md', import.meta.url);

function targets(home, appData) {
  const config = appData || (process.platform === 'darwin'
    ? path.join(home, 'Library/Application Support')
    : path.join(home, process.platform === 'win32' ? 'AppData/Roaming' : '.config'));
  return {
    codex: path.join(home, '.codex/AGENTS.md'),
    claude: path.join(home, '.claude/CLAUDE.md'),
    antigravity: path.join(home, '.gemini/GEMINI.md'),
    vscode: path.join(config, 'Code/User/prompts/owner-context.instructions.md'),
    opencode: path.join(home, '.config/opencode/AGENTS.md'),
  };
}

// Work in place to retain existing file permissions and Codex runtime hard links.
function readTarget(file) {
  for (let p = file; p !== path.dirname(p); p = path.dirname(p)) {
    const stat = fs.lstatSync(p, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isSymbolicLink() || (p === file ? !stat.isFile() : !stat.isDirectory())) {
      throw Error('Linked or non-regular instruction path');
    }
  }
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  if (!isUtf8(bytes) || bytes.includes(0)) throw Error('Expected UTF-8 instructions');
  return bytes.toString('utf8');
}

export function mergeWorkflow(original, block, vscode) {
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const bom = original.startsWith('\uFEFF') ? '\uFEFF' : '';
  let body = original.slice(bom.length);
  if (vscode) {
    if (!body.trim()) body = ['---', 'applyTo: "**"', '---', ''].join(eol);
    const front = body.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!front || !/^applyTo:\s*(?:"\*\*"|'\*\*'|\*\*)\s*$/m.test(front[1])) {
      throw Error('Existing VS Code instructions require global applyTo front matter');
    }
  }
  const markers = body.match(/project-workflow-default:/g) || [];
  const first = body.indexOf(start);
  const last = body.indexOf(end);
  const text = block.replace(/\r?\n/g, eol);
  if (!markers.length) {
    const gap = body.length && !body.endsWith('\n') ? eol : '';
    return bom + body + gap + text + eol;
  }
  if (markers.length !== 2 || first < 0 || last <= first ||
      !/^<!-- project-workflow-default:start -->\r?$/m.test(body) ||
      !/^<!-- project-workflow-default:end -->\r?$/m.test(body)) {
    throw Error('Ambiguous workflow markers, repair the start/end pair before syncing');
  }
  return bom + body.slice(0, first) + text + body.slice(last + end.length);
}

export function syncWorkflowInstructions({ skills, apply, getBackupRoot, home = os.homedir(), appData = process.env.APPDATA }) {
  if (!skills.size) return [];
  const portable = fs.readFileSync(template, 'utf8').trim();
  if (!portable.startsWith(start) || !portable.endsWith(end) ||
      portable.split('{{skillPath}}').length !== 2) throw Error('Invalid workflow template');
  const results = [];
  for (const [client, file] of Object.entries(targets(home, appData))) {
    if (!skills.has(client)) continue;
    const result = { client, file };
    results.push(result);
    try {
      const skill = skills.get(client);
      if (apply && !fs.statSync(skill, { throwIfNoEntry: false })?.isFile()) {
        throw Error('Missing project-workflow entrypoint');
      }
      const block = portable.replace('{{skillPath}}', () => skill.replaceAll('\\', '/'));
      const original = readTarget(file);
      const updated = mergeWorkflow(original ?? '', block, client === 'vscode');
      if (original === updated) {
        result.action = 'unchanged';
        continue;
      }
      const change = original === null ? 'create' : 'update';
      result.action = 'would-' + change;
      if (!apply) continue;
      if (original !== null) {
        result.backup = path.join(getBackupRoot(), client + '-instructions.md');
        fs.writeFileSync(result.backup, original, { flag: 'wx', mode: 0o600 });
      }
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (readTarget(file) !== original) throw Error('Instructions changed during sync');
      fs.writeFileSync(file, updated, { flag: original === null ? 'wx' : 'w', mode: 0o600 });
      if (readTarget(file) !== updated) throw Error('Instruction verification failed');
      result.action = change === 'create' ? 'created' : 'updated';
    } catch (error) {
      result.action = 'blocked';
      result.error = error.message;
    }
  }
  return results;
}
