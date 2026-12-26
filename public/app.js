const USE_BACKEND_API = true;
const USE_MQTT = true;
const MQTT_WS_URL = "wss://broker.emqx.io:8084/mqtt";
const MQTT_TOPIC = "siparkir/kelompok4/status";

const API_BASE = "/api";
const POLL_MS = 10000; // Diperpanjang ke 10 detik agar tidak memicu DDoS Mitigation Vercel

let thresholdCm = 15.0;
let espOnline = false;
let lastMqttMs = 0;
let peakRange = "today";

let slotsData = [
  { slot_code: "P1", slot_name: "Slot Parkir 1", distance_cm: 24.0, status: "KOSONG", updated_at: nowStr() },
  { slot_code: "P2", slot_name: "Slot Parkir 2", distance_cm: 23.5, status: "KOSONG", updated_at: nowStr() },
  { slot_code: "P3", slot_name: "Slot Parkir 3", distance_cm: 24.2, status: "KOSONG", updated_at: nowStr() },
  { slot_code: "P4", slot_name: "Slot Parkir 4", distance_cm: 22.8, status: "KOSONG", updated_at: nowStr() },
];

let logsData = [
  { text: "Dashboard Smart Parking 4 Slot siap digunakan", time: nowStr() },
];

let localHourly = Array.from({ length: 24 }, (_, h) => ({
  hour: h,
  label: `${String(h).padStart(2, "0")}:00`,
  entries: [8, 9, 10, 12, 13, 16, 17].includes(h) ? (h === 10 || h === 17 ? 6 : 3) : 0,
}));

function nowStr() {
  return new Date().toLocaleTimeString("id-ID", { hour12: false });
}

function classifyDistance(dist) {
  if (dist === null || dist === undefined || Number.isNaN(Number(dist)) || Number(dist) <= 0) {
    return "INVALID";
  }
  return Number(dist) <= thresholdCm ? "TERISI" : "KOSONG";
}

function pushLog(text, time = nowStr()) {
  logsData.unshift({ text, time });
  if (logsData.length > 40) logsData.pop();
  renderLogs();
}

function recordLocalEntry() {
  const h = new Date().getHours();
  if (localHourly[h]) {
    localHourly[h].entries += 1;
  }
}

function renderTopAndKpi() {
  const espBadge = document.getElementById("espBadge");
  const sysBadge = document.getElementById("sysBadge");
  const modeBadge = document.getElementById("modeBadge");

  if (espOnline) {
    espBadge.textContent = "ESP32: Terhubung";
    espBadge.className = "chip chip-ok";
    sysBadge.textContent = "Sistem: Normal";
    sysBadge.className = "chip chip-neutral";
  } else {
    espBadge.textContent = "ESP32: Terputus";
    espBadge.className = "chip chip-bad";
    sysBadge.textContent = "Sistem: Menunggu Data";
    sysBadge.className = "chip chip-bad";
  }

  modeBadge.textContent = USE_MQTT ? "Mode: MQTT Real-time" : (USE_BACKEND_API ? "Mode: API Database" : "Mode: Simulasi");
  document.getElementById("lastSyncText").textContent = `Sinkron: ${nowStr()}`;

  const total = slotsData.length;
  const occupied = slotsData.filter((s) => s.status === "TERISI").length;
  const empty = slotsData.filter((s) => s.status === "KOSONG").length;
  const pct = total > 0 ? Math.round((empty / total) * 100) : 0;

  document.getElementById("kpiTotal").textContent = total;
  document.getElementById("kpiEmpty").textContent = empty;
  document.getElementById("kpiOccupied").textContent = occupied;
  document.getElementById("kpiPercent").textContent = `${pct}%`;
  document.getElementById("kpiMeterFill").style.width = `${pct}%`;

  document.querySelectorAll(".th-val").forEach((el) => {
    el.textContent = thresholdCm;
  });
}

function renderDiagram() {
  const grid = document.getElementById("lotSlotsGrid");
  grid.innerHTML = slotsData
    .map((s) => {
      const isOcc = s.status === "TERISI";
      const distText = s.distance_cm !== null ? `${Number(s.distance_cm).toFixed(1)} cm` : "N/A";
      return `
        <div class="lot-box ${isOcc ? "is-occupied" : "is-empty"}">
          <span class="lot-code">${s.slot_code}</span>
          <span class="lot-status">${s.status}</span>
          <span class="lot-dist">Jarak: ${distText}</span>
        </div>
      `;
    })
    .join("");
}

