"""將同資料夾的 drugs.xls 轉成 drugs.json，支援原始中文及英文欄位。

執行：uv run python data/convert_drugs_to_json.py
相依套件：pandas、xlrd（已列於專案 pyproject.toml）。
"""

import json
from pathlib import Path

import pandas as pd
from xlrd.compdoc import CompDocError


def main() -> None:
    data_dir = Path(__file__).resolve().parent
    columns = ["id", "drug_name", "location"]
    input_file = data_dir / "drugs.xls"
    try:
        drugs = pd.read_excel(
            input_file, engine="xlrd", dtype=str, keep_default_na=False
        )
    except CompDocError as exc:
        raise ValueError(
            f"無法讀取 {input_file}：Excel 檔案結構損壞，請從原始系統重新匯出。"
            f"原始錯誤：{exc}"
        ) from exc
    source_columns = {
        "藥品代碼": "id",
        "商品名稱": "drug_name",
        "住院庫存位置_住院庫": "location",
    }
    drugs = drugs.rename(
        columns={
            source: target
            for source, target in source_columns.items()
            if target not in drugs.columns
        }
    )
    missing = [column for column in columns if column not in drugs.columns]
    if missing:
        raise ValueError(f"缺少必要欄位：{', '.join(missing)}")

    drugs["location"] = drugs["location"].str.replace("小庫", "", regex=False)
    records = drugs[columns].to_dict(orient="records")
    output_file = data_dir / "drugs.json"
    output_file.write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"已產生 {output_file}，共 {len(records)} 筆資料。")


if __name__ == "__main__":
    main()
