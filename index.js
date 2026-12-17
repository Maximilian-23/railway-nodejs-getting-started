const express = require('express')
const path = require('path')
const crypto = require('crypto')
const { Pool } = require('pg')

const port = process.env.PORT || 5006

// Railway sets DATABASE_URL when it is referenced from the Postgres service.
// The internal network (*.railway.internal) does not use SSL; the public TCP proxy does.
const databaseUrl = process.env.DATABASE_URL || ''
const useSsl = !/\.railway\.internal|@(localhost|127\.0\.0\.1)[:/]/.test(databaseUrl)
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false
})
// Without this handler, a dropped idle connection would crash the app
pool.on('error', (err) => console.error('Idle database connection error:', err.message))

// Returns 10 random alphanumeric characters
function getRandomString () {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = ''
  for (let i = 0; i < 10; i++) {
    result += chars[crypto.randomInt(chars.length)]
  }
  return result
}

const app = express()

app.use(express.static(path.join(__dirname, 'public')))
app.set('views', path.join(__dirname, 'views'))
app.set('view engine', 'ejs')

app.get('/', (req, res) => {
  console.log(`Rendering 'pages/index' for route '/'`)
  res.render('pages/index')
})

app.get('/database', async (req, res) => {
  console.log('database() was called - Max Martinez')
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS table_timestamp_and_random_string (tick timestamp, random_string varchar(50))')
    await pool.query('INSERT INTO table_timestamp_and_random_string VALUES (now(), $1)', [getRandomString()])
    const result = await pool.query('SELECT tick::text AS tick, random_string FROM table_timestamp_and_random_string ORDER BY tick')
    res.render('pages/db', { results: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).send('Database error: see the application logs')
  }
})

const server = app.listen(port, () => {
  console.log(`Listening on ${port}`)
})

server.keepAliveTimeout = 95 * 1000

process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received: gracefully shutting down')
  if (server) {
    server.close(() => {
      console.log('HTTP server closed')
    })
  }
})