function renderSlotCards() {
  const grid = document.getElementById("slotCardsGrid");
  grid.innerHTML = slotsData
    .map((s) => {
      const isOcc = s.status === "TERISI";
      return `
        <article class="slot-card ${isOcc ? "is-occupied" : ""}">
          <div class="slot-card-head">
            <strong>${s.slot_code}</strong>
            <span class="pill ${isOcc ? "pill-occupied" : "pill-empty"}">${s.status}</span>
          </div>
          <div class="slot-row">Jarak Sensor: <span>${s.distance_cm !== null ? `${Number(s.distance_cm).toFixed(1)} cm` : "Tidak valid"}</span></div>
          <div class="slot-row">Update Terakhir: <span>${s.updated_at}</span></div>
        </article>
      `;
    })
    .join("");
}

function renderPeakChart(hourlyList = localHourly) {
  const chart = document.getElementById("peakChart");
  const badge = document.getElementById("peakSummaryBadge");

  const maxVal = Math.max(...hourlyList.map((x) => x.entries ?? 0), 1);
  const peakObj = hourlyList.reduce(
    (best, cur) => ((cur.entries ?? 0) > (best.entries ?? 0) ? cur : best),
    hourlyList[0]
  );

  badge.textContent = `Jam Puncak: ${peakObj.label} (${peakObj.entries} masuk)`;

  chart.innerHTML = hourlyList
    .map((item) => {
      const val = item.entries ?? 0;
      const pct = val > 0 ? Math.max(Math.round((val / maxVal) * 100), 10) : 4;
      const isPeak = val > 0 && val === peakObj.entries;
      return `
        <div class="peak-col" title="${item.label} — ${val} kendaraan masuk">
          <span class="peak-val">${val}</span>
          <div class="peak-bar ${isPeak ? "is-peak" : ""}" style="height:${pct}%"></div>
          <span class="peak-lbl">${String(item.hour).padStart(2, "0")}</span>
        </div>
      `;
    })
    .join("");
}

function renderLogs() {
  const ul = document.getElementById("historyList");
  if (!logsData.length) {
    ul.innerHTML = `<li class="history-item"><span>Belum ada riwayat</span><time>-</time></li>`;
    return;
  }
  ul.innerHTML = logsData
    .map((item) => `<li class="history-item"><span>${item.text}</span><time>${item.time}</time></li>`)
    .join("");
}

function initSimControls() {
  const wrap = document.getElementById("simSliders");
  wrap.innerHTML = slotsData
    .map(
      (s) => `
      <div class="sim-box">
        <label for="rng-${s.slot_code}">
          <span>${s.slot_code}</span>
          <span id="val-${s.slot_code}">${s.distance_cm} cm</span>
        </label>
        <input id="rng-${s.slot_code}" type="range" min="2" max="35" step="0.5" value="${s.distance_cm}" />
      </div>
    `
    )
    .join("");

  slotsData.forEach((s) => {
    document.getElementById(`rng-${s.slot_code}`).addEventListener("input", (e) => {
      setLocalDistance(s.slot_code, parseFloat(e.target.value));
    });
  });
}

function syncSimSliders() {
  slotsData.forEach((s) => {
    const rng = document.getElementById(`rng-${s.slot_code}`);
    const lbl = document.getElementById(`val-${s.slot_code}`);
    if (rng && lbl && s.distance_cm !== null) {
      rng.value = s.distance_cm;
      lbl.textContent = `${Number(s.distance_cm).toFixed(1)} cm`;
    }
  });
}

function setLocalDistance(code, dist) {
  const slot = slotsData.find((s) => s.slot_code === code);
  if (!slot) return;

  const prev = slot.status;
  slot.distance_cm = Number(dist.toFixed(1));
  slot.status = classifyDistance(slot.distance_cm);
  slot.updated_at = nowStr();

  if (prev !== slot.status) {
    pushLog(`${slot.slot_code}: ${prev} → ${slot.status} (${slot.distance_cm} cm)`);
    if (slot.status === "TERISI") {
      recordLocalEntry();
    }
  }

  renderAll();
}

function renderAll() {
  renderTopAndKpi();
  renderDiagram();
  renderSlotCards();
  syncSimSliders();
  if (!USE_BACKEND_API) {
    renderPeakChart(localHourly);
  }
}

