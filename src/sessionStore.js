const fs = require("node:fs");
const path = require("node:path");

function safeName(value) {
  return String(value).replace(/[^a-zA-Z0-9_.-]/g, "_");
}

class FileSessionStore {
  constructor(rootDir = path.join(process.cwd(), "data", "sessions")) {
    this.rootDir = rootDir;
    fs.mkdirSync(rootDir, { recursive: true });
  }

  filePath(userId, sessionId) {
    return path.join(this.rootDir, `${safeName(userId)}__${safeName(sessionId)}.json`);
  }

  load(userId, sessionId) {
    const file = this.filePath(userId, sessionId);
    if (!fs.existsSync(file)) {
      return {
        userId,
        sessionId,
        summary: "",
        messages: [],
        state: { todos: [] },
        traces: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }

  save(session) {
    session.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.filePath(session.userId, session.sessionId), JSON.stringify(session, null, 2));
  }
}

module.exports = { FileSessionStore, safeName };
