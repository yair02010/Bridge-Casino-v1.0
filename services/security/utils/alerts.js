    const SecurityAlert = require('../models/SecurityAlert')

    const createAlert = async (data) => {
    const doc = await SecurityAlert.create(data)
    return doc
    }

    module.exports = { createAlert }