// ===== KONEKSI REAL-TIME MQTT (BEBAS BLOKIR 403 VERCEL) =====
function initMQTT() {
  if (!USE_MQTT || typeof mqtt === "undefined") return;

  const client = mqtt.connect(MQTT_WS_URL);

  client.on("connect", () => {
    client.subscribe(MQTT_TOPIC);
    pushLog("Terhubung ke MQTT broker.emqx.io");
  });

  client.on("message", (topic, message) => {
    try {
      const data = JSON.parse(message.toString());
      const code = data.slot_code || data.slot;
      const dist = Number(data.distance_cm);
      if (!code) return;

      lastMqttMs = Date.now();
      espOnline = true;

      const slot = slotsData.find((s) => s.slot_code === code);
      if (slot) {
        const prev = slot.status;
        slot.distance_cm = Number.isFinite(dist) ? Number(dist.toFixed(1)) : slot.distance_cm;
        slot.status = data.status || classifyDistance(slot.distance_cm);
        slot.updated_at = nowStr();

        if (prev !== slot.status) {
          pushLog(`[MQTT] ${slot.slot_code}: ${prev} → ${slot.status} (${slot.distance_cm} cm)`);
          if (slot.status === "TERISI") {
            recordLocalEntry();
          }
        }
      }
      renderAll();
    } catch (_) {}
  });
}

async function pollBackend() {
  if (!USE_BACKEND_API) return;
  try {
    const [slotsRes, histRes, peakRes] = await Promise.all([
      fetch(`${API_BASE}/get_slots.php`, { cache: "no-store" }),
      fetch(`${API_BASE}/get_history.php?limit=25`, { cache: "no-store" }),
      fetch(`${API_BASE}/get_peak_hours.php?range=${encodeURIComponent(peakRange)}`, { cache: "no-store" }),
    ]);

    const slotsJson = await slotsRes.json();
    const mqttFresh = USE_MQTT && (Date.now() - lastMqttMs < 20000);

    // Jika MQTT sedang aktif & fresh, jangan timpa data live dengan data lama dari DB
    if (!mqttFresh && slotsJson.success && Array.isArray(slotsJson.slots)) {
      slotsData = slotsJson.slots;
      espOnline = Boolean(slotsJson.esp32_online);
      if (typeof slotsJson.threshold_cm === "number") {
        thresholdCm = slotsJson.threshold_cm;
        document.getElementById("thresholdInput").value = thresholdCm;
      }
    }

    const histJson = await histRes.json();
    if (!mqttFresh && histJson.success && Array.isArray(histJson.history)) {
      logsData = histJson.history.map((h) => ({
        text: `${h.slot_code}: ${h.previous_status ?? "-"} → ${h.current_status} (${h.distance_cm ?? "-"} cm)`,
        time: h.created_at,
      }));
      renderLogs();
    }

    const peakJson = await peakRes.json();
    if (peakJson.success && Array.isArray(peakJson.hourly)) {
      renderPeakChart(peakJson.hourly);
    }

    renderAll();
  } catch (_) {
    if (!USE_MQTT || (Date.now() - lastMqttMs >= 20000)) {
      espOnline = false;
      renderTopAndKpi();
    }
  }
}

document.getElementById("saveThresholdBtn").addEventListener("click", () => {
  const val = parseFloat(document.getElementById("thresholdInput").value);
  if (!Number.isNaN(val) && val > 0) {
    thresholdCm = val;
    slotsData.forEach((s) => {
      s.status = classifyDistance(s.distance_cm);
    });
    pushLog(`Threshold diubah menjadi ${thresholdCm} cm`);
    renderAll();
  }
});

document.getElementById("peakRangeSelect").addEventListener("change", (e) => {
  peakRange = e.target.value;
  if (USE_BACKEND_API) {
    pollBackend();
  } else {
    renderPeakChart(localHourly);
  }
});

document.getElementById("clearLogBtn").addEventListener("click", () => {
  logsData = [];
  renderLogs();
});

document.getElementById("simDisconnectBtn").addEventListener("click", (e) => {
  espOnline = !espOnline;
  e.target.textContent = espOnline ? "Simulasi ESP32 Terputus" : "Simulasi ESP32 Terhubung";
  pushLog(espOnline ? "Koneksi ESP32 kembali aktif" : "Koneksi ESP32 terputus");
  renderTopAndKpi();
});

document.getElementById("simEmptyAllBtn").addEventListener("click", () => {
  slotsData.forEach((s) => setLocalDistance(s.slot_code, 24.0));
});

document.getElementById("simFullAllBtn").addEventListener("click", () => {
  slotsData.forEach((s) => setLocalDistance(s.slot_code, 8.0));
});

initSimControls();
renderLogs();
renderAll();
initMQTT();

if (USE_BACKEND_API) {
  pollBackend();
  setInterval(pollBackend, POLL_MS);
}