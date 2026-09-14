// Wraps an async route/middleware fn so rejected promises reach next(err)
// instead of crashing the process.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
