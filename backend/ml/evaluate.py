import json
import logging
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score, accuracy_score, f1_score
try:
    from ml.config import (
        PROCESSED_CSV_PATH,
        REGRESSION_MODEL_PATH,
        CLASSIFIER_MODEL_PATH,
        METRICS_JSON_PATH,
        RANDOM_STATE,
        TEST_SIZE,
        TARGET_REGRESSION,
        TARGET_CLASSIFICATION
    )
except ImportError:
    from backend.ml.config import (
        PROCESSED_CSV_PATH,
        REGRESSION_MODEL_PATH,
        CLASSIFIER_MODEL_PATH,
        METRICS_JSON_PATH,
        RANDOM_STATE,
        TEST_SIZE,
        TARGET_REGRESSION,
        TARGET_CLASSIFICATION
    )
from sklearn.model_selection import train_test_split

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ml_evaluate")

def run_evaluation() -> dict:
    if not REGRESSION_MODEL_PATH.exists() or not CLASSIFIER_MODEL_PATH.exists():
        raise FileNotFoundError("Trained models not found. Run train.py first.")

    logger.info("Loading test dataset and saved artifacts...")
    df = pd.read_csv(PROCESSED_CSV_PATH)
    _, test_df = train_test_split(df, test_size=TEST_SIZE, random_state=RANDOM_STATE)

    reg_model = joblib.load(REGRESSION_MODEL_PATH)
    clf_model = joblib.load(CLASSIFIER_MODEL_PATH)

    text_col = "summary"
    cat_cols_reg = ["project_key", "issuetype_norm", "priority_norm", "creation_dayofweek"]
    cat_cols_clf = ["project_key", "issuetype_norm", "creation_dayofweek"]
    num_cols = ["summary_len", "summary_word_count", "creation_hour"]

    # Defensive fillna
    test_df[text_col] = test_df[text_col].fillna("")
    for c in cat_cols_reg:
        test_df[c] = test_df[c].fillna("Unknown").astype(str)
    for c in num_cols:
        test_df[c] = test_df[c].fillna(0).astype(float)

    X_test_reg = test_df[[text_col] + cat_cols_reg + num_cols]
    y_test_reg = test_df[TARGET_REGRESSION].values
    y_pred_reg = np.clip(reg_model.predict(X_test_reg), 0.05, 1825.0)

    mae = float(mean_absolute_error(y_test_reg, y_pred_reg))
    rmse = float(np.sqrt(mean_squared_error(y_test_reg, y_pred_reg)))
    r2 = float(r2_score(y_test_reg, y_pred_reg))

    X_test_clf = test_df[[text_col] + cat_cols_clf + num_cols]
    y_test_clf = test_df[TARGET_CLASSIFICATION].values
    y_pred_clf = clf_model.predict(X_test_clf)

    acc = float(accuracy_score(y_test_clf, y_pred_clf))
    f1_w = float(f1_score(y_test_clf, y_pred_clf, average="weighted"))

    eval_results = {
        "evaluationTimestamp": pd.Timestamp.now().isoformat(),
        "testSamplesCount": len(test_df),
        "regression": {
            "mae_days": round(mae, 2),
            "rmse_days": round(rmse, 2),
            "r2_score": round(r2, 4)
        },
        "classification": {
            "accuracy": round(acc, 4),
            "f1_weighted": round(f1_w, 4)
        }
    }

    logger.info(f"Evaluated on {len(test_df)} test records.")
    logger.info(f"Resolution MAE: {mae:.2f} days, RMSE: {rmse:.2f} days, R2: {r2:.4f}")
    logger.info(f"Priority Accuracy: {acc:.4f}, Weighted F1: {f1_w:.4f}")
    return eval_results

if __name__ == "__main__":
    out = run_evaluation()
    print(json.dumps(out, indent=2))
