import csv
import os
import urllib.request
from collections import Counter

RAW_DIR = os.path.join("fdl", "raw")
os.makedirs(RAW_DIR, exist_ok=True)

URLS = {
    "players_raw.csv": "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data/2024-25/players_raw.csv",
    "teams.csv": "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data/2024-25/teams.csv",
}

for filename, url in URLS.items():
    dest = os.path.join(RAW_DIR, filename)
    print(f"Downloading {filename}...")
    urllib.request.urlretrieve(url, dest)

# خواندن teams.csv
teams = {}
with open(os.path.join(RAW_DIR, "teams.csv"), encoding="utf-8") as f:
    for row in csv.DictReader(f):
        teams[row["id"]] = row["name"]

# خواندن players_raw.csv
with open(os.path.join(RAW_DIR, "players_raw.csv"), encoding="utf-8") as f:
    reader = csv.DictReader(f)
    columns = reader.fieldnames or []
    rows = list(reader)

print(f"\nTotal rows: {len(rows)} | Total columns: {len(columns)}")
print("\n--- element_type distribution ---")
print(Counter(r.get("element_type") for r in rows))

check_cols = [
    "birth_date", "starts", "minutes", "goals_scored", "assists",
    "expected_goals", "expected_assists", "expected_goal_involvements",
    "clean_sheets", "saves", "creativity", "threat", "ict_index",
    "tackles", "recoveries", "clearances_blocks_interceptions", "defensive_contribution",
]

print("\n--- Key columns check ---")
for col in check_cols:
    if col not in columns:
        print(f"  {col}: NOT PRESENT")
    else:
        non_empty = sum(1 for r in rows if r.get(col) not in (None, "", "0", "0.0", "0.00"))
        print(f"  {col}: PRESENT (non-zero/non-empty rows: {non_empty}/{len(rows)})")

# ۵ بازیکن برتر لیورپول بر اساس دقایق بازی
liv_id = next((tid for tid, name in teams.items() if name == "Liverpool"), None)
liv_players = [r for r in rows if r.get("team") == liv_id]
liv_players.sort(key=lambda r: int(r.get("minutes") or 0), reverse=True)

print("\n--- Top 5 Liverpool records by minutes ---")
for p in liv_players[:5]:
    print(
        f"{p.get('first_name')} {p.get('second_name')} | type={p.get('element_type')} | "
        f"min={p.get('minutes')} | starts={p.get('starts')} | G={p.get('goals_scored')} | "
        f"A={p.get('assists')} | xG={p.get('expected_goals')} | xA={p.get('expected_assists')} | "
        f"dob={p.get('birth_date')}"
    )