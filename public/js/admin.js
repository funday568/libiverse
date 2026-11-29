// ===== admin.js =====
// Panel admin: dashboard, buku, kategori, peminjaman, pengguna.
// Label status peminjaman (merah "Terlambat X hari" jika lewat batas).
function statusTag(l) {
  const late = lateDays(l);
  return late
    ? `<span class="tag bad">Terlambat ${late} hari</span>`
    : `<span class="tag ${STATUS_CLS[l.status] ?? ""}">${l.status}</span>`;
}

// Menu samping: [kunci, ikon, label, fungsi badge (opsional)].
const MENU = [
  ["dashboard", "🏠", "Dashboard"],
  ["books", "📘", "Buku"],
  ["categories", "🏷", "Kategori"],
  ["loans", "🔄", "Peminjaman"],
  ["users", "👥", "Pengguna"],
  ["reviews", "⭐", "Ulasan", () => reviewTodo()],
  ["inbox", "💬", "Pesan Masuk", () => waiting()],
  ["reports", "📑", "Laporan"],
];
const VIEWS = { dashboard: aDash, books: aBooks, categories: aCats, loans: aLoans, users: aUsers, reviews: aReviews, inbox: aInbox, reports: aReport };

// Ciutkan / lebarkan sidebar (tanpa argumen = bolak-balik).
function toggleSidebar(force) {
  const c = $("#adminContainer"), btn = $(".side-toggle-btn");
  if (!c) return;
  const off = c.classList.toggle("sidebar-collapsed", force);
  btn.title = off ? "Perlebar menu" : "Kecilkan menu";
  btn.setAttribute("aria-expanded", !off);
}

// Klik menu: Buku langsung meminimalkan sidebar, lalu pindah halaman.
function menuGo(k) {
  if (k === "books") toggleSidebar(true);
  go("admin/" + k);
}

// Kerangka admin dibuat SEKALI. Pindah menu / refresh otomatis hanya memperbarui
// menu aktif, badge, dan isi halaman, jadi sidebar tidak berkedip dan animasinya mulus.
function adminPage(r) {
  const sub = r.split("/")[1] || "dashboard";
  if (!$("#adminContainer")) {
    app.innerHTML = `<div class="admin" id="adminContainer"><aside class="side">
      <div class="side-header"><div class="logo logo-text" style="color:#fff;margin:0">📚 Libiverse</div>
        <button class="side-toggle-btn" type="button" onclick="toggleSidebar()" aria-label="Kecilkan atau perlebar menu">☰</button></div>
      ${MENU.map(([k, i, t]) => `<a data-k="${k}" title="${t}" onclick="menuGo('${k}')"><span class="ic">${i}</span><span class="menu-text">${t}</span><span class="pill" hidden></span></a>`).join("")}
      <a title="Lihat Situs" onclick="go('home')"><span class="ic">🌐</span><span class="menu-text">Lihat Situs</span></a>
      <div class="who">👤 ${esc(me.name)}<br><small>Administrator</small></div>
      <button class="btn red logout-btn" title="Keluar" onclick="logout()"><span class="ic">⏻</span><span class="menu-text">Keluar</span></button></aside>
      <main class="main" id="main"></main></div>`;
    window._side = null;
  }
  // Sidebar menciut otomatis hanya saat berpindah KE menu Buku (dan melebar saat keluar darinya).
  if (window._side !== sub) toggleSidebar(sub === "books");
  window._side = sub;
  MENU.forEach(([k, , , n]) => {
    const a = $(`.side a[data-k="${k}"]`), count = n ? n() : 0, pill = a.querySelector(".pill");
    a.classList.toggle("on", k === sub);
    pill.textContent = count; pill.hidden = !count;
  });
  (VIEWS[sub] || aDash)();
}

