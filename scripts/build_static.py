from pathlib import Path
import json
import shutil
import urllib.error
import urllib.request
import time


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
DATA = DIST / "data"

if DIST.exists():
    shutil.rmtree(DIST)
DIST.mkdir(parents=True)
DATA.mkdir(parents=True)

shutil.copyfile(ROOT / "templates" / "index.html", DIST / "index.html")
shutil.copyfile(ROOT / "templates" / "index.html", DIST / "404.html")
shutil.copytree(ROOT / "static", DIST / "static")
(DIST / ".nojekyll").write_text("", encoding="utf-8")


def fetch_json(url):
    for attempt in range(3):
        try:
            request = urllib.request.Request(
                url,
                headers={"User-Agent": "GameCatalog-GitHub-Pages/1.0"},
            )
            with urllib.request.urlopen(request, timeout=20) as response:
                if response.status >= 400:
                    raise RuntimeError(f"HTTP {response.status}")
                return json.load(response)
        except urllib.error.HTTPError as exc:
            if exc.code != 429 or attempt == 2:
                raise
            time.sleep(3 * (attempt + 1))


def write_json(name, value):
    (DATA / name).write_text(
        json.dumps(value, ensure_ascii=False),
        encoding="utf-8",
    )


sources = [
    (
        "deals.json",
        "https://www.cheapshark.com/api/1.0/deals?pageSize=60&pageNumber=0&sortBy=Savings&desc=1",
    ),
    ("stores.json", "https://www.cheapshark.com/api/1.0/stores"),
    ("freetogame.json", "https://www.freetogame.com/api/games"),
    ("gamerpower.json", "https://www.gamerpower.com/api/giveaways"),
]

fallback_deals = [
    {"dealID": "steam-578080", "title": "PUBG: BATTLEGROUNDS", "salePrice": "0.00", "normalPrice": "0.00", "savings": "0", "isOnSale": "0", "storeID": "1", "metacriticScore": "86", "dealRating": "10", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/578080/header.jpg"},
    {"dealID": "steam-271590", "title": "Grand Theft Auto V", "salePrice": "14.99", "normalPrice": "29.98", "savings": "50", "isOnSale": "1", "storeID": "1", "metacriticScore": "96", "dealRating": "9", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/271590/header.jpg"},
    {"dealID": "steam-1174180", "title": "Red Dead Redemption 2", "salePrice": "19.79", "normalPrice": "59.99", "savings": "67", "isOnSale": "1", "storeID": "1", "metacriticScore": "93", "dealRating": "9", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg"},
    {"dealID": "steam-292030", "title": "The Witcher 3: Wild Hunt", "salePrice": "7.99", "normalPrice": "39.99", "savings": "80", "isOnSale": "1", "storeID": "1", "metacriticScore": "93", "dealRating": "10", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/292030/header.jpg"},
    {"dealID": "steam-1245620", "title": "ELDEN RING", "salePrice": "41.99", "normalPrice": "59.99", "savings": "30", "isOnSale": "1", "storeID": "1", "metacriticScore": "96", "dealRating": "10", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg"},
    {"dealID": "steam-413150", "title": "Stardew Valley", "salePrice": "11.99", "normalPrice": "14.99", "savings": "20", "isOnSale": "1", "storeID": "1", "metacriticScore": "89", "dealRating": "9", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg"},
    {"dealID": "steam-1091500", "title": "Cyberpunk 2077", "salePrice": "30.00", "normalPrice": "59.99", "savings": "50", "isOnSale": "1", "storeID": "1", "metacriticScore": "86", "dealRating": "9", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg"},
    {"dealID": "steam-1086940", "title": "Baldur's Gate 3", "salePrice": "47.99", "normalPrice": "59.99", "savings": "20", "isOnSale": "1", "storeID": "1", "metacriticScore": "96", "dealRating": "10", "thumb": "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1086940/header.jpg"},
]

fallback_stores = [
    {"storeID": "1", "storeName": "Steam", "isActive": "1"},
    {"storeID": "2", "storeName": "GOG", "isActive": "1"},
    {"storeID": "3", "storeName": "Epic Games", "isActive": "1"},
]

for filename, url in sources:
    try:
        value = fetch_json(url)
        if not isinstance(value, list):
            value = []
    except Exception as exc:
        print(f"Warning: could not fetch {url}: {exc}")
        value = []
    if filename == "deals.json" and not value:
        value = fallback_deals
    if filename == "stores.json" and not value:
        value = fallback_stores
    write_json(filename, value)

print(f"Static site created at {DIST}")
