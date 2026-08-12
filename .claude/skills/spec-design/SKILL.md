---
name: spec-design
description: Menurunkan design.md teknis dari requirements.md yang sudah disetujui, sebagai fase kedua alur spec-driven
disable-model-invocation: true
---

Slug fitur: $0

1. Baca `docs/specs/$0/requirements.md`. Kalau tidak ada, berhenti dan sarankan
   menjalankan /spec-requirements dulu.
2. Baca kode yang relevan sebelum mendesain — jangan mendesain dari asumsi.
   Untuk perubahan aturan simulasi, `docs/math-reference.md` dan
   `docs/system-of-equations.md` adalah rujukan yang sudah ada; pakai notasi
   yang sama supaya dokumen tetap sejalan.
3. Tulis `docs/specs/$0/design.md` (Bahasa Indonesia) dengan struktur:

   # Design — <Nama Fitur>

   ## Ikhtisar
   ## Komponen & tanggung jawabnya
   Tabel: komponen | berkas | tanggung jawab | requirement yang dipenuhi (R1, R4, ...)
   ## Model data / bentuk state
   Perubahan pada `Params` / `State` (`engine/state.ts`) kalau ada.
   ## Alur
   Diagram mermaid (sequence atau flowchart) untuk alur utama.
   ## Dampak determinisme
   Apakah draw RNG bertambah/berpindah urutan; apakah golden digest berubah.
   Tulis "tidak ada" secara eksplisit kalau memang tidak ada.
   ## Penanganan error
   ## Strategi pengujian
   Tes mana yang ditambah/diubah, dan apakah `npm run balance` perlu
   dibandingkan sebelum–sesudah.
   ## Alternatif yang ditolak
   Apa yang dipertimbangkan dan kenapa tidak dipilih.

4. Hormati batas arsitektur repo: engine tetap bebas React; UI hanya menyentuh
   engine lewat `engine-adapter.ts`; `rendering.js`/`layout.js` tetap di luar
   siklus render React.
5. Setiap requirement R<n> harus terpetakan ke setidaknya satu komponen. Kalau
   ada yang tidak terpetakan, sebutkan sebagai celah, jangan diam-diam dilewati.
6. Belum menulis kode. Setelah selesai, **BERHENTI** dan minta persetujuan.
