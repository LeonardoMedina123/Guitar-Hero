import { useEffect, useMemo, useState } from 'react'
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js'
import './App.css'

const categories = [
  'Guitarras / Eléctrica',
  'Guitarras / Acústica',
  'Bajos',
  'Cuerdas',
  'Accesorios',
]

const money = (amount, decimals = 2) =>
  `$${Number(amount).toLocaleString('es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`

async function api(url, options = {}) {
  let response
  try {
    response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error('No se pudo conectar con la API. Inicia la aplicación con npm run dev.')
  }
  if (response.status === 204) return null
  const body = await response.text()
  let result
  try {
    if (!body) throw new Error()
    result = JSON.parse(body)
  } catch {
    throw new Error(response.ok
      ? 'El servidor devolvió una respuesta vacía o no válida.'
      : 'La API no respondió correctamente. Inicia la aplicación con npm run dev.')
  }
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la solicitud.')
  return result
}

const routeForPath = (path) => {
  const name = path.split('/').pop()?.replace(/\.html$/, '') || 'index'
  return name === 'index' ? 'index' : name
}

function Brand({ admin = false }) {
  return (
    <a className={`brand${admin ? ' admin-brand' : ''}`} href={admin ? '/admin-dashboard.html' : '/index.html'}>
      <span className="brand-mark">GH</span>
      <span>Guitar<span className="brand-light">Hero</span>{admin && <small>ADMIN</small>}</span>
    </a>
  )
}

