#!/bin/bash
# t57 v252 helper: run every npm test step, keep going, list the failing steps
cd /..
node -e "console.log(require('./package.json').scripts.test.split('&&').map(s=>s.trim()).join('\n'))" > /tmp/t57-steps.txt
fails=0
while IFS= read -r step; do
  out=$(bash -c "$step" 2>&1); code=$?
  if [ $code -ne 0 ]; then fails=$((fails+1)); echo "FAIL: $step"; echo "$out" | grep -E "Assertion|Error|✗|FAIL|not ok|expected" | head -6; fi
done < /tmp/t57-steps.txt
echo "FAILED STEPS: $fails"
