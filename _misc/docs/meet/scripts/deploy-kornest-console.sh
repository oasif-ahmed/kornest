#!/usr/bin/env bash
# Deprecated — use deploy-planixia.sh --prod instead.
exec "$(dirname "$0")/deploy-planixia.sh" --prod "$@"
