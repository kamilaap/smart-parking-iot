const { getPool, setCors, sendJson } = require("./_db");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") {
    return sendJson(res, 405, { success: false, message: "Gunakan metode GET" });
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT
        id,
        slot_code,
        slot_name,
        distance_cm,
        status,
        threshold_cm,
        TO_CHAR(updated_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS') AS updated_at_wib,
        EXTRACT(EPOCH FROM (NOW() - updated_at)) AS seconds_ago
      FROM parking_slots
      ORDER BY CASE slot_code
        WHEN 'P1' THEN 1
        WHEN 'P2' THEN 2
        WHEN 'P3' THEN 3
        WHEN 'P4' THEN 4
        ELSE 5
      END
    `);

    let occupied = 0;
    let empty = 0;
    let minSecondsAgo = Infinity;
    let latestTime = null;

    const slots = rows.map((r) => {
      if (r.status === "TERISI") occupied++;
      else if (r.status === "KOSONG") empty++;

      const sec = Number(r.seconds_ago);
      if (Number.isFinite(sec) && sec < minSecondsAgo) {
        minSecondsAgo = sec;
        latestTime = r.updated_at_wib;
      }

      return {
        id: r.id,
        slot_code: r.slot_code,
        slot_name: r.slot_name,
        distance_cm: r.distance_cm !== null ? Number(r.distance_cm) : null,
        status: r.status,
        threshold_cm: Number(r.threshold_cm),
        updated_at: r.updated_at_wib || "-",
      };
    });

    const total = slots.length;
    const esp32Online = minSecondsAgo <= 20;
    const availabilityPercent = total > 0 ? Math.round((empty / total) * 100) : 0;
    const thresholdCm = slots.length > 0 ? slots[0].threshold_cm : 15.0;

    return sendJson(res, 200, {
      success: true,
      esp32_online: esp32Online,
      last_update: latestTime,
      threshold_cm: thresholdCm,
      summary: {
        total_slots: total,
        empty_slots: empty,
        occupied_slots: occupied,
        availability_percent: availabilityPercent,
      },
      slots,
    });
  } catch (err) {
    return sendJson(res, 500, { success: false, message: err.message });
  }
};