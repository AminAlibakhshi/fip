import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INPUT_PATH = ROOT / "src" / "data" / "players_pl_2425.json"
OUTPUT_PATH = ROOT / "src" / "data" / "similar_players_pl_2425.json"

MIN_MINUTES = 600
TOP_K = 5


def get_name(p: dict) -> str:
    return p.get("name") or p.get("web_name") or f"Player #{p.get('id')}"


def extract_features(p: dict) -> dict[str, float]:
    minutes = float(p.get("minutes") or 0)
    per90_factor = 90.0 / minutes if minutes > 0 else 0.0
    per90 = p.get("per90") or {}
    extra = p.get("extra_metrics") or {}
    pos = p.get("position")

    clean_sheets_p90 = float(p.get("clean_sheets") or 0) * per90_factor

    if pos == "GK":
        feats = {
            "clean_sheets_p90": clean_sheets_p90,
            "saves_p90": float(per90.get("saves_p90") or (float(extra.get("saves") or 0) * per90_factor)),
            "goals_conceded_p90": float(extra.get("goals_conceded") or 0) * per90_factor,
            "influence_p90": float(extra.get("influence") or 0) * per90_factor,
        }
        return feats

    # Outfield players (DEF, MID, FWD)
    feats = {
        "goals_p90": float(per90.get("goals_p90") or 0),
        "assists_p90": float(per90.get("assists_p90") or 0),
        "xg_p90": float(per90.get("xg_p90") or 0),
        "xa_p90": float(per90.get("xa_p90") or 0),
        "xgi_p90": float(per90.get("xgi_p90") or 0),
    }

    if pos == "DEF":
        feats["clean_sheets_p90"] = clean_sheets_p90

    # Add ICT per-90 if present in extra_metrics for richer style separation
    for key in ("influence", "creativity", "threat"):
        if key in extra and extra[key] is not None:
            feats[f"{key}_p90"] = float(extra[key]) * per90_factor

    return feats


def main() -> None:
    raw = json.loads(INPUT_PATH.read_text(encoding="utf-8"))
    players = raw if isinstance(raw, list) else raw.get("players", [])

    # Group eligible players (600+ mins) by position
    by_pos: dict[str, list[dict]] = {}
    for p in players:
        if float(p.get("minutes") or 0) >= MIN_MINUTES:
            pos = p.get("position")
            if pos:
                by_pos.setdefault(pos, []).append(p)

    similar_map: dict[str, list[dict]] = {}
    player_by_id = {p["id"]: p for p in players}

    for pos, group in by_pos.items():
        if len(group) < 2:
            continue

        raw_vectors = {p["id"]: extract_features(p) for p in group}
        feature_keys = list(next(iter(raw_vectors.values())).keys())

        # Compute mean & std per feature within this position
        stats: dict[str, tuple[float, float]] = {}
        for k in feature_keys:
            vals = [raw_vectors[p["id"]][k] for p in group]
            mean = sum(vals) / len(vals)
            var = sum((v - mean) ** 2 for v in vals) / len(vals)
            std = math.sqrt(var) if var > 1e-9 else 1.0
            stats[k] = (mean, std)

        # Standardize (Z-score)
        z_vectors: dict[int, list[float]] = {}
        for p in group:
            pid = p["id"]
            z_vectors[pid] = [
                (raw_vectors[pid][k] - stats[k][0]) / stats[k][1]
                for k in feature_keys
            ]

        # Compute pairwise RMS Z-distance -> 0-100 similarity score
        n_feats = len(feature_keys)
        for p in group:
            pid = p["id"]
            zv = z_vectors[pid]
            scored: list[tuple[float, int]] = []

            for other in group:
                oid = other["id"]
                if oid == pid:
                    continue
                ozv = z_vectors[oid]
                rms_dist = math.sqrt(
                    sum((a - b) ** 2 for a, b in zip(zv, ozv)) / n_feats
                )
                similarity = round(100.0 * math.exp(-0.55 * rms_dist), 1)
                scored.append((similarity, oid))

            scored.sort(key=lambda x: x[0], reverse=True)
            similar_map[str(pid)] = [
                {"id": oid, "similarity": sim} for sim, oid in scored[:TOP_K]
            ]

    OUTPUT_PATH.write_text(
        json.dumps(similar_map, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Done! Computed similar players for {len(similar_map)} eligible players.")
    print(f"Saved to: {OUTPUT_PATH}")

    # Sanity check on 3 well-known players
    for sample_name in ("Mohamed Salah", "Alexander Isak", "Virgil van Dijk"):
        match = next(
            (p for p in players if sample_name.lower() in get_name(p).lower()),
            None,
        )
        if not match:
            continue
        sims = similar_map.get(str(match["id"]), [])
        print(f"\nTop {TOP_K} similar to {get_name(match)} ({match['team']}, {match['position']}):")
        for rank, item in enumerate(sims, 1):
            sp = player_by_id[item["id"]]
            print(f"  {rank}. {get_name(sp)} ({sp['team']}) — {item['similarity']}%")


if __name__ == "__main__":
    main()