# Belitang Swimming Club — Web Aplikasi Invoice & Absensi

Aplikasi web administrasi untuk **Belitang Swimming Club (BSC)** yang menggabungkan:
- **Ringkasan Dashboard:** Total siswa, daftar siswa yang sisa pertemuannya `<= 0` (butuh perpanjang paket), total pembayaran masuk, dan sisa tagihan.
- **Buat Invoice + Preview A4 Live:** Autocomplete nama siswa dari database, preset paket les BSC, kirim tagihan ke WhatsApp wali murid, cetak PDF A4 dengan logo resmi BSC, dan otomatis tambah kuota pertemuan saat status **Lunas**.
- **Riwayat Invoice:** Filter status (*Belum Lunas, DP, Lunas*), tandai Lunas 1-klik, kirim ulang WA, edit, hapus, dan Export CSV.
- **Data Siswa & Absensi Harian:** 177 siswa terimpor dari `Absen BSC (6).xlsx`, tombol **Hadir** 1-klik (otomatis mencatat jam & mengurangi sisa pertemuan), serta tambah/edit data siswa.

---

## 1. Menjalankan di Laptop (Database Lokal)

Pastikan Node.js (v18+) sudah terpasang, lalu jalankan di terminal folder ini:

```bash
npm start
```

Buka browser di: **http://localhost:3000**

Seluruh data tersimpan permanen di file lokal **`data/database.json`** di laptop Anda (bukan sekadar cache browser).
Jika suatu saat ingin mengimpor ulang dari file Excel `Absen BSC (6).xlsx`:

```bash
npm run seed
```

---

## 2. Push ke GitHub & Deploy Online ke Vercel + Supabase

1. **Buat Project Gratis di [Supabase](https://supabase.com):**
   - Buka **SQL Editor** di dashboard Supabase.
   - Salin & jalankan seluruh isi file [`supabase-schema.sql`](./supabase-schema.sql).
   - Ambil **Project URL** (`SUPABASE_URL`) dan **Anon Key** (`SUPABASE_ANON_KEY`) di menu *Project Settings -> API*.

2. **Push Folder Ini ke GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial Belitang Swimming Club web app"
   git branch -M main
   git remote add origin https://github.com/<username>/<nama-repo>.git
   git push -u origin main
   ```

3. **Deploy ke [Vercel](https://vercel.com):**
   - Klik **Add New Project** -> pilih repo GitHub tadi.
   - Di bagian **Environment Variables**, tambahkan:
     - `SUPABASE_URL` = URL project Supabase Anda
     - `SUPABASE_ANON_KEY` = Anon key Supabase Anda
   - Klik **Deploy** — aplikasi langsung online dan otomatis memakai Supabase Cloud!
