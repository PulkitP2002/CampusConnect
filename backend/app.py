import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client

load_dotenv()

app = Flask(__name__)


def required_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


supabase: Client = create_client(
    required_env("SUPABASE_URL"), required_env("SUPABASE_PUBLISHABLE_KEY")
)


@app.after_request
def add_cors_headers(response):
    """Allow browser clients on any origin to call this API."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@app.errorhandler(APIError)
def handle_database_error(error: APIError):
    code = getattr(error, "code", None)
    if code == "23505":
        return jsonify({"error": "Registration already exists"}), 409
    app.logger.exception("Supabase API request failed")
    return jsonify({"error": "Database request failed"}), 500


@app.get("/")
def index():
    return jsonify({"message": "CampusConnect API", "endpoints": [
        "/api/events", "/api/events/<id>", "/api/registrations",
        "/api/me/registrations?user_id=<id>",
        "/api/events/<id>/registrations",
    ]})


@app.get("/api/events")
def list_events():
    response = supabase.table("events").select("*").execute()
    return jsonify(response.data), 200


@app.get("/api/events/<event_id>")
def get_event(event_id: str):
    response = (
        supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
    )
    if response.data is None:
        return jsonify({"error": "Event not found"}), 404
    return jsonify(response.data), 200


@app.post("/api/registrations")
def create_registration():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    user_id = payload.get("user_id")
    event_id = payload.get("event_id")
    if not user_id or not event_id:
        return jsonify({"error": "user_id and event_id are required"}), 400

    # Check the referenced rows so clients get clear 404 responses.
    user = supabase.table("users").select("id").eq("id", user_id).maybe_single().execute()
    if user.data is None:
        return jsonify({"error": "User not found"}), 404
    event = supabase.table("events").select("id").eq("id", event_id).maybe_single().execute()
    if event.data is None:
        return jsonify({"error": "Event not found"}), 404

    existing = (
        supabase.table("registrations")
        .select("id")
        .eq("user_id", user_id)
        .eq("event_id", event_id)
        .maybe_single()
        .execute()
    )
    if existing.data is not None:
        return jsonify({"error": "Registration already exists"}), 409

    response = (
        supabase.table("registrations")
        .insert({"user_id": user_id, "event_id": event_id})
        .execute()
    )
    return jsonify(response.data[0] if response.data else {}), 201


@app.get("/api/me/registrations")
def list_user_registrations():
    user_id = request.args.get("user_id")
    if not user_id:
        return jsonify({"error": "user_id query parameter is required"}), 400
    response = (
        supabase.table("registrations")
        .select("*, events(*)")
        .eq("user_id", user_id)
        .execute()
    )
    return jsonify(response.data), 200


@app.get("/api/events/<event_id>/registrations")
def list_event_registrations(event_id: str):
    event = supabase.table("events").select("id").eq("id", event_id).maybe_single().execute()
    if event.data is None:
        return jsonify({"error": "Event not found"}), 404

    registrations = (
        supabase.table("registrations")
        .select("*")
        .eq("event_id", event_id)
        .execute()
    ).data
    user_ids = list({row["user_id"] for row in registrations if row.get("user_id")})
    users_by_id = {}
    if user_ids:
        users = supabase.table("users").select("id,email,role").in_("id", user_ids).execute()
        users_by_id = {user["id"]: user for user in users.data}

    attendees = [
        {**registration, "user": users_by_id.get(registration.get("user_id"))}
        for registration in registrations
    ]
    return jsonify(attendees), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
