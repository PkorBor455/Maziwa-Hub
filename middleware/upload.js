require('dotenv').config({ quiet: true });
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
fs.mkdirSync(uploadDir, { recursive: true });

// The only file types a centre may send. The extension we save is ours, not the client's.
const ALLOWED_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    // A new name every time: centre + time + random bytes + our own extension.
    const ext = ALLOWED_TYPES[file.mimetype] || '.bin';
    const newName = `certificate-c${req.params.centreId}-${Date.now()}-${crypto
      .randomBytes(6)
      .toString('hex')}${ext}`;
    cb(null, newName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES[file.mimetype]) {
      const err = new Error('Only PDF, JPG and PNG files are allowed');
      err.status = 400;
      return cb(err);
    }
    // Keep the original name only to show it back; it is never used as a path.
    file.originalname = path.basename(file.originalname);
    return cb(null, true);
  },
});

module.exports = { upload, uploadDir, ALLOWED_TYPES };
