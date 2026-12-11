// ==========================================
// APLIKASI UTAMA: LOGIN, FORM, CEK & REKAP
// ==========================================
const db = supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey);

const SESSION_STORAGE_KEY = 'cinema_monitor_session_v1';

let currentMode = 'user';
let currentUserSession = null;
let allTodayLogs = [];
let pendingSubmitData = null;
let pendingDeleteItem = null;

const todayStr = new Date().toLocaleDateString('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});
const tanggalEl = document.getElementById('tanggalHariIni');
if (tanggalEl) tanggalEl.innerText = todayStr;
const loginTanggalEl = document.getElementById('loginTanggal');
if (loginTanggalEl) loginTanggalEl.innerText = todayStr;

function getSelectedLoginRole() {
  const checked = document.querySelector('input[name="login_role"]:checked');
  return checked ? checked.value : 'user';
}

function toggleLoginRoleFields() {
  const role = getSelectedLoginRole();
  const pinBox = document.getElementById('leaderPinBox');
  const nameInput = document.getElementById('login_nama');
  const nameLabel = document.getElementById('loginNameLabel');
  const errEl = document.getElementById('loginErrorMsg');

  if (errEl) errEl.classList.add('hidden');

  if (role === 'leader') {
    if (pinBox) pinBox.classList.remove('hidden');
    if (nameLabel) nameLabel.innerText = 'Nama Manager';
    if (nameInput) nameInput.placeholder = AUTH_CONFIG?.leaderDefaultName || 'Nama Manager';
  } else {
    if (pinBox) pinBox.classList.add('hidden');
    if (nameLabel) nameLabel.innerText = 'Nama Technical Piket';
    if (nameInput) nameInput.placeholder = 'Contoh: Budi / Shift 1';
  }
}

function applyAuthenticatedSession(session) {
  currentUserSession = session;
  const loginScreen = document.getElementById('loginScreen');
  const appShell = document.getElementById('appShell');
  const badgeEl = document.getElementById('activeUserBadge');
  const petugasInput = document.getElementById('petugas_piket');

  if (loginScreen) loginScreen.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');

  if (badgeEl) {
    const roleIcon = session.role === 'leader' ? '👔' : '🛠️';
    const roleLabel = session.role === 'leader' ? 'Manager' : 'Technical';
    badgeEl.innerText = `${roleIcon} ${session.name} (${roleLabel})`;
  }

  if (session.role === 'user' && petugasInput && !petugasInput.value.trim()) {
    petugasInput.value = session.name;
  }

  setMode(session.role === 'leader' ? 'leader' : 'user');
  loadLogs();
}

function logoutApp() {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
  currentUserSession = null;
  pendingSubmitData = null;
  pendingDeleteItem = null;

  const appShell = document.getElementById('appShell');
  const loginScreen = document.getElementById('loginScreen');
  const pinInput = document.getElementById('login_pin');

  if (appShell) appShell.classList.add('hidden');
  if (loginScreen) loginScreen.classList.remove('hidden');
  if (pinInput) pinInput.value = '';
  toggleLoginRoleFields();
}

document.getElementById('loginForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const role = getSelectedLoginRole();
  const nameInput = document.getElementById('login_nama');
  const pinInput = document.getElementById('login_pin');
  const errEl = document.getElementById('loginErrorMsg');

  let name = (nameInput?.value || '').trim();
  if (!name && role === 'leader') {
    name = AUTH_CONFIG?.leaderDefaultName || 'Manager Operasional';
  }

  if (!name) {
    if (errEl) {
      errEl.innerText = 'Silakan isi nama terlebih dahulu.';
      errEl.classList.remove('hidden');
    }
    return;
  }

  if (role === 'leader') {
    const enteredPin = (pinInput?.value || '').trim();
    const expectedPin = String(AUTH_CONFIG?.leaderPin || '1234');
    if (enteredPin !== expectedPin) {
      if (errEl) {
        errEl.innerText = 'PIN Manager salah. Silakan periksa kembali.';
        errEl.classList.remove('hidden');
      }
      return;
    }
  }

  if (errEl) errEl.classList.add('hidden');
  const session = { role, name, loginAt: Date.now() };
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  applyAuthenticatedSession(session);
});