// Dashboard: kartu statistik dan grafik batang peminjaman per bulan tahun ini.
function aDash() {
  const L = db.loans;
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>📊 Dashboard</h2><p>Selamat datang kembali, ${esc(me.name)}</p></div></div>
  <div class="cards" style="margin:0 0 20px">
   ${[
     ["📘", db.books.length, "Total Buku"],
     ["👥", db.users.length, "Total Pengguna"],
     [
       "🔄",
       L.filter((l) => l.status === "Dipinjam").length,
       "Peminjaman Aktif",
     ],
     ["⚠️", L.filter(lateDays).length, "Terlambat"],
     [
       "⏳",
       L.filter((l) => l.status === "Antre").length,
       "Anggota Mengantre",
     ],
     ["💬", waiting(), "Pesan Belum Dibalas"],
     [
       "📦",
       L.filter((l) => l.status === "Siap Diambil").length,
       "Menunggu Diambil",
     ],
     [
       "⌛",
       L.filter((l) => l.status === "Booking Kedaluwarsa").length,
       "Booking Kedaluwarsa",
     ],
     ["🏷", db.categories.length, "Kategori"],
     ["💰", rp(L.reduce((s, l) => s + fine(l), 0)), "Total Denda"],
     ["✅", L.length, "Total Peminjaman"],
     [
       "⭐",
       (db.reviews || []).length
         ? (
             db.reviews.reduce((s, r) => s + r.rating, 0) / db.reviews.length
           ).toFixed(1) + " / 5"
         : "-",
       `Rata-rata Rating (${(db.reviews || []).length} ulasan)`,
     ],
   ]
     .map(
       ([i, v, t]) =>
         `<div class="card stat">${i}<b>${v}</b><span>${t}</span></div>`,
     )
     .join("")}</div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <h3>📈 Peminjaman Buku Bulanan (${new Date().getFullYear()})</h3>
      <span style="font-size:12px;color:var(--mu)">Total: ${L.filter((l) => new Date(l.date).getFullYear() === new Date().getFullYear()).length} transaksi</span>
    </div>
    <div style="position:relative;height:260px;width:100%">
      <canvas id="ch"></canvas>
    </div>
  </div>`;

  const y = new Date().getFullYear();
  const m = Array(12).fill(0);
  L.forEach((l) => {
    const d = new Date(l.date);
    if (d.getFullYear() === y) m[d.getMonth()]++;
  });
  const mon = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];

  if (window._loanChart) window._loanChart.destroy();
  window._loanChart = null;

  // Chart.js dimuat dari CDN. Kalau gagal (internet mati, diblokir, dll.),
  // jangan sampai seluruh panel admin ikut error — cukup tampilkan pesan di area grafik.
  if (typeof Chart === "undefined") {
    const box = document.getElementById("ch").parentElement;
    box.style.height = "auto";
    box.innerHTML = `<div class="alert err" style="margin:0">⚠️ Grafik tidak dapat ditampilkan karena library Chart.js gagal dimuat (periksa koneksi internet). Fitur lain tetap bisa digunakan.</div>`;
    return;
  }

  const ctx = document.getElementById("ch").getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, "rgba(91, 91, 214, 0.95)");
  grad.addColorStop(1, "rgba(124, 77, 204, 0.35)");

  window._loanChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: mon,
      datasets: [
        {
          label: "Peminjaman",
          data: m,
          backgroundColor: grad,
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 38,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1f2340",
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          callbacks: {
            label: (item) => ` ${item.parsed.y} buku dipinjam`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#6b7090", font: { family: "Segoe UI", size: 12 } },
        },
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
            precision: 0,
            color: "#6b7090",
            font: { family: "Segoe UI", size: 12 },
          },
          grid: {
            color: "#e3e5f0",
            borderDash: [4, 4],
          },
        },
      },
    },
  });
}

// Manajemen buku: tabel buku + pencarian judul/penulis/ISBN.
// Saat mengetik hanya isi tabel yang diganti (kotak cari tidak ikut digambar ulang).
function aBooks() {
  const rows = () => {
    const q = (window._bq || "").toLowerCase();
    return db.books
      .filter((b) => (b.title + b.author + b.isbn).toLowerCase().includes(q))
      .map((b) => `<tr><td><div class="book" style="width:40px"><div class="cv" style="height:54px;font-size:8px;${b.img ? `background-image:url('${b.img}')` : `background:${colors[b.id % colors.length]}`}"></div></div></td>
   <td><b>${esc(b.title)}</b><br><small>${esc(b.isbn)}</small></td><td>${esc(b.author)}</td><td><span class="tag">${esc(b.cat)}</span></td><td>${b.year}</td><td><span class="tag ok">${b.stock} tersedia</span></td><td>${ratingBadge(b.id)}</td>
   <td><button class="btn sm" onclick="bookForm(${b.id})">✏️</button> <button class="btn sm red" onclick="delBook(${b.id})">🗑</button></td></tr>`)
      .join("") || `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--mu)">Tidak ada buku yang cocok.</td></tr>`;
  };
  $("#main").innerHTML = `${flashHTML()}<div class="banner grad"><div><h2>📘 Manajemen Buku</h2><p>Kelola koleksi buku Anda</p></div><button class="btn out" onclick="bookForm()">+ Tambah Buku Baru</button></div>
  <div class="row"><input id="bq" placeholder="Cari berdasarkan judul, penulis, atau ISBN" value="${esc(window._bq || "")}"></div>
  <table><thead><tr><th>Sampul</th><th>Judul</th><th>Penulis</th><th>Kategori</th><th>Tahun</th><th>Stok</th><th>Rating</th><th>Aksi</th></tr></thead><tbody id="brows">${rows()}</tbody></table>`;
  $("#bq").oninput = (e) => {
    window._bq = e.target.value;
    $("#brows").innerHTML = rows();
  };
}

// Form tambah/edit buku (pop-up). Jika id kosong → buku baru dengan nilai default.
function bookForm(id) {
  const b = db.books.find((x) => x.id === id) || {
    title: "",
    author: "",
    publisher: "",
    year: new Date().getFullYear(),
    isbn: "978" + Math.floor(Math.random() * 1e10),
    cat: db.categories[0],
    stock: 1,
    img: "",
    abstract: "",
    synopsis: "",
  };
  $("#modal").innerHTML =
    `<div class="modal"><div class="card"><h3>${id ? "✏️ Edit Buku" : "+ Tambah Buku Baru"}</h3><br><form id="bf">
   <label>Judul *</label><input name="title" value="${esc(b.title)}" required>
   <label>Penulis *</label><input name="author" value="${esc(b.author)}" required>
   <label>Penerbit</label><input name="publisher" value="${esc(b.publisher)}">
   <div class="grid2"><div><label>Tahun *</label><input name="year" type="number" value="${b.year}" required></div>
   <div><label>Kategori *</label><select name="cat">${db.categories.map((c) => `<option ${c === b.cat ? "selected" : ""}>${c}</option>`).join("")}</select></div></div>
   <div class="grid2"><div><label>ISBN *</label><input name="isbn" value="${esc(b.isbn)}" required></div><div><label>Stok *</label><input name="stock" type="number" min="0" value="${b.stock}" required></div></div>
   <label>Abstrak</label><textarea name="abstract" rows="3" placeholder="Ringkasan singkat isi buku">${esc(b.abstract)}</textarea>
   <label>Sinopsis</label><textarea name="synopsis" rows="5" placeholder="Gambaran alur / isi buku">${esc(b.synopsis)}</textarea>
   <label>Gambar Sampul (Max 2MB)</label><input type="file" id="img" accept="image/*">
   <button class="btn">Simpan</button> <button type="button" class="btn out" onclick="closeModal()">Batal</button></form></div></div>`;
  // Simpan buku: ubah angka, baca gambar sampul (maks 2MB) jadi base64, lalu kirim ke server.
  $("#bf").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    f.year = +f.year;
    f.stock = +f.stock;
    const file = $("#img").files[0];
    if (file) {
      if (file.size > 2e6) return alert("Maksimal 2MB");
      f.img = await new Promise((r) => {
        const fr = new FileReader();
        fr.onload = () => r(fr.result);
        fr.readAsDataURL(file);
      });
    }
    // Buku lama: kirim selisih stok saja, supaya booking anggota yang terjadi bersamaan tidak tertimpa.
    if (id) {
      f.stockDelta = f.stock - b.stock;
      Object.assign(b, f);
    } else db.books.push({ id: Date.now(), img: "", ...f });
    await save();
    closeModal();
    flash = id ? "Book updated successfully." : "Book created successfully.";
    aBooks();
  };
}

