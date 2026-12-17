import csv
import json
import os
from datetime import date

RAW_DIR = os.path.join("fdl", "raw")
OUT_DIR = os.path.join("src", "data")
os.makedirs(OUT_DIR, exist_ok=True)

POS_MAP = {"1": "GK", "2": "DEF", "3": "MID", "4": "FWD"}
SEASON_END = date(2025, 5, 25)  # پایان فصل 2024/25 لیگ برتر
MIN_MINUTES_FOR_PERCENTILE = 600


def parse_float(val: str) -> float:
    try:
        return float(val) if val not in (None, "") else 0.0
    except ValueError:
        return 0.0


def parse_int(val: str) -> int:
    try:
        return int(float(val)) if val not in (None, "") else 0
    except ValueError:
        return 0


def calc_age(dob_str: str) -> int | None:
    if not dob_str:
        return None
    try:
        y, m, d = map(int, dob_str.split("-"))
        dob = date(y, m, d)
        return SEASON_END.year - dob.year - (
            (SEASON_END.month, SEASON_END.day) < (dob.month, dob.day)
        )
    except ValueError:
        return None


def calc_percentile(value: float, pool: list[float]) -> int:
    if not pool:
        return 0
    below = sum(1 for v in pool if v < value)
    equal = sum(1 for v in pool if v == value)
    return round(100 * (below + 0.5 * equal) / len(pool))


# ۱. خواندن نقشه تیم‌ها
teams = {}
with open(os.path.join(RAW_DIR, "teams.csv"), encoding="utf-8") as f:
    for row in csv.DictReader(f):
        teams[row["id"]] = row["name"]

# ۲. خواندن و تمیزکاری بازیکنان
players = []
with open(os.path.join(RAW_DIR, "players_raw.csv"), encoding="utf-8") as f:
    for row in csv.DictReader(f):
        pos = POS_MAP.get(row.get("element_type", ""))
        if not pos:  # حذف سرمربی‌ها (element_type == 5)
            continue

        minutes = parse_int(row.get("minutes", "0"))
        if minutes <= 0:  # حذف بازیکنانی که اصلاً بازی نکردند
            continue

        goals = parse_int(row.get("goals_scored", "0"))
        assists = parse_int(row.get("assists", "0"))
        starts = parse_int(row.get("starts", "0"))
        clean_sheets = parse_int(row.get("clean_sheets", "0"))
        saves = parse_int(row.get("saves", "0"))
        xg = round(parse_float(row.get("expected_goals", "0")), 2)
        xa = round(parse_float(row.get("expected_assists", "0")), 2)
        xgi = round(xg + xa, 2)

        per90 = 90.0 / minutes
        metrics_p90 = {
            "goals_p90": round(goals * per90, 2),
            "assists_p90": round(assists * per90, 2),
            "xg_p90": round(xg * per90, 2),
            "xa_p90": round(xa * per90, 2),
            "xgi_p90": round(xgi * per90, 2),
            "clean_sheets_p90": round(clean_sheets * per90, 2),
            "saves_p90": round(saves * per90, 2),
        }

        players.append({
            "id": parse_int(row["id"]),
            "source": "fpl_pl_2425",
            "season": "2024/25",
            "name": f"{row['first_name']} {row['second_name']}".strip(),
            "web_name": row.get("web_name", "").strip(),
            "team": teams.get(row.get("team", ""), "Unknown"),
            "position": pos,
            "age": calc_age(row.get("birth_date", "")),
            "minutes": minutes,
            "starts": starts,
            "goals": goals,
            "assists": assists,
            "xg": xg,
            "xa": xa,
            "xgi": xgi,
            "clean_sheets": clean_sheets,
            "saves": saves,
            "per90": metrics_p90,
            "extra_metrics": {
                "fpl_creativity": round(parse_float(row.get("creativity", "0")), 1),
                "fpl_threat": round(parse_float(row.get("threat", "0")), 1),
                "fpl_ict_index": round(parse_float(row.get("ict_index", "0")), 1),
            },
            "percentiles": None,
        })

# ۳. محاسبه صدک‌ها (Percentiles) نسبت به هم‌پستی‌ها با حداقل ۶۰۰ دقیقه بازی
PERCENTILE_KEYS = ["goals_p90", "assists_p90", "xg_p90", "xa_p90", "xgi_p90", "clean_sheets_p90", "saves_p90"]

for pos in ["GK", "DEF", "MID", "FWD"]:
    eligible = [p for p in players if p["position"] == pos and p["minutes"] >= MIN_MINUTES_FOR_PERCENTILE]
    pools = {k: [p["per90"][k] for p in eligible] for k in PERCENTILE_KEYS}
    for p in eligible:
        p["percentiles"] = {k: calc_percentile(p["per90"][k], pools[k]) for k in PERCENTILE_KEYS}

# مرتب‌سازی پیش‌فرض بر اساس بیشترین دقایق بازی
players.sort(key=lambda p: p["minutes"], reverse=True)

out_path = os.path.join(OUT_DIR, "players_pl_2425.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(players, f, ensure_ascii=False, indent=2)

eligible_count = sum(1 for p in players if p["percentiles"] is not None)
print(f"Saved {len(players)} real players to {out_path}")
print(f"Players eligible for percentiles (>= {MIN_MINUTES_FOR_PERCENTILE} min): {eligible_count}")

salah = next((p for p in players if "Salah" in p["name"]), None)
if salah:
    print("\n--- Sample Processed Record (Salah) ---")
    print(json.dumps(salah, ensure_ascii=False, indent=2))