function openModal(url, caption) {
  const modalEl = document.getElementById('photoModal');
  const imgEl = document.getElementById('modalImg');
  const capEl = document.getElementById('modalCaption');

  if (!modalEl || !imgEl) {
    alert('Elemen modal foto (#photoModal / #modalImg) belum ditemukan di halaman.');
    return;
  }

  if (!url) {
    alert('Foto bukti tidak tersedia untuk data ini.');
    return;
  }

  imgEl.src = url;
  if (capEl) capEl.innerText = caption || 'Bukti Foto Studio';
  modalEl.classList.remove('hidden');
}

function openModalFromEl(btnEl) {
  if (!btnEl) return;
  const url = btnEl.getAttribute('data-url') || '';
  const caption = btnEl.getAttribute('data-caption') || 'Bukti Foto Studio';
  openModal(url, caption);
}

function closeModal() {
  const modalEl = document.getElementById('photoModal');
  if (modalEl) modalEl.classList.add('hidden');
}

function openSubmitConfirm(payload) {
  pendingSubmitData = payload;

  const previewSrc = document.getElementById('preview')?.src || '';
  const confirmImgEl = document.getElementById('confirmPhotoImg');
  const confirmNameEl = document.getElementById('confirmPhotoName');
  const confirmSummaryEl = document.getElementById('confirmSummaryList');
  const confirmModalEl = document.getElementById('submitConfirmModal');

  if (confirmImgEl) confirmImgEl.src = previewSrc;
  if (confirmNameEl) confirmNameEl.innerText = payload.file.name || 'Foto terpilih';

  const statusText = payload.kondisiBagus ? '✓ Bagus' : '✕ Buruk';
  const posterText = payload.posterSesuai ? 'Sudah Sesuai' : 'Belum Sesuai';
  const tempFlag = payload.evalRes.isAbnormal ? ' (⚠️ Luar Target)' : ' (✓ Sesuai Target)';

  if (confirmSummaryEl) {
    confirmSummaryEl.innerHTML = `
      <div class="flex justify-between gap-2"><span class="text-slate-500">Studio & Show:</span><span class="font-bold text-[#0d3b3c] text-right">${payload.studio} (${payload.evalRes.seats} seat) • Show ${payload.showKe} • Cek #${payload.cekKe}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Judul Film:</span><span class="font-semibold text-right">${payload.film}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Technical Piket:</span><span class="font-semibold text-right">${payload.petugas}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Penonton:</span><span class="font-semibold text-right">${payload.jumlahPenonton} org (${payload.evalRes.pctFormatted})</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Suhu AC:</span><span class="font-semibold text-right">${payload.suhu}°C / Target ${payload.evalRes.rule.recommendationText}${tempFlag}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Poster & Kondisi:</span><span class="font-semibold text-right">${posterText} • ${statusText}</span></div>
      ${payload.catatan ? `<div class="pt-1 border-t border-slate-200/80 text-rose-700 font-medium">💬 Catatan: ${payload.catatan}</div>` : ''}
    `;
  }

  if (confirmModalEl) confirmModalEl.classList.remove('hidden');
}

function closeSubmitConfirm() {
  const confirmModalEl = document.getElementById('submitConfirmModal');
  if (confirmModalEl) confirmModalEl.classList.add('hidden');
  pendingSubmitData = null;
}