// Hapus buku, ditolak jika buku masih dipinjam/diajukan/menunggu diambil.
async function delBook(id) {
  if (
    db.loans.some(
      (l) =>
        l.bookId === id &&
        ["Dipinjam", "Menunggu", "Siap Diambil", "Antre"].includes(l.status),
    )
  ) {
    flash = "!Buku masih dipinjam / dibooking / diantre, tidak bisa dihapus";
    return aBooks();
  }
  if (confirm("Hapus buku ini?")) {
    db.books = db.books.filter((b) => b.id !== id);
    await save();
    flash = "Buku dihapus";
    aBooks();
  }
}

// Manajemen kategori: tambah kategori baru dan lihat jumlah buku tiap kategori.
function aCats() {
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>🏷 Kategori</h2><p>Kelola kategori buku</p></div></div>
  <form class="row" id="cf"><input name="c" placeholder="Nama kategori baru" required><button class="btn">+ Tambah</button></form>
  <table><tr><th>Kategori</th><th>Jumlah Buku</th><th>Aksi</th></tr>${db.categories.map((c, i) => `<tr><td>${esc(c)}</td><td>${db.books.filter((b) => b.cat === c).length}</td><td><button class="btn sm red" onclick="delCat(${i})">🗑</button></td></tr>`).join("")}</table>`;
  // Tambah kategori jika belum ada (tidak boleh duplikat).
  $("#cf").onsubmit = async (e) => {
    e.preventDefault();
    const c = new FormData(e.target).get("c").trim();
    if (c && !db.categories.includes(c)) {
      db.categories.push(c);
      await save();
    }
    aCats();
  };
}

// Hapus kategori, ditolak jika masih dipakai buku.
async function delCat(i) {
  const c = db.categories[i];
  if (db.books.some((b) => b.cat === c)) {
    flash = "!Kategori masih dipakai buku";
    return aCats();
  }
  db.categories.splice(i, 1);
  await save();
  aCats();
}

// Filter tampilan peminjaman: periode (berdasarkan tanggal pinjam/booking), status, dan kata kunci.
let loanPeriod = "bulan",
  loanStatus = "",
  loanQ = "";
const PERIODE = [
  ["hari", "Hari ini"],
  ["bulan", "Bulan ini"],
  ["tahun", "Tahun ini"],
  ["semua", "Semua"],
];
// Posisi antrean sebuah pinjaman berstatus "Antre" (urut dari yang paling dulu antre).
const antrePos = (l) =>
  db.loans
    .filter((x) => x.status === "Antre" && x.bookId === l.bookId)
    .sort((a, b) => (a.queuedAt || a.id) - (b.queuedAt || b.id))
    .indexOf(l) + 1;

// Cek apakah tanggal (YYYY-MM-DD) masuk periode yang dipilih.
function dalamPeriode(tgl, periode = loanPeriod) {
  const t = today();
  const d = String(tgl || "");
  if (periode === "hari") return d === t;
  if (periode === "bulan") return d.slice(0, 7) === t.slice(0, 7);
  if (periode === "tahun") return d.slice(0, 4) === t.slice(0, 4);
  return true;
}

// Tabel peminjaman: filter periode & status di atas, ringkasan angka, lalu tabel dengan tombol aksi sesuai status
// (Sudah Diambil/Batalkan, Kembalikan). Menampilkan durasi hari agar pustakawan tahu berapa hari buku dipinjam.
function aLoans() {
  const nama = (l) => (db.users.find((x) => x.id === l.userId) || {}).name || "";
  const judul = (l) => (db.books.find((x) => x.id === l.bookId) || {}).title || "";
  const q = loanQ.trim().toLowerCase();
  const dalam = db.loans.filter((l) => dalamPeriode(l.date));
  const list = dalam
    .filter((l) => !loanStatus || l.status === loanStatus)
    .filter(
      (l) =>
        !q ||
        nama(l).toLowerCase().includes(q) ||
        judul(l).toLowerCase().includes(q),
    )
    .slice()
    .reverse();
  const hit = (st) => dalam.filter((l) => l.status === st).length;
  const label = (PERIODE.find((x) => x[0] === loanPeriod) || [])[1];
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>🔄 Peminjaman</h2><p>Konfirmasi buku diambil, batalkan booking, dan proses pengembalian (denda ${rp(DENDA_PER_HARI)}/hari, batas pengambilan ${db.pickupDays} hari setelah booking)</p></div></div>
  <div class="chips" style="margin:0 0 14px">${PERIODE.map(([k, t]) => `<button class="chip ${k === loanPeriod ? "on" : ""}" onclick="loanPeriod='${k}';aLoans()">${t}</button>`).join("")}</div>
  <div class="cards" style="margin:0 0 18px">
    <div class="card stat"><b>${dalam.length}</b><span>Total ${label}</span></div>
    <div class="card stat"><b>${hit("Siap Diambil")}</b><span>Menunggu Diambil</span></div>
    <div class="card stat"><b>${hit("Dipinjam")}</b><span>Sedang Dipinjam</span></div>
    <div class="card stat"><b>${hit("Dikembalikan")}</b><span>Dikembalikan</span></div>
    <div class="card stat"><b>${rp(dalam.reduce((s, l) => s + fine(l), 0))}</b><span>Denda</span></div>
  </div>
  <div class="row"><input id="lq" placeholder="Cari nama peminjam atau judul buku" value="${esc(loanQ)}"><select id="lst"><option value="">Semua Status</option>${["Siap Diambil", "Dipinjam", "Dikembalikan", "Antre", "Antrean Dibatalkan", "Booking Kedaluwarsa", "Menunggu", "Ditolak"].map((x) => `<option ${x === loanStatus ? "selected" : ""}>${x}</option>`).join("")}</select></div>
  <table><tr><th>Peminjam</th><th>Buku</th><th>Durasi</th><th>Pinjam</th><th>Kembali / Batas Ambil</th><th>Status</th><th>Denda</th><th>Aksi</th></tr>
  ${
    list
      .map((l) => {
        const u = db.users.find((x) => x.id === l.userId) || {},
          b = db.books.find((x) => x.id === l.bookId) || {};
        // Tombol aksi disesuaikan dengan status terkini peminjaman.
        const act =
          l.status === "Menunggu"
            ? `<button class="btn sm green" onclick="loanAct(${l.id},'ok')">Setujui</button> <button class="btn sm red" onclick="loanAct(${l.id},'no')">Tolak</button>`
            : l.status === "Dipinjam"
              ? `<button class="btn sm" onclick="loanAct(${l.id},'ret')">Kembalikan</button>`
              : l.status === "Siap Diambil"
                ? `<button class="btn sm green" onclick="loanAct(${l.id},'take')">Sudah Diambil</button> <button class="btn sm red" onclick="loanAct(${l.id},'cancel')">Batalkan</button>`
                : l.status === "Antre"
                  ? `<small>Antrean ke-${antrePos(l)}</small> <button class="btn sm red" onclick="if(confirm('Keluarkan anggota ini dari antrean?'))loanAct(${l.id},'leave')">Keluarkan</button>`
                  : "-";
        return `<tr><td>${esc(u.name)}</td><td>${esc(b.title)}</td><td><b>${l.days || 7}</b> hari</td><td>${l.date}</td><td>${l.status === "Siap Diambil" ? "Ambil sebelum " + l.pickupBy : ["Menunggu", "Ditolak", "Booking Kedaluwarsa", "Antre", "Antrean Dibatalkan"].includes(l.status) ? "-" : l.due}</td><td>${statusTag(l)}</td><td>${fine(l) ? rp(fine(l)) : "-"}</td><td>${act}</td></tr>`;
      })
      .join("") ||
    `<tr><td colspan="8">Tidak ada peminjaman untuk ${label.toLowerCase()}${loanStatus || q ? " dengan filter ini" : ""}.</td></tr>`
  }</table>`;
  $("#lst").onchange = (e) => {
    loanStatus = e.target.value;
    aLoans();
  };
  // Pencarian: render ulang tabel lalu kembalikan fokus ke kolom cari.
  $("#lq").oninput = (e) => {
    loanQ = e.target.value;
    const pos = e.target.selectionStart;
    aLoans();
    const el = $("#lq");
    el.focus();
    el.setSelectionRange(pos, pos);
  };
}

