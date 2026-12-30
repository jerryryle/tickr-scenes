#!/bin/bash
# Stops the player, runs the clay timing, and always starts the player again.
cd "$HOME/boardbench/clay" || exit 1
trap 'sudo systemctl start tickr-board tickr-recovery; echo "RESTORED board=$(systemctl is-active tickr-board) recovery=$(systemctl is-active tickr-recovery)" >> run.log' EXIT
trap 'exit 1' INT TERM HUP
: > run.log
sudo systemctl stop tickr-recovery tickr-board
sleep 3
timeout 330 /opt/tickr/current/node/bin/node host.ts --code clay.js --assets assets --secs 300 --env "$(cat env.json)" >> run.log 2>&1
echo "EXIT $?" >> run.log
