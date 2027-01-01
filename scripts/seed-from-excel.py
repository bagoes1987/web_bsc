import openpyxl
import json
import os
from datetime import datetime

EXCEL_PATH = os.path.join(os.path.dirname(__file__), "..", "Absen BSC (6).xlsx")
DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "database.json")

def main():
    wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    students = {}
    coaches = set()
    attendance = []

    # 1. Read DESEMBER summary cols G (6), H (7), I (8)
    ws_des = wb["DESEMBER"]
    for idx, row in enumerate(ws_des.iter_rows(min_row=2, values_only=True), start=1):
        name = str(row[6]).strip() if len(row) > 6 and row[6] else ""
        if name and not name.upper().startswith("COACH"):
            try:
                hadir = int(row[7]) if len(row) > 7 and row[7] is not None else 0
            except Exception:
                hadir = 0
            try:
                sisa = int(row[8]) if len(row) > 8 and row[8] is not None else 0
            except Exception:
                sisa = 0
            students[name] = {
                "id": f"stu-{len(students)+1:03d}",
                "nama": name,
                "wali": "",
                "no_wa": "",
                "kelas": "Reguler",
                "hadir_bulan_ini": hadir,
                "sisa_pertemuan": sisa,
                "catatan": ""
            }

    # 2. Read DESEMBER attendance log cols A (0), B (1), C (2), D (3)
    for row in ws_des.iter_rows(min_row=1, max_col=4, values_only=True):
        name = str(row[0]).strip() if row[0] else ""
        if not name:
            continue
        if name.upper().startswith("COACH"):
            coaches.add(name.upper())
            continue
        tgl = row[1]
        jam = row[2]
        ket = str(row[3]).strip() if len(row) > 3 and row[3] is not None else ""
        tgl_str = tgl.strftime("%Y-%m-%d") if hasattr(tgl, "strftime") else str(tgl or "").split(" ")[0]
        jam_str = jam.strftime("%H:%M:%S") if hasattr(jam, "strftime") else str(jam or "")
        if tgl_str:
            attendance.append({
                "id": f"att-{len(attendance)+1:04d}",
                "nama": name,
                "tanggal": tgl_str,
                "jam": jam_str,
                "keterangan": ket
            })

    # 3. Merge PRESTASI sheet
    if "PRESTASI" in wb.sheetnames:
        for row in wb["PRESTASI"].iter_rows(min_row=2, values_only=True):
            name = str(row[1]).strip() if len(row) > 1 and row[1] else ""
            if name:
                if name in students:
                    students[name]["kelas"] = "Prestasi"
                else:
                    students[name] = {
                        "id": f"stu-{len(students)+1:03d}",
                        "nama": name,
                        "wali": "",
                        "no_wa": "",
                        "kelas": "Prestasi",
                        "hadir_bulan_ini": 0,
                        "sisa_pertemuan": 0,
                        "catatan": ""
                    }

    # 4. Merge FUN sheet
    if "FUN" in wb.sheetnames:
        for row in wb["FUN"].iter_rows(min_row=2, values_only=True):
            name = str(row[1]).strip() if len(row) > 1 and row[1] else ""
            if name:
                if name in students:
                    students[name]["kelas"] = "Fun"
                else:
                    students[name] = {
                        "id": f"stu-{len(students)+1:03d}",
                        "nama": name,
                        "wali": "",
                        "no_wa": "",
                        "kelas": "Fun",
                        "hadir_bulan_ini": 0,
                        "sisa_pertemuan": 0,
                        "catatan": ""
                    }

    # 5. Collect all coaches
    for sname in wb.sheetnames:
        if sname in ("PRESTASI", "FUN"):
            continue
        for row in wb[sname].iter_rows(min_row=1, max_col=1, values_only=True):
            val = str(row[0]).strip() if row[0] else ""
            if val.upper().startswith("COACH"):
                coaches.add(val.upper())

    student_list = sorted(students.values(), key=lambda x: x["nama"])
    # Keep latest 60 attendance entries sorted newest first
    attendance_recent = sorted(attendance, key=lambda x: (x["tanggal"], x["jam"]), reverse=True)[:60]

    db = {
        "meta": {
            "club_name": "Belitang Swimming Club",
            "seeded_from": "Absen BSC (6).xlsx",
            "updated_at": datetime.now().isoformat()
        },
        "coaches": sorted(coaches),
        "students": student_list,
        "invoices": [],
        "attendance": attendance_recent
    }

    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with open(DB_PATH, "w", encoding="utf-8") as f:
        json.dump(db, f, ensure_ascii=False, indent=2)

    print(f"Seeded {DB_PATH}: {len(student_list)} students, {len(attendance_recent)} recent attendance rows, {len(coaches)} coaches.")

if __name__ == "__main__":
    main()
