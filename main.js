// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyBYYz7bdq1QWqfJ-UmYCHyaduBhyztQWo4",
  authDomain: "kandangayam-iot-86842.firebaseapp.com",
  databaseURL: "https://kandangayam-iot-86842-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kandangayam-iot-86842",
  storageBucket: "kandangayam-iot-86842.firebasestorage.app",
  messagingSenderId: "271512225661",
  appId: "1:271512225661:web:513157aecd0d540537ee14",
  measurementId: "G-K8FV455FJ5"
};

// INIT FIREBASE
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const realtimeRef = db.ref("device1/realtime");
const historyRef = db.ref("device1/history");
console.log("✔ Firebase Connected");

// Global State Variables (Sinkron Total dengan ESP32)
let isManual = false;
let targetMax = 30.0;
let targetMin = 22.0;
let currentTemp = 28.5;
let currentHumi = 65;
let fanState = false; 
let heaterState = false;

// Array Data History untuk Grafik SVG
let tempHistory = Array(15).fill(28.5);

window.onload = function () {
  addLog("Dashboard KandangPintar Diaktifkan.", "system");

  // ==========================================
  // 1. LISTEN DATA REALTIME DARI FIREBASE / ESP32
  // ==========================================
  realtimeRef.on("value", (snapshot) => {
    const data = snapshot.val();
    if (!data) return;

    // Ambil nilai asli dari Firebase
    currentTemp = data.simulatedTemp ?? currentTemp;
    currentHumi = data.simulatedHumi ?? currentHumi;
    fanState = data.fanState ?? false;
    heaterState = data.heaterState ?? false;
    isManual = data.isManual ?? false;
    targetMax = data.targetMax ?? targetMax;
    targetMin = data.targetMin ?? targetMin;

    // Update Angka Sensor di Web
    document.getElementById('txt-suhu-val').textContent = currentTemp.toFixed(1);
    document.getElementById('txt-humi-val').textContent = currentHumi;

    // Update Slider Batas Suhu di Web
    document.getElementById('slider-target-max').value = targetMax;
    document.getElementById('slider-target-min').value = targetMin;
    document.getElementById('txt-target-max-val').textContent = targetMax.toFixed(1);
    document.getElementById('txt-target-min-val').textContent = targetMin.toFixed(1);

    // Render Ulang Seluruh Komponen Tampilan Visual Web
    updateModeUI();
    updateActuatorUI();
    updateTempCardUI();
    updateHumiCardUI();
    drawChart();
  });

  // ==========================================
  // 2. LISTEN DATA HISTORY UNTUK GRAFIK SVG
  // ==========================================
  historyRef.limitToLast(15).on("value", (snapshot) => {
    const historyData = snapshot.val();
    if (!historyData) return;

    let tempArray = [];
    Object.keys(historyData).forEach((key) => {
      if(historyData[key].temperature !== undefined) {
        // Mengambil data suhu riwayat dari firebase dan mengubahnya ke angka desimal
        tempArray.push(parseFloat(historyData[key].temperature));
      }
    });

    if(tempArray.length > 0) {
      // Masukkan data riwayat asli dari database ke dalam array grafik
      tempHistory = tempArray;
      while (tempHistory.length < 15) {
        tempHistory.unshift(tempHistory[0]);
      }
      drawChart();
    }
  });
};

// Fungsi Mengirim Perubahan Data dari Web ke Firebase & ESP32
function syncToFirebase() {
  realtimeRef.update({
    isManual: isManual,
    targetMax: targetMax,
    targetMin: targetMin,
    fanState: fanState,
    heaterState: heaterState
  });
}

// Fungsi Mengubah Mode (OTOMATIS / MANUAL) saat diklik
function setMode(manualMode) {
  isManual = manualMode;
  addLog(`Mode dialihkan ke: ${isManual ? 'MANUAL' : 'OTOMATIS (ESP32)'}`, isManual ? 'warning' : 'system');
  updateModeUI();
  syncToFirebase();
}