// Proses aksi admin pada peminjaman. Stok dan status diubah di server (/api/loan-action)
// supaya tidak bentrok dengan booking/antrean anggota yang terjadi bersamaan.
const LOAN_MSG = {
  ok: "Booking disetujui",
  no: "Peminjaman ditolak",
  take: "Buku diambil, masa pinjam dimulai",
  cancel: "Booking dibatalkan (kedaluwarsa)",
  ret: "Buku dikembalikan",
  leave: "Anggota dikeluarkan dari antrean",
};
async function loanAct(id, a) {
  try {
    db = await api("/api/loan-action", { id, a });
    me = currentUser();
    const l = db.loans.find((x) => x.id === id);
    flash =
      LOAN_MSG[a] +
      (a === "ret" && l && l.fine ? ", denda " + rp(l.fine) : "") +
      (a === "ok" && l ? ", batas pengambilan " + l.pickupBy : "");
  } catch (e) {
    flash = "!" + e.message;
    await loadState().catch(() => {});
  }
  aLoans();
}

// Manajemen pengguna: tabel user + pencarian nama/email/NIM.
function aUsers() {
  const q = (window._uq || "").toLowerCase();
  const list = db.users.filter((u) =>
    (u.name + u.email + u.nim).toLowerCase().includes(q),
  );
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>👥 Manajemen Pengguna</h2><p>Kelola pengguna terdaftar</p></div></div>
  <div class="row"><input id="uq" placeholder="Cari berdasarkan nama, email, atau NIM..." value="${esc(window._uq || "")}"></div>
  <table><tr><th>Pengguna</th><th>Email</th><th>NIM</th><th>Telepon</th><th>Status</th><th>Peminjaman</th><th>Denda</th><th>Aksi</th></tr>
  ${list
    .map((u) => {
      const ls = db.loans.filter((l) => l.userId === u.id);
      return `<tr><td><b>${esc(u.name)}</b><br><small>${u.role === "admin" ? "Administrator" : "Bergabung " + u.created}</small></td><td>${esc(u.email)}</td><td>${esc(u.nim) || "-"}</td><td>${esc(u.phone) || "-"}</td>
    <td><span class="tag ${u.active ? "ok" : "bad"}">${u.active ? "Aktif" : "Nonaktif"}</span></td><td>${ls.filter((l) => l.status === "Dipinjam").length}</td><td>${rp(ls.reduce((s, l) => s + fine(l), 0))}</td>
    <td>${u.role === "admin" ? "-" : `<button class="btn sm" onclick="toggleUser(${u.id})">${u.active ? "Nonaktifkan" : "Aktifkan"}</button> <button class="btn sm red" onclick="delUser(${u.id})">🗑</button>`}</td></tr>`;
    })
    .join("")}</table>`;
  // Pencarian langsung saat mengetik.
  $("#uq").oninput = (e) => {
    window._uq = e.target.value;
    aUsers();
    $("#uq").focus();
    $("#uq").setSelectionRange(999, 999);
  };
}

// Aktifkan / nonaktifkan akun anggota.
async function toggleUser(id) {
  const u = db.users.find((x) => x.id === id);
  u.active = !u.active;
  await save();
  aUsers();
}

// Hapus pengguna (stok buku yang dipegang dikembalikan oleh server).
async function delUser(id) {
  if (confirm("Hapus pengguna?")) {
    // Server yang mengembalikan stok buku yang dipegang dan menghapus pinjamannya.
    db.users = db.users.filter((u) => u.id !== id);
    await save();
    aUsers();
  }
}

// Jumlah ulasan bertulisan yang belum dibalas / diubah setelah dibalas (untuk badge menu).
const reviewTodo = () =>
  (db.reviews || []).filter((r) => r.text && (!r.reply || r.reply.outdated))
    .length;
// Moderasi ulasan: lihat semua ulasan, filter rating & status balasan, balas / sunting / hapus balasan, hapus ulasan.
const REPLY_TEMPLATES = [
  [
    "🙏 Terima kasih",
    "Terima kasih banyak atas ulasannya! Senang sekali buku ini bermanfaat untukmu. Ditunggu ulasan buku berikutnya ya.",
  ],
  [
    "🛠 Kami tindak lanjuti",
    "Terima kasih atas masukannya. Catatan ini sudah kami teruskan ke tim pengelola koleksi dan akan segera kami tindak lanjuti.",
  ],
  [
    "📖 Rekomendasi",
    "Terima kasih sudah berbagi! Kalau kamu suka buku ini, coba juga lihat koleksi lain di kategori yang sama di katalog Libiverse.",
  ],
  [
    "✅ Sudah diperbaiki",
    "Terima kasih sudah memberi tahu. Informasi buku sudah kami periksa dan perbaiki. Selamat membaca kembali!",
  ],
];
function aReviews() {
  const f = +(window._rf || 0),
    st = window._rs || "";
  const all = (db.reviews || [])
    .slice()
    .sort(
      (a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id,
    );
  const needs = (r) => !r.reply || r.reply.outdated;
  const list = all.filter(
    (r) =>
      (!f || r.rating === f) && (!st || (st === "todo" ? needs(r) : !needs(r))),
  );
  const todo = all.filter(needs).length,
    done = all.length - todo;
  const pct = all.length ? Math.round((done / all.length) * 100) : 0;
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad starry"><div><h2>⭐ Ulasan & Rating</h2><p>Dengarkan pembaca, tanggapi dengan hangat, dan jaga ruang diskusi tetap sehat</p></div>
   <div class="ring" style="--v:${pct}" title="${pct}% ulasan sudah ditanggapi"><b>${pct}%</b><small>ditanggapi</small></div></div>
  <div class="rv-chips">
   ${[
     ["", `Semua (${all.length})`],
     ["todo", `✉️ Perlu Dibalas (${todo})`],
     ["done", `✅ Sudah Dibalas (${done})`],
   ]
     .map(
       ([v, t]) =>
         `<button class="chip ${st === v ? "on" : ""}" onclick="window._rs='${v}';aReviews()">${t}</button>`,
     )
     .join("")}
   <select id="rf" style="max-width:200px;margin-left:auto"><option value="0">Semua Rating</option>${[5, 4, 3, 2, 1].map((v) => `<option value="${v}" ${v === f ? "selected" : ""}>${"★".repeat(v)} (${all.filter((r) => r.rating === v).length})</option>`).join("")}</select></div>
  <div class="rv-admin-list">${
    list
      .map((r, i) => {
        const b = db.books.find((x) => x.id === r.bookId) || {},
          u = db.users.find((x) => x.id === r.userId) || {};
        return `<article class="rv-acard ${needs(r) ? "todo" : ""}" style="--i:${i}">
     <div class="rv-top"><div class="rv-book">${b.img ? `<img src="${esc(b.img)}" alt="">` : `<span>📘</span>`}<div><b>${esc(b.title || "(buku dihapus)")}</b><small>${esc(b.author || "")}</small></div></div>
      <span class="rv-state ${needs(r) ? (r.reply ? "warn" : "") : "ok"}">${!r.reply ? "Belum dibalas" : r.reply.outdated ? "Ulasan diubah" : "Sudah dibalas"}</span></div>
     <div class="rv-head"><span class="rv-ava">${esc((u.name || r.name || "?")[0])}</span><div><b>${esc(u.name || r.name)}</b><br>${starsHTML(r.rating)} <small>${esc(r.date)}</small></div></div>
     ${r.text ? `<p class="rv-text">${esc(r.text)}</p>` : `<p class="rv-text muted"><i>(hanya memberi rating, tanpa teks)</i></p>`}
     ${replyHTML(r)}
     <div class="rv-foot">
      <button class="btn sm" onclick="openReply(${r.id})">${r.reply ? "✏️ Sunting Balasan" : "💬 Balas Ulasan"}</button>
      ${r.reply ? `<button class="btn sm out" onclick="delReply(${r.id})">↩ Hapus Balasan</button>` : ""}
      <button class="btn sm red" style="margin-left:auto" title="Hapus ulasan" onclick="delReview(${r.id}, ${r.bookId})">🗑 Hapus Ulasan</button>
     </div></article>`;
      })
      .join("") ||
    `<div class="empty-state"><span>🌙</span><p>${st === "todo" ? "Semua ulasan sudah ditanggapi. Kerja bagus!" : "Belum ada ulasan di sini."}</p></div>`
  }</div>`;
  $("#rf").onchange = (e) => {
    window._rf = e.target.value;
    aReviews();
  };
}