function printDailyReportPdf() {
  if (currentMode !== 'leader') {
    setMode('leader');
  }

  const studioVal = document.getElementById('filterStudio')?.value || 'ALL';
  const kondisiVal = document.getElementById('filterKondisi')?.value || 'ALL';
  const metaEl = document.getElementById('printMetaInfo');
  const genEl = document.getElementById('printGeneratedAt');
  const byEl = document.getElementById('printPrintedBy');
  const signNameEl = document.getElementById('printSignName');

  const managerName = currentUserSession?.name || 'Manager';

  if (metaEl) {
    metaEl.innerText = `Tanggal Rekap: ${todayStr} • Filter Studio: ${studioVal} • Filter Kondisi: ${kondisiVal}`;
  }
  if (genEl) {
    genEl.innerText = `Dicetak: ${new Date().toLocaleString('id-ID')}`;
  }
  if (byEl) {
    byEl.innerText = `Manager: ${managerName}`;
  }
  if (signNameEl) {
    signNameEl.innerText = managerName;
  }

  setTimeout(() => {
    window.print();
  }, 150);
}

function openDeleteConfirmById(id) {
  if (currentMode !== 'leader' || currentUserSession?.role !== 'leader') {
    alert('Aksi hapus hanya tersedia untuk akun Manager.');
    return;
  }

  const item = allTodayLogs.find((x) => String(x.id) === String(id));
  if (!item) {
    alert('Data pengecekan tidak ditemukan.');
    return;
  }

  pendingDeleteItem = item;
  const cekLabel = item.cek_ke || 1;
  const jamCek = item.waktu_input
    ? new Date(item.waktu_input).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : '-';

  const summaryEl = document.getElementById('deleteTargetSummary');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="flex justify-between gap-2"><span class="text-slate-500">Studio & Show:</span><span class="font-bold text-rose-900 text-right">${item.nama_studio} • Show ${item.show_ke} • Cek #${cekLabel}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Judul Film:</span><span class="font-semibold text-right">${item.judul_film || '-'}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Technical & Jam:</span><span class="font-semibold text-right">${item.petugas_piket || '-'} • ${jamCek}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500">Suhu / Penonton:</span><span class="font-semibold text-right">${item.suhu_ac}°C • ${item.jumlah_penonton || 0} org</span></div>
    `;
  }

  const modalEl = document.getElementById('deleteConfirmModal');
  if (modalEl) modalEl.classList.remove('hidden');
}

function closeDeleteConfirm() {
  const modalEl = document.getElementById('deleteConfirmModal');
  if (modalEl) modalEl.classList.add('hidden');
  pendingDeleteItem = null;
}

function extractStoragePathFromUrl(publicUrl) {
  if (!publicUrl || !SUPABASE_CONFIG.storageBucket) return null;
  const bucket = SUPABASE_CONFIG.storageBucket;
  const markers = [
    `/object/public/${bucket}/`,
    `/object/sign/${bucket}/`,
    `/render/image/public/${bucket}/`
  ];

  for (const marker of markers) {
    const idx = publicUrl.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
    }
  }
  return null;
}

async function executeDeleteLog() {
  if (!pendingDeleteItem || currentMode !== 'leader' || currentUserSession?.role !== 'leader') return;

  const target = pendingDeleteItem;
  const btnDel = document.getElementById('btnExecuteDelete');
  if (btnDel) {
    btnDel.disabled = true;
    btnDel.innerText = 'Menghapus...';
  }

  try {
    const storagePath = extractStoragePathFromUrl(target.foto_film_url);

    const { error: delError } = await db
      .from(SUPABASE_CONFIG.tableName)
      .delete()
      .eq('id', target.id);

    if (delError) throw delError;

    let storageWarning = '';
    if (storagePath) {
      const { error: storageError } = await db.storage
        .from(SUPABASE_CONFIG.storageBucket)
        .remove([storagePath]);

      if (storageError) {
        storageWarning = `\n⚠️ Data tabel terhapus, tetapi file foto gagal dihapus dari Storage (${storageError.message}). Cek RLS policy DELETE pada bucket "${SUPABASE_CONFIG.storageBucket}".`;
      }
    }

    closeDeleteConfirm();
    await loadLogs();
    alert(`🗑️ Data ${target.nama_studio} • Show ${target.show_ke} • Cek #${target.cek_ke || 1} berhasil dihapus.${storageWarning}`);
  } catch (err) {
    alert('❌ Gagal menghapus data: ' + err.message);
  } finally {
    if (btnDel) {
      btnDel.disabled = false;
      btnDel.innerText = 'Ya, Hapus Data';
    }
  }
}

