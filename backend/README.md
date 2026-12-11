# Backend setup

1. Install Python 3.10 or newer.
2. Open a terminal in the `backend` folder.
3. Create and activate a virtual environment (recommended):
   - Windows: `python -m venv venv` then `venv\\Scripts\\activate`
   - macOS/Linux: `python3 -m venv venv` then `source venv/bin/activate`
4. Install dependencies: `pip install -r requirements.txt`
5. Start server: `python app.py`

API runs at `http://localhost:5000`. SQLite database `visitors.db` is created automatically.

## Main API endpoints
- `POST /api/visitors` – register visitor; returns visitor record and QR image as a data URL.
- `GET /api/visitors?search=` – list/search visitors.
- `GET /api/visitors/<token>` – visitor details.
- `POST /api/visitors/<token>/checkin` – mark visitor as checked in.
- `POST /api/visitors/<token>/checkout` – mark visitor as checked out.
- `GET /api/stats` – dashboard totals.

Required registration fields: `name`, `phone`, `purpose`.
