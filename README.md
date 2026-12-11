# QR-Based Visitor Management System

A full-stack internship project for replacing physical office visitor registers with digital registration, QR pass generation, QR scanning, check-in/check-out, and an admin-style dashboard.

## Technology used
- Frontend: React + Vite
- QR scanning: html5-qrcode (uses the device camera)
- Backend: Python + Flask REST API
- QR generation: python-qrcode
- Database: SQLite

## Run the project

### 1. Start backend
Open a terminal:
```bash
cd backend
python -m venv venv
```
Activate the environment:
- Windows: `venv\Scripts\activate`
- macOS/Linux: `source venv/bin/activate`

Install and run:
```bash
pip install -r requirements.txt
python app.py
```
Backend: http://localhost:5000

### 2. Start frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite, normally http://localhost:5173

## How to test
1. Open Register visitor.
2. Enter name, mobile number and purpose (required); other fields are optional.
3. Click Generate QR pass. The generated QR is shown in a visitor detail popup.
4. On a phone or webcam-enabled device, open Scan QR and allow camera access. Scan the QR pass.
5. The visitor record opens. Click Confirm check-in.
6. Scan the same QR again and click Confirm check-out.
7. Dashboard cards and visitor history update from the database.

## Important notes
- QR code stores a random token only; personal details stay in the backend database.
- Camera scanning requires browser camera permission. For mobile testing, use localhost on the same device or serve the frontend over HTTPS; browsers generally block camera access on insecure remote HTTP origins.
- The included app is an educational/internship-ready base. It does not include production authentication, role permissions, HTTPS deployment, audit logging, or face recognition. Add those before real office deployment.
- Database file is created automatically at `backend/visitors.db`.