function setMode(mode) {
  currentMode = mode;
  const leaderPanel = document.getElementById('leaderPanel');
  const formEl = document.getElementById('monitorForm');
  const judulDaftar = document.getElementById('judulDaftarLog');

  if (mode === 'leader') {
    if (leaderPanel) leaderPanel.classList.remove('hidden');
    if (formEl) formEl.classList.add('hidden');
    if (judulDaftar) judulDaftar.innerText = '📊 Rekap Monitoring Per Studio Hari Ini';
  } else {
    if (leaderPanel) leaderPanel.classList.add('hidden');
    if (formEl) formEl.classList.remove('hidden');
    if (judulDaftar) judulDaftar.innerText = '📋 Rekap Pengecekan Per Studio Hari Ini';
    renderCheckOptions();
    evaluateAcForm();
  }

  renderLogs();
}

function getSelectedShowKe() {
  const checked = document.querySelector('input[name="show_ke"]:checked');
  return checked ? parseInt(checked.value, 10) : null;
}

function getSelectedCekKe() {
  const checked = document.querySelector('input[name="cek_ke"]:checked');
  return checked && !checked.disabled ? parseInt(checked.value, 10) : null;
}

function renderCheckOptions() {
  const container = document.getElementById('cekOptionsContainer');
  const infoEl = document.getElementById('cekStatusInfo');
  const studio = document.getElementById('nama_studio')?.value;
  const showKe = getSelectedShowKe();

  if (!container || !infoEl || !studio) return;

  if (!showKe) {
    container.innerHTML = `<span class="text-xs text-slate-400 px-2 py-1">Pilih Show Ke- terlebih dahulu untuk melihat urutan Cek yang tersedia.</span>`;
    infoEl.innerText = 'Pilih Show Ke-';
    return;
  }

  const { usedNumbers, nextAvailable, options } = ACRules.getCheckOptions(allTodayLogs, studio, showKe);

  infoEl.innerText = usedNumbers.length > 0
    ? `Terpakai: Cek ${usedNumbers.join(', ')} • Berikutnya: Cek #${nextAvailable}`
    : `Belum ada cek untuk ${studio} Show ${showKe} • Mulai dari Cek #1`;

  container.innerHTML = options.map((opt) => {
    const isChecked = opt.cekKe === nextAvailable;
    const disabledAttr = opt.used ? 'disabled' : '';
    const checkedAttr = isChecked ? 'checked' : '';
    const titleText = opt.used ? `Cek #${opt.cekKe} sudah diinput` : `Pilih Cek #${opt.cekKe}`;

    return `
      <label class="${opt.used ? 'cursor-not-allowed' : 'cursor-pointer'}" title="${titleText}">
        <input type="radio" name="cek_ke" value="${opt.cekKe}" class="pill-radio-input sr-only" ${disabledAttr} ${checkedAttr} />
        <div class="pill-radio-label px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 transition">
          ${opt.used ? `🔒 Cek #${opt.cekKe}` : `Cek #${opt.cekKe}`}
        </div>
      </label>
    `;
  }).join('');
}

function evaluateAcForm() {
  const studioEl = document.getElementById('nama_studio');
  const penontonEl = document.getElementById('jumlah_penonton');
  const suhuEl = document.getElementById('suhu_ac');
  if (!studioEl || !penontonEl || !suhuEl) return;

  const studio = studioEl.value;
  const penontonVal = penontonEl.value;
  const suhuVal = suhuEl.value;

  const evalRes = ACRules.evaluateTemperature(studio, penontonVal, suhuVal);

  const occEl = document.getElementById('occupancyInfo');
  const badgeEl = document.getElementById('targetTempBadge');
  const msgEl = document.getElementById('tempEvalMessage');
  const boxEl = document.getElementById('acTargetBox');

  if (occEl) occEl.innerText = `Okupansi: ${evalRes.pctFormatted} (${evalRes.penonton} / ${evalRes.seats} seat)`;
  if (badgeEl) badgeEl.innerText = `Target Suhu: ${evalRes.rule.recommendationText}`;

  if (!msgEl || !boxEl) return;

  if (evalRes.isOverCapacity) {
    boxEl.className = 'rounded-2xl bg-rose-50 border border-rose-300 p-3.5 space-y-1';
    msgEl.className = 'text-[11px] font-semibold text-rose-700';
    msgEl.innerText = `⚠️ Jumlah penonton (${evalRes.penonton}) melebihi kapasitas ${studio} (${evalRes.seats} seat).`;
    return;
  }

  if (!evalRes.hasTemp) {
    boxEl.className = 'rounded-2xl bg-[#f2f7f7] border border-teal-900/15 p-3.5 space-y-1';
    msgEl.className = 'text-[11px] text-slate-600';
    msgEl.innerText = `Aturan ${evalRes.rule.label} → target suhu AC ${evalRes.rule.recommendationText}.`;
    return;
  }

  if (evalRes.isAbnormal) {
    boxEl.className = 'rounded-2xl bg-orange-50 border border-orange-300 p-3.5 space-y-1';
    msgEl.className = 'text-[11px] font-semibold text-orange-800';
    msgEl.innerText = `⚠️ Suhu ${evalRes.tempVal}°C di luar target ${evalRes.rule.recommendationText} (okupansi ${evalRes.pctFormatted}).`;
  } else {
    boxEl.className = 'rounded-2xl bg-emerald-50/70 border border-emerald-300 p-3.5 space-y-1';
    msgEl.className = 'text-[11px] font-semibold text-emerald-700';
    msgEl.innerText = `✓ Suhu ${evalRes.tempVal}°C sesuai target ${evalRes.rule.recommendationText} (okupansi ${evalRes.pctFormatted}).`;
  }
}

function updateKPIs(logs) {
  const totalEl = document.getElementById('kpiTotal');
  const bagusEl = document.getElementById('kpiBagus');
  const burukEl = document.getElementById('kpiBuruk');
  const suhuEl = document.getElementById('kpiSuhu');

  if (totalEl) totalEl.innerText = logs.length;
  if (bagusEl) bagusEl.innerText = logs.filter((x) => x.kondisi_bagus).length;
  if (burukEl) burukEl.innerText = logs.filter((x) => !x.kondisi_bagus).length;
  if (suhuEl) {
    suhuEl.innerText = logs.filter((x) => {
      const ev = ACRules.evaluateTemperature(x.nama_studio, x.jumlah_penonton, x.suhu_ac);
      return ev.isAbnormal;
    }).length;
  }
}

function previewImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('fileLabel').innerText = file.name;
  const img = document.getElementById('preview');
  img.src = URL.createObjectURL(file);
  img.classList.remove('hidden');
}

document.getElementById('nama_studio')?.addEventListener('change', () => {
  renderCheckOptions();
  evaluateAcForm();
});

document.querySelectorAll('input[name="show_ke"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    renderCheckOptions();
  });
});

document.getElementById('jumlah_penonton')?.addEventListener('input', evaluateAcForm);
document.getElementById('suhu_ac')?.addEventListener('input', evaluateAcForm);

document.getElementById('monitorForm')?.addEventListener('submit', (e) => {
  e.preventDefault();

  const studio = document.getElementById('nama_studio').value;
  const petugas = document.getElementById('petugas_piket').value.trim();
  const film = document.getElementById('judul_film').value.trim();
  const showKe = getSelectedShowKe();
  const cekKe = getSelectedCekKe();
  const jumlahPenonton = parseInt(document.getElementById('jumlah_penonton').value, 10);
  const suhu = parseFloat(document.getElementById('suhu_ac').value);
  const posterSesuai = document.getElementById('poster_sesuai').value === 'true';
  const kondisiBagus = document.querySelector('input[name="kondisi_bagus"]:checked').value === 'true';
  const catatan = document.getElementById('catatan').value.trim();
  const file = document.getElementById('foto_input').files[0];

  if (!showKe) {
    alert('Silakan pilih Show Ke- terlebih dahulu.');
    return;
  }

  if (!cekKe) {
    alert('Urutan Cek yang dipilih sudah terpakai atau belum tersedia.');
    return;
  }

  if (!file) {
    alert('Silakan pilih atau ambil foto terlebih dahulu.');
    return;
  }

  const evalRes = ACRules.evaluateTemperature(studio, jumlahPenonton, suhu);
  if (evalRes.isOverCapacity) {
    alert(`Jumlah penonton (${jumlahPenonton}) melebihi kapasitas ${studio} (${evalRes.seats} seat).`);
    return;
  }

  openSubmitConfirm({
    studio,
    petugas,
    film,
    showKe,
    cekKe,
    jumlahPenonton,
    suhu,
    posterSesuai,
    kondisiBagus,
    catatan,
    file,
    evalRes
  });
});

async function executeConfirmedSubmit() {
  if (!pendingSubmitData) return;

  const payload = pendingSubmitData;
  const btnSubmit = document.getElementById('btnSubmit');
  const btnConfirm = document.getElementById('btnConfirmSave');

  closeSubmitConfirm();
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerText = '⏳ Memproses & Mengunggah Foto...';
  }
  if (btnConfirm) btnConfirm.disabled = true;

  try {
    const now = new Date();
    const waktuStamp = now.toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' });
    const statusSimbol = payload.kondisiBagus ? '✓ BAGUS' : '✕ BURUK';

    const stampLines = [
      `${payload.studio} • Show ${payload.showKe} • Cek #${payload.cekKe} • ${payload.film}`,
      `${waktuStamp} WIB | Suhu: ${payload.suhu}°C (Target: ${payload.evalRes.rule.recommendationText}) | ${statusSimbol}`,
      `Penonton: ${payload.jumlahPenonton}/${payload.evalRes.seats} seat (${payload.evalRes.pctFormatted})`
    ];

    const stampedBlob = await PhotoStamp.compressAndStamp(payload.file, stampLines);
    const uploaded = await PhotoStamp.uploadStampedPhoto(db, {
      studioName: payload.studio,
      showKe: payload.showKe,
      cekKe: payload.cekKe,
      stampedBlob
    });

    const { error: dbError } = await db.from(SUPABASE_CONFIG.tableName).insert([{
      nama_studio: payload.studio,
      petugas_piket: payload.petugas,
      judul_film: payload.film,
      show_ke: payload.showKe,
      cek_ke: payload.cekKe,
      jumlah_penonton: payload.jumlahPenonton,
      poster_sesuai: payload.posterSesuai,
      foto_film_url: uploaded.publicUrl,
      suhu_ac: payload.suhu,
      kondisi_bagus: payload.kondisiBagus,
      catatan: payload.catatan || null
    }]);

    if (dbError) throw dbError;

    alert(`✅ Laporan ${payload.studio} • Show ${payload.showKe} • Cek #${payload.cekKe} berhasil disimpan!`);
    document.getElementById('monitorForm').reset();
    if (currentUserSession?.role === 'user') {
      document.getElementById('petugas_piket').value = currentUserSession.name;
    }
    document.getElementById('preview').classList.add('hidden');
    document.getElementById('fileLabel').innerText = 'Tap untuk buka kamera atau pilih foto';
    await loadLogs();
    renderCheckOptions();
    evaluateAcForm();
  } catch (err) {
    alert('❌ Terjadi kesalahan: ' + err.message);
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerText = 'Simpan Laporan Show';
    }
    if (btnConfirm) btnConfirm.disabled = false;
  }
}

