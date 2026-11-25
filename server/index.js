import 'dotenv/config'
import bcrypt from 'bcryptjs'
import cookieParser from 'cookie-parser'
import express from 'express'
import jwt from 'jsonwebtoken'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPool, sql } from './db.js'

const app = express()
const port = Number(process.env.PORT || 3001)
const cookieName = 'guitarhero_session'
const categories = new Set([
  'Guitarras / Eléctrica',
  'Guitarras / Acústica',
  'Bajos',
  'Cuerdas',
  'Accesorios',
])

if (!process.env.SESSION_SECRET) {
  throw new Error('Falta configurar SESSION_SECRET en .env')
}

app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, isAdmin: Boolean(user.isAdmin) }
}

function issueSession(response, user) {
  const token = jwt.sign({ sub: user.id }, process.env.SESSION_SECRET, { expiresIn: '1d' })
  response.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  })
}

async function authenticate(request, response, next) {
  const token = request.cookies[cookieName]
  if (!token) {
    return response.status(401).json({ error: 'Inicia sesión para continuar.' })
  }

  try {
    const payload = jwt.verify(token, process.env.SESSION_SECRET)
    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      return response.status(401).json({ error: 'La sesión no es válida.' })
    }

    const pool = await getPool()
    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, payload.sub)
      .query('SELECT Id AS id, Name AS name, Email AS email, IsAdmin AS isAdmin FROM dbo.Users WHERE Id = @id')
    if (!result.recordset[0]) {
      return response.status(401).json({ error: 'La cuenta ya no está disponible.' })
    }

    request.user = publicUser(result.recordset[0])
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ error: 'La sesión venció. Inicia sesión de nuevo.' })
    }
    return next(error)
  }
}

function requireAdmin(request, response, next) {
  if (!request.user?.isAdmin) {
    return response.status(403).json({ error: 'Esta función es solo para administradores.' })
  }
  return next()
}

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function productInput(body) {
  const product = {
    sku: cleanText(body.sku, 60),
    brand: cleanText(body.brand, 100),
    name: cleanText(body.name, 160),
    category: cleanText(body.category, 60),
    description: cleanText(body.description, 2000),
    price: Number(body.price),
    stock: Number(body.stock),
    imageUrl: cleanText(body.imageUrl, 2048) || null,
    reserveEnabled: body.reserveEnabled === true,
  }

  if (!product.sku || !product.brand || !product.name || !categories.has(product.category)) {
    return { error: 'Completa SKU, marca, nombre y una categoría válida.' }
  }
  if (!Number.isFinite(product.price) || product.price <= 0 || !Number.isInteger(product.stock) || product.stock < 0) {
    return { error: 'El precio debe ser mayor a cero y las existencias un entero no negativo.' }
  }
  if (product.imageUrl) {
    try {
      if (!['http:', 'https:'].includes(new URL(product.imageUrl).protocol)) throw new Error()
    } catch {
      return { error: 'La imagen debe ser una URL HTTP o HTTPS válida.' }
    }
  }

  return { product }
}

function productQuery(request) {
  const query = request.query.category
  const hasCategory = typeof query === 'string' && categories.has(query)
  const statement = `
    SELECT CAST(Id AS NVARCHAR(36)) AS id, Sku AS sku, Brand AS brand, Name AS name,
      Category AS category, Description AS description, Price AS price, Stock AS stock,
      ImageUrl AS imageUrl, ReserveEnabled AS reserveEnabled
    FROM dbo.Products
    WHERE IsActive = 1${hasCategory ? ' AND Category = @category' : ''}
    ORDER BY CreatedAt DESC`
  return { statement, hasCategory, category: query }
}

app.get('/api/health', async (request, response, next) => {
  try {
    const pool = await getPool()
    await pool.request().query('SELECT 1 AS connected')
    response.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    next(error)
  }
})

app.get('/api/products', async (request, response, next) => {
  try {
    const pool = await getPool()
    const query = productQuery(request)
    const sqlRequest = pool.request()
    if (query.hasCategory) sqlRequest.input('category', sql.NVarChar(60), query.category)
    const result = await sqlRequest.query(query.statement)
    response.json(result.recordset)
  } catch (error) {
    next(error)
  }
})

app.get('/api/products/:id', async (request, response, next) => {
  try {
    const pool = await getPool()
    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, request.params.id)
      .query(`
        SELECT CAST(Id AS NVARCHAR(36)) AS id, Sku AS sku, Brand AS brand, Name AS name,
          Category AS category, Description AS description, Price AS price, Stock AS stock,
          ImageUrl AS imageUrl, ReserveEnabled AS reserveEnabled
        FROM dbo.Products WHERE Id = @id AND IsActive = 1`)
    if (!result.recordset[0]) return response.status(404).json({ error: 'No encontramos ese producto.' })
    return response.json(result.recordset[0])
  } catch (error) {
    if (error.name === 'RequestError' && request.params.id.length !== 36) {
      return response.status(404).json({ error: 'No encontramos ese producto.' })
    }
    return next(error)
  }
})

