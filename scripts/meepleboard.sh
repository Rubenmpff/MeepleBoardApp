#!/bin/bash
# MeepleBoard on the Mac, one environment at a time (both repositories side by side):
#   ./scripts/meepleboard.sh test start|stop|restart|status   DeviceTests: SQL 14339, API 5099, Metro 8082 (test accounts)
#   ./scripts/meepleboard.sh dev  start|stop|restart|status   normal: SQL 1433, API 5000, Metro 8081
#   add --check to start or restart: verify everything and start nothing.
# start: SQL container (data kept in its volume), the API in the background (log in $TMPDIR/meepleboard), then Metro
# in this terminal with the QR code for the Mac's current IPv4. Ctrl+C stops only Metro; stop also stops the API.
# Processes are validated (port, command, folder) before being reused or stopped; SQL containers are never stopped.
set -euo pipefail
app="$(cd "$(dirname "$0")/.." && pwd)"
api="$(cd "$app/../MeepleBoardApi" && pwd)"
env="${1:-}" action="${2:-}" check="${3:-}"
usage() { echo "Usage: $0 test|dev start|stop|restart|status [--check]" >&2; exit 2; }
case "$env" in
  test) label=DeviceTests api_port=5099 metro_port=8082 sql=meepleboard-device-tests-sql sql_port=14339 volume=meepleboard-device-tests-data ;;
  dev) label=normal api_port=5000 metro_port=8081 sql=meeple_sql sql_port=1433 volume=meepleboardapi_meeple_sql_data ;;
  *) usage ;;
esac
case "$action" in start|stop|restart|status) ;; *) usage ;; esac
[[ -z "$check" || ( "$check" == --check && "$action" =~ ^(start|restart)$ ) ]] || usage
state="${TMPDIR:-/tmp}"; state="${state%/}/meepleboard"; mkdir -p "$state"
log="$state/$env-api.log"
say() { printf '%s\n' "[$label] $*"; }

