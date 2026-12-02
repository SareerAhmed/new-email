#!/usr/bin/env bash
# Packs the Next.js standalone build + migrations into tasklog-standalone.tar.gz
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/tasklog
cp -r .next/standalone/. dist/tasklog/
mkdir -p dist/tasklog/.next && cp -r .next/static dist/tasklog/.next/static
[ -d public ] && cp -r public dist/tasklog/public
cp -r drizzle dist/tasklog/drizzle
mkdir -p dist/tasklog/scripts && cp scripts/migrate.mjs scripts/download-geolite.sh dist/tasklog/scripts/
rm -f dist/tasklog/.env dist/tasklog/.env.local
tar -C dist -czf tasklog-standalone.tar.gz tasklog
echo "created tasklog-standalone.tar.gz ($(du -h tasklog-standalone.tar.gz | cut -f1))"
