import csv
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "fdl" / "raw" / "2025-26"
RAW_DIR.mkdir(parents=True, exist_ok=True)

BASE = "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data/2025-26"
FILES = ["players_raw.csv", "teams.csv"]


def main() -> None:
    for fname in FILES:
        url = f"{BASE}/{fname}"
        dest = RAW_DIR / fname
        print(f"Downloading {fname} ...")
        urllib.request.urlretrieve(url, dest)
        print(f"  Saved -> {dest}")

    # Inspect teams
    with (RAW_DIR / "teams.csv").open("r", encoding="utf-8", newline="") as f:
        teams = list(csv.DictReader(f))
    print(f"\nTeams ({len(teams)}):", ", ".join(t["name"] for t in teams))

    # Inspect players_raw.csv columns & defensive stats
    with (RAW_DIR / "players_raw.csv").open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        cols = reader.fieldnames or []
        rows = list(reader)

    print(f"\nTotal rows: {len(rows)}, Total columns: {len(cols)}")
    def_cols = [
        c for c in cols
        if any(k in c.lower() for k in ("tackle", "recover", "clearance", "defensive", "interception", "block"))
    ]
    print("Defensive columns found:", def_cols)

    # Sample check on Virgil van Dijk or Moises Caicedo
    for name in ("van Dijk", "Caicedo", "Salah"):
        match = next(
            (r for r in rows if name.lower() in f"{r.get('first_name','')} {r.get('second_name','')}".lower()),
            None,
        )
        if match:
            sample = {k: match.get(k) for k in ["id", "first_name", "second_name", "minutes", *def_cols]}
            print("Sample:", sample)


if __name__ == "__main__":
    main()