#!/bin/bash
# ImageMagick 7's `magick` command for a machine with ImageMagick 6 (setup.sh installs it).
tool=convert; if [ "$1" = montage ]; then tool=montage; shift; fi
keep=()
while [ $# -gt 0 ]; do
  if [ "$1" = -font ] && [ ! -e "$2" ]; then shift 2; else keep+=("$1"); shift; fi
done
exec "$tool" "${keep[@]}"
