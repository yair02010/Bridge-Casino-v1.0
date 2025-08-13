    const { spawnSync } = require('child_process')
    const path = require('path')

    it('db fail path exits non-zero', () => {
    const p = spawnSync(process.execPath, [path.join(__dirname,'run-index-db-fail.js')], {
        env: { ...process.env, MONGO_URI: 'mongodb://0.0.0.0:27018/doesnt_exist' }
    })
    expect(p.status).not.toBe(0)
    })
