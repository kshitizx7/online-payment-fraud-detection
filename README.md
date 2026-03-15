# Online Payment Fraud Detection

## Backend
1. Create a virtual environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
```

2. Train the model:

```powershell
python backend\model_train.py
```

3. Start the API:

```powershell
python -m uvicorn backend.app:app --reload --port 8000
```

Environment variables (optional) are listed in `backend\.env.example`.

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

Set `VITE_API_URL` if your backend is on a different host.
