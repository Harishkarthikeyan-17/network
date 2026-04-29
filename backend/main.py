from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import ml_engine

app = FastAPI()

# Allow CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for testing
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class LogEntry(BaseModel):
    user_id: str
    ip: str = None
    event_type: str
    status: str
    location: str

@app.post("/api/logs/generate")
def generate_logs():
    logs = ml_engine.generate_dummy_data(num_logs=200)
    return {"message": f"Generated {len(logs)} synthetic logs", "sample_ips": list(set([log['ip'] for log in logs]))}

@app.post("/api/logs/live")
def live_request(entry: LogEntry, request: Request):
    # Auto-extract IP if not provided
    if not entry.ip:
        # Fallback to client host
        entry.ip = request.client.host
    
    log_dict = entry.dict()
    log = ml_engine.add_live_log(log_dict)
    return {"message": "Log added", "log": log}

@app.get("/api/analyze/{ip}")
def analyze_ip(ip: str):
    features, ip_stats = ml_engine.extract_features(ip)
    
    if not features:
        return {"error": "IP not found in logs. Try generating dummy data or sending live requests first."}
        
    clustered_stats = ml_engine.perform_clustering(ip_stats)
    result = ml_engine.compute_risk(features, ip, clustered_stats)
    
    return result

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
