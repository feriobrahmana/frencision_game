---
paths:
  - "src/engine/**/*.ts"
  - "src/engine-adapter.ts"
  - "src/analytics.js"
  - "tests/**/*"
---

# Engine — aturan simulasi

- Satu-satunya sumber acak adalah `state.rng` (`mulberry32`, `engine/rng.ts`).
  Jangan pernah `Math.random()` — tes `determinism` mengunci ini dengan golden
  digest dan akan gagal.
- Urutan lima tahap di `continueGame()` (growth → shock → pick → purge →
  endgame) **load-bearing**: reproduksibilitas per seed bergantung pada urutan
  konsumsi draw RNG. Jangan menyisipkan atau menukar draw tanpa memperbarui
  golden digest secara sadar.
- Tidak ada React, `document`, atau `window` di `src/engine/`. Permukaan publik
  hanya `engine/index.ts`.
- Impor menyebut ekstensi aslinya: `./graph.ts`, bukan `./graph.js`.
- Mekanik hidup sebagai konstanta di bagian atas `engine.ts` — `CASTE_RULES`,
  `CASTE_SHOCK_RULES`, `CASTE_PICK_RANGE`, `determinePurgePhase` /
  `computePurgePlan`. Ubah di sana, bukan tersebar di badan fungsi.
- Teks yang dilihat pemain ada di `engine/narrative.ts`. Nama caste dan aturan
  shock tetap di `engine.ts` karena itu mekanik, bukan salinan teks.

Setelah mengubah aturan, jalankan `npm run balance` sebelum dan sesudah, lalu
bandingkan — selisih antar baris harus berasal dari perubahan, bukan seed.

Rujukan mendalam (baca hanya saat perlu, semuanya panjang):
`docs/math-reference.md`, `docs/parameter-equations.md`,
`docs/system-of-equations.md`.
