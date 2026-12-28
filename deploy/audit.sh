#!/bin/bash
# Audits every enabled brand's site and keeps each week's report. Fails, visibly in systemd, if any audit couldn't run.
set -euo pipefail
out=$HOME/aeo/audits/$(date +%F)
sites=$("$HOME/aeo/pg/bin/psql" "$DATABASE_URL" -tAc "select website from brands where enabled")
[ -n "$sites" ] || { echo "no brands to audit"; exit 1; }
mkdir -p "$out"
cd ~/aeo/app/apps/cli
failed=0
for site in $sites; do
	name=$(sed -E 's#^https?://##; s#/.*##' <<<"$site")
	if ~/aeo/node/bin/node --import ../worker/node_modules/tsx/dist/loader.mjs src/index.ts lab audit "$site" --format json < /dev/null > "$out/$name.json.part"; then
		mv "$out/$name.json.part" "$out/$name.json"
		echo "$name $(jq -c '.score // .overall // empty' "$out/$name.json")"
	else
		echo "$name: the audit failed"; failed=1
	fi
done
exit $failed