// Fungsi Memperbarui Tampilan Tombol Mode dan Kunci Saklar
function updateModeUI() {
  const highlight = document.getElementById('mode-highlight');
  const btnAuto = document.getElementById('btn-mode-auto');
  const btnManual = document.getElementById('btn-mode-manual');
  const badgeManualStatus = document.getElementById('badge-manual-status');
  const btnManualFan = document.getElementById('btn-manual-fan');
  const btnManualLamp = document.getElementById('btn-manual-lamp');
  const lockFanSvg = document.getElementById('svg-manual-fan-lock');
  const lockLampSvg = document.getElementById('svg-manual-lamp-lock');

  if (!highlight || !btnAuto || !btnManual) return;

  if (isManual) {
    highlight.style.left = 'calc(50% + 2px)';
    btnAuto.className = "w-1/2 py-2 text-xs font-bold text-slate-500 text-center rounded-lg z-10 transition-all duration-300 focus:outline-none";
    btnManual.className = "w-1/2 py-2 text-xs font-bold text-white text-center rounded-lg z-10 transition-all duration-300 focus:outline-none";
    
    if(badgeManualStatus) {
      badgeManualStatus.className = "text-[9px] font-bold px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-400";
      badgeManualStatus.textContent = "KENDALI MANUAL BEBAS";
    }

    if(btnManualFan) { btnManualFan.disabled = false; btnManualFan.style.opacity = "1"; btnManualFan.style.cursor = "pointer"; }
    if(btnManualLamp) { btnManualLamp.disabled = false; btnManualLamp.style.opacity = "1"; btnManualLamp.style.cursor = "pointer"; }
    if(lockFanSvg) lockFanSvg.style.display = 'none';
    if(lockLampSvg) lockLampSvg.style.display = 'none';
  } else {
    highlight.style.left = '4px';
    btnAuto.className = "w-1/2 py-2 text-xs font-bold text-white text-center rounded-lg z-10 transition-all duration-300 focus:outline-none";
    btnManual.className = "w-1/2 py-2 text-xs font-bold text-slate-500 text-center rounded-lg z-10 transition-all duration-300 focus:outline-none";
    
    if(badgeManualStatus) {
      badgeManualStatus.className = "text-[9px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-500";
      badgeManualStatus.textContent = "TERKUNCI (AUTO)";
    }

    if(btnManualFan) { btnManualFan.disabled = true; btnManualFan.style.opacity = "0.5"; btnManualFan.style.cursor = "not-allowed"; }
    if(btnManualLamp) { btnManualLamp.disabled = true; btnManualLamp.style.opacity = "0.5"; btnManualLamp.style.cursor = "not-allowed"; }
    if(lockFanSvg) lockFanSvg.style.display = 'block';
    if(lockLampSvg) lockLampSvg.style.display = 'block';
  }
}

// Fungsi On/Off Saklar Manual saat tombol Kipas/Lampu diklik
function toggleManualActuator(device) {
  if (!isManual) return;

  if (device === 'fan') {
    fanState = !fanState;
    addLog(`KIPAS diubah lewat Web ke: ${fanState ? 'ON' : 'OFF'}`, 'success');
  } else if (device === 'lamp') {
    heaterState = !heaterState;
    addLog(`LAMPU PEMANAS diubah lewat Web ke: ${heaterState ? 'ON' : 'OFF'}`, 'warning');
  }

  syncToFirebase();
}