app.get('/api/auth/me', (request, response, next) => {
  if (!request.cookies[cookieName]) return response.json({ user: null })
  return authenticate(request, response, next)
}, (request, response) => {
  response.json({ user: request.user })
})

app.post('/api/auth/register', async (request, response, next) => {
  const name = cleanText(request.body.name, 120)
  const email = cleanText(request.body.email, 254).toLocaleLowerCase('en-US')
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 128) {
    return response.status(400).json({ error: 'Revisa tu nombre, correo y contraseña (mínimo 10 caracteres).' })
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const pool = await getPool()
    const result = await pool.request()
      .input('name', sql.NVarChar(120), name)
      .input('email', sql.NVarChar(254), email)
      .input('passwordHash', sql.NVarChar(255), passwordHash)
      .query(`
        INSERT INTO dbo.Users (Name, Email, PasswordHash)
        OUTPUT CAST(INSERTED.Id AS NVARCHAR(36)) AS id, INSERTED.Name AS name,
          INSERTED.Email AS email, INSERTED.IsAdmin AS isAdmin
        VALUES (@name, @email, @passwordHash)`)
    const user = publicUser(result.recordset[0])
    issueSession(response, user)
    return response.status(201).json({ user })
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
      return response.status(409).json({ error: 'Ya existe una cuenta con ese correo.' })
    }
    return next(error)
  }
})

app.post('/api/auth/login', async (request, response, next) => {
  const email = cleanText(request.body.email, 254).toLocaleLowerCase('en-US')
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  try {
    const pool = await getPool()
    const result = await pool.request()
      .input('email', sql.NVarChar(254), email)
      .query('SELECT CAST(Id AS NVARCHAR(36)) AS id, Name AS name, Email AS email, PasswordHash AS passwordHash, IsAdmin AS isAdmin FROM dbo.Users WHERE Email = @email')
    const user = result.recordset[0]
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ error: 'Correo o contraseña incorrectos.' })
    }
    const safeUser = publicUser(user)
    issueSession(response, safeUser)
    return response.json({ user: safeUser })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/auth/logout', (request, response) => {
  response.clearCookie(cookieName, { httpOnly: true, sameSite: 'strict', path: '/' })
  response.status(204).end()
})

app.get('/api/admin/users', authenticate, requireAdmin, async (request, response, next) => {
  try {
    const pool = await getPool()
    const result = await pool.request().query(`
      SELECT CAST(Id AS NVARCHAR(36)) AS id, Name AS name, Email AS email,
        IsAdmin AS isAdmin, CreatedAt AS createdAt
      FROM dbo.Users ORDER BY CreatedAt DESC`)
    response.json(result.recordset)
  } catch (error) {
    next(error)
  }
})

app.post('/api/admin/products', authenticate, requireAdmin, async (request, response, next) => {
  const validation = productInput(request.body)
  if (validation.error) return response.status(400).json({ error: validation.error })

  try {
    const product = validation.product
    const pool = await getPool()
    const result = await pool.request()
      .input('sku', sql.NVarChar(60), product.sku)
      .input('brand', sql.NVarChar(100), product.brand)
      .input('name', sql.NVarChar(160), product.name)
      .input('category', sql.NVarChar(60), product.category)
      .input('description', sql.NVarChar(2000), product.description)
      .input('price', sql.Decimal(12, 2), product.price)
      .input('stock', sql.Int, product.stock)
      .input('imageUrl', sql.NVarChar(2048), product.imageUrl)
      .input('reserveEnabled', sql.Bit, product.reserveEnabled)
      .query(`
        INSERT INTO dbo.Products (Sku, Brand, Name, Category, Description, Price, Stock, ImageUrl, ReserveEnabled)
        OUTPUT CAST(INSERTED.Id AS NVARCHAR(36)) AS id, INSERTED.Sku AS sku,
          INSERTED.Brand AS brand, INSERTED.Name AS name, INSERTED.Category AS category,
          INSERTED.Description AS description, INSERTED.Price AS price, INSERTED.Stock AS stock,
          INSERTED.ImageUrl AS imageUrl, INSERTED.ReserveEnabled AS reserveEnabled
        VALUES (@sku, @brand, @name, @category, @description, @price, @stock, @imageUrl, @reserveEnabled)`)
    return response.status(201).json(result.recordset[0])
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
      return response.status(409).json({ error: 'Ya existe un producto con ese SKU.' })
    }
    return next(error)
  }
})

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
app.use(express.static(path.join(projectRoot, 'dist')))
app.get('/{*path}', (request, response, next) => {
  if (request.path.startsWith('/api/')) return next()
  return response.sendFile(path.join(projectRoot, 'dist', 'index.html'))
})

app.use((error, request, response, next) => {
  console.error(error)
  if (response.headersSent) return next(error)
  return response.status(500).json({ error: 'Ocurrió un error interno. Revisa la conexión y los registros del servidor.' })
})

app.listen(port, '127.0.0.1', () => {
  console.log(`Guitar Hero API escuchando en http://127.0.0.1:${port}`)
})
