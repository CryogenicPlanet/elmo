#!/bin/bash
# Signs the engines in, each with a login of its own, so tracking never touches the ones you work with.
#   aeo/app/deploy/login.sh [openai claude codex grok antigravity]
set -uo pipefail
umask 077
engines=$HOME/aeo/engines
env_file=$HOME/aeo/env
run_in() { local home=$engines/$1; mkdir -p "$home"; shift; (cd "$home" && env -i HOME="$home" TERM="$TERM" PATH="$engines/bin:/usr/bin" "$@"); }
step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
add_target() {
	local targets; targets=$(sed -n 's/^SCRAPE_TARGETS=//p' "$env_file")
	[[ ",$targets," == *",${1%:online}:"* ]] || sed -i "s|^SCRAPE_TARGETS=.*|SCRAPE_TARGETS=$targets,$1|" "$env_file"
}

openai() {
	step "OpenAI API key, for judging answers with Luna (about \$0.10 per 1M tokens)"
	read -rsp "Paste the key: " key; echo
	[ -n "$key" ] || { echo "skipped"; return; }
	status=$(curl -s -o /dev/null -w '%{http_code}' https://api.openai.com/v1/models/gpt-6-luna -H @<(echo "Authorization: Bearer $key"))
	[ "$status" = 200 ] || { echo "OpenAI answered $status for gpt-6-luna; not saved"; return 1; }
	sed -i '/^OPENAI_API_KEY=/d' "$env_file"
	echo "OPENAI_API_KEY=$key" >> "$env_file"; echo saved
}
claude() {
	step "Claude: approve in the browser, then paste the token it prints"
	run_in claude-code claude setup-token
	read -rsp "Paste the sk-ant-oat... token: " token; echo
	[[ $token == sk-ant-oat* ]] || { echo "that isn't a setup token; not saved"; return 1; }
	printf %s "$token" > "$engines/claude-code/token"; echo saved
}
codex() {
	step "ChatGPT"
	run_in codex codex login --device-auth
}
grok() {
	step "Grok"
	run_in grok-build grok login --device-auth && add_target grok:grok-build:online
}
antigravity() {
	step "Antigravity"
	run_in antigravity env AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1 AGY_CLI_DISABLE_AUTO_UPDATE=1 agy login --no-browser && add_target gemini:antigravity:online
}

[ $# -gt 0 ] || set -- openai claude codex grok antigravity
for engine in "$@"; do
	case $engine in
		openai | claude | codex | grok | antigravity) "$engine" || echo "$engine isn't signed in" ;;
		*) echo "unknown: $engine"; exit 1 ;;
	esac
done
systemctl --user restart aeo-worker aeo-web
