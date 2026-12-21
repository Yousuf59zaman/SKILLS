import test from 'node:test';
import assert from 'node:assert/strict';
import guard from '../browser-session-guard.v2.js';

test('v2 guard registers only an identity hook without model access', async () => {
  let before, disposed = 0;
  const cleanup = await guard.setup({
    get session() { assert.fail('no session model reads or switches'); },
    get event() { assert.fail('no fallback listeners'); },
    tool: {
      hook(name, fn) {
        assert.equal(name, 'execute.before');
        assert.equal(before, undefined);
        before = fn;
        return { dispose() { disposed++; } };
      },
    },
  });
  for (const prefix of ['playwright', 'chrome-devtools', 'chrome_devtools']) {
    for (const separator of ['.', '_']) {
      const tool = prefix + separator + 'mock';
      await assert.rejects(before({ tool, input: { __opencodeSessionId: 'fake' } }), /conversation ID/);
      await Promise.all(['first', 'second'].map(async sessionID => {
        const event = { tool, sessionID, input: { keep: true, __opencodeSessionId: 'fake' } };
        await before(event);
        assert.deepEqual(event.input, { keep: true, __opencodeSessionId: sessionID });
      }));
    }
  }
  const other = { tool: 'unrelated', input: {} };
  await before(other);
  assert.deepEqual(other.input, {});
  await cleanup();
  assert.equal(disposed, 1);
});
