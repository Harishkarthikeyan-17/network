import pandas as pd
import numpy as np
from sklearn.cluster import KMeans
from datetime import datetime

# In-memory storage for testing module
logs = []

def generate_dummy_data(num_logs=100):
    """Generate synthetic IP logs for testing"""
    global logs
    logs.clear()
    
    np.random.seed(42)
    ips = [f"192.168.1.{i}" for i in range(1, 21)]  # 20 IPs
    
    for _ in range(num_logs):
        ip = np.random.choice(ips)
        # Create some bias: IP .10 and .11 are malicious
        is_malicious = ip in ["192.168.1.10", "192.168.1.11"]
        
        status_choices = ["SUCCESS"] * 10 + ["INR"] * (5 if is_malicious else 1) + ["RETURN"] * (3 if is_malicious else 1)
        
        log = {
            "user_id": f"user_{np.random.randint(100, 105 if is_malicious else 200)}",
            "ip": ip,
            "timestamp": datetime.now().isoformat(),
            "event_type": np.random.choice(["login", "order", "delivery_confirm"]),
            "status": np.random.choice(status_choices),
            "location": "US" if not is_malicious else np.random.choice(["US", "RU", "CN"])
        }
        logs.append(log)
    return logs

def add_live_log(log_data: dict):
    """Add a live request log to in-memory storage"""
    global logs
    log_data["timestamp"] = datetime.now().isoformat()
    if "status" not in log_data:
        log_data["status"] = "SUCCESS"
    logs.append(log_data)
    return log_data

def extract_features(target_ip: str):
    """Extract features for a specific IP from all logs"""
    if not logs:
        return None
        
    df = pd.DataFrame(logs)
    
    # Global grouping to build the dataset for clustering
    ip_stats = df.groupby('ip').agg(
        total_events=('user_id', 'count'),
        unique_users=('user_id', 'nunique'),
        inr_events=('status', lambda x: (x == 'INR').sum()),
        return_events=('status', lambda x: (x == 'RETURN').sum()),
        unique_locations=('location', 'nunique')
    ).reset_index()
    
    ip_stats['inr_rate'] = ip_stats['inr_events'] / ip_stats['total_events']
    ip_stats['return_rate'] = ip_stats['return_events'] / ip_stats['total_events']
    
    # Get target IP features
    target_row = ip_stats[ip_stats['ip'] == target_ip]
    
    if target_row.empty:
        return None, ip_stats
        
    features = {
        'shared_ip_users': int(target_row['unique_users'].iloc[0]),
        'inr_rate': float(target_row['inr_rate'].iloc[0]),
        'return_rate': float(target_row['return_rate'].iloc[0]),
        'total_requests': int(target_row['total_events'].iloc[0]),
        'geo_variance': int(target_row['unique_locations'].iloc[0]),
        'is_hosting_ip': 1 if target_ip.endswith('.10') else 0 # Mock hosting IP check
    }
    
    return features, ip_stats

def perform_clustering(ip_stats):
    """Perform K-Means clustering on the population"""
    if len(ip_stats) < 3:
        # Not enough data to cluster effectively into 3 groups
        return None
        
    features = ip_stats[['unique_users', 'inr_rate', 'return_rate', 'total_events']].fillna(0)
    
    # Ensure we don't ask for more clusters than samples
    n_clusters = min(3, len(features))
    
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    clusters = kmeans.fit_predict(features)
    
    ip_stats['cluster'] = clusters
    
    # Re-map clusters logically based on risk (simplistic heuristic: sum of means)
    cluster_centers = kmeans.cluster_centers_
    risk_scores = cluster_centers.sum(axis=1)
    
    mapping = {}
    sorted_idx = np.argsort(risk_scores)
    for new_idx, old_idx in enumerate(sorted_idx):
        mapping[old_idx] = new_idx # 0: Normal, 1: Suspicious, 2: High Risk
        
    ip_stats['risk_cluster'] = ip_stats['cluster'].map(mapping)
    return ip_stats

def compute_risk(features, target_ip, clustered_stats):
    """Compute rule-based risk score and gather final metrics"""
    if not features:
        return {"error": "IP not found in logs"}
        
    score = 0
    
    if features['shared_ip_users'] > 3: score += 20
    if features['inr_rate'] > 0.2: score += 30
    if features['return_rate'] > 0.2: score += 20
    if features['is_hosting_ip']: score += 30
    if features['total_requests'] > 20: score += 15
    if features['geo_variance'] > 1: score += 15
    
    # Normalize score
    risk_score = min(100, score)
    
    if risk_score < 30:
        risk_level = "LOW"
    elif risk_score < 70:
        risk_level = "MEDIUM"
    else:
        risk_level = "HIGH"
        
    # Spoofing logic
    spoofing_score = min(100, (features['is_hosting_ip']*40 + (features['geo_variance']>1)*30 + (features['shared_ip_users']>2)*30))
    
    # Determine Cluster
    cluster_group = 0
    if clustered_stats is not None:
        target_row = clustered_stats[clustered_stats['ip'] == target_ip]
        if not target_row.empty:
            cluster_group = int(target_row['risk_cluster'].iloc[0])
            
    recent_events = [log for log in logs if log['ip'] == target_ip][-5:]
    
    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "cluster_group": cluster_group,
        "spoofing_score": spoofing_score,
        "metrics": features,
        "recent_events": recent_events
    }
