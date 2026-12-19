#!/usr/bin/env bash
# Install the browsers the determinism check needs beyond Playwright's Chromium,
# which is preinstalled in the cloud container (Playwright's own Firefox and
# WebKit downloads are blocked there).
#   WebKitGTK: webkit2gtk-driver (WebKitWebDriver + MiniBrowser) and xvfb, Ubuntu archive.
#   Firefox:   the Ubuntu 20.04 build from the Ubuntu archive, plus geckodriver
#              from its GitHub release.
set -euo pipefail

GECKODRIVER_VERSION=0.36.0
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo"; fi
export DEBIAN_FRONTEND=noninteractive

$SUDO apt-get update -q
$SUDO apt-get install -y -q --no-install-recommends webkit2gtk-driver xvfb xauth

# Noble's "firefox" package is a snap shim that does not run in a container.
# Focal's is a real build, still served by the Ubuntu archive.
FIREFOX_DEB=firefox_136.0+build3-0ubuntu0.20.04.1_amd64.deb
if ! firefox --version >/dev/null 2>&1; then
  curl -fsSL -o "/tmp/$FIREFOX_DEB" "http://archive.ubuntu.com/ubuntu/pool/main/f/firefox/$FIREFOX_DEB"
  $SUDO apt-get install -y -q --no-install-recommends "/tmp/$FIREFOX_DEB"
fi

if ! command -v geckodriver >/dev/null; then
  curl -fsSL -o /tmp/geckodriver.tgz \
    "https://github.com/mozilla/geckodriver/releases/download/v${GECKODRIVER_VERSION}/geckodriver-v${GECKODRIVER_VERSION}-linux64.tar.gz"
  $SUDO tar -xzf /tmp/geckodriver.tgz -C /usr/local/bin geckodriver
fi

echo "setup:browsers done"
