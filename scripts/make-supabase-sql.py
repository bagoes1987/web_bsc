import json
import os

ROOT = os.path.dirname(os.path.dirname(__file__))
SCHEMA_PATH = os.path.join(ROOT, "supabase-schema.sql")
DB_PATH = os.path.join(ROOT, "data", "database.json")
OUT_PATH = os.path.join(ROOT, "supabase-setup-lengkap.sql")

def q(val):
    return "'" + str(val or "").replace("'", "''") + "'"

with open(SCHEMA_PATH, encoding="utf-8") as f:
    schema_sql = f.read().strip()

with open(DB_PATH, encoding="utf-8") as f:
    db = json.load(f)

lines = [schema_sql, "", "-- ============================================================",
         "-- SEED DATA: 177 Siswa + 60 Log Absensi dari Absen BSC (6).xlsx",
         "-- ============================================================", ""]

lines.append("insert into public.students (id, nama, wali, no_wa, kelas, hadir_bulan_ini, sisa_pertemuan, catatan) values")
stu_rows = []
for s in db["students"]:
    stu_rows.append(
        f"  ({q(s['id'])}, {q(s['nama'])}, {q(s.get('wali', ''))}, {q(s.get('no_wa', ''))}, "
        f"{q(s.get('kelas', 'Reguler'))}, {int(s.get('hadir_bulan_ini', 0))}, {int(s.get('sisa_pertemuan', 0))}, {q(s.get('catatan', ''))})"
    )
lines.append(",\n".join(stu_rows))
lines.append("on conflict (id) do nothing;")
lines.append("")

lines.append("insert into public.attendance (id, nama, tanggal, jam, keterangan) values")
att_rows = []
for a in db["attendance"]:
    att_rows.append(
        f"  ({q(a['id'])}, {q(a['nama'])}, {q(a['tanggal'])}, {q(a['jam'])}, {q(a.get('keterangan', ''))})"
    )
lines.append(",\n".join(att_rows))
lines.append("on conflict (id) do nothing;")

with open(OUT_PATH, "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")

print(f"Created {OUT_PATH} ({len(stu_rows)} students, {len(att_rows)} attendance rows)")
