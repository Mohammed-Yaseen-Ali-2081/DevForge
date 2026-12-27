const http = require('http')
const app = require('./app')
const config = require('./config/env')
const prisma = require('./config/prisma')
const { initSocket } = require('./socket')

const server = http.createServer(app)
const io = initSocket(server)
app.set('io', io)

async function start() {
  try {
    await prisma.$connect()
    server.listen(config.port, () => {
      console.log(`DevForge backend listening on http://localhost:${config.port}`)
    })
  } catch (err) {
    console.error('Failed to start DevForge backend:', err)
    process.exit(1)
  }
}

async function shutdown() {
  await prisma.$disconnect()
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

if (require.main === module) {
  start()
}

module.exports = { server, io }
