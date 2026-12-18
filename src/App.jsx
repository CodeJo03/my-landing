import { useCallback, useEffect, useRef, useState } from 'react'
import { content } from './content'
import MannequinView from './three/MannequinView'
import './App.css'

const allProducts = Object.values(content.products).flat()

const loadSaved = (key, fallback) => {
  try {
    const saved = window.localStorage.getItem(key)
    return saved ? JSON.parse(saved) : fallback
  } catch {
    return fallback
  }
}

function ProductVisual({ product, large = false, view = 'front' }) {
  const image = view === 'back' ? product.backImage : product.frontImage
  return (
    <div
      className={`product-visual product-visual--${product.category} product-visual--${view} ${
        large ? 'product-visual--large' : ''
      } tone-${product.tone}`}
      aria-hidden="true"
    >
      <img src={image} alt="" loading={large ? 'eager' : 'lazy'} />
    </div>
  )
}

function SectionHeading({ item }) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{item.eyebrow}</p>
      <h2>{item.title}</h2>
      <p className="section-heading__description">{item.description}</p>
    </div>
  )
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [cart, setCart] = useState(() => {
    const saved = loadSaved('mane-cart', [])
    return allProducts.filter((product) => saved.some?.((item) => item.id === product.id))
  })
  const [gender, setGender] = useState(() => loadSaved('mane-gender', 'male'))
  const [height, setHeight] = useState(() => loadSaved('mane-height', 175))
  const [side, setSide] = useState('front')
  const triggerRef = useRef(null)
  const closeRef = useRef(null)
  const suppressFocusRef = useRef(false)
  const hoverBlockedRef = useRef(false)

  useEffect(() => {
    window.localStorage.setItem('mane-cart', JSON.stringify(cart))
  }, [cart])

  useEffect(() => {
    window.localStorage.setItem('mane-gender', JSON.stringify(gender))
  }, [gender])

  useEffect(() => {
    window.localStorage.setItem('mane-height', JSON.stringify(height))
  }, [height])

  const closeModal = useCallback(() => {
    suppressFocusRef.current = true
    hoverBlockedRef.current = true
    setModalOpen(false)
    window.setTimeout(() => {
      hoverBlockedRef.current = false
    }, 400)
    requestAnimationFrame(() => {
      triggerRef.current?.focus()
      suppressFocusRef.current = false
    })
  }, [])

  useEffect(() => {
    if (!modalOpen) return undefined

    closeRef.current?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeModal()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeModal, modalOpen])

  const openProduct = (event, product) => {
    if (suppressFocusRef.current) return
    if (event.type === 'mouseenter' && hoverBlockedRef.current) return
    triggerRef.current = event.currentTarget
    setSelectedProduct(product)
    setModalOpen(true)
  }

  const addToCart = (product) => {
    setCart((current) =>
      current.some((item) => item.id === product.id) ? current : [...current, product],
    )
  }

  const removeFromCart = (id) => {
    setCart((current) => current.filter((item) => item.id !== id))
  }

  const handleHeight = (value) => {
    const next = Math.min(190, Math.max(150, Number(value) || 150))
    setHeight(next)
  }

  const selectedByCategory = (category) =>
    cart.find((item) => item.category === category)?.id

  const renderProductGrid = (products, display) => (
    <div className={`product-grid product-grid--${display}`}>
      {products.map((product) => (
        <button
          type="button"
          className="product-card"
          key={product.id}
          onClick={(event) => openProduct(event, product)}
          onMouseEnter={(event) => openProduct(event, product)}
          onFocus={(event) => openProduct(event, product)}
          aria-label={`${content.aria.product}: ${product.name}`}
        >
          <span className="product-card__display">
            <ProductVisual product={product} />
          </span>
          <span className="product-card__name">{product.name}</span>
        </button>
      ))}
    </div>
  )

  return (
    <div className="app">
      <header className="site-header">
        <a className="brand" href="#hero">
          {content.brand}
        </a>
        <nav className={`site-nav ${menuOpen ? 'site-nav--open' : ''}`}>
          {content.nav.map((item) => (
            <a
              href={item.href}
              key={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <a
            className="icon-link"
            href="#preview"
            aria-label={content.aria.profile}
          >
            <span className="profile-icon" aria-hidden="true" />
          </a>
          <a
            className="cart-link"
            href="#combination"
            aria-label={content.aria.cart}
          >
            <span>{content.header.cart}</span>
            <strong>{cart.length}</strong>
          </a>
          <button
            type="button"
            className="menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={
              menuOpen ? content.header.menuClose : content.header.menuOpen
            }
            aria-expanded={menuOpen}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <main>
        <section className="hero-section" id="hero">
          <div className="hero-copy">
            <p className="eyebrow">{content.hero.eyebrow}</p>
            <h1>{content.hero.title}</h1>
            <p>{content.hero.description}</p>
            <a className="button button--primary" href="#range">
              {content.hero.cta}
            </a>
          </div>
          <div className="hero-visual" role="img" aria-label={content.hero.visualLabel}>
            <img className="hero-visual__image" src={content.hero.image} alt="" />
          </div>
        </section>

        <section className="section section--range" id="range">
          <SectionHeading item={content.range} />
          <div className="range-grid">
            {content.range.categories.map((category, index) => (
              <a className="range-card" href={category.href} key={category.title}>
                <span className="range-card__number">0{index + 1}</span>
                <h3>{category.title}</h3>
                <p>{category.description}</p>
                <span>{category.action}</span>
              </a>
            ))}
          </div>
        </section>

        <section className="section section--products" id="tops">
          <SectionHeading item={content.categories.tops} />
          <p className="display-label">{content.categories.tops.display}</p>
          {renderProductGrid(content.products.tops, 'hanger')}
        </section>

        <section className="section section--products section--tinted" id="bottoms">
          <SectionHeading item={content.categories.bottoms} />
          <p className="display-label">{content.categories.bottoms.display}</p>
          {renderProductGrid(content.products.bottoms, 'hanger')}
        </section>

        <section className="section section--products" id="shoes">
          <SectionHeading item={content.categories.shoes} />
          <p className="display-label">{content.categories.shoes.display}</p>
          {renderProductGrid(content.products.shoes, 'shoe-rack')}
        </section>

        <section className="section section--detail" id="detail">
          <SectionHeading item={content.detail} />
          {selectedProduct ? (
            <div className="detail-panel">
              <div className="detail-panel__visual">
                <div>
                  <span>{content.detail.front}</span>
                  <ProductVisual product={selectedProduct} large view="front" />
                </div>
                <div>
                  <span>{content.detail.back}</span>
                  <ProductVisual product={selectedProduct} large view="back" />
                </div>
              </div>
              <div className="detail-panel__copy">
                <h3>{selectedProduct.name}</h3>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => addToCart(selectedProduct)}
                  disabled={cart.some((item) => item.id === selectedProduct.id)}
                >
                  {cart.some((item) => item.id === selectedProduct.id)
                    ? content.detail.added
                    : content.detail.add}
                </button>
              </div>
            </div>
          ) : (
            <div className="detail-empty">
              <h3>{content.detail.emptyTitle}</h3>
              <p>{content.detail.emptyDescription}</p>
            </div>
          )}
        </section>

        <section className="section section--preview" id="preview">
          <SectionHeading item={content.preview} />
          <div className="preview-layout">
            <div className="mannequin-stage">
              <MannequinView
                gender={gender}
                height={height}
                side={side}
                outfit={{
                  tops: selectedByCategory('tops'),
                  bottoms: selectedByCategory('bottoms'),
                  shoes: selectedByCategory('shoes'),
                }}
                label={`${content.preview.title} (${content.preview[side]})`}
              />
            </div>
            <div className="preview-controls">
              <p className="preview-controls__status">
                {cart.length
                  ? `${cart.map((item) => item.name).join(' · ')}`
                  : content.preview.empty}
              </p>
              <div className="rotation-controls">
                {['front', 'back'].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={side === value}
                    onClick={() => setSide(value)}
                  >
                    {content.preview[value]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="section section--model" id="model">
          <SectionHeading item={content.model} />
          <div className="model-controls">
            <fieldset>
              <legend>{content.model.genderLabel}</legend>
              <div className="segmented-control">
                <button
                  type="button"
                  className={gender === 'male' ? 'is-active' : ''}
                  onClick={() => setGender('male')}
                >
                  {content.model.male}
                </button>
                <button
                  type="button"
                  className={gender === 'female' ? 'is-active' : ''}
                  onClick={() => setGender('female')}
                >
                  {content.model.female}
                </button>
              </div>
            </fieldset>
            <fieldset>
              <legend>{content.model.heightLabel}</legend>
              <div className="height-control">
                <input
                  type="range"
                  min="150"
                  max="190"
                  step="1"
                  value={height}
                  onChange={(event) => handleHeight(event.target.value)}
                  aria-label={content.model.heightRange}
                />
                <label>
                  <input
                    type="number"
                    min="150"
                    max="190"
                    step="1"
                    value={height}
                    onChange={(event) => handleHeight(event.target.value)}
                    aria-label={content.model.heightInput}
                  />
                  <span>{content.model.heightUnit}</span>
                </label>
              </div>
              <div className="height-presets">
                {content.model.presets.map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    onClick={() => handleHeight(preset)}
                  >
                    {preset}
                    {content.model.heightUnit}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <section className="section section--scope" id="scope">
          <SectionHeading item={content.scope} />
          <div className="scope-grid">
            {content.scope.points.map((point, index) => (
              <div key={point}>
                <span>0{index + 1}</span>
                <p>{point}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="section section--combination" id="combination">
          <SectionHeading item={content.combination} />
          <div className="cart-summary">
            <p>
              {content.combination.cartCount} <strong>{cart.length}</strong>
            </p>
            {cart.length ? (
              <ul>
                {cart.map((item) => (
                  <li key={item.id}>
                    <ProductVisual product={item} />
                    <span>{item.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`${content.aria.remove}: ${item.name}`}
                    >
                      {content.combination.remove}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cart-empty">{content.combination.empty}</p>
            )}
            <a className="button button--primary" href="#preview">
              {content.combination.previewCta}
            </a>
          </div>
        </section>
      </main>

      <footer>
        <strong>{content.footer.brand}</strong>
        <p>{content.footer.text}</p>
      </footer>

      {modalOpen && selectedProduct && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeModal}
        >
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={closeModal}
              ref={closeRef}
              aria-label={content.detail.close}
            >
              ×
            </button>
            <h2 id="product-modal-title">{selectedProduct.name}</h2>
            <div className="modal-renders">
              <div>
                <span>{content.detail.front}</span>
                <ProductVisual product={selectedProduct} large view="front" />
              </div>
              <div>
                <span>{content.detail.back}</span>
                <ProductVisual product={selectedProduct} large view="back" />
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="button button--primary"
                onClick={() => addToCart(selectedProduct)}
                disabled={cart.some((item) => item.id === selectedProduct.id)}
              >
                {cart.some((item) => item.id === selectedProduct.id)
                  ? content.detail.added
                  : content.detail.add}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
