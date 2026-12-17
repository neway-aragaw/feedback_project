#!/usr/bin/env bash
# Sends test feedback so Grafana has something to show. Usage: ./scripts/load-test.sh [base-url] [count]
set -euo pipefail
URL="${1:-http://localhost:3000}"
COUNT="${2:-200}"
CATS=(Bug Suggestion Compliment)
NAMES=(Abebe Hana Dawit Meron Sara Yonas)

echo "Sending $COUNT submissions to $URL ..."
ok=0
for i in $(seq 1 "$COUNT"); do
  cat=${CATS[$((RANDOM % 3))]}
  name=${NAMES[$((RANDOM % 6))]}
  rating=$((RANDOM % 5 + 1))
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$URL/api/feedback" \
    -H 'Content-Type: application/json' \
    -d "{\"name\":\"$name\",\"email\":\"$name@example.com\",\"category\":\"$cat\",\"rating\":$rating,\"message\":\"Load test $i\"}")
  [[ "$code" == "201" ]] && ok=$((ok + 1))
  # every 10th request reads the list too
  (( i % 10 == 0 )) && curl -s -o /dev/null "$URL/api/feedback"
done
echo "Done: $ok/$COUNT accepted."