function Header({ route, cartCount, search, setSearch, user }) {
  const admin = route.startsWith('admin-')
  const nav = admin
    ? [['admin-dashboard', 'Resumen'], ['admin-inventario', 'Productos'], ['admin-clientes', 'Usuarios']]
    : [
        ['index', 'Inicio'],
        ['catalogo', 'Guitarras'],
        ['bajos', 'Bajos'],
        ['cuerdas', 'Cuerdas'],
        ['accesorios', 'Accesorios'],
      ]

  return (
    <header className={`site-header${admin ? ' admin-header' : ''}`}>
      <Brand admin={admin} />
      <nav className="main-nav" aria-label={admin ? 'Administración' : 'Navegación principal'}>
        {nav.map(([href, label]) => {
          const target = href === 'bajos' ? '/catalogo.html?categoria=Bajos'
            : href === 'cuerdas' ? '/catalogo.html?categoria=Cuerdas'
              : href === 'accesorios' ? '/catalogo.html?categoria=Accesorios'
                : `/${href === 'index' ? 'index' : href}.html`
          const active = route === href || (href === 'catalogo' && route === 'producto')
          return <a className={active ? 'active' : ''} href={target} key={href}>{label}</a>
        })}
      </nav>
      <div className="header-actions">
        {!admin && <label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Buscar productos" placeholder="Buscar productos" value={search} onChange={(event) => setSearch(event.target.value)} /></label>}
        {!admin && <a className="header-link" href="/carrito.html"><span className="header-icon" aria-hidden="true">▱</span><span>Carrito <b className="count">{cartCount}</b></span></a>}
        {admin
          ? <a className="header-link admin-user" href="/cuenta.html"><span className="avatar">{user?.name?.slice(0, 1).toLocaleUpperCase('es-MX')}</span><span>{user?.name}</span></a>
          : <a className="header-link" href="/cuenta.html"><span className="header-icon" aria-hidden="true">◉</span><span>{user ? user.name : 'Mi cuenta'}</span></a>}
      </div>
    </header>
  )
}

function Footer() {
  return <footer className="site-footer"><span>Actualizado 25/11/2026</span><span>v1.0.0</span></footer>
}

function ProductCard({ product, home = false }) {
  return (
    <article className="product-card">
      <a className="product-photo" href={`/producto.html?id=${encodeURIComponent(product.id)}`}>
        {product.imageUrl
          ? <img src={product.imageUrl} alt={`${product.brand} ${product.name}`} />
          : <span className="product-image-empty" aria-hidden="true">♫</span>}
        {product.reserveEnabled && <span className="product-tag">APARTADO 20%</span>}
      </a>
      <div className="product-info">
        <p className="product-category">{product.brand} · {product.category}</p>
        <h3><a href={`/producto.html?id=${encodeURIComponent(product.id)}`}>{product.name}</a></h3>
        <p className="product-meta">{product.stock > 0 ? `${product.stock} disponibles` : 'Sin existencias'}</p>
        <div className="product-bottom">
          <span className="price">{money(product.price)} <small>MXN</small></span>
          {home
            ? <a className="icon-action" href={`/producto.html?id=${encodeURIComponent(product.id)}`} aria-label={`Ver ${product.name}`}>↗</a>
            : <a className="button button-dark" href={`/producto.html?id=${encodeURIComponent(product.id)}`}>Ver detalle</a>}
        </div>
      </div>
    </article>
  )
}

function HomePage({ products }) {
  const featured = products.slice(0, 3)
  return (
    <main>
      <section className="hero">
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="eyebrow eyebrow-light">Guitar Hero</p>
          <h1>Tu próximo<br />sonido empieza aquí.</h1>
          <p className="hero-copy">Encuentra guitarras, bajos, cuerdas y accesorios en nuestro catálogo.</p>
          <a className="button button-coral" href="/catalogo.html">Explorar productos <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <section className="section-wrap home-categories">
        <div className="section-heading"><div><p className="eyebrow">Encuentra lo que buscas</p><h2>Categorías</h2></div></div>
        <div className="category-grid">
          {[
            ['01', '🎸', 'Guitarras eléctricas', 'Guitarras / Eléctrica'],
            ['02', '🪕', 'Guitarras acústicas', 'Guitarras / Acústica'],
            ['03', '🎸', 'Bajos', 'Bajos'],
            ['04', '♫', 'Cuerdas', 'Cuerdas'],
            ['05', '＋', 'Accesorios', 'Accesorios'],
          ].map(([number, emoji, label, category]) => (
            <a className="category-tile" href={`/catalogo.html?categoria=${encodeURIComponent(category)}`} key={number}>
              <span className="category-number">{number}</span><span className="category-emoji" aria-hidden="true">{emoji}</span>
              <span className="category-name">{label}</span><span className="category-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>
      <section className="section-wrap featured-section">
        <div className="section-heading"><div><p className="eyebrow">Catálogo</p><h2>Productos disponibles</h2></div><a className="text-link" href="/catalogo.html">Ver todos →</a></div>
        {featured.length
          ? <div className="product-grid product-grid-home">{featured.map((product) => <ProductCard home key={product.id} product={product} />)}</div>
          : <p className="empty-state">Todavía no hay productos publicados. Vuelve pronto para ver las novedades.</p>}
      </section>
    </main>
  )
}

function CatalogPage({ products, search, initialCategory }) {
  const [sort, setSort] = useState('newest')
  const [category, setCategory] = useState(initialCategory)
  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-MX')
    return products
      .filter((product) => !category || product.category === category)
      .filter((product) => `${product.brand} ${product.name} ${product.category}`.toLocaleLowerCase('es-MX').includes(query))
      .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0)
  }, [products, category, search, sort])
  const title = category || 'Todos los productos'

  return (
    <main className="page-shell">
      <div className="page-title-row"><div><p className="eyebrow">Catálogo</p><h1>{title}</h1></div><p className="title-aside">{visibleProducts.length} productos</p></div>
      <div className="catalog-layout">
        <aside className="filter-panel">
          <div className="filter-title"><h2>Categorías</h2></div>
          <fieldset>
            <label className="check-row"><input type="radio" name="category" checked={!category} onChange={() => setCategory('')} /> Todas</label>
            {categories.map((item) => <label className="check-row" key={item}><input type="radio" name="category" checked={category === item} onChange={() => setCategory(item)} /> {item}</label>)}
          </fieldset>
        </aside>
        <section className="catalog-results">
          <div className="results-toolbar"><span>{visibleProducts.length} resultados</span><label>Ordenar por <select aria-label="Ordenar productos" value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Más recientes</option><option value="low">Precio menor</option><option value="high">Precio mayor</option></select></label></div>
          {visibleProducts.length
            ? <div className="product-grid catalog-grid">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}</div>
            : <p className="empty-state" role="status">No hay productos en esta categoría todavía.</p>}
        </section>
      </div>
    </main>
  )
}