// Fungsi Update Tampilan Tombol Saklar ON/OFF Manual
function updateActuatorUI() {
  const badgeKipas = document.getElementById('badge-kipas');
  const badgeLampu = document.getElementById('badge-lampu');
  const iconFanContainer = document.getElementById('icon-fan-container');
  const iconBulbContainer = document.getElementById('icon-bulb-container');
  const svgFan = document.getElementById('svg-fan');
  const svgBulb = document.getElementById('svg-bulb');
  
  const btnFan = document.getElementById('btn-manual-fan');
  const btnLamp = document.getElementById('btn-manual-lamp');
  const lblFan = document.getElementById('lbl-manual-fan-state');
  const lblLamp = document.getElementById('lbl-manual-lamp-state');

  // 1. Update Status Indikator Utama
  if (fanState) {
    if(badgeKipas) { badgeKipas.className = "px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider bg-cyan-500/10 border border-cyan-500/30 text-cyan-400"; badgeKipas.textContent = "ON"; }
    if(iconFanContainer) iconFanContainer.className = "p-2 bg-cyan-500/10 rounded-lg text-cyan-400 border border-cyan-500/20";
    if(svgFan) svgFan.classList.add('animate-[spin_1.5s_linear_infinite]');
  } else {
    if(badgeKipas) { badgeKipas.className = "px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider bg-slate-900 border border-slate-800 text-slate-500"; badgeKipas.textContent = "OFF"; }
    if(iconFanContainer) iconFanContainer.className = "p-2 bg-slate-900/60 rounded-lg text-slate-500 border border-slate-800/80";
    if(svgFan) svgFan.classList.remove('animate-[spin_1.5s_linear_infinite]');
  }

  if (heaterState) {
    if(badgeLampu) { badgeLampu.className = "px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider bg-amber-500/10 border border-amber-500/30 text-amber-400"; badgeLampu.textContent = "ON"; }
    if(iconBulbContainer) iconBulbContainer.className = "p-2 bg-amber-500/10 rounded-lg text-amber-400 border border-amber-500/20";
    if(svgBulb) svgBulb.className = "w-5 h-5 text-amber-400 animate-pulse";
  } else {
    if(badgeLampu) { badgeLampu.className = "px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider bg-slate-900 border border-slate-800 text-slate-500"; badgeLampu.textContent = "OFF"; }
    if(iconBulbContainer) iconBulbContainer.className = "p-2 bg-slate-900/60 rounded-lg text-slate-500 border border-slate-800/80";
    if(svgBulb) svgBulb.className = "w-5 h-5 text-slate-500";
  }

  // 2. Update Label Dalam Tombol Jika Mode Manual Aktif
  if (isManual) {
    if(lblFan) lblFan.textContent = fanState ? "ON (KLIK UTK MATI)" : "OFF (KLIK UTK NYALA)";
    if(btnFan) btnFan.className = fanState ? "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.15)]" : "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-slate-700 bg-slate-900 text-slate-300";
    
    if(lblLamp) lblLamp.textContent = heaterState ? "ON (KLIK UTK MATI)" : "OFF (KLIK UTK NYALA)";
    if(btnLamp) btnLamp.className = heaterState ? "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.15)]" : "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-slate-700 bg-slate-900 text-slate-300";
  } else {
    if(lblFan) lblFan.textContent = "LOCKED";
    if(lblLamp) lblLamp.textContent = "LOCKED";
  }
}

// Fungsi Menggeser Batas Suhu Maksimal & Minimal
function updateTargetMax(val) {
  targetMax = parseFloat(val);
  document.getElementById('txt-target-max-val').textContent = targetMax.toFixed(1);
  if (targetMax < targetMin) {
    targetMin = targetMax;
    document.getElementById('slider-target-min').value = targetMin;
    document.getElementById('txt-target-min-val').textContent = targetMin.toFixed(1);
  }
  syncToFirebase();
}

function updateTargetMin(val) {
  targetMin = parseFloat(val);
  document.getElementById('txt-target-min-val').textContent = targetMin.toFixed(1);
  if (targetMin > targetMax) {
    targetMax = targetMin;
    document.getElementById('slider-target-max').value = targetMax;
    document.getElementById('txt-target-max-val').textContent = targetMax.toFixed(1);
  }
  syncToFirebase();
}

function logThresholdChange(type, val) {
  addLog(`Batas Suhu ${type} disesuaikan ke: ${val}°C`, 'info');
}

// Fungsi Cetak Box Log Aktivitas Web
function addLog(message, type = 'info') {
  const logContainer = document.getElementById('log-container');
  if(!logContainer) return;
  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0]; 

  let colorClass = 'text-slate-400'; let icon = '•';
  switch (type) {
    case 'success': colorClass = 'text-emerald-400 font-medium'; icon = '✓'; break;
    case 'warning': colorClass = 'text-amber-400 font-medium'; icon = '⚠'; break;
    case 'error': colorClass = 'text-rose-400 font-medium'; icon = '✗'; break;
    case 'system': colorClass = 'text-blue-400 font-medium'; icon = '⚙'; break;
    case 'info': default: colorClass = 'text-slate-300'; icon = 'i'; break;
  }

  const logRow = document.createElement('div');
  logRow.className = `flex items-start gap-2 ${colorClass}`;
  logRow.innerHTML = `<span class="text-slate-600 font-mono">[${timeStr}]</span><span class="text-slate-500 font-mono font-bold">${icon}</span><span class="flex-grow">${message}</span>`;
  logContainer.appendChild(logRow);
  logContainer.scrollTop = logContainer.scrollHeight;
}

