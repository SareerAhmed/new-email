#!/usr/bin/env bash
# Downloads MaxMind GeoLite2-City into $DATA_DIR/geo (needs a free MaxMind licence key).
set -euo pipefail
: "${MAXMIND_LICENSE_KEY:?set MAXMIND_LICENSE_KEY}"
DIR="${DATA_DIR:-./data}/geo"
mkdir -p "$DIR"
TMP=$(mktemp -d)
curl -fsSL -o "$TMP/geo.tgz" "https://download.maxmind.com/app/geoip_download?edition_id=GeoLite2-City&license_key=${MAXMIND_LICENSE_KEY}&suffix=tar.gz"
tar -xzf "$TMP/geo.tgz" -C "$TMP"
cp "$TMP"/GeoLite2-City_*/GeoLite2-City.mmdb "$DIR/GeoLite2-City.mmdb"
rm -rf "$TMP"
echo "GeoLite2-City.mmdb updated in $DIR"
