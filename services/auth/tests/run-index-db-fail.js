    process.on('unhandledRejection', () => process.exit(1))
    process.on('uncaughtException', () => process.exit(1))
    const { start } = require('../index')
    start(0, process.env.MONGO_URI)
