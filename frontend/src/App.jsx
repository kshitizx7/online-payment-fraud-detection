import { useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const defaultAuth = {
  name: "",
  email: "",
  password: "",
};

const defaultPrediction = {
  type: "TRANSFER",
  amount: "",
  oldbalanceOrg: "",
  newbalanceOrig: "",
  oldbalanceDest: "",
};

export default function App() {
  const [mode, setMode] = useState("login");
  const [auth, setAuth] = useState(defaultAuth);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });
  const [prediction, setPrediction] = useState(defaultPrediction);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const isAuthed = useMemo(() => Boolean(token), [token]);

  const updateAuth = (key) => (event) => {
    setAuth((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const updatePrediction = (key) => (event) => {
    setPrediction((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const endpoint = mode === "signup" ? "/auth/signup" : "/auth/login";
      const payload = mode === "signup"
        ? { name: auth.name, email: auth.email, password: auth.password }
        : { email: auth.email, password: auth.password };

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Authentication failed");
      }

      const data = await response.json();
      setToken(data.token);
      setUser(data.user);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setAuth(defaultAuth);
      setMessage("Welcome back. You are now signed in.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePredict = async (event) => {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    setResult(null);

    try {
      const payload = {
        type: prediction.type,
        amount: Number(prediction.amount),
        oldbalanceOrg: Number(prediction.oldbalanceOrg),
        newbalanceOrig: Number(prediction.newbalanceOrig),
        oldbalanceDest: Number(prediction.oldbalanceDest),
      };

      const response = await fetch(`${API_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Prediction failed");
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setResult(null);
  };

  return (
    <div className="app">
      <div className="hero">
        <div>
          <p className="eyebrow">FraudGuard</p>
          <h1>Online Payment Fraud Detection</h1>
          <p className="subtitle">
            A clean, focused workflow to validate transactions before they are approved.
            Use only the most meaningful fields so teams can decide fast.
          </p>
          <div className="hero-metrics">
            <div>
              <p className="metric-value">5</p>
              <p className="metric-label">Input fields</p>
            </div>
            <div>
              <p className="metric-value">RF</p>
              <p className="metric-label">Random Forest model</p>
            </div>
            <div>
              <p className="metric-value">Mongo</p>
              <p className="metric-label">Secure storage</p>
            </div>
          </div>
        </div>
        <div className="glow" />
      </div>

      <div className="panel">
        <header>
          <div>
            <h2>{isAuthed ? "New Transaction" : "Welcome"}</h2>
            <p>{isAuthed ? "Check a payment in seconds." : "Sign in to access predictions."}</p>
          </div>
          {isAuthed && (
            <button className="ghost" type="button" onClick={handleLogout}>
              Log out
            </button>
          )}
        </header>

        {!isAuthed ? (
          <div>
            <div className="tabs">
              <button
                type="button"
                className={mode === "login" ? "active" : ""}
                onClick={() => setMode("login")}
              >
                Login
              </button>
              <button
                type="button"
                className={mode === "signup" ? "active" : ""}
                onClick={() => setMode("signup")}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleAuth} className="form">
              {mode === "signup" && (
                <label>
                  Full name
                  <input
                    type="text"
                    value={auth.name}
                    onChange={updateAuth("name")}
                    placeholder="Alex Morgan"
                    required
                  />
                </label>
              )}
              <label>
                Email
                <input
                  type="email"
                  value={auth.email}
                  onChange={updateAuth("email")}
                  placeholder="alex@company.com"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={auth.password}
                  onChange={updateAuth("password")}
                  placeholder="6+ characters"
                  required
                />
              </label>
              <button className="primary" type="submit" disabled={loading}>
                {loading ? "Processing..." : mode === "signup" ? "Create account" : "Login"}
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handlePredict} className="form">
            <label>
              Transaction type
              <select value={prediction.type} onChange={updatePrediction("type")}>
                <option value="TRANSFER">TRANSFER</option>
                <option value="CASH_OUT">CASH_OUT</option>
                <option value="PAYMENT">PAYMENT</option>
                <option value="CASH_IN">CASH_IN</option>
                <option value="DEBIT">DEBIT</option>
              </select>
            </label>
            <label>
              Amount
              <input
                type="number"
                value={prediction.amount}
                onChange={updatePrediction("amount")}
                placeholder="4500"
                min="0"
                step="0.01"
                required
              />
            </label>
            <label>
              Sender balance before
              <input
                type="number"
                value={prediction.oldbalanceOrg}
                onChange={updatePrediction("oldbalanceOrg")}
                placeholder="8000"
                min="0"
                step="0.01"
                required
              />
            </label>
            <label>
              Sender balance after
              <input
                type="number"
                value={prediction.newbalanceOrig}
                onChange={updatePrediction("newbalanceOrig")}
                placeholder="3500"
                min="0"
                step="0.01"
                required
              />
            </label>
            <label>
              Recipient balance before
              <input
                type="number"
                value={prediction.oldbalanceDest}
                onChange={updatePrediction("oldbalanceDest")}
                placeholder="1200"
                min="0"
                step="0.01"
                required
              />
            </label>

            <button className="primary" type="submit" disabled={loading}>
              {loading ? "Scoring..." : "Check fraud risk"}
            </button>
          </form>
        )}

        {message && <p className="message">{message}</p>}

        {result && (
          <div className={`result ${result.is_fraud ? "risk" : "safe"}`}>
            <div>
              <p className="result-label">Fraud probability</p>
              <p className="result-value">{(result.fraud_probability * 100).toFixed(1)}%</p>
            </div>
            <span>{result.is_fraud ? "High risk" : "Low risk"}</span>
          </div>
        )}
      </div>
    </div>
  );
}
