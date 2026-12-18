import csv
import json
import math
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "fdl" / "raw" / "2025-26"
DATA_DIR = ROOT / "src" / "data"

POS_MAP = {"1": "GK", "2": "DEF", "3": "MID", "4": "FWD"}
MIN_MINUTES = 600
TOP_K = 5
SEASON_END = date(2026, 5, 24)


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


def calc_age(birth_str: str | None) -> int | None:
    if not birth_str:
        return None
    try:
        parts = birth_str.strip().split("-")
        b = date(int(parts[0]), int(parts[1]), int(parts[2]))
        return SEASON_END.year - b.year - (
            (SEASON_END.month, SEASON_END.day) < (b.month, b.day)
        )
    except Exception:
        return None


def tie_adjusted_percentile(
    value: float, all_values: list[float], invert: bool = False
) -> float:
    n = len(all_values)
    if n == 0:
        return 0.0
    if invert:
        better_than = sum(1 for v in all_values if v > value)
    else:
        better_than = sum(1 for v in all_values if v < value)
    equal_to = sum(1 for v in all_values if v == value)
    pct = ((better_than + 0.5 * equal_to) / n) * 100.0
    return round(min(99.9, max(0.1, pct)), 1)


def main() -> None:
    # 1. Load teams
    team_map: dict[str, str] = {}
    with (RAW_DIR / "teams.csv").open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            team_map[row["id"].strip()] = row["name"].strip()

    players: list[dict] = []
    role_by_id: dict[int, dict] = {}
    photos: dict[str, str] = {}

    # 2. Parse players_raw.csv
    with (RAW_DIR / "players_raw.csv").open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            pid_str = (row.get("id") or "").strip()
            code = (row.get("code") or "").strip()
            if not code:
                code = (row.get("photo") or "").replace(".jpg", "").replace(".png", "").strip()
            if pid_str and code:
                photos[pid_str] = (
                    f"https://resources.premierleague.com/premierleague/photos/players/250x250/p{code}.png"
                )

            pos = POS_MAP.get((row.get("element_type") or "").strip())
            if not pos:
                continue  # skip managers

            minutes = to_int(row.get("minutes"))
            if minutes <= 0:
                continue

            pid = to_int(pid_str)
            first = (row.get("first_name") or "").strip()
            second = (row.get("second_name") or "").strip()
            full_name = f"{first} {second}".strip()
            web_name = (row.get("web_name") or "").strip()
            team = team_map.get((row.get("team") or "").strip(), "Unknown")
            age = calc_age(row.get("birth_date"))
            starts = to_int(row.get("starts"))

            goals = to_int(row.get("goals_scored"))
            assists = to_int(row.get("assists"))
            xg = round(to_float(row.get("expected_goals")), 2)
            xa = round(to_float(row.get("expected_assists")), 2)
            xgi = round(to_float(row.get("expected_goal_involvements")), 2)
            clean_sheets = to_int(row.get("clean_sheets"))

            saves = to_int(row.get("saves"))
            goals_conceded = to_int(row.get("goals_conceded"))
            xgc = round(to_float(row.get("expected_goals_conceded")), 2)
            goals_prevented = round(xgc - goals_conceded, 2)
            penalties_saved = to_int(row.get("penalties_saved"))
            bps = to_int(row.get("bps"))
            yellow_cards = to_int(row.get("yellow_cards"))
            red_cards = to_int(row.get("red_cards"))

            # NEW 2025/26 defensive stats
            tackles = to_int(row.get("tackles"))
            recoveries = to_int(row.get("recoveries"))
            cbi = to_int(row.get("clearances_blocks_interceptions"))
            defcon = to_int(row.get("defensive_contribution"))

            factor = 90.0 / minutes

            player_obj = {
                "id": pid,
                "name": full_name,
                "web_name": web_name,
                "team": team,
                "position": pos,
                "age": age,
                "minutes": minutes,
                "starts": starts,
                "goals": goals,
                "assists": assists,
                "xg": xg,
                "xa": xa,
                "xgi": xgi,
                "clean_sheets": clean_sheets,
                "per90": {
                    "goals_p90": round(goals * factor, 2),
                    "assists_p90": round(assists * factor, 2),
                    "xg_p90": round(xg * factor, 2),
                    "xa_p90": round(xa * factor, 2),
                    "xgi_p90": round(xgi * factor, 2),
                },
                "percentiles": None,
                "source": "fpl_2025_26",
            }
            players.append(player_obj)

            role_by_id[pid] = {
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
                "tackles": tackles,
                "recoveries": recoveries,
                "cbi": cbi,
                "defensive_contribution": defcon,
                "per90": {
                    "saves_p90": round(saves * factor, 2),
                    "goals_conceded_p90": round(goals_conceded * factor, 2),
                    "xgc_p90": round(xgc * factor, 2),
                    "goals_prevented_p90": round(goals_prevented * factor, 2),
                    "clean_sheets_p90": round(clean_sheets * factor, 2),
                    "bps_p90": round(bps * factor, 2),
                    "tackles_p90": round(tackles * factor, 2),
                    "recoveries_p90": round(recoveries * factor, 2),
                    "cbi_p90": round(cbi * factor, 2),
                    "defcon_p90": round(defcon * factor, 2),
                },
                "percentiles": None,
            }

    # 3. Compute within-position percentiles (600+ mins)
    by_pos: dict[str, list[dict]] = {"GK": [], "DEF": [], "MID": [], "FWD": []}
    for p in players:
        if p["minutes"] >= MIN_MINUTES:
            by_pos[p["position"]].append(p)

    att_keys = ["goals_p90", "assists_p90", "xg_p90", "xa_p90", "xgi_p90"]
    role_specs = [
        ("saves_p90", False),
        ("goals_conceded_p90", True),
        ("xgc_p90", True),
        ("goals_prevented_p90", False),
        ("clean_sheets_p90", False),
        ("bps_p90", False),
        ("tackles_p90", False),
        ("recoveries_p90", False),
        ("cbi_p90", False),
        ("defcon_p90", False),
    ]

    for pos, group in by_pos.items():
        if not group:
            continue
        att_dist = {k: [p["per90"][k] for p in group] for k in att_keys}
        role_dist = {
            k: [role_by_id[p["id"]]["per90"][k] for p in group]
            for k, _ in role_specs
        }
        for p in group:
            p["percentiles"] = {
                k: tie_adjusted_percentile(p["per90"][k], att_dist[k], invert=False)
                for k in att_keys
            }
            rm = role_by_id[p["id"]]
            rm["percentiles"] = {
                k: tie_adjusted_percentile(rm["per90"][k], role_dist[k], invert=inv)
                for k, inv in role_specs
            }

    # 4. Compute Similar Players (now with real defensive actions for DEF & MID!)
    similar_map: dict[str, list[dict]] = {}
    player_by_id = {p["id"]: p for p in players}

    for pos, group in by_pos.items():
        if len(group) < 2:
            continue

        def get_vec(p: dict) -> dict[str, float]:
            rm = role_by_id[p["id"]]["per90"]
            p90 = p["per90"]
            if pos == "GK":
                return {
                    "saves_p90": rm["saves_p90"],
                    "goals_conceded_p90": rm["goals_conceded_p90"],
                    "xgc_p90": rm["xgc_p90"],
                    "goals_prevented_p90": rm["goals_prevented_p90"],
                    "clean_sheets_p90": rm["clean_sheets_p90"],
                }
            if pos == "DEF":
                return {
                    "clean_sheets_p90": rm["clean_sheets_p90"],
                    "xgc_p90": rm["xgc_p90"],
                    "tackles_p90": rm["tackles_p90"],
                    "recoveries_p90": rm["recoveries_p90"],
                    "cbi_p90": rm["cbi_p90"],
                    "xa_p90": p90["xa_p90"],
                    "xgi_p90": p90["xgi_p90"],
                }
            if pos == "MID":
                return {
                    "goals_p90": p90["goals_p90"],
                    "assists_p90": p90["assists_p90"],
                    "xg_p90": p90["xg_p90"],
                    "xa_p90": p90["xa_p90"],
                    "tackles_p90": rm["tackles_p90"],
                    "recoveries_p90": rm["recoveries_p90"],
                    "cbi_p90": rm["cbi_p90"],
                }
            return {
                "goals_p90": p90["goals_p90"],
                "assists_p90": p90["assists_p90"],
                "xg_p90": p90["xg_p90"],
                "xa_p90": p90["xa_p90"],
                "xgi_p90": p90["xgi_p90"],
                "recoveries_p90": rm["recoveries_p90"],
            }

        raw_vecs = {p["id"]: get_vec(p) for p in group}
        keys = list(next(iter(raw_vecs.values())).keys())
        stats = {}
        for k in keys:
            vals = [raw_vecs[p["id"]][k] for p in group]
            mean = sum(vals) / len(vals)
            var = sum((v - mean) ** 2 for v in vals) / len(vals)
            stats[k] = (mean, math.sqrt(var) if var > 1e-9 else 1.0)

        z_vecs = {
            p["id"]: [(raw_vecs[p["id"]][k] - stats[k][0]) / stats[k][1] for k in keys]
            for p in group
        }

        n_feats = len(keys)
        for p in group:
            pid = p["id"]
            zv = z_vecs[pid]
            scored = []
            for other in group:
                oid = other["id"]
                if oid == pid:
                    continue
                ozv = z_vecs[oid]
                rms = math.sqrt(sum((a - b) ** 2 for a, b in zip(zv, ozv)) / n_feats)
                sim = round(100.0 * math.exp(-0.55 * rms), 1)
                scored.append((sim, oid))
            scored.sort(key=lambda x: x[0], reverse=True)
            similar_map[str(pid)] = [
                {"id": oid, "similarity": sim} for sim, oid in scored[:TOP_K]
            ]

    # 5. Export all 4 JSON files for 2025/26
    (DATA_DIR / "players_pl_2526.json").write_text(
        json.dumps(players, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    clean_roles = {
        str(pid): {k: v for k, v in r.items() if k not in ("position", "minutes")}
        for pid, r in role_by_id.items()
    }
    (DATA_DIR / "role_metrics_pl_2526.json").write_text(
        json.dumps(clean_roles, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    (DATA_DIR / "similar_players_pl_2526.json").write_text(
        json.dumps(similar_map, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    (DATA_DIR / "player_photos_pl_2526.json").write_text(
        json.dumps(photos, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    eligible_total = sum(len(g) for g in by_pos.values())
    print(f"Done! Built PL 2025/26 dataset: {len(players)} active players ({eligible_total} eligible 600+ mins).")

    # Sanity check: Caicedo (DM) & van Dijk (CB)
    for target in ("Caicedo", "van Dijk"):
        match = next((p for p in players if target.lower() in p["name"].lower()), None)
        if not match:
            continue
        rm = role_by_id[match["id"]]
        print(f"\n{match['name']} ({match['team']}, {match['position']}, {match['minutes']}m)")
        print(f"  Tackles/90={rm['per90']['tackles_p90']} ({rm['percentiles']['tackles_p90']}th), Recoveries/90={rm['per90']['recoveries_p90']} ({rm['percentiles']['recoveries_p90']}th), CBI/90={rm['per90']['cbi_p90']} ({rm['percentiles']['cbi_p90']}th)")
        sims = similar_map.get(str(match["id"]), [])
        print("  Top 5 similar:", ", ".join(f"{player_by_id[s['id']]['name']} ({s['similarity']}%)" for s in sims))


if __name__ == "__main__":
    main()