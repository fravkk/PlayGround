#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "$0")" && pwd)}"
BUILD_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
DEPLOYMENT_FILE="/home/runner/work/_temp/omgithub-web/deployment-output.json"

cd "$PROJECT_DIR"

# Install the project's declared dependencies; this static game currently has none.
/usr/bin/time -p npm install --ignore-scripts --no-audit --no-fund --package-lock=false

# Build the deployable static site entirely inside the project directory.
/usr/bin/time -p mkdir -p "$BUILD_DIR"
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$BUILD_DIR/index.html"

# The deployment controller consumes this metadata; source and build remain in PROJECT_DIR.
/usr/bin/time -p mkdir -p "$(dirname "$DEPLOYMENT_FILE")"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.argv[1]; const dir=process.argv[2]; fs.writeFileSync(p, JSON.stringify({project:dir, directory:dir + "/dist"}) + "\n")' "$DEPLOYMENT_FILE" "$PROJECT_DIR"

# Keep the server in the foreground so the controller can supervise its lifecycle.
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
