import json
import logging
from flask import Blueprint, request, jsonify
from utils.decorators import api_auth_required
predict_issue = None
try:
    try:
        from ml.config import (
            METRICS_JSON_PATH,
            HISTORICAL_ANALYTICS_PATH,
            PREPROCESSING_REPORT_PATH,
            REGRESSION_MODEL_PATH,
            CLASSIFIER_MODEL_PATH
        )
        from ml.predict import predict_issue
    except Exception:
        from backend.ml.config import (
            METRICS_JSON_PATH,
            HISTORICAL_ANALYTICS_PATH,
            PREPROCESSING_REPORT_PATH,
            REGRESSION_MODEL_PATH,
            CLASSIFIER_MODEL_PATH
        )
        from backend.ml.predict import predict_issue
except Exception:
    METRICS_JSON_PATH = None
    HISTORICAL_ANALYTICS_PATH = None
    PREPROCESSING_REPORT_PATH = None
    REGRESSION_MODEL_PATH = None
    CLASSIFIER_MODEL_PATH = None
    predict_issue = None

logger = logging.getLogger("ml_api")
ml_bp = Blueprint("ml_api", __name__, url_prefix="/api/ml")

@ml_bp.route("/status", methods=["GET"])
def get_ml_status():
    """Return model availability and training metadata."""
    is_trained = bool(REGRESSION_MODEL_PATH and REGRESSION_MODEL_PATH.exists() and CLASSIFIER_MODEL_PATH and CLASSIFIER_MODEL_PATH.exists() and METRICS_JSON_PATH and METRICS_JSON_PATH.exists())
    
    metadata = {}
    if is_trained:
        try:
            with open(METRICS_JSON_PATH, "r", encoding="utf-8") as f:
                saved_metrics = json.load(f)
                metadata = {
                    "trainingTimestamp": saved_metrics.get("trainingTimestamp"),
                    "trainSampleSize": saved_metrics.get("trainSampleSize"),
                    "testSampleSize": saved_metrics.get("testSampleSize"),
                    "totalCleanSamples": saved_metrics.get("totalCleanSamples"),
                    "regressionAlgorithm": saved_metrics.get("regressionModel", {}).get("algorithm"),
                    "classificationAlgorithm": saved_metrics.get("classificationModel", {}).get("algorithm")
                }
        except Exception as e:
            logger.error(f"Error reading metrics JSON: {e}")

    return jsonify({
        "status": "TRAINED" if is_trained else "NOT_TRAINED",
        "modelAvailable": is_trained,
        "datasetSource": "Apache JIRA Issues (Ted Lozzo / Kaggle)",
        "metadata": metadata
    }), 200

@ml_bp.route("/metrics", methods=["GET"])
@api_auth_required
def get_ml_metrics():
    """Return held-out test set evaluation metrics and confusion matrix."""
    if not METRICS_JSON_PATH.exists():
        return jsonify({
            "status": "NOT_TRAINED",
            "message": "Models have not been trained yet. Please run the training pipeline."
        }), 404

    try:
        with open(METRICS_JSON_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return jsonify(data), 200
    except Exception as e:
        return jsonify({"error": f"Failed to load metrics: {str(e)}"}), 500

@ml_bp.route("/analytics", methods=["GET"])
@api_auth_required
def get_historical_analytics():
    """Return aggregated historical Apache Jira analytics for dashboard charts."""
    if not HISTORICAL_ANALYTICS_PATH.exists():
        return jsonify({
            "status": "NOT_AVAILABLE",
            "message": "Historical analytics not generated yet. Run preprocess.py."
        }), 404

    try:
        with open(HISTORICAL_ANALYTICS_PATH, "r", encoding="utf-8") as f:
            analytics = json.load(f)
        return jsonify(analytics), 200
    except Exception as e:
        return jsonify({"error": f"Failed to load historical analytics: {str(e)}"}), 500

@ml_bp.route("/predict", methods=["POST"])
@api_auth_required
def post_ml_predict():
    """Run real-time ML inference for issue resolution time and priority alignment."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", "").strip()
    if not title:
        return jsonify({
            "success": False,
            "error": "Issue title / summary is required for prediction."
        }), 400

    project = data.get("project") or data.get("projectKey") or "HADOOP"
    issue_type = data.get("issueType") or data.get("type") or "Bug"
    priority = data.get("priority") or "Major"
    description = data.get("description", "")

    result = predict_issue(
        title=title,
        project_key=project,
        issue_type=issue_type,
        priority=priority,
        description=description
    )

    if not result.get("success"):
        return jsonify(result), 400

    return jsonify(result), 200
