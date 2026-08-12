---
name: spec-impl
description: Mengeksekusi satu task dari tasks.md lalu memperbarui statusnya, sebagai fase terakhir alur spec-driven
disable-model-invocation: true
---

Argumen: `<slug-fitur> <id-task>` — `$0` slug, `$1` id task.

1. Baca `docs/specs/$0/tasks.md` dan ambil task `$1`. Kalau `$1` kosong, ambil
   task ⬜ pertama yang semua dependensinya sudah ✅ **dan** sudah diterima di
   kolom Review.
2. Kalau ada dependensi yang belum selesai atau belum direview, berhenti dan
   sebutkan apa yang menghalangi. Jangan menerobos.
3. Baca `requirements.md` dan `design.md` di folder yang sama sebelum menyentuh
   kode — task adalah ringkasan, bukan sumber kebenaran.
4. Set **Status** task itu ke 🔄, lalu kerjakan.
5. Verifikasi sesuai baris "Selesai bila". Minimal `npm run check`. Kalau task
   menyentuh `src/engine/`, jalankan juga `npm run balance` dan bandingkan
   dengan hasil sebelum perubahan.
6. Isi **Hasil** dengan apa yang benar-benar terjadi — termasuk kalau ada yang
   meleset dari rencana — lalu set **Status** ke ✅, ⚠️ (selesai dengan catatan),
   atau ❌ (gagal, sertakan alasan dan apa yang sudah dicoba).
7. **JANGAN pernah mengisi kolom Review.** Itu hak Nadhif sepenuhnya.
8. Kerjakan **hanya** task ini. Berhenti setelahnya, jangan lanjut ke task
   berikutnya tanpa diminta.