# The Mac's IPv4 on the network of the default route (Wi-Fi or cable), found again on every run.
lan_ip() {
  local iface ip=""
  iface="$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')"
  [[ -n "$iface" ]] && ip="$(ipconfig getifaddr "$iface" 2>/dev/null || true)"
  for i in en0 en1 en2; do [[ -n "$ip" ]] && break; ip="$(ipconfig getifaddr "$i" 2>/dev/null || true)"; done
  [[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "No local network IPv4 found: connect the Mac to the iPhone's network." >&2; exit 1; }
  echo "$ip"
}
listener() { lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | head -1 || true; }
command_of() { ps -p "$1" -o command= 2>/dev/null || true; }
cwd_of() { lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1; }
ours_api() {
  local cmd; cmd="$(command_of "$1")"
  if [[ "$env" == test ]]; then [[ "$cmd" == "$api/tools/DeviceTestApi/bin/DeviceTests/net9.0/DeviceTestApi "* && "$cmd" == *"--data=$api/.device-tests"* ]]
  else [[ "$cmd" == "$api/MeepleBoardApi/bin/"*"/MeepleBoardApi"* ]]; fi
}
ours_metro() { [[ "$(command_of "$1")" == *"expo start --lan --port $metro_port"* && "$(cwd_of "$1")" == "$app" ]]; }
api_healthy() {
  if [[ "$env" == test ]]; then
    curl -fsS --max-time 4 "http://$1:5099/device-test/health" 2>/dev/null | grep -q '"database":"MeepleBoard_DeviceTests"'
  else # the normal API answers MeepleBoard routes and has no DeviceTests endpoint
    curl -fsS --max-time 4 -o /dev/null "http://$1:5000/MeepleBoard/legal/current" 2>/dev/null &&
      [[ "$(curl -s --max-time 4 -o /dev/null -w '%{http_code}' "http://$1:5000/device-test/health")" == 404 ]]
  fi
}

start_sql() {
  docker info >/dev/null 2>&1 || { echo 'Open Docker Desktop first.' >&2; exit 1; }
  local identity
  identity="$(docker inspect --format '{{range .Mounts}}{{.Name}} {{end}}{{range (index .HostConfig.PortBindings "1433/tcp")}}{{.HostPort}}{{end}}' "$sql" 2>/dev/null)" ||
    { echo "SQL container $sql not found." >&2; exit 1; }
  [[ "$identity" == "$volume $sql_port" ]] || { echo "Refusing $sql: unexpected volume or port." >&2; exit 1; }
  if [[ "$(docker inspect --format '{{.State.Running}}' "$sql")" == true ]]; then say "SQL $sql already running (port $sql_port)"
  elif [[ "$check" == --check ]]; then say "SQL $sql stopped; would start it (data in volume $volume)"
  else docker start "$sql" >/dev/null && say "SQL $sql started (port $sql_port; data in volume $volume)"; sleep 5; fi
}

start_api() {
  local ip="$1" pid; pid="$(listener "$api_port")"
  if [[ -n "$pid" ]]; then
    [[ "$(command_of "$pid")" == */ControlCenter ]] && { echo "Port $api_port is taken by macOS AirPlay Receiver: turn it off in System Settings > General > AirDrop & Handoff, then run this again." >&2; exit 1; }
    ours_api "$pid" || { echo "Port $api_port is used by another process: $(command_of "$pid")" >&2; exit 1; }
    say "API already running on port $api_port"
  elif [[ "$check" == --check ]]; then say "API not running; would start it on port $api_port (log: $log)"; return
  else
    say "Starting the API on port $api_port (log: $log)"
    if [[ "$env" == test ]]; then nohup "$api/scripts/start-device-test-api.sh" >"$log" 2>&1 &
    else (cd "$api" && ASPNETCORE_ENVIRONMENT=Development nohup dotnet run --project MeepleBoardApi/MeepleBoardApi.csproj --no-launch-profile --urls "http://0.0.0.0:5000" >"$log" 2>&1 &); fi
  fi
  for _ in $(seq 1 90); do api_healthy "$ip" && { say "API ready: http://$ip:$api_port"; return; }; sleep 2; done
  echo "The API did not answer as the $label environment on $ip:$api_port. Last lines of $log:" >&2; tail -20 "$log" >&2; exit 1
}

start_metro() {
  local ip="$1" pid; pid="$(listener "$metro_port")"
  if [[ -n "$pid" ]]; then
    ours_metro "$pid" || { echo "Port $metro_port is used by another process: $(command_of "$pid")" >&2; exit 1; }
    if [[ "$(cat "$state/$env-metro-ip" 2>/dev/null)" == "$ip" ]]; then say "Metro already running: exp://$ip:$metro_port (its QR code is in the terminal that started it)"; return; fi
    [[ "$check" == --check ]] && { say "Metro running for another network; would restart it for $ip"; return; }
    say "Metro was started for another network: restarting it for $ip"; kill -INT "$pid"; sleep 3
  fi
  [[ "$check" == --check ]] && { say "Would start Metro on port $metro_port for exp://$ip:$metro_port"; return; }
  echo "$ip" >"$state/$env-metro-ip"
  say "Metro for exp://$ip:$metro_port; scan the QR code below with the iPhone (Ctrl+C stops Metro only)."
  if [[ "$env" == test ]]; then exec "$app/scripts/start-device-test-expo.sh" "$ip"; fi
  export PATH="${MEEPLE_TEST_NODE_DIR:-$HOME/.nvm/versions/node/v22.14.0/bin}:$PATH"
  export EXPO_PUBLIC_API_MODE=local EXPO_PUBLIC_API_PORT=5000 EXPO_PUBLIC_API_BASEPATH=/MeepleBoard REACT_NATIVE_PACKAGER_HOSTNAME="$ip"
  cd "$app" && exec npm run start -- --lan --port 8081 --clear
}

stop_env() {
  local pid stopped=0
  pid="$(listener "$metro_port")"
  if [[ -n "$pid" ]]; then ours_metro "$pid" || { echo "Refusing to stop an unexpected process on port $metro_port." >&2; exit 1; }
    kill -INT "$pid"; stopped=1; fi
  pid="$(listener "$api_port")"
  if [[ -n "$pid" ]]; then ours_api "$pid" || { echo "Refusing to stop an unexpected process on port $api_port." >&2; exit 1; }
    kill -TERM "$pid"; stopped=1; fi # started in the background, so it ignores SIGINT; TERM is a graceful shutdown
  for _ in $(seq 1 30); do [[ -z "$(listener "$api_port")$(listener "$metro_port")" ]] && break; sleep 1; done
  [[ -z "$(listener "$api_port")$(listener "$metro_port")" ]] || { echo "Still listening on port $api_port or $metro_port after 30 s." >&2; exit 1; }
  [[ "$stopped" == 1 ]] && say "API and Metro stopped (ports $api_port, $metro_port)" || say "Nothing was running"
  say "SQL $sql and its data left as they are; the other environment is not touched"
}

status_env() {
  local ip pid; ip="$(lan_ip)"
  say "Mac IPv4: $ip"
  say "SQL $sql: $(docker inspect --format '{{.State.Status}}' "$sql" 2>/dev/null || echo 'not found (is Docker Desktop open?)')"
  pid="$(listener "$api_port")"
  if [[ -z "$pid" ]]; then say "API: stopped (port $api_port)"
  elif [[ "$(command_of "$pid")" == */ControlCenter ]]; then say "API port $api_port: taken by macOS AirPlay Receiver (turn it off in System Settings > General > AirDrop & Handoff)"
  elif ! ours_api "$pid"; then say "API port $api_port: used by another process"
  elif api_healthy "$ip"; then say "API: running and answering as $label on http://$ip:$api_port"
  else say "API: starting or not reachable on $ip:$api_port (log: $log)"; fi
  pid="$(listener "$metro_port")"
  if [[ -z "$pid" ]]; then say "Metro: stopped (port $metro_port)"
  elif ! ours_metro "$pid"; then say "Metro port $metro_port: used by another process"
  elif [[ "$(cat "$state/$env-metro-ip" 2>/dev/null)" == "$ip" ]]; then say "Metro: running for exp://$ip:$metro_port"
  else say "Metro: running for another network; use restart"; fi
}

case "$action" in
  status) status_env ;;
  stop) stop_env ;;
  start|restart)
    [[ "$action" == restart && "$check" != --check ]] && stop_env
    ip="$(lan_ip)"; say "Mac IPv4: $ip"
    start_sql; start_api "$ip"; start_metro "$ip" ;;
esac
