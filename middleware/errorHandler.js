// 404 for unknown routes.
function notFound(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

// Central error handler. Any thrown error or rejected promise ends here,
// so the client always gets an answer instead of waiting forever.
function errorHandler(err, req, res, next) {
  // Multer reports an oversized file with this code, not with a status.
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is larger than 2 MB' });
  }

  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Something went wrong on the server' });
}

module.exports = { notFound, errorHandler };