function ProductPage({ product, addToCart, cartError, userLoaded }) {
  if (!product) {
    return <main className="page-shell"><div className="page-title-row"><div><p className="eyebrow">Producto</p><h1>No encontramos ese producto</h1></div></div><a className="text-link" href="/catalogo.html">← Volver al catálogo</a></main>
  }
  return (
    <main className="page-shell">
      <div className="breadcrumb"><a href="/catalogo.html">← Volver al catálogo</a><span>/</span><span>{product.name}</span></div>
      <section className="product-detail">
        <div className="detail-image">{product.imageUrl ? <img src={product.imageUrl} alt={`${product.brand} ${product.name}`} /> : <span className="product-image-empty" aria-hidden="true">♫</span>}</div>
        <div className="detail-info">
          <p className="eyebrow">{product.brand} · {product.category}</p><h1>{product.name}</h1><p className="detail-sku">SKU {product.sku} · {product.stock > 0 ? `${product.stock} disponibles` : 'Sin existencias'}</p>
          <div className="detail-price">{money(product.price)} <small>MXN</small></div>
          <p className="detail-description">{product.description || 'Consulta con nuestro equipo si necesitas más información sobre este producto.'}</p>
          {product.reserveEnabled && <p className="detail-description">Apartado disponible con 20% de anticipo: {money(Number(product.price) * 0.2)} MXN.</p>}
          <button className="button button-coral button-wide" type="button" disabled={product.stock < 1 || !userLoaded} onClick={() => addToCart(product)}>
            {!userLoaded ? 'Verificando sesión…' : product.stock > 0 ? 'Añadir al carrito' : 'Sin existencias'} <span aria-hidden="true">↗</span>
          </button>
          {cartError && <p className="form-error" role="alert">{cartError}</p>}
        </div>
      </section>
    </main>
  )
}

