const { API_KEY, getPool, setCors, sendJson, parseBody } = require("./_db");

const VALID_SLOTS = ["P1", "P2", "P3", "P4"];

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return sendJson(res, 405, { success: false, message: "Gunakan metode POST" });
  }

  let body;
  try {
    body = parseBody(req);
  } catch (_) {
    return sendJson(res, 400, { success: false, message: "Format JSON tidak valid" });
  }

  const providedKey = body.api_key || req.headers["x-api-key"] || "";
  if (providedKey !== API_KEY) {
    return sendJson(res, 401, { success: false, message: "API key tidak valid" });
  }

  const rawThreshold = Number(body.threshold_cm);
  const threshold = Number.isFinite(rawThreshold) && rawThreshold > 0 ? rawThreshold : 15.0;

  let items = [];
  if (Array.isArray(body.slots)) {
    items = body.slots;
  } else if (body.slot_code) {
    items = [body];
  } else {
    return sendJson(res, 400, { success: false, message: "Data slot tidak ditemukan" });
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    let updatedCount = 0;

    for (const item of items) {
      const code = String(item.slot_code || "").trim().toUpperCase();
      if (!VALID_SLOTS.includes(code)) continue;

      const numDist = Number(item.distance_cm);
      const hasDist = item.distance_cm !== null && item.distance_cm !== undefined && Number.isFinite(numDist) && numDist > 0;
      const dist = hasDist ? Number(numDist.toFixed(2)) : null;

      let newStatus = "KOSONG";
      if (!hasDist) {
        newStatus = "INVALID";
      } else if (dist <= threshold) {
        newStatus = "TERISI";
      } else {
        newStatus = "KOSONG";
      }

      const curRes = await client.query(
        "SELECT status FROM parking_slots WHERE slot_code = $1 LIMIT 1",
        [code]
      );
      const prevStatus = curRes.rows.length > 0 ? curRes.rows[0].status : null;

      await client.query(
        `UPDATE parking_slots
         SET distance_cm = $1, status = $2, threshold_cm = $3, updated_at = NOW()
         WHERE slot_code = $4`,
        [dist, newStatus, threshold, code]
      );

      if (prevStatus && prevStatus !== newStatus) {
        let eventType = "PERUBAHAN";
        if (prevStatus === "KOSONG" && newStatus === "TERISI") eventType = "MASUK";
        else if (prevStatus === "TERISI" && newStatus === "KOSONG") eventType = "KELUAR";

        await client.query(
          `INSERT INTO parking_logs (slot_code, previous_status, current_status, distance_cm, event_type, created_at)
           VALUES ($1, $2, $3, $4, $5, NOW())`,
          [code, prevStatus, newStatus, dist, eventType]
        );
      }

      updatedCount++;
    }

    await client.query("COMMIT");
    return sendJson(res, 200, {
      success: true,
      message: `Berhasil memperbarui ${updatedCount} slot`,
      threshold_cm: threshold,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    await client.query("ROLLBACK");
    return sendJson(res, 500, { success: false, message: "Kesalahan server: " + err.message });
  } finally {
    client.release();
  }
};