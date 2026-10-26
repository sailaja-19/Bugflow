import os
import sys
import shutil

print("[1] Checking Kaggle download capability...")
try:
    import kagglehub
    path = kagglehub.dataset_download("tedlozzo/apaches-jira-issues")
    print(f"[SUCCESS] Dataset downloaded via kagglehub to: {path}")
    files = os.listdir(path)
    print(f"Files found: {files}")
    
    # Destination directory
    dest_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend", "data", "raw")
    os.makedirs(dest_dir, exist_ok=True)
    
    for f in files:
        src = os.path.join(path, f)
        dst = os.path.join(dest_dir, f)
        print(f"Copying {f} ({os.path.getsize(src)} bytes) -> {dst}")
        shutil.copy2(src, dst)
    print("[SUCCESS] All raw dataset files copied to backend/data/raw")
except Exception as e:
    print(f"[AUTH_REQUIRED_OR_FAILED] Kagglehub download returned: {e}")