function AccountPage({ user, setUser, setCart, setCartError, onAuthenticated, onNavigate, needsLoginToAdd }) {
  const [mode, setMode] = useState('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const values = new FormData(event.currentTarget)
    try {
      const result = await api(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(values)),
      })
      await onAuthenticated(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
      setUser(null)
      setCart([])
      setCartError('')
      onNavigate('/cuenta.html')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <main className="page-shell account-shell">
      <div className="page-title-row"><div><p className="eyebrow">Tu cuenta</p><h1>Mi cuenta</h1></div><a className="text-link" href="/index.html">← Volver a la tienda</a></div>
      {user
        ? <section className="auth-card">
            <p className="eyebrow">Sesión iniciada</p><h2>Hola, {user.name}</h2><p>{user.email}</p>
            {user.isAdmin && <a className="button button-dark auth-admin-link" href="/admin-dashboard.html">Abrir administración</a>}
            <button type="button" className="button button-outline-dark" onClick={logout}>Cerrar sesión</button>
          </section>
        : <section className="auth-card">
            {needsLoginToAdd && <p className="form-success" role="status">Inicia sesión o crea una cuenta y añadiremos el producto a tu carrito.</p>}
            <p className="eyebrow">{mode === 'login' ? 'Bienvenido' : 'Únete a Guitar Hero'}</p>
            <h2>{mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'}</h2>
            <form className="auth-form" onSubmit={submit}>
              {mode === 'register' && <label className="field">Nombre<input name="name" autoComplete="name" minLength="2" maxLength="120" required /></label>}
              <label className="field">Correo electrónico<input name="email" type="email" autoComplete="email" maxLength="254" required /></label>
              <label className="field">Contraseña<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength="10" maxLength="128" required />{mode === 'register' && <small>Usa al menos 10 caracteres.</small>}</label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button button-coral button-wide" type="submit" disabled={busy}>{busy ? 'Procesando…' : mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</button>
            </form>
            <p className="auth-switch">{mode === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}{' '}
              <button type="button" className="text-link" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Regístrate' : 'Inicia sesión'}</button>
            </p>
          </section>}
    </main>
  )
}

function CartPage({ cart, onUpdateQuantity, onRemove }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

  async function updateQuantity(productId, quantity) {
    setError('')
    setBusy(true)
    try {
      await onUpdateQuantity(productId, quantity)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeItem(productId) {
    setError('')
    setBusy(true)
    try {
      await onRemove(productId)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page-shell">
      <div className="page-title-row"><div><p className="eyebrow">Tu selección</p><h1>Carrito</h1></div><a className="text-link" href="/catalogo.html">← Seguir comprando</a></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {cart.length === 0
        ? <p className="empty-state">Tu carrito está vacío. <a className="text-link" href="/catalogo.html">Explora el catálogo.</a></p>
        : <div className="cart-layout"><section className="cart-items">{cart.map((item) => (
            <article className="cart-row" key={item.id}>
              <a className="cart-product" href={`/producto.html?id=${encodeURIComponent(item.id)}`}>{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="cart-image-empty">♫</span>}<div><h2>{item.brand} {item.name}</h2><p>{item.category}</p></div></a>
              <strong>{money(Number(item.price) * item.quantity)}</strong>
              <input className="quantity" type="number" min="1" max={item.stock} aria-label={`Cantidad de ${item.name}`} value={item.quantity} disabled={busy} onChange={(event) => updateQuantity(item.id, Math.min(item.stock, Math.max(1, Number(event.target.value) || 1)))} />
              <button className="remove-link" type="button" aria-label={`Quitar ${item.name}`} disabled={busy} onClick={() => removeItem(item.id)}>×</button>
            </article>
          ))}</section><aside className="order-summary"><p className="eyebrow">Resumen</p><h2>Tu pedido</h2><div className="summary-total"><span>Total</span><strong>{money(total)} <small>MXN</small></strong></div><p className="secure-note">Los precios se consultan desde el catálogo.</p><a className="button button-coral button-wide" href="/pago.html">Pagar</a></aside></div>}
    </main>
  )
}

function CheckoutPage({ cart, onOrderCompleted }) {
  const [paymentError, setPaymentError] = useState('')
  const [completedOrder, setCompletedOrder] = useState(null)
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

  if (completedOrder) {
    return (
      <main className="page-shell checkout-shell">
        <div className="checkout-intro">
          <div>
            <p className="eyebrow">Compra confirmada</p>
            <h1>¡Gracias por tu compra, {completedOrder.payerName}!</h1>
          </div>
        </div>
        <p className="empty-state">
          Tu pago se procesó correctamente (ID de transacción PayPal: <strong>{completedOrder.orderId}</strong>).
        </p>
        <a className="button button-coral" href="/catalogo.html">Seguir explorando</a>
      </main>
    )
  }

  if (cart.length === 0) {
    return (
      <main className="page-shell checkout-shell">
        <div className="checkout-intro"><div><p className="eyebrow">Finalizar compra</p><h1>Tu carrito está vacío</h1></div></div>
        <p className="empty-state">Agrega productos al carrito antes de continuar con el pago.</p>
        <a className="button button-dark" href="/catalogo.html">Explorar productos</a>
      </main>
    )
  }

  return (
    <main className="page-shell checkout-shell">
      <div className="checkout-intro">
        <div><p className="eyebrow">Finalizar compra</p><h1>Completa tu pedido</h1></div>
        <div className="checkout-steps" aria-label="Pasos de compra">
          <span className="step-active"><b>01</b><small>Envío</small></span><i />
          <span className="step-active"><b>02</b><small>Pago</small></span>
        </div>
        <a className="text-link" href="/carrito.html">← Volver al carrito</a>
      </div>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={(event) => event.preventDefault()}>
          <section className="form-section">
            <div className="form-section-title"><span>01</span><div><h2>Datos de contacto</h2><p>Información para mantenerte al tanto de tu pedido.</p></div></div>
            <div className="form-grid">
              <label className="field">Nombre completo<input name="fullName" autoComplete="name" placeholder="Tu nombre" required /></label>
              <label className="field">Correo electrónico<input name="email" type="email" autoComplete="email" placeholder="nombre@correo.com" required /></label>
              <label className="field">Teléfono<input name="phone" type="tel" autoComplete="tel" placeholder="10 dígitos" required /></label>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-title"><span>02</span><div><h2>Dirección de envío</h2><p>Indica dónde quieres recibir tu pedido.</p></div></div>
            <div className="form-grid">
              <label className="field field-full">Calle y número<input name="address" autoComplete="street-address" placeholder="Calle, número exterior e interior" required /></label>
              <label className="field">Colonia<input name="neighborhood" autoComplete="address-level3" required /></label>
              <label className="field">Código postal<input name="postalCode" autoComplete="postal-code" inputMode="numeric" required /></label>
              <label className="field">Ciudad<input name="city" autoComplete="address-level2" required /></label>
              <label className="field">Estado<input name="state" autoComplete="address-level1" required /></label>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-title"><span>03</span><div><h2>Método de pago</h2><p>Pago seguro a través de PayPal.</p></div></div>
            <label className="payment-choice selected">
              <input type="radio" name="paymentMethod" value="paypal" checked readOnly />
              <span className="payment-choice-copy"><strong>PayPal</strong><small>Pago seguro con saldo PayPal o tarjeta.</small></span>
              <span className="paypal-word" aria-label="PayPal">PayPal</span>
            </label>
          </section>
        </form>
        <aside className="order-summary checkout-summary">
          <p className="eyebrow">Resumen</p><h2>Tu pedido</h2>
          {cart.map((item) => (
            <article className="mini-order" key={item.id}>
              {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="cart-image-empty">♫</span>}
              <div><strong>{item.brand} {item.name}</strong><small>Cantidad: {item.quantity}</small></div>
              <b>{money(Number(item.price) * item.quantity)}</b>
            </article>
          ))}
          <div className="summary-total"><span>Total</span><strong>{money(total)} <small>MXN</small></strong></div>

          {paymentError && <p className="form-error" role="alert">{paymentError}</p>}

          <div style={{ marginTop: '1rem' }}>
            <PayPalButtons
              style={{ layout: 'vertical', color: 'gold', shape: 'rect', label: 'paypal' }}
              forceReRender={[total.toFixed(2)]}
              createOrder={(data, actions) => {
                setPaymentError('')
                return actions.order.create({
                  purchase_units: [{
                    description: 'Compra en Guitar Hero',
                    amount: {
                      currency_code: 'MXN',
                      value: total.toFixed(2),
                    },
                  }],
                })
              }}
              onApprove={async (data, actions) => {
                try {
                  const details = await actions.order.capture()
                  await api('/api/checkout/complete', {
                    method: 'POST',
                    body: JSON.stringify({ orderId: details.id }),
                  })
                  setCompletedOrder({
                    orderId: details.id,
                    payerName: details.payer?.name?.given_name || 'Cliente',
                  })
                  await onOrderCompleted()
                } catch (err) {
                  setPaymentError(err.message || 'El pago se aprobó, pero ocurrió un error al registrar el pedido.')
                }
              }}
              onError={(err) => {
                console.error('Error PayPal:', err)
                setPaymentError('No se pudo completar el pago con PayPal. Intenta de nuevo.')
              }}
            />
          </div>
        </aside>
      </div>
    </main>
  )
}

function AdminInventoryPage({ products, search, setSearch, onCreateProduct }) {
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    const form = event.currentTarget
    const values = new FormData(form)
    const product = Object.fromEntries(values)
    product.price = Number(product.price)
    product.stock = Number(product.stock)
    product.reserveEnabled = values.get('reserveEnabled') === 'on'
    try {
      await onCreateProduct(product)
      form.reset()
      setNotice('El producto se guardó y ya aparece en el catálogo.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const rows = products.filter((product) => `${product.sku} ${product.brand} ${product.name} ${product.category}`.toLocaleLowerCase('es-MX').includes(search.toLocaleLowerCase('es-MX')))
  return (
    <main className="page-shell admin-shell">
      <div className="page-title-row"><div><p className="eyebrow">Administración / Catálogo</p><h1>Productos</h1></div><button className="button button-dark" type="button" onClick={() => document.getElementById('new-product-form')?.scrollIntoView({ behavior: 'smooth' })}><span aria-hidden="true">＋</span> Nuevo producto</button></div>
      <div className="inventory-toolbar"><label className="search-box inventory-search"><span aria-hidden="true">⌕</span><input placeholder="Buscar SKU o nombre" aria-label="Buscar productos" value={search} onChange={(event) => setSearch(event.target.value)} /></label><span>{rows.length} productos en la base de datos</span></div>
      {rows.length
        ? <div className="table-scroll"><table className="data-table inventory-table"><thead><tr><th>SKU</th><th>Producto</th><th>Categoría</th><th>Precio</th><th>Existencias</th></tr></thead><tbody>{rows.map((product) => <tr key={product.id}><td className="sku">{product.sku}</td><td><strong>{product.brand} {product.name}</strong></td><td>{product.category}</td><td className="table-price">{money(product.price)}</td><td>{product.stock}</td></tr>)}</tbody></table></div>
        : <p className="empty-state">Aún no hay productos. Puedes agregar el primero aquí.</p>}
      <form id="new-product-form" className="admin-form product-create-form" onSubmit={submit}>
        <section className="admin-panel form-section">
          <div className="form-section-title"><span>＋</span><div><h2>Agregar producto</h2><p>El producto se guardará en SQL Server y se publicará en la tienda.</p></div></div>
          <div className="form-grid">
            <label className="field">Nombre<input name="name" maxLength="160" required /></label>
            <label className="field">SKU<input name="sku" maxLength="60" required /></label>
            <label className="field">Marca<input name="brand" maxLength="100" required /></label>
            <label className="field">Categoría<select name="category" required defaultValue=""><option value="" disabled>Selecciona una categoría</option>{categories.map((category) => <option value={category} key={category}>{category}</option>)}</select></label>
            <label className="field">Precio (MXN)<input name="price" type="number" min="0.01" step="0.01" required /></label>
            <label className="field">Existencias<input name="stock" type="number" min="0" step="1" required /></label>
            <label className="field field-full">Descripción<textarea name="description" rows="3" maxLength="2000" /></label>
            <label className="field field-full">URL de imagen<input name="imageUrl" type="url" maxLength="2048" placeholder="https://" /></label>
          </div>
          <label className="check-row"><input type="checkbox" name="reserveEnabled" /> Permitir apartado con 20% de anticipo</label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="form-success" role="status">{notice}</p>}
          <div className="form-actions"><button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar producto'}</button></div>
        </section>
      </form>
    </main>
  )
}

function AdminUsersPage({ users, error }) {
  return (
    <main className="page-shell admin-shell">
      <div className="page-title-row"><div><p className="eyebrow">Administración / Usuarios</p><h1>Usuarios registrados</h1></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {users.length
        ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Nombre</th><th>Correo electrónico</th><th>Rol</th><th>Fecha de registro</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{user.isAdmin ? 'Administrador' : 'Cliente'}</td><td>{new Date(user.createdAt).toLocaleDateString('es-MX')}</td></tr>)}</tbody></table></div>
        : <p className="empty-state">No hay cuentas registradas.</p>}
      <p className="admin-hint">Para otorgar permisos, cambia IsAdmin a 1 en la fila del usuario desde SQL Server.</p>
    </main>
  )
}

function AdminDashboardPage({ products }) {
  return <main className="page-shell admin-shell"><div className="page-title-row"><div><p className="eyebrow">Administración</p><h1>Resumen</h1></div></div><section className="metric-grid"><article className="metric-card metric-red"><span>Productos publicados</span><strong>{products.length} <small>productos</small></strong><p>Datos sincronizados con SQL Server.</p></article></section><a className="button button-dark" href="/admin-inventario.html">Administrar productos</a></main>
}

function EmptyAccountPage({ route, user }) {
  if (!user) return <main className="page-shell"><p className="empty-state">Inicia sesión para consultar la información de tu cuenta. <a className="text-link" href="/cuenta.html">Mi cuenta</a></p></main>
  const title = route === 'cuenta-pedidos' ? 'Historial de compras' : route === 'cuenta-direcciones' ? 'Mis direcciones' : 'Mis apartados'
  return <main className="page-shell"><div className="page-title-row"><div><p className="eyebrow">Mi cuenta</p><h1>{title}</h1></div></div><p className="empty-state">Todavía no hay información para mostrar.</p></main>
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [selectedCategory, setSelectedCategory] = useState(new URLSearchParams(window.location.search).get('categoria') || '')
  const [selectedProductId, setSelectedProductId] = useState(new URLSearchParams(window.location.search).get('id') || '')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState([])
  const [productsError, setProductsError] = useState('')
  const [user, setUser] = useState(null)
  const [userLoaded, setUserLoaded] = useState(false)
  const [adminUsers, setAdminUsers] = useState([])
  const [adminUsersError, setAdminUsersError] = useState('')
  const [cart, setCart] = useState([])
  const [cartLoaded, setCartLoaded] = useState(false)
  const [cartError, setCartError] = useState('')
  const [adminSearch, setAdminSearch] = useState('')
  const route = routeForPath(path)

  const refreshProducts = async () => {
    try {
      const result = await api('/api/products')
      setProducts(result)
      setProductsError('')
    } catch (error) {
      setProductsError(error.message)
    }
  }

  useEffect(() => {
    api('/api/products')
      .then((result) => {
        setProducts(result)
        setProductsError('')
      })
      .catch((error) => setProductsError(error.message))
    api('/api/auth/me')
      .then((result) => setUser(result.user))
      .catch((error) => {
        if (!error.message.startsWith('Inicia sesión') && !error.message.startsWith('La sesión')) {
          setProductsError(error.message)
        }
      })
      .finally(() => setUserLoaded(true))
  }, [])

  useEffect(() => {
    if (!user?.isAdmin || route !== 'admin-clientes') return
    api('/api/admin/users')
      .then(setAdminUsers)
      .catch((error) => setAdminUsersError(error.message))
  }, [user, route])

  useEffect(() => {
    if (!userLoaded) return
    let active = true
    if (!user) return () => { active = false }

    api('/api/cart')
      .then((result) => {
        if (active) {
          setCart(result)
          setCartError('')
        }
      })
      .catch((error) => {
        if (active) setCartError(error.message)
      })
      .finally(() => {
        if (active) setCartLoaded(true)
      })
    return () => { active = false }
  }, [user, userLoaded])

  useEffect(() => {
    if (!userLoaded || !route.startsWith('admin-')) return
    let active = true
    api('/api/auth/me')
      .then((result) => {
        if (active) setUser(result.user)
      })
      .catch(() => {
        if (active) {
          setUser(null)
          setCart([])
          setCartError('')
        }
      })
    return () => { active = false }
  }, [route, userLoaded])

  useEffect(() => {
    const navigate = (url) => {
      setPath(url.pathname)
      setSelectedCategory(url.searchParams.get('categoria') || '')
      setSelectedProductId(url.searchParams.get('id') || '')
    }
    const onClick = (event) => {
      if (!(event.target instanceof Element)) return
      const anchor = event.target.closest('a')
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin || !url.pathname.endsWith('.html')) return
      event.preventDefault()
      window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`)
      navigate(url)
      window.scrollTo(0, 0)
    }
    const onPopState = () => navigate(new URL(window.location.href))
    document.addEventListener('click', onClick)
    window.addEventListener('popstate', onPopState)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('popstate', onPopState)
    }
  }, [])

  useEffect(() => {
    document.title = route === 'index' ? 'Guitar Hero | Instrumentos' : `${route.replace('admin-', '').replaceAll('-', ' ')} | Guitar Hero`
    document.documentElement.lang = 'es-MX'
    document.body.classList.toggle('admin-body', route.startsWith('admin-'))
    return () => document.body.classList.remove('admin-body')
  }, [route])

  const addToCart = (product) => {
    if (!user) {
      window.history.pushState({}, '', `/cuenta.html?addToCart=${encodeURIComponent(product.id)}`)
      setPath('/cuenta.html')
      window.scrollTo(0, 0)
      return
    }
    setCartError('')
    api('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.id }) })
      .then(() => api('/api/cart'))
      .then(setCart)
      .then(() => {
        window.history.pushState({}, '', '/carrito.html')
        setPath('/carrito.html')
        window.scrollTo(0, 0)
      })
      .catch((error) => setCartError(error.message))
  }

  const cartItems = cart.filter((item) => item.quantity > 0)
  const handleAuthenticated = async (authenticatedUser) => {
    const query = new URLSearchParams(window.location.search)
    const pendingProductId = query.get('addToCart')
    if (pendingProductId) {
      await api('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: pendingProductId }) })
      setCart(await api('/api/cart'))
      setCartLoaded(false)
      setUser(authenticatedUser)
      window.history.pushState({}, '', '/carrito.html')
      setPath('/carrito.html')
      window.scrollTo(0, 0)
    } else if (['/carrito.html', '/pago.html'].includes(query.get('returnTo'))) {
      const returnTo = query.get('returnTo')
      setCartLoaded(false)
      setUser(authenticatedUser)
      window.history.pushState({}, '', returnTo)
      setPath(returnTo)
      window.scrollTo(0, 0)
    } else {
      setCartLoaded(false)
      setUser(authenticatedUser)
    }
  }
  const retryCart = () => {
    setCartLoaded(false)
    setCartError('')
    api('/api/cart')
      .then(setCart)
      .catch((error) => setCartError(error.message))
      .finally(() => setCartLoaded(true))
  }
  const updateCartQuantity = async (productId, quantity) => {
    await api(`/api/cart/items/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    })
    setCart(await api('/api/cart'))
  }
  const removeCartItem = async (productId) => {
    await api(`/api/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' })
    setCart(await api('/api/cart'))
  }
  const product = products.find((entry) => entry.id === selectedProductId)
  const handleCreateProduct = async (data) => {
    const created = await api('/api/admin/products', { method: 'POST', body: JSON.stringify(data) })
    setProducts((current) => [created, ...current])
  }

  let page
  if (productsError) {
    page = <main className="page-shell"><section className="error-panel"><h1>No se pudo conectar con la tienda</h1><p>{productsError}</p><button className="button button-dark" onClick={refreshProducts}>Reintentar</button></section></main>
  } else if (route.startsWith('admin-') && !userLoaded) {
    page = <main className="page-shell"><p className="empty-state">Verificando acceso…</p></main>
  } else if (route.startsWith('admin-') && !user?.isAdmin) {
    page = <main className="page-shell"><section className="error-panel"><h1>Acceso restringido</h1><p>Inicia sesión con una cuenta habilitada como administradora.</p><a className="button button-dark" href="/cuenta.html">Ir a mi cuenta</a></section></main>
  } else {
    switch (route) {
      case 'catalogo': page = <CatalogPage key={`catalog-${selectedCategory}`} products={products} search={search} initialCategory={selectedCategory} />; break
      case 'bajos': page = <CatalogPage key="catalog-bajos" products={products} search={search} initialCategory="Bajos" />; break
      case 'cuerdas': page = <CatalogPage key="catalog-cuerdas" products={products} search={search} initialCategory="Cuerdas" />; break
      case 'accesorios': page = <CatalogPage key="catalog-accesorios" products={products} search={search} initialCategory="Accesorios" />; break
      case 'producto': page = <ProductPage product={product} addToCart={addToCart} cartError={cartError} userLoaded={userLoaded} />; break
      case 'cuenta': page = <AccountPage user={user} setUser={setUser} setCart={setCart} setCartError={setCartError} onAuthenticated={handleAuthenticated} onNavigate={(target) => setPath(target)} needsLoginToAdd={new URLSearchParams(window.location.search).has('addToCart')} />; break
      case 'cuenta-pedidos':
      case 'cuenta-direcciones': page = <EmptyAccountPage route={route} user={user} />; break
      case 'carrito': page = !userLoaded
        ? <main className="page-shell"><p className="empty-state">Verificando sesión…</p></main>
        : !user
        ? <main className="page-shell"><div className="page-title-row"><div><p className="eyebrow">Tu selección</p><h1>Carrito</h1></div></div><p className="empty-state">Inicia sesión para consultar y guardar tu carrito personal. <a className="text-link" href="/cuenta.html?returnTo=%2Fcarrito.html">Iniciar sesión</a></p></main>
        : !cartLoaded
          ? <main className="page-shell"><p className="empty-state">Cargando tu carrito…</p></main>
          : cartError
            ? <main className="page-shell"><section className="error-panel"><h1>No se pudo cargar tu carrito</h1><p>{cartError}</p><button className="button button-dark" onClick={retryCart}>Reintentar</button></section></main>
          : <CartPage cart={cartItems} onUpdateQuantity={updateCartQuantity} onRemove={removeCartItem} />; break
      case 'pago': page = !userLoaded
        ? <main className="page-shell"><p className="empty-state">Verificando sesión…</p></main>
        : !user
          ? <main className="page-shell"><section className="error-panel"><h1>Inicia sesión para continuar</h1><p>Tu carrito y los datos de compra están asociados a tu cuenta.</p><a className="button button-dark" href="/cuenta.html?returnTo=%2Fpago.html">Iniciar sesión</a></section></main>
          : !cartLoaded
            ? <main className="page-shell"><p className="empty-state">Cargando tu pedido…</p></main>
            : cartError
              ? <main className="page-shell"><section className="error-panel"><h1>No se pudo cargar tu pedido</h1><p>{cartError}</p><button className="button button-dark" onClick={retryCart}>Reintentar</button></section></main>
              : <CheckoutPage
                  cart={cartItems}
                  onOrderCompleted={async () => {
                    setCart([])
                    await refreshProducts()
                  }}
                />; break
      case 'admin-dashboard': page = <AdminDashboardPage products={products} />; break
      case 'admin-inventario': page = <AdminInventoryPage products={products} search={adminSearch} setSearch={setAdminSearch} onCreateProduct={handleCreateProduct} />; break
      case 'admin-producto': page = <AdminInventoryPage products={products} search={adminSearch} setSearch={setAdminSearch} onCreateProduct={handleCreateProduct} />; break
      case 'admin-clientes': page = <AdminUsersPage users={adminUsers} error={adminUsersError} />; break
      case 'admin-pedidos':
      case 'admin-apartados': page = <main className="page-shell admin-shell"><div className="page-title-row"><div><p className="eyebrow">Administración</p><h1>{route === 'admin-pedidos' ? 'Pedidos' : 'Apartados'}</h1></div></div><p className="empty-state">Aún no hay registros para mostrar.</p></main>; break
      case 'mantenimiento': page = <main className="page-shell"><div className="page-title-row"><div><p className="eyebrow">Guitar Hero</p><h1>Esta sección aún no está disponible</h1></div></div><a className="text-link" href="/index.html">Volver a la tienda</a></main>; break
      default: page = <HomePage products={products} />
    }
  }

  return (
    <PayPalScriptProvider options={{ clientId: 'AXWJVKOUYwZUq2G-7o40fWysqE2KsM3xhwHqWMmZbtEUZejYE-M8VWiHvggIadeuzI0ZS5O_BjI_u7z2', currency: 'MXN' }}>
      <Header route={route} cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)} search={search} setSearch={setSearch} user={user} />
      {page}
      <Footer />
    </PayPalScriptProvider>
  )
}

export default App