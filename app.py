import pandas as pd
import numpy as np
from flask import Flask, render_template, request
from sklearn.linear_model import LogisticRegression

# ========================
# 2. DATASET GENERATION
# ========================
np.random.seed(42)

# Generate synthetic dataset (200 rows)
data_size = 200

returns = np.random.randint(0, 7, data_size) # (0-6)
inr_claims = np.random.randint(0, 5, data_size) # (0-4)
shared_ip_users = np.random.randint(1, 6, data_size) # (1-5)
ip_inr_total = np.random.randint(0, 7, data_size) # (0-6)
location_mismatch = np.random.randint(0, 2, data_size) # (0 or 1)
shared_device = np.random.randint(0, 2, data_size) # (0 or 1)

df = pd.DataFrame({
    'returns': returns,
    'inr_claims': inr_claims,
    'shared_ip_users': shared_ip_users,
    'ip_inr_total': ip_inr_total,
    'location_mismatch': location_mismatch,
    'shared_device': shared_device
})

# Label logic:
def get_label(row):
    if row['inr_claims'] > 2:
        return 1
    elif (row['returns'] > 4) and (row['location_mismatch'] == 1):
        return 1
    elif (row['shared_ip_users'] > 3) and (row['ip_inr_total'] > 3):
        return 1
    elif (row['shared_device'] == 1) and (row['inr_claims'] > 1):
        return 1
    else:
        return 0

df['fraud_label'] = df.apply(get_label, axis=1)

# ========================
# 3. TRAIN ML MODEL
# ========================
X = df[['returns', 'inr_claims', 'shared_ip_users', 'ip_inr_total', 'location_mismatch', 'shared_device']]
y = df['fraud_label']

model = LogisticRegression()
model.fit(X, y)

# ========================
# FLASK APP SETUP
# ========================
app = Flask(__name__)

# ========================
# 4. FLASK ROUTES
# ========================
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/analyze", methods=["POST"])
def analyze():
    # 5. INPUT FORM FIELDS
    try:
        req_returns = int(request.form.get("returns", 0))
        req_inr_claims = int(request.form.get("inr_claims", 0))
        req_shared_ip_users = int(request.form.get("shared_ip_users", 1))
        req_ip_inr_total = int(request.form.get("ip_inr_total", 0))
        
        # Checkboxes are 'on' if checked, else None
        req_location_mismatch = 1 if request.form.get("location_mismatch") == 'on' else 0
        req_shared_device = 1 if request.form.get("shared_device") == 'on' else 0
    except ValueError:
        return "Invalid input data. Please ensure numerical fields are valid integers.", 400

    # 6. RULE-BASED SCORE
    score = 0
    reasons = []

    if req_returns > 3:
        score += 20
        reasons.append("High return rate")
    if req_inr_claims > 2:
        score += 25
        reasons.append("High INR (Item Not Received) claims")
    if req_shared_device == 1:
        score += 30
        reasons.append("Shared device detected")
    if req_shared_ip_users > 2:
        score += 20
        reasons.append("High number of users on shared IP")
    if req_ip_inr_total > 3:
        score += 25
        reasons.append("High total INR claims on IP")
    if req_location_mismatch == 1:
        score += 10
        reasons.append("Location mismatch anomaly")

    # 7. ML PREDICTION
    input_data = [[req_returns, req_inr_claims, req_shared_ip_users, req_ip_inr_total, req_location_mismatch, req_shared_device]]
    
    # Predict probabilities - [0][1] gives the probability of class 1 (Fraud)
    fraud_prob = model.predict_proba(input_data)[0][1]

    # 8. FINAL SCORE
    final_score = score + (fraud_prob * 50)
    
    # 9. RISK LEVEL & 10. ADAPTIVE ACTION
    if final_score < 30:
        risk = "LOW"
        action = "Return Approved"
    elif final_score < 60:
        risk = "MEDIUM"
        action = "Additional Verification Required"
    else:
        risk = "HIGH"
        action = "Manual Review / Fraud Suspected"

    # Display Output Page
    return render_template(
        "result.html",
        rule_score=score,
        ml_prob=round(fraud_prob * 100, 2),
        final_score=round(final_score, 2),
        risk=risk,
        action=action,
        reasons=reasons
    )

if __name__ == "__main__":
    app.run(debug=True, port=5000)