// Modal balasan: textarea + penghitung karakter + template cepat + pratinjau langsung.
function openReply(id) {
  const r = (db.reviews || []).find((x) => x.id === id);
  if (!r) return;
  const b = db.books.find((x) => x.id === r.bookId) || {};
  $("#modal").innerHTML =
    `<div class="modal" onclick="if(event.target===this)closeModal()"><div class="card reply-card">
   <h3>${r.reply ? "✏️ Sunting Tanggapan" : "💬 Balas Ulasan"}</h3><p class="txt">untuk <b>${esc(r.name)}</b> · ${esc(b.title || "")}</p>
   <blockquote class="rv-quote">${starsHTML(r.rating)}<br>${r.text ? esc(r.text) : "<i>(tanpa teks)</i>"}</blockquote>
   <div class="tpl">${REPLY_TEMPLATES.map((t, i) => `<button type="button" class="chip" onclick="useTpl(${i})">${t[0]}</button>`).join("")}</div>
   <textarea id="replyText" rows="5" maxlength="1000" placeholder="Tulis tanggapan yang ramah dan membantu…" oninput="replyCount()">${esc(r.reply ? r.reply.text : "")}</textarea>
   <div class="reply-meta"><span id="replyErr" class="rv-err"></span><small id="replyCnt">0 / 1000</small></div>
   <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn out" onclick="closeModal()">Batal</button><button class="btn" id="replySave" onclick="submitReply(${id})">💾 Simpan Balasan</button></div>
  </div></div>`;
  replyCount();
  setTimeout(() => $("#replyText") && $("#replyText").focus(), 50);
}
function useTpl(i) {
  const t = $("#replyText");
  t.value = REPLY_TEMPLATES[i][1];
  replyCount();
  t.focus();
}
function replyCount() {
  const t = $("#replyText"),
    n = t.value.length;
  $("#replyCnt").textContent = `${n} / 1000`;
  $("#replyCnt").className = n > 900 ? "warn" : "";
}
async function submitReply(id) {
  const text = $("#replyText").value.trim();
  if (!text) {
    $("#replyErr").textContent = "Balasan tidak boleh kosong";
    return;
  }
  if (text.length > 1000) {
    $("#replyErr").textContent = "Balasan maksimal 1000 karakter";
    return;
  }
  $("#replySave").disabled = true;
  $("#replySave").textContent = "Menyimpan…";
  try {
    db = await apiReply(id, text);
    me = currentUser();
    closeModal();
    flash = "✅ Tanggapan pustakawan tersimpan & tampil di halaman anggota.";
    render();
  } catch (e) {
    $("#replyErr").textContent = e.message;
    $("#replySave").disabled = false;
    $("#replySave").textContent = "💾 Simpan Balasan";
  }
}
async function delReply(id) {
  if (!confirm("Hapus balasan untuk ulasan ini?")) return;
  try {
    db = await apiReplyDelete(id);
    me = currentUser();
    flash = "Balasan dihapus";
  } catch (e) {
    flash = "!" + e.message;
  }
  render();
}
// Setelah ulasan dihapus: tampilkan pesan lalu muat ulang halaman ulasan.
function onReviewChange(bookId, msg) {
  flash = msg;
  render();
}

