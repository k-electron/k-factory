"""Totals and one sample per kind of finding from the API walks: report.py [folder] [kind]."""
import glob
import json
import sys
from collections import Counter

folder = sys.argv[1] if len(sys.argv) > 1 else "/tmp/walks"
show = sys.argv[2] if len(sys.argv) > 2 else None
walks = steps = 0
findings = []
faults = Counter()
for path in glob.glob(f"{folder}/seed-*.json"):
    with open(path) as f:
        run = json.load(f)
    walks += run["walks"]
    steps += run["steps"]
    findings += run["findings"]
    faults.update(run.get("faults", {}))
print(walks, "walks", steps, "steps", len(findings), "findings")
if faults:
    print("fault steps", sum(faults.values()), dict(faults))
print(Counter(each["kind"] for each in findings))
seen = set()
for each in findings:
    if each["kind"] in seen and each["kind"] != show:
        continue
    seen.add(each["kind"])
    print("=====", each["walk"], each["step"], each["kind"], each["detail"][:130])
    if each["kind"] == show:
        print("\n".join(line[:300] for line in each["log"]))
