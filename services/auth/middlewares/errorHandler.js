    module.exports = (err, _req, res, _next) => {
    const isTest = (process.env.NODE_ENV || '').toLowerCase() === 'test'
    if (!isTest) {
        if (err && err.stack) console.error('[ERROR]', err.stack)
        else if (err && err.message) console.error('[ERROR]', err.message)
        else console.error('[ERROR]', err)
    }
    const status = err?.status || 500
    res.status(status).json({ message: err?.message || 'Internal Server Error' })
    }
