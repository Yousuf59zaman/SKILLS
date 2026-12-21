// OpenCode v2: attach the trusted conversation ID without touching model selection.
const BROWSER_TOOL_RE = /^(playwright[._]|chrome[-_]devtools[._])/;

export default {
  id: "browser-session-guard",
  async setup(context) {
    const registration = await context.tool.hook("execute.before", async (event) => {
      if (!BROWSER_TOOL_RE.test(String(event?.tool || ""))) return;
      if (!event?.sessionID) {
        throw new Error("OpenCode did not supply a browser conversation ID.");
      }
      const existing =
        event.input && typeof event.input === "object" && !Array.isArray(event.input)
          ? event.input
          : {};
      event.input = { ...existing, __opencodeSessionId: event.sessionID };
    });
    return async () => {
      await registration?.dispose?.();
    };
  },
};
