---
name: spec-requirements
description: Membuat requirements.md berformat EARS untuk sebuah fitur baru, sebagai fase pertama alur spec-driven
disable-model-invocation: true
---

Fitur yang diminta: $ARGUMENTS

Buat spesifikasi kebutuhan untuk fitur di atas. Dokumen ditulis dalam **Bahasa
Indonesia**; nama simbol kode tetap apa adanya.

1. Tentukan slug kebab-case untuk fitur ini. Tulis hasilnya ke
   `docs/specs/<slug>/requirements.md`. Kalau berkas itu sudah ada, baca dulu
   dan perbarui, jangan menimpanya begitu saja.
2. Sebelum menulis, ajukan maksimal 3 pertanyaan klarifikasi — hanya untuk
   ambiguitas yang membuat hasilnya berbeda secara material. Kalau tidak ada,
   langsung tulis.
3. Struktur berkas:

   # Requirements — <Nama Fitur>

   ## Konteks
   Satu paragraf: masalah apa yang diselesaikan, untuk siapa.

   ## User stories
   - Sebagai <peran>, saya ingin <kemampuan>, supaya <manfaat>.

   ## Acceptance criteria (EARS)
   Tiap kriteria memakai salah satu pola berikut:
   - WHEN <kejadian> THE SYSTEM SHALL <perilaku>
   - IF <kondisi galat> THEN THE SYSTEM SHALL <perilaku>
   - WHILE <keadaan berlangsung> THE SYSTEM SHALL <perilaku>
   - WHERE <fitur/opsi aktif> THE SYSTEM SHALL <perilaku>
   Beri nomor R1, R2, R3 ... supaya bisa dirujuk dari design dan tasks.

   ## Di luar cakupan
   Daftar eksplisit hal yang TIDAK dikerjakan.

4. Kriteria harus terukur. "Tampilan lebih rapi" bukan kriteria; "WHEN pemain
   membuka Census THE SYSTEM SHALL mengurutkan baris menurut skor menurun"
   adalah kriteria.
5. Kalau fitur ini menyentuh `src/engine/`, cantumkan satu kriteria eksplisit
   tentang determinisme — apakah urutan draw RNG berubah, dan apakah golden
   digest tes `determinism` perlu diperbarui.
6. Jangan menulis kode apa pun pada fase ini.
7. Setelah berkas ditulis, **BERHENTI**. Tampilkan ringkasan dan minta
   persetujuan Nadhif. Jangan menjalankan /spec-design sendiri.
