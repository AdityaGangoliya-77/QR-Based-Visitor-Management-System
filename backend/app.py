from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3, uuid, io, base64, os
from datetime import datetime, timezone
import qrcode

app = Flask(__name__)
CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "visitors.db")

def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS visitors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                token TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT,
                organization TEXT,
                purpose TEXT NOT NULL,
                person_to_meet TEXT,
                status TEXT NOT NULL DEFAULT 'registered',
                created_at TEXT NOT NULL,
                checkin_at TEXT,
                checkout_at TEXT
            )
        """)

def row_to_dict(row):
    return dict(row) if row else None

@app.get("/")
def home():
    return jsonify({"message": "QR Visitor Management API is running"})

@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})

@app.post("/api/visitors")
def create_visitor():
    data = request.get_json(silent=True) or {}
    required = ["name", "phone", "purpose"]
    missing = [key for key in required if not str(data.get(key, "")).strip()]
    if missing:
        return jsonify({"error": "Required fields missing: " + ", ".join(missing)}), 400

    token = str(uuid.uuid4())
    created_at = now()
    values = (
        token, data["name"].strip(), data["phone"].strip(),
        data.get("email", "").strip(), data.get("organization", "").strip(),
        data["purpose"].strip(), data.get("person_to_meet", "").strip(),
        "registered", created_at
    )
    with get_db() as conn:
        cur = conn.execute("""
            INSERT INTO visitors
            (token, name, phone, email, organization, purpose, person_to_meet, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, values)
        visitor = row_to_dict(conn.execute("SELECT * FROM visitors WHERE id=?", (cur.lastrowid,)).fetchone())

    # QR code contains only the random visitor token, not personal details.
    qr = qrcode.QRCode(box_size=8, border=3)
    qr.add_data(token)
    qr.make(fit=True)
    image = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    visitor["qr_code"] = "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()
    return jsonify(visitor), 201

@app.get("/api/visitors")
def list_visitors():
    search = request.args.get("search", "").strip()
    with get_db() as conn:
        if search:
            like = f"%{search}%"
            rows = conn.execute("""
                SELECT * FROM visitors
                WHERE name LIKE ? OR phone LIKE ? OR token LIKE ? OR organization LIKE ?
                ORDER BY id DESC
            """, (like, like, like, like)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM visitors ORDER BY id DESC").fetchall()
    return jsonify([row_to_dict(r) for r in rows])

@app.get("/api/visitors/<token>")
def get_visitor(token):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM visitors WHERE token=?", (token,)).fetchone()
    if not row:
        return jsonify({"error": "Visitor not found"}), 404
    return jsonify(row_to_dict(row))

@app.post("/api/visitors/<token>/checkin")
def checkin(token):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM visitors WHERE token=?", (token,)).fetchone()
        if not row:
            return jsonify({"error": "Invalid QR code / visitor not found"}), 404
        if row["status"] == "checked_in":
            return jsonify({"error": "Visitor is already checked in"}), 409
        if row["status"] == "checked_out":
            return jsonify({"error": "This visitor has already checked out. Register again for a new visit."}), 409
        conn.execute("UPDATE visitors SET status='checked_in', checkin_at=? WHERE token=?", (now(), token))
        updated = conn.execute("SELECT * FROM visitors WHERE token=?", (token,)).fetchone()
    return jsonify({"message": "Check-in successful", "visitor": row_to_dict(updated)})

@app.post("/api/visitors/<token>/checkout")
def checkout(token):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM visitors WHERE token=?", (token,)).fetchone()
        if not row:
            return jsonify({"error": "Visitor not found"}), 404
        if row["status"] != "checked_in":
            return jsonify({"error": "Visitor must be checked in before check-out"}), 409
        conn.execute("UPDATE visitors SET status='checked_out', checkout_at=? WHERE token=?", (now(), token))
        updated = conn.execute("SELECT * FROM visitors WHERE token=?", (token,)).fetchone()
    return jsonify({"message": "Check-out successful", "visitor": row_to_dict(updated)})

@app.get("/api/stats")
def stats():
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) FROM visitors").fetchone()[0]
        inside = conn.execute("SELECT COUNT(*) FROM visitors WHERE status='checked_in'").fetchone()[0]
        checked_out = conn.execute("SELECT COUNT(*) FROM visitors WHERE status='checked_out'").fetchone()[0]
        today = datetime.now().astimezone().date().isoformat()
        today_count = conn.execute("SELECT COUNT(*) FROM visitors WHERE substr(created_at,1,10)=?", (today,)).fetchone()[0]
    return jsonify({"total": total, "inside": inside, "checked_out": checked_out, "today": today_count})

if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
