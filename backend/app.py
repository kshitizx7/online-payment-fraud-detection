import os
from pathlib import Path
from datetime import datetime, timedelta

import joblib
import pandas as pd
import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from pydantic import BaseModel, Field
from pymongo import MongoClient

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
JWT_SECRET = os.getenv("JWT_SECRET", "change-me")
JWT_ALG = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "24"))
MODEL_PATH = Path(__file__).resolve().parent / os.getenv("MODEL_PATH", "model.joblib")

client = MongoClient(MONGO_URL)
db = client["fraud_detection"]
users_col = db["users"]
preds_col = db["predictions"]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI(title="Online Payment Fraud Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = None


def load_model():
    global model
    if model is not None:
        return model
    try:
        model = joblib.load(MODEL_PATH)
        return model
    except Exception as exc:
        model = None
        raise RuntimeError(str(exc)) from exc


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str
    password: str = Field(..., min_length=6)


class LoginRequest(BaseModel):
    email: str
    password: str


class PredictionInput(BaseModel):
    type: str = Field(..., description="Transaction type")
    amount: float = Field(..., ge=0)
    oldbalanceOrg: float = Field(..., ge=0)
    newbalanceOrig: float = Field(..., ge=0)
    oldbalanceDest: float = Field(..., ge=0)


class PredictionResponse(BaseModel):
    fraud_probability: float
    is_fraud: bool


def create_token(user_id: str) -> str:
    exp = datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS)
    payload = {"sub": user_id, "exp": exp}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def get_user_by_email(email: str):
    return users_col.find_one({"email": email})


def require_model():
    if model is None:
        try:
            return load_model()
        except Exception as exc:
            raise HTTPException(
                status_code=500,
                detail=f"Model not loaded: {exc}",
            ) from exc
        raise HTTPException(
            status_code=500,
            detail="Model not loaded. Train the model first using model_train.py.",
        )
    return model


@app.post("/auth/signup")
def signup(payload: SignupRequest):
    if get_user_by_email(payload.email):
        raise HTTPException(status_code=409, detail="Email already registered")

    user = {
        "name": payload.name,
        "email": payload.email,
        "password_hash": hash_password(payload.password),
        "created_at": datetime.utcnow(),
    }
    result = users_col.insert_one(user)
    token = create_token(str(result.inserted_id))
    return {"token": token, "user": {"name": payload.name, "email": payload.email}}


@app.post("/auth/login")
def login(payload: LoginRequest):
    user = get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_token(str(user["_id"]))
    return {"token": token, "user": {"name": user["name"], "email": user["email"]}}


@app.post("/predict", response_model=PredictionResponse)
def predict(payload: PredictionInput, _model=Depends(require_model)):
    data = {
        "type": payload.type,
        "amount": payload.amount,
        "oldbalanceOrg": payload.oldbalanceOrg,
        "newbalanceOrig": payload.newbalanceOrig,
        "oldbalanceDest": payload.oldbalanceDest,
    }

    proba = float(_model.predict_proba(pd.DataFrame([data]))[0][1])
    is_fraud = proba >= 0.5

    preds_col.insert_one(
        {
            "input": data,
            "fraud_probability": proba,
            "is_fraud": is_fraud,
            "created_at": datetime.utcnow(),
        }
    )

    return PredictionResponse(fraud_probability=proba, is_fraud=is_fraud)


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}


@app.get("/")
def root():
    return {"status": "ok", "service": "fraud-api"}
