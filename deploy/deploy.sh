#!/bin/sh
# Runs on the NAS as root: pulls the image from GHCR and (re)starts the container.
# Usage: sudo sh deploy.sh [tag]
# Host networking: the speakers call back to the event listener on the NAS's LAN address,
# and discovery binds to that same address so SSDP leaves via the LAN rather than the VPN.
set -e
DOCKER=/usr/local/bin/docker
IMAGE=ghcr.io/dykam/sonos-web:${1:-latest}
PORT=5050
LISTENER_IP=192.168.2.5
LISTENER_PORT=4000

$DOCKER pull "$IMAGE"
$DOCKER rm -f sonos-web 2>/dev/null || true
$DOCKER run -d --name sonos-web --restart unless-stopped \
  --network host \
  --memory 256m --cpu-shares 256 \
  --read-only --tmpfs /tmp \
  -e PORT="$PORT" \
  -e SONOS_LISTENER="$LISTENER_IP" \
  -e SONOS_LISTENER_PORT="$LISTENER_PORT" \
  "$IMAGE"
for attempt in $(seq 30); do
  curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/" && break
  sleep 1
done
$DOCKER ps --filter name=sonos-web --format '{{.Names}} {{.Status}}'
curl -s -o /dev/null -m 20 -w 'local http=%{http_code}\n' "http://127.0.0.1:$PORT/"
sleep 10
$DOCKER logs --tail 20 sonos-web
