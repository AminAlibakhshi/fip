import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "fdl" / "raw" / "players_raw.csv"
OUTPUT_PATH = ROOT / "src" / "data" / "player_photos_pl_2425.json"


def main() -> None:
    photos: dict[str, str] = {}

    with CSV_PATH.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pid = (row.get("id") or "").strip()
            code = (row.get("code") or "").strip()
            if not code:
                photo = (row.get("photo") or "").strip()
                code = photo.replace(".jpg", "").replace(".png", "")

            if pid and code:
                photos[pid] = (
                    f"https://resources.premierleague.com/premierleague/photos/players/250x250/p{code}.png"
                )

    OUTPUT_PATH.write_text(
        json.dumps(photos, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Done! Mapped {len(photos)} player photos.")
    print(f"Saved to: {OUTPUT_PATH}")
    # Sample check (Mohamed Salah id=328)
    if "328" in photos:
        print(f"Sample (Salah): {photos['328']}")


if __name__ == "__main__":
    main()