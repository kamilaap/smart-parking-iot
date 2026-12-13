# 🚗 Smart Parking — IoT Based Parking Slot Detection (4 Slot)

> **Kelompok 4 IoT • Kelas D3 Teknik Informatika 2C**

Sistem pendeteksi ketersediaan slot parkir berbasis Internet of Things (IoT) menggunakan **ESP32 DevKit V1** dan **4 sensor ultrasonik HC-SR04** untuk memantau 4 slot parkir (`P1`, `P2`, `P3`, `P4`) secara *real-time*.

Dilengkapi indikator lokal berupa **LED Merah/Hijau** di tiap slot dan **LCD 16x2 I2C**, serta **Web Dashboard** untuk monitoring jarak jauh, riwayat perubahan status, dan analisis jam ramai (*peak hours*).

---

## 👥 Tim Pengembang

**Kelompok 4 IoT — D3 Teknik Informatika 2C**

| No | Nama Lengkap | NIM |
| :---: | :--- | :---: |
| 1 | Amanda Aulia Pramudita | `2503048` |
| 2 | Alexander Raynanda Wibowo | `2503039` |
| 3 | Dewi Septi Anjani | `2503086` |
| 4 | Kamila Putri Herlambang | `2503063` |
| 5 | Muhammad Azka Syamil Jundulloh | `2503087` |
| 6 | Neza Shendio Nugraha | `2503117` |

---

## ✨ Fitur Utama

- **Deteksi Ketersediaan Otomatis (4 Slot: P1–P4):** Menggunakan pembacaan jarak ultrasonik bergantian untuk mencegah interferensi gelombang antar-sensor, dengan *threshold* awal **15 cm** (dapat dikalibrasi).
- **Indikator Lokal Real-Time:**
  - **LED Hijau** menyala jika slot **Kosong** (`jarak > 15 cm`).
  - **LED Merah** menyala jika slot **Terisi** (`jarak <= 15 cm`).
  - **LCD 16x2 I2C** menampilkan jumlah slot kosong & terisi serta status `P1`–`P4` secara bergantian.
- **Mode Offline-Safe:** Pembacaan sensor, LED, dan LCD tetap berjalan normal meskipun koneksi Wi-Fi terputus.
- **Web Dashboard Responsif:**
  - Ringkasan total slot, jumlah kosong/terisi, dan persentase ketersediaan.
  - Visualisasi denah slot parkir (`P1`–`P4`) dengan indikator warna dinamis.
  - Kartu monitoring detail tiap slot beserta jarak (cm) dan waktu pembaruan terakhir.
  - Riwayat perubahan status kendaraan masuk/keluar (`parking_logs`).
  - **Analisis Jam Ramai (*Peak Hours*):** Grafik kepadatan kendaraan masuk berdasarkan jam (`00:00`–`23:00` WIB).

---

## 🛠️ Arsitektur Sistem

```text
HC-SR04 (P1–P4) ──► ESP32 DevKit V1 ──┬──► LED Merah/Hijau & LCD 16x2 I2C (Lokal)
                                      └──► Wi-Fi (HTTPS POST) ──► Vercel Serverless API ──► PostgreSQL ──► Web Dashboard