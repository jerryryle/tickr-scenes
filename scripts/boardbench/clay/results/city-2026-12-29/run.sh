#!/bin/bash
# Stops the board's agent and recovery monitor, runs each bundle in turn, and always starts both again.
cd "$HOME/boardbench/claycity" || exit 1
trap 'sudo systemctl start tickr-board tickr-recovery; echo "RESTORED board=$(systemctl is-active tickr-board) recovery=$(systemctl is-active tickr-recovery)" >> run.log' EXIT
trap 'exit 1' INT TERM HUP
: > run.log
sudo systemctl stop tickr-recovery tickr-board
sleep 3
echo "STOPPED board=$(systemctl is-active tickr-board) recovery=$(systemctl is-active tickr-recovery)" >> run.log
for r in "$@"; do n=${r%%:*}; s=${r##*:}
  timeout $((s + 60)) /opt/tickr/current/node/bin/node host.ts --code $n.js --assets assets --secs $s > $n.log 2>&1
  echo "$n EXIT $?" >> run.log; done
