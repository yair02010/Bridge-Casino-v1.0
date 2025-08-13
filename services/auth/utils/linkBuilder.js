  const { BASE_URL } = require('../config/env')

  const norm = p => `${String(BASE_URL || '').replace(/\/+$/,'')}/${String(p || '').replace(/^\/+/,'')}`

  module.exports = {
    verifyEmailLink: t => norm(`/verify-email/${t}`),
    resetPasswordLink: t => norm(`/reset-password/${t}`)
  }
