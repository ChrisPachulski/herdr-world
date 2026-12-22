#!/bin/sh
# A Herdr that knows one saved machine, studio, that never answers, for walking a dark bay with
# no real machine: HERDR_BIN=<rig>/herdr-stub.sh. Every other call fails as if no Herdr ran here.
case "$*" in
  "--version") echo 'herdr 0.9.5'; exit 0 ;;
  "machine list --json") printf '[{"label":"studio","enabled":true,"target":""}]\n'; exit 0 ;;
  "--machine studio "*) sleep 2; printf '{"error":{"message":"no answer in time"}}\n' >&2; exit 1 ;;
esac
printf '{"error":{"message":"no Herdr here"}}\n' >&2
exit 1
