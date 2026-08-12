---
paths:
  - "src/rendering.js"
  - "src/layout.js"
  - "src/charts.js"
  - "src/styles.css"
---

# Canvas — rendering, layout, styles

- `rendering.js` (gambar) dan `layout.js` (posisi) jalan di
  `requestAnimationFrame`, **di luar siklus render React**. Jangan menariknya ke
  dalam komponen; jangan memanggil setState dari loop-nya.
- JavaScript polos di sini disengaja, bukan utang teknis. Jangan konversi ke TSX.
- `styles.css` adalah **input renderer**: `rendering.js` membaca custom
  property-nya tiap frame. Mengganti nama atau menghapus custom property berarti
  mengubah perilaku renderer — periksa pembacanya dulu.
- `layout.js` adalah force-directed layout. Gaya yang ada saat ini: tolakan
  antar-node, pegas pada edge, gravitasi ke tengah. Kalau menambah gaya baru
  (mis. pengelompokan per caste), tambahkan sebagai gaya terpisah yang bisa
  dimatikan, jangan mengubah gaya yang ada.
- Layout punya jam sendiri (indeks frame render), terpisah dari hari simulasi
  `state.t`. Jangan mencampur keduanya.

Rujukan: `docs/network-math.md` §fisika layout (baca saat perlu).
Pekerjaan visual yang sedang berjalan dilacak di `docs/visual-overhaul-tasks.md`.
