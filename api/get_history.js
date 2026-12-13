const { getPool, setCors, sendJson } = require("./_db");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") {
    return sendJson(res, 405, { success: false, message: "Gunakan metode GET" });
  }

  const rawLimit = parseInt(req.query.limit || "25", 10);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 25;

  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT
         id,
         slot_code,
         previous_status,
         current_status,
         distance_cm,
         event_type,
         TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS created_at
       FROM parking_logs
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    return sendJson(res, 200, {
      success: true,
      history: rows,
    });
  } catch (err) {
    return sendJson(res, 500, { success: false, message: err.message });
  }
};