#!/bin/sh
# Runs on the NAS as root: pulls the image from GHCR and (re)starts the container.
# Usage: sudo sh deploy.sh [tag]
# Host networking: the speakers call back to the event listener on the NAS's LAN address,
# and discovery binds to that same address so SSDP leaves via the LAN rather than the VPN.
# Spotify only accepts HTTPS redirect URIs, so the app is also served over Tailscale HTTPS.
# spotify.env next to this script holds SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET.
set -e
DOCKER=/usr/local/bin/docker
TAILSCALE=/usr/local/bin/tailscale
IMAGE=ghcr.io/dykam/sonos-web:${1:-latest}
PORT=5050
HTTPS_PORT=5443
HTTPS_URL=https://nasb649.orthrus-stairs.ts.net:$HTTPS_PORT
LISTENER_IP=192.168.2.5
LISTENER_PORT=4000
ENV_FILE="$(dirname "$0")/spotify.env"
ENV_ARGS=""
[ -f "$ENV_FILE" ] && ENV_ARGS="--env-file $ENV_FILE"

$DOCKER pull "$IMAGE"
$DOCKER rm -f sonos-web 2>/dev/null || true
$DOCKER run -d --name sonos-web --restart unless-stopped \
  --network host \
  --memory 256m --cpu-shares 256 \
  --read-only --tmpfs /tmp \
  -e PORT="$PORT" \
  -e SONOS_LISTENER="$LISTENER_IP" \
  -e SONOS_LISTENER_PORT="$LISTENER_PORT" \
  -e SPOTIFY_REDIRECT_URI="$HTTPS_URL/spotify" \
  $ENV_ARGS \
  "$IMAGE"
$TAILSCALE serve --bg --https=$HTTPS_PORT "http://127.0.0.1:$PORT"
for attempt in $(seq 30); do
  curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/" && break
  sleep 1
done
$DOCKER ps --filter name=sonos-web --format '{{.Names}} {{.Status}}'
curl -s -o /dev/null -m 20 -w 'local http=%{http_code}\n' "http://127.0.0.1:$PORT/"
sleep 10
$DOCKER logs --tail 20 sonos-web
