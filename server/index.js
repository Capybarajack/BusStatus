import 'dotenv/config'
import express from 'express'
import morgan from 'morgan'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { apiRouter } from './routes.js'

const app = express()
app.use(morgan('dev'))

app.use('/api', apiRouter)

// Serve built frontend in production
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const root = path.resolve(__dirname, '..')
const dist = path.join(root, 'dist')

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(dist))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'))
  })
}

const port = Number(process.env.PORT || 8787)
app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`)
})
