const { getPool, setCors, sendJson } = require("./_db");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") {
    return sendJson(res, 405, { success: false, message: "Gunakan metode GET" });
  }

  const range = req.query.range === "7days" ? "7days" : "today";
  const dateFilter =
    range === "7days"
      ? "(created_at AT TIME ZONE 'Asia/Jakarta') >= ((NOW() AT TIME ZONE 'Asia/Jakarta') - INTERVAL '7 days')"
      : "DATE(created_at AT TIME ZONE 'Asia/Jakarta') = DATE(NOW() AT TIME ZONE 'Asia/Jakarta')";

  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT
        EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Jakarta'))::INT AS jam,
        COUNT(*)::INT AS total_masuk
      FROM parking_logs
      WHERE current_status = 'TERISI'
        AND ${dateFilter}
      GROUP BY jam
      ORDER BY jam ASC
    `);

    const countsByHour = Array(24).fill(0);
    for (const r of rows) {
      if (r.jam >= 0 && r.jam < 24) {
        countsByHour[r.jam] = Number(r.total_masuk);
      }
    }

    let peakHour = 0;
    let peakEntries = -1;
    let totalEntries = 0;

    const hourly = countsByHour.map((cnt, h) => {
      totalEntries += cnt;
      if (cnt > peakEntries) {
        peakEntries = cnt;
        peakHour = h;
      }
      return {
        hour: h,
        label: `${String(h).padStart(2, "0")}:00`,
        entries: cnt,
      };
    });

    return sendJson(res, 200, {
      success: true,
      range,
      total_entries: totalEntries,
      peak_hour: `${String(peakHour).padStart(2, "0")}:00`,
      peak_entries: Math.max(0, peakEntries),
      hourly,
    });
  } catch (err) {
    return sendJson(res, 500, { success: false, message: err.message });
  }
};