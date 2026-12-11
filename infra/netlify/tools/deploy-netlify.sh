#!/bin/bash

echo "Deploying to Netlify..."

# echo " "
# echo "BUNDLER: $BUNDLER"
# echo "BUILD_ENVIRONMENT: $BUILD_ENVIRONMENT"
# echo "NETLIFY_SITE_ID: $NETLIFY_SITE_ID"
# echo " "

set -e

# Prints the unset variables among the given names and where to set them,
# for example "Missing NETLIFY_AUTH_TOKEN: set in infra/netlify/.env, …",
# and returns 1 if any is unset.
report_missing() {
  local where="$1"
  shift
  local missing=""
  for name in "$@"; do
    if [ -z "${!name}" ]; then missing="${missing:+$missing, }$name"; fi
  done
  if [ -z "$missing" ]; then return 0; fi
  echo "Missing ${missing}: set in ${where}." >&2
  return 1
}

# Both checks run, so one attempt names every missing variable.
status=0
report_missing "the root .env and run pnpm deploy:netlify from the repo root, or in the workflow's inputs and repository variables for GitHub" \
  BUNDLER BUILD_ENVIRONMENT || status=1
report_missing "infra/netlify/.env, or in the repository secrets for GitHub (see infra/netlify/README.md)" \
  NETLIFY_SITE_ID NETLIFY_AUTH_TOKEN || status=1
if [ "$status" -ne 0 ]; then
  echo "Exiting." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MONOREPO_ROOT_DIR="$(cd "${SCRIPT_DIR}/../../.." && pwd)"
cp "${SCRIPT_DIR}/../_headers" "${MONOREPO_ROOT_DIR}/apps/${BUNDLER}/dist/_headers"
cp "${SCRIPT_DIR}/../_redirects" "${MONOREPO_ROOT_DIR}/apps/${BUNDLER}/dist/_redirects"

# Before the deploy, so no .map file is ever published:
# see docs/template/error-reporting.md.
pnpm --dir "${MONOREPO_ROOT_DIR}" exec dev-tools-sentry-sourcemaps "${MONOREPO_ROOT_DIR}/apps/${BUNDLER}/dist"

# Only production updates the live site; any other stage makes a draft deploy.
prod_flag=""
if [ "${BUILD_ENVIRONMENT}" = "production" ]; then prod_flag="--prod"; fi

# Through Netlify's API, not netlify-cli:
# docs/template/decisions/T0036-deploy-netlify-through-api.md.
node "${SCRIPT_DIR}/deploy-to-netlify.ts" \
  "${MONOREPO_ROOT_DIR}/apps/${BUNDLER}/dist" \
  $prod_flag \
  > deploy_output.json
