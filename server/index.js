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

app.get('/api/cart', authenticate, async (request, response, next) => {
  try {
    const pool = await getPool()
    const result = await pool.request()
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .query(`
        SELECT CAST(p.Id AS NVARCHAR(36)) AS id, p.Sku AS sku, p.Brand AS brand,
          p.Name AS name, p.Category AS category, p.Description AS description,
          p.Price AS price, p.Stock AS stock, p.ImageUrl AS imageUrl,
          p.ReserveEnabled AS reserveEnabled, c.Quantity AS quantity
        FROM dbo.CartItems c
        INNER JOIN dbo.Products p ON p.Id = c.ProductId AND p.IsActive = 1
        WHERE c.UserId = @userId
        ORDER BY c.CreatedAt`)
    return response.json(result.recordset)
  } catch (error) {
    return next(error)
  }
})

app.post('/api/cart/items', authenticate, async (request, response, next) => {
  const productId = request.body.productId
  if (typeof productId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
    return response.status(400).json({ error: 'Selecciona un producto válido.' })
  }

  let transaction
  try {
    const pool = await getPool()
    transaction = new sql.Transaction(pool)
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE)
    const productResult = await new sql.Request(transaction)
      .input('productId', sql.UniqueIdentifier, productId)
      .query('SELECT Stock AS stock FROM dbo.Products WITH (UPDLOCK, HOLDLOCK) WHERE Id = @productId AND IsActive = 1')
    const product = productResult.recordset[0]
    if (!product) {
      await transaction.rollback()
      return response.status(404).json({ error: 'No encontramos ese producto.' })
    }
    if (product.stock < 1) {
      await transaction.rollback()
      return response.status(409).json({ error: 'Este producto no tiene existencias.' })
    }

    const cartResult = await new sql.Request(transaction)
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .input('productId', sql.UniqueIdentifier, productId)
      .query('SELECT Quantity AS quantity FROM dbo.CartItems WITH (UPDLOCK, HOLDLOCK) WHERE UserId = @userId AND ProductId = @productId')
    const currentQuantity = cartResult.recordset[0]?.quantity || 0
    const quantity = Math.min(product.stock, currentQuantity + 1)
    const cartRequest = new sql.Request(transaction)
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .input('productId', sql.UniqueIdentifier, productId)
      .input('quantity', sql.Int, quantity)
    if (currentQuantity) {
      await cartRequest.query('UPDATE dbo.CartItems SET Quantity = @quantity WHERE UserId = @userId AND ProductId = @productId')
    } else {
      await cartRequest.query('INSERT INTO dbo.CartItems (UserId, ProductId, Quantity) VALUES (@userId, @productId, @quantity)')
    }
    await transaction.commit()
    return response.status(201).json({ quantity })
  } catch (error) {
    if (transaction) {
      try {
        await transaction.rollback()
      } catch (rollbackError) {
        console.error(rollbackError)
      }
    }
    return next(error)
  }
})

app.patch('/api/cart/items/:productId', authenticate, async (request, response, next) => {
  const { productId } = request.params
  const quantity = Number(request.body.quantity)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)
    || !Number.isInteger(quantity) || quantity < 1) {
    return response.status(400).json({ error: 'Selecciona una cantidad y un producto válidos.' })
  }

  try {
    const pool = await getPool()
    const result = await pool.request()
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .input('productId', sql.UniqueIdentifier, productId)
      .input('quantity', sql.Int, quantity)
      .query(`
        UPDATE c SET Quantity = @quantity
        FROM dbo.CartItems c
        INNER JOIN dbo.Products p ON p.Id = c.ProductId AND p.IsActive = 1
        WHERE c.UserId = @userId AND c.ProductId = @productId AND p.Stock >= @quantity;
        SELECT @@ROWCOUNT AS updated`)
    if (!result.recordset[0].updated) {
      return response.status(409).json({ error: 'No se pudo actualizar la cantidad. Revisa las existencias del producto.' })
    }
    return response.json({ quantity })
  } catch (error) {
    return next(error)
  }
})

app.delete('/api/cart/items/:productId', authenticate, async (request, response, next) => {
  const { productId } = request.params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
    return response.status(400).json({ error: 'Selecciona un producto válido.' })
  }
  try {
    const pool = await getPool()
    await pool.request()
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .input('productId', sql.UniqueIdentifier, productId)
      .query('DELETE FROM dbo.CartItems WHERE UserId = @userId AND ProductId = @productId')
    return response.status(204).end()
  } catch (error) {
    return next(error)
  }
})

app.post('/api/checkout/complete', authenticate, async (request, response, next) => {
  const { orderId } = request.body
  if (!orderId) {
    return response.status(400).json({ error: 'Falta el identificador de la orden de PayPal.' })
  }

  let transaction
  try {
    const pool = await getPool()
    transaction = new sql.Transaction(pool)
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE)

    const cartResult = await new sql.Request(transaction)
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .query(`
        SELECT c.ProductId AS productId, c.Quantity AS quantity, p.Stock AS stock, p.Name AS name
        FROM dbo.CartItems c WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.Products p WITH (UPDLOCK, HOLDLOCK) ON p.Id = c.ProductId AND p.IsActive = 1
        WHERE c.UserId = @userId`)

    const items = cartResult.recordset
    if (items.length === 0) {
      await transaction.rollback()
      return response.status(400).json({ error: 'Tu carrito está vacío.' })
    }

    for (const item of items) {
      if (item.stock < item.quantity) {
        await transaction.rollback()
        return response.status(409).json({ error: `Sin existencias suficientes para ${item.name}.` })
      }
      await new sql.Request(transaction)
        .input('productId', sql.UniqueIdentifier, item.productId)
        .input('quantity', sql.Int, item.quantity)
        .query('UPDATE dbo.Products SET Stock = Stock - @quantity WHERE Id = @productId')
    }

    await new sql.Request(transaction)
      .input('userId', sql.UniqueIdentifier, request.user.id)
      .query('DELETE FROM dbo.CartItems WHERE UserId = @userId')

    await transaction.commit()
    return response.status(200).json({ ok: true, orderId })
  } catch (error) {
    if (transaction) {
      try {
        await transaction.rollback()
      } catch (rollbackError) {
        console.error(rollbackError)
      }
    }
    return next(error)
  }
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