// Fungsi Memperbarui Tampilan Kotak Suhu Berubah Warna Dinamis
function updateTempCardUI() {
  const card = document.getElementById('card-suhu');
  const badge = document.getElementById('badge-suhu');
  const iconBg = document.getElementById('icon-suhu-bg');
  if(!card || !badge || !iconBg) return;

  card.className = "bg-slate-800/80 backdrop-blur-md border border-slate-750 rounded-2xl p-6 shadow-xl transition-all duration-300 relative overflow-hidden flex flex-col justify-between";
  iconBg.className = "p-3 bg-slate-900/60 rounded-xl border border-slate-700/50 text-slate-400";

  if (currentTemp > targetMax) {
    card.classList.add('border-rose-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20";
    badge.textContent = "Terlalu Panas";
  } else if (currentTemp < targetMin) {
    card.classList.add('border-cyan-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20";
    badge.textContent = "Terlalu Dingin";
  } else {
    card.classList.add('border-emerald-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
    badge.textContent = "Suhu Ideal";
  }
  document.getElementById('txt-range-batas').textContent = `${targetMin.toFixed(0)}°C - ${targetMax.toFixed(0)}°C`;
}

function updateHumiCardUI() {
  const card = document.getElementById('card-kelembapan');
  const badge = document.getElementById('badge-humi');
  if(!card || !badge) return;

  card.className = "bg-slate-800/80 backdrop-blur-md border border-slate-750 rounded-2xl p-6 shadow-xl transition-all duration-300 relative overflow-hidden flex flex-col justify-between";

  if (currentHumi > 80) {
    card.classList.add('border-amber-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20";
    badge.textContent = "Terlalu Basah";
  } else if (currentHumi < 50) {
    card.classList.add('border-amber-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20";
    badge.textContent = "Terlalu Kering";
  } else {
    card.classList.add('border-emerald-500/30');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
    badge.textContent = "Normal";
  }
}

// Fungsi Gambar Grafik SVG Riwayat
// Fungsi Gambar Grafik SVG Riwayat (FINAL IMPLEMENTATION)
function drawChart() {
  const svg = document.getElementById('trend-chart');
  if(!svg) return;

  const W = 400; const H = 120; const padX = 20; const padY = 15;
  const drawW = W - 2 * padX; const drawH = H - 2 * padY;

  // 1. Cari nilai minimum dan maksimum dari array untuk penskalaan otomatis (Auto-Scaling)
  let minVal = Math.min(...tempHistory);
  let maxVal = Math.max(...tempHistory);
  
  // Jika semua nilai suhunya sama (misal awal-awal running), beri jarak buatan agar tidak error
  if (maxVal === minVal) {
    maxVal += 1;
    minVal -= 1;
  }

  // Beri sedikit margin atas dan bawah agar garis grafik tidak mentok ke bingkai langit/lantai
  const margin = (maxVal - minVal) * 0.15 || 1;
  const displayMin = minVal - margin;
  const displayMax = maxVal + margin;

  // 2. Hitung koordinat (X, Y) untuk ke-15 titik data
  let points = [];
  let pathData = "";
  
  for (let i = 0; i < tempHistory.length; i++) {
    // Koordinat X menyebar proporsional dari kiri ke kanan sepanjang drawW
    let x = padX + (i / (tempHistory.length - 1)) * drawW;
    // Koordinat Y dibalik (karena titik 0 SVG dimulai dari pojok kiri atas)
    let y = (H - padY) - ((tempHistory[i] - displayMin) / (displayMax - displayMin)) * drawH;
    
    points.push({ x, y, val: tempHistory[i] });
    
    // Bangun baris perintah gambar SVG Path (M = Mulai, L = Garis Lanjut)
    if (i === 0) {
      pathData += `M ${x} ${y}`;
    } else {
      pathData += ` L ${x} ${y}`;
    }
  }

  // 3. Buat jalur penutup untuk efek warna gradien di bawah garis tren
  let areaData = pathData + ` L ${points[points.length - 1].x} ${H - padY} L ${points[0].x} ${H - padY} Z`;

  // 4. Suntikkan elemen grafis SVG baru ke dalam HTML secara Real-Time
  svg.innerHTML = `
    <defs>
      <linearGradient id="chart-glow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.0"/>
      </linearGradient>
    </defs>

    <line x1="${padX}" y1="${padY}" x2="${W - padX}" y2="${padY}" stroke="#334155" stroke-width="0.5" stroke-dasharray="4"/>
    <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="#475569" stroke-width="1"/>
    
    <path d="${areaData}" fill="url(#chart-glow)" />
    
    <path d="${pathData}" fill="none" stroke="#06b6d4" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    
    ${points.map((p, idx) => {
      const isLast = idx === points.length - 1;
      return `
        <circle cx="${p.x}" cy="${p.y}" r="${isLast ? '4' : '2'}" 
                fill="${isLast ? '#06b6d4' : '#1e293b'}" 
                stroke="#06b6d4" stroke-width="1.5" />
      `;
    }).join('')}
  `;
}