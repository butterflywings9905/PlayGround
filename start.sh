#!/usr/bin/env bash
set -euo pipefail

timed() {
  local label="$1"
  shift
  local started ended status
  started="$(date +%s%3N)"
  if "$@"; then status=0; else status=$?; fi
  ended="$(date +%s%3N)"
  printf '[timing] %s: %d ms\n' "$label" "$((ended - started))" >&2
  return "$status"
}

# This is a zero-dependency static site: no package install or build step is needed.
PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

PORT="${PORT:-3000}"
export PORT

# Declare the built static directory for the deployment controller.
timed "write deployment-output.json" /usr/bin/time -p node -e '
const fs = require("node:fs");
const path = require("node:path");
const project = process.argv[1];
const webDir = process.env.OPENCODE_WEB_DIR;
if (!fs.statSync(path.join(project, "index.html")).isFile()) {
  throw new Error("Static site is missing index.html");
}
if (webDir) {
  fs.mkdirSync(webDir, { recursive: true });
  const output = path.join(webDir, "deployment-output.json");
  const temporary = `${output}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify({ project, directory: project }));
  fs.renameSync(temporary, output);
}
' "$PROJECT_DIR"

# Serve in the foreground on PORT (default 3000); /usr/bin/time reports total runtime on exit.
exec /usr/bin/time -p node server.mjs
