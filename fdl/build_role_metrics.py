import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "fdl" / "raw" / "players_raw.csv"
OUTPUT_PATH = ROOT / "src" / "data" / "role_metrics_pl_2425.json"

POS_MAP = {"1": "GK", "2": "DEF", "3": "MID", "4": "FWD"}
MIN_MINUTES = 600


def to_float(val: str | None) -> float:
    try:
        return float(val) if val not in (None, "") else 0.0
    except ValueError:
        return 0.0


def to_int(val: str | None) -> int:
    try:
        return int(float(val)) if val not in (None, "") else 0
    except ValueError:
        return 0


def tie_adjusted_percentile(value: float, all_values: list[float], invert: bool = False) -> float:
    n = len(all_values)
    if n == 0:
        return 0.0
    if invert:
        better_than = sum(1 for v in all_values if v > value)
        equal_to = sum(1 for v in all_values if v == value)
    else:
        better_than = sum(1 for v in all_values if v < value)
        equal_to = sum(1 for v in all_values if v == value)
    pct = ((better_than + 0.5 * equal_to) / n) * 100.0
    return round(min(99.9, max(0.1, pct)), 1)


def main() -> None:
    rows_by_id: dict[int, dict] = {}
    eligible_by_pos: dict[str, list[dict]] = {"GK": [], "DEF": [], "MID": [], "FWD": []}

    with CSV_PATH.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pos = POS_MAP.get((row.get("element_type") or "").strip())
            if not pos:
                continue  # skip managers

            minutes = to_int(row.get("minutes"))
            if minutes <= 0:
                continue

            pid = to_int(row.get("id"))
            name = f"{row.get('first_name', '')} {row.get('second_name', '')}".strip()
            saves = to_int(row.get("saves"))
            goals_conceded = to_int(row.get("goals_conceded"))
            xgc = round(to_float(row.get("expected_goals_conceded")), 2)
            goals_prevented = round(xgc - goals_conceded, 2)
            penalties_saved = to_int(row.get("penalties_saved"))
            clean_sheets = to_int(row.get("clean_sheets"))
            bps = to_int(row.get("bps"))
            yellow_cards = to_int(row.get("yellow_cards"))
            red_cards = to_int(row.get("red_cards"))

            factor = 90.0 / minutes
            per90 = {
                "saves_p90": round(saves * factor, 2),
                "goals_conceded_p90": round(goals_conceded * factor, 2),
                "xgc_p90": round(xgc * factor, 2),
                "goals_prevented_p90": round(goals_prevented * factor, 2),
                "clean_sheets_p90": round(clean_sheets * factor, 2),
                "bps_p90": round(bps * factor, 2),
            }

            record = {
                "id": pid,
                "name": name,
                "position": pos,
                "minutes": minutes,
                "saves": saves,
                "goals_conceded": goals_conceded,
                "xgc": xgc,
                "goals_prevented": goals_prevented,
                "penalties_saved": penalties_saved,
                "clean_sheets": clean_sheets,
                "bps": bps,
                "yellow_cards": yellow_cards,
                "red_cards": red_cards,
                "per90": per90,
                "percentiles": None,
            }
            rows_by_id[pid] = record
            if minutes >= MIN_MINUTES:
                eligible_by_pos[pos].append(record)

    # Compute within-position percentiles (inverted for goals_conceded_p90 & xgc_p90)
    metric_specs = [
        ("saves_p90", False),
        ("goals_conceded_p90", True),
        ("xgc_p90", True),
        ("goals_prevented_p90", False),
        ("clean_sheets_p90", False),
        ("bps_p90", False),
    ]

    for pos, group in eligible_by_pos.items():
        if not group:
            continue
        dist = {
            key: [r["per90"][key] for r in group]
            for key, _ in metric_specs
        }
        for r in group:
            r["percentiles"] = {
                key: tie_adjusted_percentile(r["per90"][key], dist[key], invert=inv)
                for key, inv in metric_specs
            }

    # Export clean map keyed by string player ID
    output = {
        str(pid): {
            "saves": r["saves"],
            "goals_conceded": r["goals_conceded"],
            "xgc": r["xgc"],
            "goals_prevented": r["goals_prevented"],
            "penalties_saved": r["penalties_saved"],
            "clean_sheets": r["clean_sheets"],
            "bps": r["bps"],
            "yellow_cards": r["yellow_cards"],
            "red_cards": r["red_cards"],
            "per90": r["per90"],
            "percentiles": r["percentiles"],
        }
        for pid, r in rows_by_id.items()
    }

    OUTPUT_PATH.write_text(
        json.dumps(output, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Done! Built role metrics for {len(output)} players.")
    print(f"Saved to: {OUTPUT_PATH}")

    # Sanity check: David Raya (GK) & Virgil van Dijk (DEF)
    for sample in ("Raya", "van Dijk"):
        match = next(
            (r for r in rows_by_id.values() if sample.lower() in r["name"].lower()),
            None,
        )
        if match:
            print(f"\nSample: {match['name']} ({match['position']}, {match['minutes']}m)")
            print(f"  Totals: GC={match['goals_conceded']}, xGC={match['xgc']}, Prevented={match['goals_prevented']}, CS={match['clean_sheets']}, Saves={match['saves']}")
            print(f"  Percentiles: {match['percentiles']}")


if __name__ == "__main__":
    main()