async function loadLogs() {
  const container = document.getElementById('logList');
  if (!container) return;
  const todayISO = new Date().toISOString().split('T')[0];

  const { data, error } = await db
    .from(SUPABASE_CONFIG.tableName)
    .select('*')
    .eq('tanggal', todayISO)
    .order('waktu_input', { ascending: false });

  if (error) {
    container.innerHTML = `<p class="text-xs text-rose-600">Gagal memuat data: ${error.message}</p>`;
    return;
  }

  allTodayLogs = data || [];
  updateKPIs(allTodayLogs);
  renderCheckOptions();
  evaluateAcForm();
  renderLogs();
}

function renderLogs() {
  const container = document.getElementById('logList');
  const jumlahEl = document.getElementById('jumlahTampil');
  if (!container || !jumlahEl) return;

  let list = [...allTodayLogs];
  let targetStudios = [...STUDIO_LIST];

  if (currentMode === 'leader') {
    const studioFilter = document.getElementById('filterStudio')?.value || 'ALL';
    const kondisiFilter = document.getElementById('filterKondisi')?.value || 'ALL';

    if (studioFilter !== 'ALL') {
      list = list.filter((x) => x.nama_studio === studioFilter);
      targetStudios = [studioFilter];
    }

    if (kondisiFilter === 'BAD') {
      list = list.filter((x) => !x.kondisi_bagus);
    } else if (kondisiFilter === 'TEMP_ALERT') {
      list = list.filter((x) => ACRules.evaluateTemperature(x.nama_studio, x.jumlah_penonton, x.suhu_ac).isAbnormal);
    } else if (kondisiFilter === 'POSTER_NO') {
      list = list.filter((x) => !x.poster_sesuai);
    }

    const filterInfoEl = document.getElementById('leaderFilterInfo');
    if (filterInfoEl) {
      filterInfoEl.innerText = `Menampilkan ${list.length} dari ${allTodayLogs.length} pengecekan`;
    }
  }

  jumlahEl.innerText = `${list.length} cek`;

  container.innerHTML = targetStudios.map((studioName) => {
    const seats = ACRules.getStudioSeats(studioName);
    const studioItems = list.filter((x) => x.nama_studio === studioName);
    const badCount = studioItems.filter((x) => !x.kondisi_bagus).length;
    const tempAlertCount = studioItems.filter((x) =>
      ACRules.evaluateTemperature(x.nama_studio, x.jumlah_penonton, x.suhu_ac).isAbnormal
    ).length;

    const headerBadge = badCount > 0
      ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">${badCount} Kendala (✕)</span>`
      : (tempAlertCount > 0
        ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-500/25 text-orange-200 border border-orange-400/30">${tempAlertCount} Suhu Luar Target</span>`
        : `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-950 text-teal-200 border border-teal-700">${studioItems.length} Cek</span>`);

    const itemsHtml = studioItems.length === 0
      ? `<div class="text-xs text-slate-400 bg-[#f8fbfb] border border-dashed border-slate-200 rounded-2xl p-4 text-center">Belum ada pengecekan di ${studioName} pada filter ini.</div>`
      : studioItems.map((item) => {
          const ev = ACRules.evaluateTemperature(item.nama_studio, item.jumlah_penonton, item.suhu_ac);
          const cekLabel = item.cek_ke || 1;
          const cardClass = !item.kondisi_bagus
            ? 'cek-card-bad'
            : (ev.isAbnormal ? 'cek-card-temp-alert' : 'cek-card-normal');

          const jamCek = new Date(item.waktu_input).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit'
          });

          const captionText = `${item.nama_studio} • Show ${item.show_ke} • Cek #${cekLabel} • ${item.judul_film || ''}`;
          const hasPhoto = Boolean(item.foto_film_url);
          const escapedAttrCaption = captionText.replace(/"/g, '&quot;');
          const escapedAttrUrl = (item.foto_film_url || '').replace(/"/g, '&quot;');

          const leaderDeleteBtn = currentMode === 'leader' && currentUserSession?.role === 'leader'
            ? `<button type="button" onclick="openDeleteConfirmById('${item.id}')" title="Hapus data (Manager)"
                class="no-print text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 transition">
                🗑️ Hapus
              </button>`
            : '';

          return `
            <div class="border ${cardClass} rounded-2xl p-3 sm:p-3.5 flex flex-col xs:flex-row sm:flex-row gap-3 items-start transition">
              <button type="button"
                data-url="${escapedAttrUrl}"
                data-caption="${escapedAttrCaption}"
                onclick="openModalFromEl(this)"
                class="relative shrink-0 group ${hasPhoto ? '' : 'opacity-60 cursor-not-allowed'}">
                <img src="${escapedAttrUrl}" alt="Foto ${escapedAttrCaption}"
                  class="w-20 h-20 object-cover rounded-xl border border-slate-200 bg-slate-100 group-hover:opacity-90 transition" />
                <span class="no-print absolute bottom-1 right-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#0d3b3c]/90 text-white">🔍</span>
              </button>

              <div class="flex-1 min-w-0 w-full space-y-1">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#0d3b3c] text-white">Show ${item.show_ke}</span>
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-700 border border-orange-500/25">Cek #${cekLabel}</span>
                    <span class="text-xs font-semibold text-slate-600">🕒 ${jamCek}</span>
                  </div>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${item.kondisi_bagus ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-rose-100 text-rose-700 border border-rose-200'}">
                      ${item.kondisi_bagus ? '✓ Bagus' : '✕ Buruk'}
                    </span>
                    ${leaderDeleteBtn}
                  </div>
                </div>

                <p class="text-sm font-bold text-[#0f292a] break-words">${item.judul_film}</p>

                <div class="flex flex-wrap gap-1.5 text-[11px]">
                  <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium">
                    👥 ${ev.penonton} org (${ev.pctFormatted})
                  </span>
                  <span class="px-2 py-0.5 rounded-md border ${ev.isAbnormal ? 'bg-orange-100 border-orange-300 text-orange-800 font-semibold' : 'bg-white border-slate-200 text-slate-700'}">
                    🌡️ ${item.suhu_ac}°C • Target ${ev.rule.recommendationText}
                  </span>
                  <span class="px-2 py-0.5 rounded-md border ${item.poster_sesuai ? 'bg-white border-slate-200 text-slate-700' : 'bg-orange-100 border-orange-300 text-orange-800 font-semibold'}">
                    🖼️ Poster: ${item.poster_sesuai ? 'Sesuai' : 'Belum'}
                  </span>
                  <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                    🛠️ ${item.petugas_piket}
                  </span>
                </div>

                ${item.catatan ? `
                  <p class="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg mt-1 break-words">
                    💬 ${item.catatan}
                  </p>
                ` : ''}
              </div>
            </div>
          `;
        }).join('');

    return `
      <div class="rounded-3xl surface-card overflow-hidden shadow-sm">
        <div class="bg-[#0d3b3c] text-white px-4 py-3 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full bg-orange-400 shrink-0"></span>
            <h3 class="font-bold text-sm sm:text-base truncate">${studioName}</h3>
            <span class="text-[11px] text-teal-200/80 shrink-0">(${seats} seat)</span>
          </div>
          ${headerBadge}
        </div>
        <div class="p-3 sm:p-3.5 space-y-2.5">
          ${itemsHtml}
        </div>
      </div>
    `;
  }).join('');
}

// Pulihkan sesi login jika masih ada di sessionStorage
(function initSession() {
  toggleLoginRoleFields();
  try {
    const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && (parsed.role === 'user' || parsed.role === 'leader') && parsed.name) {
        applyAuthenticatedSession(parsed);
        return;
      }
    }
  } catch (_) {}
  renderCheckOptions();
  evaluateAcForm();
})();
