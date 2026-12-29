#!/bin/sh
# Copie les sources (sans node_modules ni build) dans le dossier donné.
set -e
mkdir -p "$1"
tar -cf - --exclude=node_modules --exclude=dist --exclude=dist-single --exclude=.git --exclude=test-results --exclude=.gradle --exclude=build --exclude=local.properties --exclude=android/app/src/main/assets/public --exclude='dev-art*' . | tar -xf - -C "$1" --no-same-owner
