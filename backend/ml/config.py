import os
from pathlib import Path

# Paths
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_RAW_DIR = BASE_DIR / "data" / "raw"
DATA_PROCESSED_DIR = BASE_DIR / "data" / "processed"
ARTIFACTS_DIR = BASE_DIR / "ml" / "artifacts"

DATA_RAW_DIR.mkdir(parents=True, exist_ok=True)
DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

# Dataset source resolution
KAGGLE_CACHE_DIR = Path.home() / ".cache" / "kagglehub" / "datasets" / "tedlozzo" / "apaches-jira-issues" / "versions" / "2"
DEFAULT_RAW_FILE = DATA_RAW_DIR / "issues.csv"

def get_raw_dataset_path() -> Path:
    """Find the real raw issues.csv in local raw dir or kagglehub cache."""
    if DEFAULT_RAW_FILE.exists():
        return DEFAULT_RAW_FILE
    cached_file = KAGGLE_CACHE_DIR / "issues.csv"
    if cached_file.exists():
        return cached_file
    # Fallback to local raw dir if any csv exists
    for p in DATA_RAW_DIR.glob("*.csv"):
        return p
    return cached_file

PROCESSED_CSV_PATH = DATA_PROCESSED_DIR / "jira_processed_issues.csv"
PREPROCESSING_REPORT_PATH = DATA_PROCESSED_DIR / "preprocessing_report.json"
HISTORICAL_ANALYTICS_PATH = DATA_PROCESSED_DIR / "historical_analytics.json"

REGRESSION_MODEL_PATH = ARTIFACTS_DIR / "resolution_time_model.joblib"
CLASSIFIER_MODEL_PATH = ARTIFACTS_DIR / "priority_classifier.joblib"
METRICS_JSON_PATH = ARTIFACTS_DIR / "model_metrics.json"

# Modeling Constants
RANDOM_STATE = 42
TARGET_REGRESSION = "resolution_time_days"
TARGET_CLASSIFICATION = "priority_norm"
TEST_SIZE = 0.20
MAX_SAMPLE_ROWS = 60000  # Substantial, high-fidelity sample for training without memory exhaustion
