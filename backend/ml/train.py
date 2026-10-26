import os
import json
import logging
from datetime import datetime
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.compose import TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge, LogisticRegression
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
    classification_report,
    confusion_matrix,
    accuracy_score,
    f1_score
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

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

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ml_train")

def run_training() -> dict:
    if not PROCESSED_CSV_PATH.exists():
        raise FileNotFoundError(f"Processed dataset not found at {PROCESSED_CSV_PATH}. Run preprocess.py first.")

    logger.info(f"Loading processed dataset from {PROCESSED_CSV_PATH}...")
    df = pd.read_csv(PROCESSED_CSV_PATH)
    logger.info(f"Loaded {len(df)} records.")

    # 1. Feature definition (strictly information available at issue creation time)
    text_col = "summary"
    cat_cols_reg = ["project_key", "issuetype_norm", "priority_norm", "creation_dayofweek"]
    cat_cols_clf = ["project_key", "issuetype_norm", "creation_dayofweek"]
    num_cols = ["summary_len", "summary_word_count", "creation_hour"]

    # Fill NA defensively
    df[text_col] = df[text_col].fillna("")
    for c in cat_cols_reg:
        df[c] = df[c].fillna("Unknown").astype(str)
    for c in num_cols:
        df[c] = df[c].fillna(0).astype(float)

    # --------------------------------------------------------------------------
    # 2. Train/Test Split
    # --------------------------------------------------------------------------
    train_df, test_df = train_test_split(df, test_size=TEST_SIZE, random_state=RANDOM_STATE)
    logger.info(f"Split dataset: {len(train_df)} train samples, {len(test_df)} test samples.")

    # --------------------------------------------------------------------------
    # 3. Model 1: Issue Resolution Time Estimator (Regression)
    # --------------------------------------------------------------------------
    logger.info("Building Resolution Time Pipeline (Ridge with log1p target transformation)...")
    
    preprocessor_reg = ColumnTransformer(
        transformers=[
            ("text", TfidfVectorizer(max_features=600, stop_words="english", ngram_range=(1, 2)), text_col),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols_reg),
            ("num", StandardScaler(), num_cols)
        ]
    )

    reg_pipe = Pipeline(steps=[
        ("preprocessor", preprocessor_reg),
        ("regressor", Ridge(alpha=1.5, random_state=RANDOM_STATE))
    ])

    # Log1p target transformation handles extreme right skew and guarantees non-negative predictions
    reg_model = TransformedTargetRegressor(
        regressor=reg_pipe,
        func=np.log1p,
        inverse_func=np.expm1
    )

    X_train_reg = train_df[[text_col] + cat_cols_reg + num_cols]
    y_train_reg = train_df[TARGET_REGRESSION].values
    X_test_reg = test_df[[text_col] + cat_cols_reg + num_cols]
    y_test_reg = test_df[TARGET_REGRESSION].values

    reg_model.fit(X_train_reg, y_train_reg)

    # Baseline: Dummy Regressor (predicts median)
    dummy_reg = DummyRegressor(strategy="median")
    dummy_reg.fit(X_train_reg, y_train_reg)

    # Evaluation
    y_pred_reg = reg_model.predict(X_test_reg)
    y_pred_dummy = dummy_reg.predict(X_test_reg)

    # Bound predictions
    y_pred_reg = np.clip(y_pred_reg, 0.05, 1825.0)

    mae_model = float(mean_absolute_error(y_test_reg, y_pred_reg))
    rmse_model = float(np.sqrt(mean_squared_error(y_test_reg, y_pred_reg)))
    r2_model = float(r2_score(y_test_reg, y_pred_reg))

    mae_dummy = float(mean_absolute_error(y_test_reg, y_pred_dummy))
    rmse_dummy = float(np.sqrt(mean_squared_error(y_test_reg, y_pred_dummy)))
    r2_dummy = float(r2_score(y_test_reg, y_pred_dummy))

    logger.info(f"Resolution Time Model  - MAE: {mae_model:.2f} days, RMSE: {rmse_model:.2f} days, R2: {r2_model:.4f}")
    logger.info(f"Baseline Median Model  - MAE: {mae_dummy:.2f} days, RMSE: {rmse_dummy:.2f} days, R2: {r2_dummy:.4f}")

    # Residuals / Error distribution
    errors = np.abs(y_test_reg - y_pred_reg)
    error_bins = {
        "within_1_day": int((errors <= 1.0).sum()),
        "within_3_days": int(((errors > 1.0) & (errors <= 3.0)).sum()),
        "within_7_days": int(((errors > 3.0) & (errors <= 7.0)).sum()),
        "within_14_days": int(((errors > 7.0) & (errors <= 14.0)).sum()),
        "within_30_days": int(((errors > 14.0) & (errors <= 30.0)).sum()),
        "over_30_days": int((errors > 30.0).sum())
    }

    # Sample actual vs predicted for chart visualization (first 40 test samples)
    actual_vs_predicted = []
    for actual, pred in zip(y_test_reg[:40], y_pred_reg[:40]):
        actual_vs_predicted.append({
            "actualDays": round(float(actual), 2),
            "predictedDays": round(float(pred), 2),
            "errorDays": round(float(abs(actual - pred)), 2)
        })

    # Save regression model
    joblib.dump(reg_model, REGRESSION_MODEL_PATH)
    logger.info(f"Saved regression model to {REGRESSION_MODEL_PATH}")

    # --------------------------------------------------------------------------
    # 4. Model 2: Priority Classifier
    # --------------------------------------------------------------------------
    logger.info("Building Priority Classification Pipeline...")
    
    preprocessor_clf = ColumnTransformer(
        transformers=[
            ("text", TfidfVectorizer(max_features=500, stop_words="english", ngram_range=(1, 2)), text_col),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols_clf),
            ("num", StandardScaler(), num_cols)
        ]
    )

    clf_pipe = Pipeline(steps=[
        ("preprocessor", preprocessor_clf),
        ("classifier", LogisticRegression(max_iter=400, C=1.0, random_state=RANDOM_STATE, class_weight="balanced"))
    ])

    X_train_clf = train_df[[text_col] + cat_cols_clf + num_cols]
    y_train_clf = train_df[TARGET_CLASSIFICATION].values
    X_test_clf = test_df[[text_col] + cat_cols_clf + num_cols]
    y_test_clf = test_df[TARGET_CLASSIFICATION].values

    clf_pipe.fit(X_train_clf, y_train_clf)
    y_pred_clf = clf_pipe.predict(X_test_clf)

    clf_labels = ["Blocker", "Critical", "Major", "Minor", "Trivial"]
    clf_accuracy = float(accuracy_score(y_test_clf, y_pred_clf))
    clf_f1_macro = float(f1_score(y_test_clf, y_pred_clf, average="macro"))
    clf_f1_weighted = float(f1_score(y_test_clf, y_pred_clf, average="weighted"))
    clf_report = classification_report(y_test_clf, y_pred_clf, labels=clf_labels, output_dict=True, zero_division=0)
    clf_cm = confusion_matrix(y_test_clf, y_pred_clf, labels=clf_labels).tolist()

    logger.info(f"Priority Classifier - Accuracy: {clf_accuracy:.4f}, Macro F1: {clf_f1_macro:.4f}")

    joblib.dump(clf_pipe, CLASSIFIER_MODEL_PATH)
    logger.info(f"Saved priority classifier to {CLASSIFIER_MODEL_PATH}")

    # --------------------------------------------------------------------------
    # 5. Save Complete Model Metrics Metadata
    # --------------------------------------------------------------------------
    metrics_summary = {
        "status": "TRAINED",
        "trainingTimestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "datasetSource": "Apache JIRA Issues (Ted Lozzo / Kaggle)",
        "trainSampleSize": len(train_df),
        "testSampleSize": len(test_df),
        "totalCleanSamples": len(df),
        "randomSeed": RANDOM_STATE,
        "regressionModel": {
            "algorithm": "Ridge Regressor with TransformedTargetRegressor(log1p)",
            "target": "resolution_time_days (Continuous Days)",
            "unit": "Days",
            "features": {
                "text": text_col,
                "categorical": cat_cols_reg,
                "numerical": num_cols
            },
            "metrics": {
                "mae": round(mae_model, 2),
                "rmse": round(rmse_model, 2),
                "r2": round(r2_model, 4),
                "baseline_mae": round(mae_dummy, 2),
                "baseline_rmse": round(rmse_dummy, 2),
                "baseline_r2": round(r2_dummy, 4),
                "maeImprovementDays": round(mae_dummy - mae_model, 2)
            },
            "errorDistribution": error_bins,
            "actualVsPredictedSample": actual_vs_predicted
        },
        "classificationModel": {
            "algorithm": "Balanced Logistic Regression with TF-IDF and One-Hot Encoding",
            "target": "priority_norm",
            "classes": clf_labels,
            "metrics": {
                "accuracy": round(clf_accuracy, 4),
                "f1_macro": round(clf_f1_macro, 4),
                "f1_weighted": round(clf_f1_weighted, 4)
            },
            "classificationReport": clf_report,
            "confusionMatrix": {
                "labels": clf_labels,
                "matrix": clf_cm
            }
        }
    }

    def json_serializer(o):
        if isinstance(o, (np.integer, np.int64, np.int32)):
            return int(o)
        if isinstance(o, (np.floating, np.float64, np.float32)):
            return float(o)
        if isinstance(o, np.ndarray):
            return o.tolist()
        return str(o)

    with open(METRICS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics_summary, f, indent=2, default=json_serializer)

    logger.info(f"Model training and evaluation successfully finished! Metrics written to {METRICS_JSON_PATH}")
    return metrics_summary

if __name__ == "__main__":
    res = run_training()
    print("Training Complete. Metrics Summary:")
    print(json.dumps(res, indent=2))