// ===== Pesan Masuk (Tanya Pustakawan) =====
// Jumlah percakapan yang menunggu balasan admin.
const waiting = () =>
  (db.threads || []).filter((t) => t.status === "Menunggu Balasan").length;

// Kotak masuk: daftar percakapan (kiri) + isi percakapan dan form balasan (kanan).
function aInbox() {
  const st = window._is ?? "Menunggu Balasan",
    tp = window._it || "",
    q = (window._iq || "").toLowerCase();
  const all = sortThreads(db.threads || []);
  const uname = (t) =>
    (db.users.find((u) => u.id === t.userId) || {}).name || "Anggota";
  const list = all.filter(
    (t) =>
      (!st || t.status === st) &&
      (!tp || t.topic === tp) &&
      (
        t.subject +
        uname(t) +
        msgsOf(t.id)
          .map((m) => m.text)
          .join(" ")
      )
        .toLowerCase()
        .includes(q),
  );
  const cur = all.find((t) => t.id === window._ith);
  const cnt = (s) => all.filter((t) => !s || t.status === s).length;
  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>💬 Pesan Masuk</h2><p>Balas pertanyaan, usulan buku, dan kendala denda dari anggota</p></div></div>
  <div class="chips">${["Menunggu Balasan", "Dibalas", "Selesai", ""].map((s) => `<a class="chip ${s === st ? "on" : ""}" onclick="window._is='${s}';aInbox()">${s || "Semua"} (${cnt(s)})</a>`).join("")}</div>
  <div class="row"><input id="iq" placeholder="Cari judul, nama anggota, atau isi pesan..." value="${esc(window._iq || "")}">
   <select id="it" style="max-width:240px"><option value="">Semua Topik</option>${Object.entries(
     TOPIK,
   )
     .map(
       ([k, v]) =>
         `<option value="${k}" ${k === tp ? "selected" : ""}>${v}</option>`,
     )
     .join("")}</select></div>
  <div class="inbox"><div class="card th-list">${list.map((t) => threadRowAdmin(t, uname(t))).join("") || `<p class="txt" style="padding:20px;text-align:center">Tidak ada pesan.</p>`}</div>
   <div class="card thread">${cur ? adminThread(cur) : `<div class="empty-th"><p style="font-size:40px">📭</p><p class="txt">Pilih percakapan di sebelah kiri untuk membaca dan membalas.</p></div>`}</div></div>`;
  $("#iq").oninput = (e) => {
    window._iq = e.target.value;
    aInbox();
    $("#iq").focus();
    $("#iq").setSelectionRange(999, 999);
  };
  $("#it").onchange = (e) => {
    window._it = e.target.value;
    aInbox();
  };
  scrollChat();
}

function threadRowAdmin(t, name) {
  const ms = msgsOf(t.id),
    last = ms[ms.length - 1];
  return `<a class="th-row ${t.unreadAdmin ? "unread" : ""} ${window._ith === t.id ? "on" : ""}" onclick="openInbox(${t.id})">
   <div class="th-main"><div><span class="tag">${TOPIK[t.topic] || t.topic}</span> <span class="tag ${THREAD_CLS[t.status] ?? ""}">${t.status}</span></div>
   <b>${esc(t.subject)}</b><small>👤 ${esc(name)} · ${last ? esc(last.text.slice(0, 70)) + (last.text.length > 70 ? "…" : "") : ""}</small></div>
   <small class="th-time">${fmtTime(t.updated)}</small></a>`;
}

// Isi percakapan untuk admin + info anggota (berguna untuk kendala denda).
function adminThread(t) {
  const u = db.users.find((x) => x.id === t.userId) || {},
    ls = db.loans.filter((l) => l.userId === t.userId);
  return `<div class="th-top"><div><span class="tag">${TOPIK[t.topic] || t.topic}</span> <span class="tag ${THREAD_CLS[t.status] ?? ""}">${t.status}</span><h3>${esc(t.subject)}</h3>
    <small class="txt">👤 <b>${esc(u.name)}</b> · ${esc(u.email)} · NIM ${esc(u.nim) || "-"} · Pinjaman aktif ${ls.filter((l) => l.status === "Dipinjam").length} · Denda ${rp(ls.reduce((s, l) => s + fine(l), 0))}</small></div>
    ${t.status === "Selesai" ? `<button class="btn sm out" onclick="setThread(${t.id},'Buka')">↺ Buka Kembali</button>` : `<button class="btn sm green" onclick="setThread(${t.id},'Selesai')">✔ Tandai Selesai</button>`}</div>
   ${chatHTML(t, "admin")}
   <div class="reply"><textarea id="rt" rows="3" maxlength="2000" placeholder="Tulis balasan untuk ${esc(u.name)}..." oninput="draftInput('a${t.id}', this)">${esc(drafts["a" + t.id] || "")}</textarea>
    <button class="btn" onclick="adminReply(${t.id})">📨 Balas</button></div>`;
}

// Buka percakapan: tampilkan, lalu tandai sudah dibaca admin.
async function openInbox(id) {
  window._ith = id;
  aInbox();
  const t = db.threads.find((x) => x.id === id);
  if (t && t.unreadAdmin) {
    try {
      db = await api("/api/msg/update", { threadId: id, read: true });
      me = currentUser();
    } catch {}
  }
}

async function adminReply(id) {
  const text = $("#rt").value.trim();
  if (!text) return $("#rt").focus();
  try {
    db = await api("/api/msg/reply", { threadId: id, text });
    me = currentUser();
    delete drafts["a" + id];
    flash = "Balasan terkirim ke anggota";
  } catch (err) {
    flash = "!" + err.message;
  }
  render();
}

async function setThread(id, status) {
  try {
    db = await api("/api/msg/update", { threadId: id, status });
    me = currentUser();
    flash =
      status === "Selesai"
        ? "Percakapan ditandai selesai"
        : "Percakapan dibuka kembali";
  } catch (err) {
    flash = "!" + err.message;
  }
  render();
}

// Cek pesan baru tiap 20 detik: perbarui angka di menu, dan kotak masuk jika admin tidak sedang mengetik.
setInterval(async () => {
  if (!me || document.hidden || $("#modal").innerHTML) return;
  try {
    await loadState();
    me = currentUser();
  } catch {
    return;
  }
  const typing = ["TEXTAREA", "INPUT"].includes(document.activeElement.tagName);
  if (!typing && ["#inbox", "#dashboard", ""].includes(location.hash)) render();
  else
    document.querySelectorAll(".side a").forEach((a) => {
      if (a.textContent.startsWith("💬"))
        a.innerHTML =
          "💬 Pesan Masuk" +
          (waiting() ? ` <span class="pill">${waiting()}</span>` : "");
    });
}, 20000);

// Wajib login sebagai admin, lalu tampilkan menu sesuai hash (#dashboard, #books, dst).
function render() {
  if (!requireLogin("admin")) return;
  adminPage("admin/" + (location.hash.slice(1) || "dashboard"));
}

// Render ulang saat hash URL berubah.
window.addEventListener("hashchange", render);
boot();

// ===== Laporan =====
// Ringkasan kinerja perpustakaan per periode, tren 12 bulan, buku & anggota teratas,
// buku yang paling banyak diantre (bahan pertimbangan menambah stok), dan ekspor CSV.
let repPeriod = "bulan";
// Status yang dihitung sebagai transaksi peminjaman (antrean & pengajuan yang ditolak tidak dihitung).
const TRX = ["Siap Diambil", "Dipinjam", "Dikembalikan", "Booking Kedaluwarsa"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

// Kelompokkan & hitung: kembalikan [[kunci, jumlah, daftar], ...] urut dari terbanyak.
function hitungPer(list, key) {
  const m = new Map();
  list.forEach((l) => {
    const k = key(l);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(l);
  });
  return [...m].map(([k, ls]) => [k, ls.length, ls]).sort((a, b) => b[1] - a[1]);
}
const persen = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "-");

function aReport() {
  const semua = db.loans.filter((l) => dalamPeriode(l.date, repPeriod));
  const trx = semua.filter((l) => TRX.includes(l.status));
  const kembali = trx.filter((l) => l.status === "Dikembalikan");
  const tepat = kembali.filter((l) => !l.fine).length;
  const selesai = trx.filter((l) => l.status !== "Siap Diambil");
  const hangus = trx.filter((l) => l.status === "Booking Kedaluwarsa").length;
  const anggota = new Set(trx.map((l) => l.userId)).size;
  const label = (PERIODE.find((x) => x[0] === repPeriod) || [])[1];
  const buku = (id) => db.books.find((b) => b.id === id) || { title: "(buku dihapus)", cat: "-" };
  const orang = (id) => db.users.find((u) => u.id === id) || { name: "(akun dihapus)" };

  const topBuku = hitungPer(trx, (l) => l.bookId).slice(0, 10);
  const topAnggota = hitungPer(trx, (l) => l.userId).slice(0, 5);
  const perKat = hitungPer(trx, (l) => buku(l.bookId).cat);
  const maxKat = perKat.length ? perKat[0][1] : 1;
  const diantre = Object.entries(db.queue || {})
    .map(([id, n]) => [buku(+id), n])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  const kartu = [
    ["📦", trx.length, "Transaksi " + label],
    ["👥", anggota, "Anggota Meminjam"],
    ["✅", persen(tepat, kembali.length), `Kembali Tepat Waktu (${tepat}/${kembali.length})`],
    ["⌛", persen(hangus, selesai.length), "Booking Tidak Diambil"],
    ["💰", rp(trx.reduce((s, l) => s + fine(l), 0)), "Denda"],
    ["⏳", diantre.reduce((s, [, n]) => s + n, 0), "Sedang Mengantre"],
  ];
  const kosong = (n) => `<tr><td colspan="${n}">Belum ada data untuk ${label.toLowerCase()}.</td></tr>`;

  $("#main").innerHTML =
    `${flashHTML()}<div class="banner grad"><div><h2>📑 Laporan</h2><p>Ringkasan peminjaman, buku terpopuler, dan kebutuhan stok</p></div><button class="btn out" onclick="exportCSV()">⬇ Ekspor CSV</button></div>
  <div class="chips" style="margin:0 0 14px">${PERIODE.map(([k, t]) => `<button class="chip ${k === repPeriod ? "on" : ""}" onclick="repPeriod='${k}';aReport()">${t}</button>`).join("")}</div>
  <div class="cards" style="margin:0 0 20px">${kartu.map(([i, v, t]) => `<div class="card stat">${i}<b>${v}</b><span>${t}</span></div>`).join("")}</div>
  <div class="card" style="margin-bottom:20px">
    <h3 style="margin-bottom:14px">📈 Tren Peminjaman 12 Bulan Terakhir</h3>
    <div style="position:relative;height:240px;width:100%"><canvas id="rch"></canvas></div>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:20px;margin-bottom:20px">
    <div class="card"><h3 style="margin-bottom:12px">🏆 Buku Terpopuler</h3>
      <table><tr><th>#</th><th>Judul</th><th>Dipinjam</th><th>Stok</th></tr>
      ${topBuku.map(([id, n], i) => { const b = buku(id); return `<tr><td>${i + 1}</td><td><b>${esc(b.title)}</b><br><small>${esc(b.cat)}</small></td><td>${n}×</td><td>${b.stock ?? "-"}</td></tr>`; }).join("") || kosong(4)}</table></div>
    <div class="card"><h3 style="margin-bottom:12px">🙋 Anggota Teraktif</h3>
      <table><tr><th>#</th><th>Nama</th><th>Pinjam</th><th>Denda</th></tr>
      ${topAnggota.map(([id, n, ls], i) => `<tr><td>${i + 1}</td><td>${esc(orang(id).name)}</td><td>${n}×</td><td>${rp(ls.reduce((s, l) => s + fine(l), 0))}</td></tr>`).join("") || kosong(4)}</table></div>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:20px">
    <div class="card"><h3 style="margin-bottom:12px">🏷 Peminjaman per Kategori</h3>
      ${perKat.map(([k, n]) => `<div style="margin:0 0 10px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${esc(k)}</span><b>${n} (${persen(n, trx.length)})</b></div>
        <div style="height:8px;border-radius:8px;background:var(--bd);overflow:hidden"><div style="height:100%;width:${(n / maxKat) * 100}%;background:linear-gradient(120deg,var(--p),var(--p2))"></div></div></div>`).join("") || `<p class="txt">Belum ada data untuk ${label.toLowerCase()}.</p>`}</div>
    <div class="card"><h3 style="margin-bottom:4px">📚 Buku Paling Banyak Diantre</h3>
      <p class="txt" style="margin-bottom:12px"><small>Kondisi saat ini. Buku dengan antrean panjang layak ditambah stoknya.</small></p>
      <table><tr><th>Judul</th><th>Antrean</th><th>Stok</th></tr>
      ${diantre.map(([b, n]) => `<tr><td><b>${esc(b.title)}</b></td><td><span class="tag warn">${n} orang</span></td><td>${b.stock ?? "-"}</td></tr>`).join("") || `<tr><td colspan="3">Tidak ada antrean saat ini.</td></tr>`}</table></div>
  </div>`;

  // Grafik tren: jumlah transaksi per bulan, 12 bulan terakhir sampai bulan ini.
  const now = new Date(today());
  const bulan = [...Array(12)].map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return [d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), BULAN[d.getMonth()] + " " + String(d.getFullYear()).slice(2)];
  });
  const data = bulan.map(([k]) => db.loans.filter((l) => TRX.includes(l.status) && String(l.date).slice(0, 7) === k).length);
  if (window._repChart) window._repChart.destroy();
  window._repChart = null;
  if (typeof Chart === "undefined") {
    const box = $("#rch").parentElement;
    box.style.height = "auto";
    box.innerHTML = `<div class="alert err" style="margin:0">⚠️ Grafik tidak dapat ditampilkan karena library Chart.js gagal dimuat.</div>`;
    return;
  }
  const ctx = $("#rch").getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, "rgba(91, 91, 214, 0.35)");
  grad.addColorStop(1, "rgba(91, 91, 214, 0)");
  window._repChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: bulan.map((b) => b[1]),
      datasets: [{ label: "Transaksi", data, borderColor: "#5b5bd6", backgroundColor: grad, fill: true, tension: 0.35, pointRadius: 4, pointBackgroundColor: "#5b5bd6" }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { label: (i) => ` ${i.parsed.y} transaksi` } } },
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
}

// Ekspor data peminjaman pada periode laporan ke CSV (pemisah ";" agar langsung rapi di Excel berbahasa Indonesia).
function exportCSV() {
  const rows = db.loans
    .filter((l) => dalamPeriode(l.date, repPeriod))
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!rows.length) {
    flash = "!Tidak ada data peminjaman pada periode ini";
    return aReport();
  }
  const sel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Tanggal", "Peminjam", "NIM", "Judul Buku", "ISBN", "Kategori", "Durasi (hari)", "Jatuh Tempo", "Status", "Denda (Rp)"];
  const body = rows.map((l) => {
    const u = db.users.find((x) => x.id === l.userId) || {};
    const b = db.books.find((x) => x.id === l.bookId) || {};
    return [l.date, u.name, u.nim, b.title, b.isbn, b.cat, l.days || 7, l.status === "Dipinjam" || l.status === "Dikembalikan" ? l.due : "", l.status, fine(l)];
  });
  const csv = "﻿" + [head, ...body].map((r) => r.map(sel).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `laporan-peminjaman-${repPeriod}-${today()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
