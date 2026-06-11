import os
import pandas as pd
from pathlib import Path

UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

_df: pd.DataFrame | None = None
_source_file: str | None = None


def _detect_header_row(filepath: str) -> int:
    """Scan first 20 rows to find the one containing 'Item Details' in col A."""
    wb_peek = pd.read_excel(filepath, header=None, nrows=20, engine="openpyxl")
    for i, val in enumerate(wb_peek.iloc[:, 0]):
        if isinstance(val, str) and "item details" in val.strip().lower():
            return i
    return 6  # default fallback: row 7 (0-indexed = 6)


def load_excel(filepath: str) -> pd.DataFrame:
    global _df, _source_file
    header_row = _detect_header_row(filepath)
    df = pd.read_excel(
        filepath,
        header=header_row,
        engine="openpyxl",
        dtype=str,
    )
    # Strip column names
    df.columns = [str(c).strip() for c in df.columns]

    # Rename known columns to canonical names
    col_map = {
        "Item Details ": "Item Details",
        "Item Details": "Item Details",
        "Material Centre ": "Material Centre",
        "Material Centre": "Material Centre",
    }
    df.rename(columns=col_map, inplace=True)

    # Drop rows where Item Details is NaN/None/empty (sub-header filler rows)
    if "Item Details" in df.columns:
        df = df[df["Item Details"].notna() & (df["Item Details"].str.strip() != "")]

    # Convert numeric columns
    numeric_cols = ["QTY", "MRP", "Tax", "COST PRICE", "AMOUNT", "Total Qty.", "PRICE WO GST"]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    df.reset_index(drop=True, inplace=True)
    _df = df
    _source_file = filepath
    return df


def get_df() -> pd.DataFrame:
    global _df
    if _df is None:
        # Auto-load the first xlsx found in uploads, else the bundled sample
        xlsx_files = list(UPLOAD_DIR.glob("*.xlsx"))
        if xlsx_files:
            load_excel(str(xlsx_files[-1]))
        else:
            # Try the default data directory
            default = Path(__file__).parent.parent.parent / "BIG FILE 12 GANTE.xlsx"
            if default.exists():
                load_excel(str(default))
            else:
                _df = pd.DataFrame()
    return _df  # type: ignore


def reload_latest() -> pd.DataFrame:
    xlsx_files = sorted(UPLOAD_DIR.glob("*.xlsx"), key=os.path.getmtime)
    if xlsx_files:
        return load_excel(str(xlsx_files[-1]))
    return get_df()
