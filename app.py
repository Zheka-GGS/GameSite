import os
import requests
from types import SimpleNamespace
from flask import Flask, jsonify, request, render_template
from flask_cors import CORS

app = Flask(__name__, template_folder="templates", static_folder="static")
CORS(app)

CHEAPSHARK_BASE = "https://www.cheapshark.com/api/1.0"
FREETOGAME_BASE = "https://www.freetogame.com/api"
GAMERPOWER_BASE = "https://www.gamerpower.com/api"


def _get(base, path, params=None, raw_query=None):
    try:
        if raw_query is not None:
            url = f"{base}{path}?{raw_query}"
        else:
            url = f"{base}{path}"
        resp = requests.get(
            url,
            params=params or {},
            timeout=15,
            headers={"User-Agent": "GameCatalog/1.0"},
        )
        resp.raise_for_status()
        try:
            return resp.json(), resp.status_code
        except ValueError:
            return {"error": "API вернул ответ, который не является JSON"}, 502
    except requests.Timeout:
        return {"error": "Превышено время ожидания внешнего API"}, 504
    except requests.RequestException as exc:
        return {"error": str(exc)}, 502


@app.route("/")
def index():
    return render_template("index.html")


# ---------- CheapShark: paid PC games & store prices ----------

@app.route("/api/cheapshark/games")
def cheapshark_games():
    """Search games by title."""
    title = request.args.get("title", "")
    if not title:
        return jsonify([]), 200
    data, status = _get(CHEAPSHARK_BASE, "/games", {"title": title, "limit": 20})
    return jsonify(data), status


@app.route("/api/cheapshark/deals")
def cheapshark_deals():
    """Browse deals with optional filters."""
    params = {
        "storeID": request.args.get("storeID", ""),
        "title": request.args.get("title", ""),
        "upperPrice": request.args.get("upperPrice", ""),
        "lowerPrice": request.args.get("lowerPrice", ""),
        "metacriticScore": request.args.get("metacriticScore", ""),
        "pageSize": request.args.get("pageSize", "60"),
        "pageNumber": request.args.get("pageNumber", "0"),
        "sortBy": request.args.get("sortBy", "Savings"),
        "desc": request.args.get("desc", "1"),
        "onSale": request.args.get("onSale", ""),
    }
    params = {k: v for k, v in params.items() if v != ""}
    data, status = _get(CHEAPSHARK_BASE, "/deals", params)
    return jsonify(data), status


@app.route("/api/cheapshark/deals/<deal_id>")
def cheapshark_deal(deal_id):
    """Single deal detail (includes cheapshark store info)."""
    data, status = _get(CHEAPSHARK_BASE, "/deals", {"id": deal_id})
    return jsonify(data), status


@app.route("/api/cheapshark/stores")
def cheapshark_stores():
    data, status = _get(CHEAPSHARK_BASE, "/stores")
    return jsonify(data), status


# ---------- FreeToGame: free games catalog ----------

@app.route("/api/freetogame/games")
def freetogame_games():
    params = {
        "platform": request.args.get("platform", ""),
        "category": request.args.get("category", ""),
        "sort-by": request.args.get("sort-by", ""),
    }
    params = {k: v for k, v in params.items() if v != ""}
    data, status = _get(FREETOGAME_BASE, "/games", params)
    return jsonify(data), status


@app.route("/api/freetogame/game/<int:game_id>")
def freetogame_game(game_id):
    data, status = _get(FREETOGAME_BASE, "/game", {"id": game_id})
    return jsonify(data), status


# ---------- GamerPower: free games now (giveaways) ----------

@app.route("/api/gamerpower/giveaways")
def gamerpower_giveaways():
    params = {
        "type": request.args.get("type", ""),
        "platform": request.args.get("platform", ""),
        "sort-by": request.args.get("sort-by", ""),
    }
    params = {k: v for k, v in params.items() if v != ""}
    data, status = _get(GAMERPOWER_BASE, "/giveaways", params)
    return jsonify(data), status


@app.route("/api/gamerpower/giveaways/<int:giveaway_id>")
def gamerpower_giveaway(giveaway_id):
    data, status = _get(GAMERPOWER_BASE, "/giveaways", {"id": giveaway_id})
    return jsonify(data), status


# ---------- Scalable game detail pages ----------

@app.route("/game/<source>")
def game_detail(source):
    """Server-rendered detail page for a single game (SEO-friendly, shareable)."""
    item_id = request.args.get("id", "")
    if not item_id:
        return "Missing id parameter", 400
    game = None
    store_map = {}
    if source == "cheapshark":
        data, status = _get(CHEAPSHARK_BASE, "/deals", {"id": item_id})
        if isinstance(data, list):
            data = data[0] if data else {}
        # CheapShark single-deal endpoint nests data under gameInfo with different field names
        if isinstance(data, dict) and data.get("gameInfo"):
            gi = data.pop("gameInfo")
            # Map CheapShark gameInfo fields to our canonical names
            mapped = {
                "title": gi.get("name", ""),
                "normalPrice": gi.get("retailPrice", gi.get("normalPrice", "0")),
                "salePrice": gi.get("salePrice", "0"),
                "dealRating": gi.get("steamRatingText", ""),
                "metacriticScore": gi.get("metacriticScore", ""),
                "storeID": gi.get("storeID", ""),
                "thumb": gi.get("thumb", ""),
                "dealID": data.get("dealID", item_id),
                "description": gi.get("description", ""),
                "type": "deal",
                "source": "cheapshark",
            }
            # Preserve any extra top-level fields
            for k, v in data.items():
                if k not in mapped:
                    mapped[k] = v
            game = mapped
        else:
            game = {**data, "type": "deal", "source": "cheapshark"}
        sdata, _ = _get(CHEAPSHARK_BASE, "/stores")
        if isinstance(sdata, list):
            store_map = {s["storeID"]: s["storeName"] for s in sdata}
    elif source == "freetogame":
        data, status = _get(FREETOGAME_BASE, "/game", {"id": item_id})
        game = {**data, "type": "ftg", "source": "freetogame"}
    elif source == "gamerpower":
        data, status = _get(GAMERPOWER_BASE, "/giveaways", {"id": item_id})
        if isinstance(data, list):
            data = data[0] if data else {}
        game = {**data, "type": "gp", "source": "gamerpower"}
    else:
        return "Unknown source", 404

    if not game or (isinstance(game, dict) and game.get("error")):
        return render_template("game.html", game=None, source=source,
                               error=game.get("error") if isinstance(game, dict) else "Не найдено"), 404

    game = SimpleNamespace(**game)

    if store_map and getattr(game, "storeID", None) is not None:
        game.store_name = store_map.get(str(game.storeID), f"Store {game.storeID}")

    return render_template("game.html", game=game, source=source, store_map=store_map)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True, use_reloader=False)
