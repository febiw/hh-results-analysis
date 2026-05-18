import requests
import json
import time
import os

BASE_URL = "https://eventresults-api.speedhive.com/sporthive/races/7321543707698918656/participants"
OUTPUT_FILE = "hackney_half_2025_results.json"
TOTAL_PAGES = 2092
PAGE_SIZE = 10

def fetch_all_results():
    all_participants = []
    session = requests.Session()

    # Resume from where we left off if interrupted
    if os.path.exists(OUTPUT_FILE) and os.path.getsize(OUTPUT_FILE) > 10:
        with open(OUTPUT_FILE, "r") as f:
            data = json.load(f)
            all_participants = data.get("participants", [])
        start_page = len(all_participants) // PAGE_SIZE + 1
        if start_page > 1:
            print(f"Resuming from page {start_page} ({len(all_participants)} results already saved)")
        else:
            start_page = 1
    else:
        start_page = 1

    for page in range(start_page, TOTAL_PAGES + 1):
        try:
            resp = session.get(BASE_URL, params={
                "page": page,
                "size": PAGE_SIZE,
                "category": "ALL_RESULTS"
            }, timeout=15)
            resp.raise_for_status()
            data = resp.json()

            participants = data.get("content", [])
            if not participants:
                print(f"Page {page}: empty content, stopping.")
                break

            all_participants.extend(participants)

            if page % 50 == 0:
                # Save checkpoint every 50 pages
                with open(OUTPUT_FILE, "w") as f:
                    json.dump({"participants": all_participants, "pages_fetched": page}, f)
                print(f"Page {page}/{TOTAL_PAGES} — {len(all_participants)} results saved (checkpoint)")
            elif page % 10 == 0:
                print(f"Page {page}/{TOTAL_PAGES} — {len(all_participants)} results")

            # Small delay to be respectful to the API
            time.sleep(0.3)

        except requests.exceptions.RequestException as e:
            print(f"Error on page {page}: {e}")
            print("Saving progress and retrying in 5 seconds...")
            with open(OUTPUT_FILE, "w") as f:
                json.dump({"participants": all_participants, "pages_fetched": page - 1}, f)
            time.sleep(5)
            continue

    # Final save
    with open(OUTPUT_FILE, "w") as f:
        json.dump({"participants": all_participants, "pages_fetched": TOTAL_PAGES}, f)

    print(f"\nDone! {len(all_participants)} results saved to {OUTPUT_FILE}")


if __name__ == "__main__":
    fetch_all_results()
