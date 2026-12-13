const pool = require('../config/db');

// POST /api/centres/:centreId/certificate   (form field name: certificate)
// One monthly milk quality certificate per upload.
async function uploadCertificate(req, res, next) {
  const centreId = Number(req.params.centreId);

  if (!Number.isInteger(centreId)) {
    return res.status(400).json({ error: 'centre id must be a whole number' });
  }

  try {
    const [centres] = await pool.query(
      'SELECT centre_id, centre_name FROM centres WHERE centre_id = ?',
      [centreId]
    );
    if (centres.length === 0) {
      return res.status(404).json({ error: `Centre ${centreId} does not exist` });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Attach a file in the field named certificate' });
    }

    res.status(201).json({
      message: 'Certificate uploaded',
      centre: centres[0].centre_name,
      file: {
        original_name: req.file.originalname, // shown back, not used on disk
        saved_name: req.file.filename,        // the name we gave it
        size_bytes: req.file.size,
        type: req.file.mimetype,
        path: req.file.path,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadCertificate };
