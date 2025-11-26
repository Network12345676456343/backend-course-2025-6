const http = require('http')
const fs = require('fs')
const { program } = require('commander')

program
  .requiredOption('-h, --host <host>')
  .requiredOption('-p, --port <port>')
  .requiredOption('-c, --cache <path>')
  .parse()

const opts = program.opts()

if (!fs.existsSync(opts.cache)) {
  fs.mkdirSync(opts.cache, { recursive: true })
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end('Server works')
})

server.listen(opts.port, opts.host, () => {
  console.log(`Server running at http://${opts.host}:${opts.port}`)
})
