import os
import json
import logging
from datetime import datetime
import pandas as pd
import numpy as np
from pathlib import Path
try:
    from ml.config import (
        get_raw_dataset_path,
        PROCESSED_CSV_PATH,
        PREPROCESSING_REPORT_PATH,
        HISTORICAL_ANALYTICS_PATH,
        MAX_SAMPLE_ROWS
    )
except ImportError:
    from backend.ml.config import (
        get_raw_dataset_path,
        PROCESSED_CSV_PATH,
        PREPROCESSING_REPORT_PATH,
        HISTORICAL_ANALYTICS_PATH,
        MAX_SAMPLE_ROWS
    )

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ml_preprocess")

# Standard mappings
VALID_PRIORITIES = {"Blocker", "Critical", "Major", "Minor", "Trivial"}
VALID_TYPES = {"Bug", "Improvement", "New Feature", "Task", "Sub-task"}

def clean_text(s: str) -> str:
    if not isinstance(s, str):
        return ""
    # Simple whitespace and character cleanup
    s = s.strip().replace("\r", " ").replace("\n", " ")
    return " ".join(s.split())

def run_preprocessing(max_rows: int = MAX_SAMPLE_ROWS) -> dict:
    raw_path = get_raw_dataset_path()
    if not raw_path.exists():
        raise FileNotFoundError(f"Raw dataset file not found at: {raw_path}")

    logger.info(f"Opening raw dataset: {raw_path} (size: {os.path.getsize(raw_path)/(1024*1024):.2f} MB)")

    # Columns to load from Jira issues.csv
    cols = [
        "key", "summary", "description", "priority.name", "status.name",
        "issuetype.name", "project.key", "project.name", "created",
        "resolutiondate", "resolution.name"
    ]

    total_scanned = 0
    total_missing_summary = 0
    total_missing_dates = 0
    total_negative_durations = 0

    # Analytics accumulators across all scanned rows
    status_counts = {}
    priority_counts = {}
    type_counts = {}
    project_counts = {}
    monthly_counts = {}
    resolution_bin_counts = {
        "< 1 day": 0,
        "1 - 3 days": 0,
        "3 - 7 days": 0,
        "1 - 4 weeks": 0,
        "1 - 3 months": 0,
        "> 3 months": 0
    }

    clean_records = []
    seen_keys = set()
    durations_collected = []

    chunksize = 20000
    for chunk in pd.read_csv(raw_path, usecols=cols, chunksize=chunksize, low_memory=False):
        total_scanned += len(chunk)

        # Accumulate high-level distributions for global analytics
        for s in chunk["status.name"].dropna():
            status_counts[s] = status_counts.get(s, 0) + 1
        for p in chunk["priority.name"].dropna():
            priority_counts[p] = priority_counts.get(p, 0) + 1
        for t in chunk["issuetype.name"].dropna():
            type_counts[t] = type_counts.get(t, 0) + 1
        for prj in chunk["project.key"].dropna():
            project_counts[prj] = project_counts.get(prj, 0) + 1

        # Dates & filtering
        chunk["created_dt"] = pd.to_datetime(chunk["created"], errors="coerce")
        chunk["resolved_dt"] = pd.to_datetime(chunk["resolutiondate"], errors="coerce")

        for dt in chunk["created_dt"].dropna():
            month_key = dt.strftime("%Y-%m")
            monthly_counts[month_key] = monthly_counts.get(month_key, 0) + 1

        # Filter valid rows for ML processing
        valid_chunk = chunk[chunk["summary"].notna() & (chunk["summary"].str.strip() != "")]
        total_missing_summary += (len(chunk) - len(valid_chunk))

        # Resolution duration
        valid_with_res = valid_chunk[valid_chunk["created_dt"].notna() & valid_chunk["resolved_dt"].notna()].copy()
        total_missing_dates += (len(valid_chunk) - len(valid_with_res))

        diff_seconds = (valid_with_res["resolved_dt"] - valid_with_res["created_dt"]).dt.total_seconds()
        valid_durations = diff_seconds >= 300  # at least 5 minutes
        total_negative_durations += (~valid_durations).sum()

        valid_with_res = valid_with_res[valid_durations].copy()
        valid_with_res["duration_hours"] = diff_seconds[valid_durations] / 3600.0
        valid_with_res["resolution_time_days"] = valid_with_res["duration_hours"] / 24.0

        # Cap extreme anomalies > 5 years for realistic modeling
        valid_with_res = valid_with_res[valid_with_res["resolution_time_days"] <= 1825.0]

        # Accumulate resolution duration bins for analytics
        for days in valid_with_res["resolution_time_days"]:
            durations_collected.append(days)
            if days < 1:
                resolution_bin_counts["< 1 day"] += 1
            elif days <= 3:
                resolution_bin_counts["1 - 3 days"] += 1
            elif days <= 7:
                resolution_bin_counts["3 - 7 days"] += 1
            elif days <= 28:
                resolution_bin_counts["1 - 4 weeks"] += 1
            elif days <= 90:
                resolution_bin_counts["1 - 3 months"] += 1
            else:
                resolution_bin_counts["> 3 months"] += 1

        # Collect deduplicated clean records up to max_rows
        for _, row in valid_with_res.iterrows():
            k = row["key"]
            if k in seen_keys:
                continue
            seen_keys.add(k)

            # Normalization
            prio = row["priority.name"] if row["priority.name"] in VALID_PRIORITIES else "Major"
            itype = row["issuetype.name"] if row["issuetype.name"] in VALID_TYPES else "Other"
            summ = clean_text(row["summary"])

            clean_records.append({
                "issue_key": k,
                "project_key": str(row["project.key"]).strip(),
                "project_name": str(row["project.name"]).strip(),
                "priority_norm": prio,
                "issuetype_norm": itype,
                "status_name": str(row["status.name"]).strip(),
                "summary": summ,
                "summary_len": len(summ),
                "summary_word_count": len(summ.split()),
                "created_dt": row["created_dt"].isoformat(),
                "creation_year": row["created_dt"].year,
                "creation_month": row["created_dt"].month,
                "creation_dayofweek": row["created_dt"].day_name(),
                "creation_hour": row["created_dt"].hour,
                "resolutiondate": row["resolved_dt"].isoformat(),
                "resolution_time_hours": round(row["duration_hours"], 2),
                "resolution_time_days": round(row["resolution_time_days"], 2)
            })

            if len(clean_records) >= max_rows:
                break

        if len(clean_records) >= max_rows and total_scanned >= 200000:
            break

    # Save processed dataframe
    df_clean = pd.DataFrame(clean_records)
    df_clean.to_csv(PROCESSED_CSV_PATH, index=False)
    logger.info(f"Saved {len(df_clean)} cleaned records to {PROCESSED_CSV_PATH}")

    # Top 10 projects
    top_projects = sorted(project_counts.items(), key=lambda x: x[1], reverse=True)[:10]

    # Calculate duration quantiles
    dur_series = pd.Series(durations_collected)
    duration_stats = {
        "count": int(len(dur_series)),
        "mean_days": round(float(dur_series.mean()), 2) if len(dur_series) else 0,
        "median_days": round(float(dur_series.median()), 2) if len(dur_series) else 0,
        "p25_days": round(float(dur_series.quantile(0.25)), 2) if len(dur_series) else 0,
        "p75_days": round(float(dur_series.quantile(0.75)), 2) if len(dur_series) else 0,
        "p90_days": round(float(dur_series.quantile(0.90)), 2) if len(dur_series) else 0,
        "min_days": round(float(dur_series.min()), 2) if len(dur_series) else 0,
        "max_days": round(float(dur_series.max()), 2) if len(dur_series) else 0,
    }

    # Historical analytics dictionary for UI
    # Sort monthly counts chronologically, pick recent 24-36 months for clear line chart
    sorted_months = sorted([m for m in monthly_counts.keys() if m >= "2010-01" and m <= "2020-12"])
    monthly_series = [{"month": m, "issues": monthly_counts[m]} for m in sorted_months[-24:]]

    historical_analytics = {
        "statusDistribution": [{"name": k, "value": v} for k, v in sorted(status_counts.items(), key=lambda x: x[1], reverse=True)[:6]],
        "priorityDistribution": [{"name": k, "count": priority_counts.get(k, 0)} for k in ["Blocker", "Critical", "Major", "Minor", "Trivial"]],
        "typeDistribution": [{"name": k, "count": v} for k, v in sorted(type_counts.items(), key=lambda x: x[1], reverse=True)[:6]],
        "topProjects": [{"name": k, "count": v} for k, v in top_projects],
        "issuesOverTime": monthly_series,
        "resolutionTimeBins": [{"range": k, "count": v} for k, v in resolution_bin_counts.items()],
        "durationStats": duration_stats,
        "datasetOverview": {
            "datasetName": "Apache JIRA Issues (Ted Lozzo / Kaggle)",
            "totalScannedRecords": total_scanned,
            "processedSampleRecords": len(df_clean),
            "missingSummaryRemoved": total_missing_summary,
            "missingOrInvalidDatesRemoved": total_missing_dates,
            "negativeDurationsRemoved": total_negative_durations,
            "columnsDetected": cols,
            "processedDate": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
    }

    def json_serializer(o):
        if isinstance(o, (np.integer, np.int64, np.int32)):
            return int(o)
        if isinstance(o, (np.floating, np.float64, np.float32)):
            return float(o)
        if isinstance(o, (np.ndarray,)):
            return o.tolist()
        return str(o)

    with open(HISTORICAL_ANALYTICS_PATH, "w", encoding="utf-8") as f:
        json.dump(historical_analytics, f, indent=2, default=json_serializer)

    report = {
        "raw_file": str(raw_path),
        "total_scanned_rows": int(total_scanned),
        "retained_clean_rows": int(len(df_clean)),
        "removed_missing_summary": int(total_missing_summary),
        "removed_invalid_dates": int(total_missing_dates),
        "target_column": "resolution_time_days",
        "features": list(df_clean.columns),
        "timestamp": datetime.now().isoformat(),
        "duration_summary_days": duration_stats
    }

    with open(PREPROCESSING_REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, default=json_serializer)

    logger.info("Preprocessing complete.")
    return report

if __name__ == "__main__":
    rep = run_preprocessing()
    print("Preprocess report:", json.dumps(rep, indent=2))
