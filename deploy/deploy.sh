#!/bin/bash
# Builds and (re)starts everything on the machine it runs on, as plain user services. Safe to run again.
# The first run needs the address people will open: APP_URL=https://<machine>.<tailnet>.ts.net aeo/app/deploy/deploy.sh
set -euo pipefail
cd ~/aeo
export PATH=$HOME/aeo/node/bin:$PATH

if [ ! -f env ]; then
	: "${APP_URL:?set it to the address people will open}"
	umask 077
	db_password=$(openssl rand -hex 24)
	cat > env <<-ENV
		DATABASE_URL=postgres://elmo:$db_password@127.0.0.1:5433/elmo
		DEPLOYMENT_MODE=local
		APP_URL=$APP_URL
		VITE_APP_URL=$APP_URL
		BETTER_AUTH_SECRET=$(openssl rand -base64 32)
		ELMO_ENCRYPTION_KEY=$(openssl rand -base64 32)
		ADMIN_API_KEYS=$(openssl rand -hex 24)
		DISABLE_TELEMETRY=1
		MENTION_JUDGE=luna
		SUBSCRIPTION_ENGINES_DIR=$HOME/aeo/engines
		SCRAPE_TARGETS=claude:claude-code:sonnet:online,chatgpt:codex:gpt-6-luna:online
		ONBOARDING_LLM_TARGET=claude:claude-code
		RUNS_PER_PROMPT=1
		DEFAULT_DELAY_HOURS=24
	ENV
	umask 022
fi
set -a; . ./env; set +a

if [ ! -d data ]; then
	mkdir -m 700 data
	# Copy-on-write fragments a database on btrfs.
	chattr +C data 2>/dev/null || true
	db_password=$(sed -E 's#^postgres://elmo:([^@]+)@.*#\1#' <<<"$DATABASE_URL")
	pg/bin/initdb -D data -U elmo --auth=scram-sha-256 --pwfile=<(printf %s "$db_password") --data-checksums --locale=C.UTF-8 > /dev/null
	echo "include '$HOME/aeo/app/deploy/postgresql.conf'" >> data/postgresql.conf
fi

cd app
git fetch -q && git reset -q --hard '@{upstream}'
pnpm install --frozen-lockfile --silent
pnpm --filter @workspace/web build

mkdir -p ~/.config/systemd/user
cp deploy/*.service deploy/*.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable -q --now aeo-postgres.service aeo-backup.timer aeo-audit.timer
~/aeo/pg/bin/psql "${DATABASE_URL%/elmo}/postgres" -tAc "select 1 from pg_database where datname='elmo'" | grep -q 1 ||
	~/aeo/pg/bin/createdb --maintenance-db="${DATABASE_URL%/elmo}/postgres" elmo
(cd packages/lib && pnpm exec drizzle-kit migrate)

systemctl --user enable -q aeo-web.service aeo-worker.service
systemctl --user restart aeo-web.service aeo-worker.service
for _ in $(seq 30); do
	curl -fsS http://127.0.0.1:3100/api/health > /dev/null 2>&1 && healthy=1 && break
	sleep 1
done
[ "${healthy:-}" ] || { echo "the web app didn't come up: journalctl --user -u aeo-web"; exit 1; }
systemctl --user is-active aeo-postgres aeo-web aeo-worker
