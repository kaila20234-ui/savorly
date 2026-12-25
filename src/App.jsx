import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { api } from './api.js'

const food = [
  {
    id: 1,
    name: 'Garden crunch bowl',
    seller: 'Olive & Thyme',
    category: 'Fresh bowls',
    price: 12.5,
    rating: '4.9',
    time: '15–20 min',
    image:
      'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85',
    tag: 'Bestseller',
  },
  {
    id: 2,
    name: 'Sourdough, still warm',
    seller: 'Sunday Bread Co.',
    category: 'Bakery',
    price: 8,
    rating: '5.0',
    time: 'Ready at 11',
    image:
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=85',
    tag: 'Baked today',
  },
  {
    id: 3,
    name: 'Market day salad',
    seller: 'Little Farm Kitchen',
    category: 'Fresh bowls',
    price: 14,
    rating: '4.8',
    time: '20–25 min',
    image:
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85',
    tag: 'Plant based',
  },
  {
    id: 4,
    name: 'Sunday tomato pasta',
    seller: 'Nonna’s Table',
    category: 'Comfort food',
    price: 16,
    rating: '4.9',
    time: '25–30 min',
    image:
      'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?auto=format&fit=crop&w=900&q=85',
    tag: 'Local favourite',
  },
]

const categoryTiles = [
  { name: 'Fresh bowls', detail: 'Bright, seasonal, satisfying', image: food[0].image },
    { name: 'Bakery', detail: 'Warm from local ovens', image: food[1].image },
    { name: 'Comfort food', detail: 'A little taste of home', image: food[3].image },
    { name: 'Plant based', detail: 'Good things, grown green', image: food[2].image },
]

const today = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
const currentYear = new Date().getFullYear()
const currencyFormatters = new Map()
const maxImageUploadBytes = 4 * 1024 * 1024

function imageFileExtension(file) {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  const allowedTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  }
  if (!allowedTypes[extension] || file.type !== allowedTypes[extension]) {
    throw new Error('Choose a JPG, PNG, or WebP image file.')
  }
  if (file.size > maxImageUploadBytes) {
    throw new Error('Choose an image that is 4 MB or smaller.')
  }
  return extension
}

function uploadImageFile(path, file, headerPrefix = 'X-Image') {
  const extension = imageFileExtension(file)
  return api(path, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/octet-stream',
      [`${headerPrefix}-Extension`]: extension,
      [`${headerPrefix}-Type`]: file.type,
    },
    body: file,
  })
}

function formatCurrency(amount, currency = 'NGN') {
  const code = currency.toUpperCase()
  if (!currencyFormatters.has(code)) {
    currencyFormatters.set(code, new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }))
  }
  return currencyFormatters.get(code).format(amount)
}

function formatMinorUnits(amount, currency = 'NGN') {
  return formatCurrency(amount / 100, currency)
}

function mapListing(item) {
  return {
    id: item._id,
    storeId: item.store._id,
    name: item.name,
    description: item.description,
    seller: item.store.name,
    storeName: item.store.name,
    storeDescription: item.store.description,
    storeCity: item.store.city,
    storeState: item.store.state,
    storeAccentColor: item.store.accentColor,
    storeCoverImage: item.store.coverImageUrl,
    storeLayout: item.store.layoutStyle,
    isFeatured: item.isFeatured,
    category: item.category,
    price: item.priceCents / 100,
    priceCents: item.priceCents,
    rating: 'New',
    time: `${item.quantity} available`,
    image: item.photoUrl || food[0].image,
    tag: item.allergens?.length ? `Contains ${item.allergens[0]}` : 'Made nearby',
    ingredients: item.ingredients || [],
    allergens: item.allergens || [],
    pickupAvailable: item.pickupAvailable,
    sellerDeliveryAvailable: item.sellerDeliveryAvailable,
    storePickupEnabled: item.store.pickupEnabled,
    storeSellerDeliveryEnabled: item.store.sellerDeliveryEnabled,
    deliveryAreas: (item.store.deliveryAreas || []).map(({ key, state, city, area, deliveryFeeCents }) => ({
      key,
      state,
      city,
      area,
      deliveryFeeCents,
      label: [area, city, state].join(', '),
    })),
    quantityAvailable: item.quantity,
  }
}

const Icon = ({ name, size = 18, strokeWidth = 1.8 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  }

  const shapes = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    bag: <><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
    heart: <path d="M20.8 8.7c0 5.2-8.8 10.1-8.8 10.1S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    leaf: <><path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 8-8 8-16Z" /><path d="M4 21c3-5 7-8 12-11" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    package: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
    store: <><path d="M3 10h18l-2-6H5l-2 6Z" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1H3ZM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5V20h-3" /></>,
    messages: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h.01M12 11h.01M16 11h.01" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    filter: <><path d="M4 7h16M7 12h10M10 17h4" /></>,
    dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
  }

  return <svg {...common}>{shapes[name] ?? shapes.grid}</svg>
}

function Header({ role, setRole, cartCount, onSearch, onHowItWorks, onHome, onDiscover, onBecomeSeller, user, onAccount, onBuyerSignIn, onSellerSignIn, onCart, onOrders, onProfile, onMessages, onRegister, isAdminRoute = false }) {
  const closeMenu = (event, action) => {
    event.currentTarget.closest('details')?.removeAttribute('open')
    action()
  }
  const closeNav = (event, action) => {
    event.currentTarget.closest('details')?.removeAttribute('open')
    action()
  }

  return (
    <>
      {!isAdminRoute && <div className="topline">
        <span>Good food, closer to home in Nigeria.</span>
        <span className="topline-right"><Icon name="pin" size={14} /> Delivering around <strong>Lagos, Nigeria</strong> <Icon name="chevron" size={13} /></span>
      </div>}
      <header className={`site-header${isAdminRoute ? ' admin-site-header' : ''}${isAdminRoute && user?.role === 'admin' ? ' admin-authenticated-header' : ''}`}>
        <a className="brand" href="/" aria-label="Savorly home" onClick={(event) => { event.preventDefault(); onHome() }}>
          <span className="brand-mark"><Icon name="leaf" size={21} /></span>
          <span>savorly<span className="brand-period">.</span></span>
        </a>
        {isAdminRoute
          ? <div className="admin-header-label"><Icon name="grid" size={16} /><span>ADMIN PORTAL</span></div>
          : <>
            <details className="mobile-navigation">
              <summary aria-label="Open navigation"><Icon name="grid" size={19} /></summary>
              <nav aria-label="Mobile navigation">
                <a href="/" onClick={(event) => { event.preventDefault(); closeNav(event, onDiscover) }}>Discover</a>
                <a href="/how-it-works" onClick={(event) => { event.preventDefault(); closeNav(event, onHowItWorks) }}>How it works</a>
                <a href="/" onClick={(event) => { event.preventDefault(); closeNav(event, onBecomeSeller) }}>Become a seller</a>
              </nav>
            </details>
            <nav className="main-nav" aria-label="Main navigation">
              <a className={role === 'buyer' ? 'nav-active' : ''} href="/" aria-current={role === 'buyer' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); onDiscover() }}>Discover</a>
              <a href="/how-it-works" onClick={(event) => { event.preventDefault(); onHowItWorks() }}>How it works</a>
              <a href="/" onClick={(event) => { event.preventDefault(); onBecomeSeller() }}>Become a seller</a>
            </nav>
          </>}
        <div className="header-actions">
          {!isAdminRoute && role === 'buyer' && <button className="header-search" type="button" aria-label="Search food or makers" onClick={onSearch}><Icon name="search" size={17} /><span>Find a dish or maker</span></button>}
          {!isAdminRoute && role === 'buyer' && <button className="icon-button bag-button" aria-label={`Cart, ${cartCount} items`} onClick={onCart}><Icon name="bag" size={19} /><span className="cart-count">{cartCount}</span></button>}
          {user && (!isAdminRoute || user.role === 'admin') ? <details className="account-dropdown">
            <summary aria-label={`Open account menu for ${user.name}`}>
              <span className="account-avatar">{user.profileImageUrl ? <img src={user.profileImageUrl} alt="" /> : user.name[0]?.toUpperCase()}</span>
              <span className="account-name">{user.name}</span>
              <Icon name="chevron" size={14} />
            </summary>
            <div className="account-dropdown-panel">
              <div className="account-dropdown-heading"><strong>{user.name}</strong><small>{user.email}</small></div>
              {user.role === 'buyer' && <>
                <button type="button" onClick={(event) => closeMenu(event, onProfile)}>My profile</button>
                <button type="button" onClick={(event) => closeMenu(event, onOrders)}>My orders</button>
                <button type="button" onClick={(event) => closeMenu(event, onMessages)}>Messages & offers</button>
              </>}
              {user.role === 'seller' && <button type="button" onClick={(event) => closeMenu(event, () => setRole('seller'))}>Seller workspace</button>}
              {user.role === 'admin' && <button type="button" onClick={(event) => closeMenu(event, () => setRole('admin'))}>Admin dashboard</button>}
              <button type="button" className="account-dropdown-signout" onClick={(event) => closeMenu(event, onAccount)}>Sign out</button>
            </div>
          </details> : !isAdminRoute ? <>
            <button className="account-button account-button-primary" onClick={onRegister}>Create account</button>
          </> : null}
          {!isAdminRoute && !user && <details className="signin-dropdown">
            <summary className="account-button">Sign in</summary>
            <div className="signin-dropdown-panel">
              <button type="button" onClick={onBuyerSignIn}>Buyer sign in</button>
              <button type="button" onClick={onSellerSignIn}>Seller sign in</button>
            </div>
          </details>}
        </div>
      </header>
    </>
  )
}

function FoodCard({ item, favorite, onFavorite, onAdd, onNegotiate, onPreview }) {
  return (
    <article className={`food-card storefront-layout-${item.storeLayout || 'classic'}`} style={{ '--seller-accent': item.storeAccentColor || '#66804c' }}>
      {item.storeCoverImage && <div className="storefront-cover"><img src={item.storeCoverImage} alt="" /><span>{item.seller}</span></div>}
      <div className="food-image-wrap">
        <button type="button" className="food-image-preview" onClick={() => onPreview(item)} aria-label={`View ${item.name} details`}>
          <img src={item.image} alt="" className="food-image" />
        </button>
        <span className="food-tag">{item.tag}</span>
        {item.isFeatured && <span className="food-featured-tag">Featured</span>}
        <button className={`favorite-button ${favorite ? 'is-favorite' : ''}`} onClick={() => onFavorite(item.id)} aria-label={favorite ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`}>
          <Icon name="heart" size={18} />
        </button>
      </div>
      <div className="food-card-content">
        <div className="food-meta"><span>{item.seller}</span><span className="rating"><Icon name="star" size={13} /> {item.rating}</span></div>
        <h3><button type="button" className="food-title-button" onClick={() => onPreview(item)}>{item.name}</button></h3>
        <div className="food-card-bottom">
          <span className="food-time"><Icon name="clock" size={14} /> {item.time}</span>
          <span className="food-price">{formatCurrency(item.price)}</span>
        </div>
        <button className="food-preview-link" type="button" onClick={() => onPreview(item)}>View product <Icon name="arrow" size={13} /></button>
        <button className="negotiate-link" type="button" onClick={() => onNegotiate(item)}>Ask / negotiate</button>
        <button className="quick-add" onClick={() => onAdd(item.id)} aria-label={`Add ${item.name} to cart`}><Icon name="plus" size={17} /></button>
      </div>
    </article>
  )
}

function HowItWorksPage({ onBrowse, onBecomeSeller }) {
  return (
    <main className="how-it-works-page">
      <section className="how-it-works how-it-works-standalone">
        <div className="how-it-works-heading">
          <span className="eyebrow">A GOOD THING, MADE SIMPLE</span>
          <h1>Good food is just around the corner<span className="brand-period">.</span></h1>
          <p>Discover local food, connect with the people who make it, and enjoy it your way.</p>
        </div>
        <div className="how-it-works-steps">
          <article><span>01</span><h2>Find your next favorite</h2><p>Browse dishes and makers from approved neighborhood kitchens. Check ingredients, allergens, prices, and where each seller delivers.</p></article>
          <article><span>02</span><h2>Talk or place your order</h2><p>Ask a seller a question or make an offer. When you’re ready, add food from one seller to your bag and check out securely.</p></article>
          <article><span>03</span><h2>Enjoy it your way</h2><p>Choose pickup or seller delivery where available. Follow your order from your buyer account while the seller prepares it.</p></article>
        </div>
      </section>
      <section className="how-it-works-assurance">
        <div><span className="eyebrow">MADE FOR GOOD NEIGHBORS</span><h2>A more personal way to find good food.</h2><p>Savorly brings local buyers and food makers together. Sellers are reviewed before their stores and listings appear in the marketplace.</p></div>
        <div className="how-it-works-actions">
          <button type="button" className="primary-button" onClick={onBrowse}>Explore local food <Icon name="arrow" size={16} /></button>
          <button type="button" className="outline-button" onClick={onBecomeSeller}>Become a seller</button>
        </div>
      </section>
    </main>
  )
}

function ProductDetailsPage({ listingId, onBack, onAdd, onNegotiate }) {
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    let active = true
    async function loadProduct() {
      setLoading(true)
      setError('')
      try {
        const result = await api(`/api/listings/${encodeURIComponent(listingId)}`)
        if (active) setItem(mapListing(result.item))
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    Promise.resolve().then(loadProduct)
    return () => { active = false }
  }, [listingId, loadAttempt])

  return (
    <main className="product-details-page">
      <button type="button" className="product-back-link" onClick={onBack}><Icon name="chevron" size={15} /> Back to food</button>
      {loading && <div className="product-details-state">Loading product details…</div>}
      {error && <div className="product-details-state product-details-error" role="alert">{error}<button type="button" className="outline-button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Try again</button></div>}
      {!loading && !error && item && <article className="product-details-card">
        <div className="product-details-image">
          <img src={item.image} alt={item.name} />
          {item.isFeatured && <span className="food-featured-tag">Featured</span>}
        </div>
        <div className="product-details-copy">
          <span className="eyebrow">{item.category}</span>
          <h1>{item.name}<span className="brand-period">.</span></h1>
          <div className="product-details-byline">
            <span>Made by <strong>{item.seller}</strong>{[item.storeCity, item.storeState].filter(Boolean).length ? ` · ${[item.storeCity, item.storeState].filter(Boolean).join(', ')}` : ''}</span>
            <span className="product-availability">{item.quantityAvailable > 0 ? `${item.quantityAvailable} available` : 'Currently unavailable'}</span>
          </div>
          <strong className="product-details-price">{formatCurrency(item.price)}</strong>
          <p className="product-details-description">{item.description || 'Made fresh by a local Savorly seller.'}</p>
          {item.ingredients.length > 0 && <section className="product-details-section">
            <h2>Ingredients</h2><p>{item.ingredients.join(', ')}</p>
          </section>}
          {item.allergens.length > 0 && <section className="product-details-section product-allergens">
            <h2>Allergen information</h2><p>{item.allergens.join(', ')}</p>
          </section>}
          <section className="product-details-section">
            <h2>Fulfilment options</h2>
            <div className="product-fulfilment-list">
              {item.pickupAvailable && item.storePickupEnabled && <span><Icon name="store" size={16} /><span><strong>Pickup</strong><small>Collect from {item.seller}</small></span></span>}
              {item.sellerDeliveryAvailable && item.storeSellerDeliveryEnabled && item.deliveryAreas.length > 0 && <span><Icon name="pin" size={16} /><span><strong>Seller delivery</strong><small>{item.deliveryAreas.map((area) => `${area.label} · ${formatMinorUnits(area.deliveryFeeCents)}`).join('  ·  ')}</small></span></span>}
              {!((item.pickupAvailable && item.storePickupEnabled) || (item.sellerDeliveryAvailable && item.storeSellerDeliveryEnabled && item.deliveryAreas.length > 0)) && <small>Contact the seller for current fulfilment options.</small>}
            </div>
          </section>
          {item.storeDescription && <section className="product-details-seller">
            <span className="eyebrow">ABOUT THE SELLER</span>
            <p>{item.storeDescription}</p>
          </section>}
          <div className="product-details-actions">
            <button type="button" className="primary-button" disabled={item.quantityAvailable < 1} onClick={() => onAdd(item)}>Add to bag</button>
            <button type="button" className="outline-button" disabled={item.quantityAvailable < 1} onClick={() => onNegotiate(item)}>Ask / negotiate</button>
          </div>
        </div>
      </article>}
    </main>
  )
}

function BuyerView({ onAdd, onNegotiate, onPreview, onBecomeSeller, foodItems, loading, loadError, onRetry, deliveryAreas, deliveryAreasError, selectedDeliveryArea, onDeliveryAreaChange }) {
  const [category, setCategory] = useState('Everything')
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState([])
  const shownFood = useMemo(() => foodItems.filter((item) => {
    const matchesCategory = category === 'Everything' || item.category === category
    const matchesQuery = `${item.name} ${item.seller} ${item.category}`.toLowerCase().includes(query.toLowerCase())
    return matchesCategory && matchesQuery
  }), [category, foodItems, query])

  const toggleFavorite = (id) => {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  return (
    <main className="buyer-page" id="discover">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-line" /> FROM YOUR NEIGHBORHOOD</span>
          <h1>Good food.<br /><em>Good people.</em><br />Right around you.</h1>
          <p>Meet the cooks, bakers, and growers making your neighborhood taste a little more like home.</p>
          <div className="hero-search">
            <Icon name="search" size={20} />
            <input id="market-search" aria-label="Search dishes or local makers" placeholder="What are you craving?" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="button" onClick={() => document.getElementById('food-grid')?.scrollIntoView({ behavior: 'smooth' })}>Explore <Icon name="arrow" size={16} /></button>
          </div>
          <div className="hero-note">Made locally. Shared with love.</div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo">
            <img src="https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1200&q=90" alt="Fresh seasonal vegetables on a market table" />
          </div>
          <div className="floating-note"><span className="note-icon"><Icon name="leaf" size={18} /></span><span><strong>Picked for you</strong><small>{foodItems.length} local {foodItems.length === 1 ? 'find' : 'finds'} to explore</small></span></div>
          <span className="hero-scribble">a little closer<br />to the source ↙</span>
        </div>
        <div className="hero-stamp"><span>LOCAL</span><span className="stamp-separator" aria-hidden="true" /><span>LOVED</span></div>
      </section>

      <section className="buyer-delivery-location" aria-label="Delivery location">
        <span className="buyer-delivery-location-icon"><Icon name="pin" size={19} /></span>
        <div className="buyer-delivery-location-copy">
          <strong>Find sellers who deliver to you</strong>
          <span>{selectedDeliveryArea ? 'Showing sellers who deliver to your selected area. Fees are set by each seller.' : 'Choose your area to see local delivery options.'}</span>
        </div>
        <label>
          <span>Deliver to</span>
          <select value={selectedDeliveryArea} onChange={(event) => onDeliveryAreaChange(event.currentTarget.value)}>
            <option value="">All listings · choose area</option>
            {deliveryAreas.map((area) => <option key={area.key} value={area.key}>{area.label}</option>)}
          </select>
        </label>
        {selectedDeliveryArea && <button className="buyer-delivery-location-clear" type="button" onClick={() => onDeliveryAreaChange('')}>Clear</button>}
        {deliveryAreasError && <p className="form-error" role="alert">{deliveryAreasError}</p>}
      </section>

      <section className="category-showcase" aria-label="Browse food categories">
        <div className="category-showcase-heading">
          <div>
            <span className="eyebrow">A GOOD PLACE TO START</span>
            <h2>Find your next favorite<span className="brand-period">.</span></h2>
          </div>
          <p>Little pleasures, made just around the corner.</p>
        </div>
        <div className="category-tile-grid">
          {categoryTiles.map((item, index) => (
            <button
              key={item.name}
              type="button"
              className={`category-tile ${category === item.name ? 'active' : ''}`}
              onClick={() => setCategory(item.name)}
              aria-pressed={category === item.name}
            >
              <img src={item.image} alt="" />
              <span className="category-tile-shade" />
              <span className="category-tile-count">{foodItems.filter((foodItem) => foodItem.category === item.name).length} DISHES</span>
              <span className="category-tile-copy"><strong>{item.name}</strong><small>{item.detail}</small></span>
              <span className="category-tile-arrow"><Icon name="arrow" size={16} /></span>
              <span className="category-tile-number">0{index + 1}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="market-section" id="food-grid">
        <div className="section-heading">
          <div><span className="eyebrow">YOUR NEIGHBORHOOD, ON A PLATE</span><h2>Today’s good things<span className="brand-period">.</span></h2></div>
          <button type="button" className="text-link" onClick={() => {
            setCategory('Everything')
            setQuery('')
            document.getElementById('food-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}>See everything <Icon name="arrow" size={16} /></button>
        </div>
        <div className="market-tools">
          <div className="results-context" aria-live="polite"><span className="results-pulse" /> Showing <strong>{shownFood.length} {shownFood.length === 1 ? 'local find' : 'local finds'}</strong><span className="results-divider" /> {category === 'Everything' ? 'Picked for you' : category}</div>
          <div className="category-list" role="group" aria-label="Filter food by category">
            {['Everything', ...categoryTiles.map((item) => item.name)].map((item) => (
              <button
                key={item}
                type="button"
                className={`category-chip ${category === item ? 'active' : ''}`}
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="food-grid">
          {shownFood.map((item) => <FoodCard key={item.id} item={item} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite} onAdd={onAdd} onNegotiate={onNegotiate} onPreview={onPreview} />)}
        </div>
        {loading && <div className="empty-search"><span>Finding good things nearby…</span></div>}
        {loadError && <div className="empty-search"><span>{loadError}</span><button onClick={onRetry}>Try again</button></div>}
        {!loading && !loadError && shownFood.length === 0 && <div className="empty-search"><span>{foodItems.length ? 'Nothing matches those filters.' : selectedDeliveryArea ? 'No listed sellers currently deliver to this area. Try another area or clear the location filter.' : 'No food listings are available yet.'}</span><button onClick={() => { setQuery(''); setCategory('Everything'); if (selectedDeliveryArea) onDeliveryAreaChange('') }}>Clear filters</button></div>}
        <div className="seller-callout"><span className="callout-ornament"><Icon name="leaf" size={20} /></span><div><span className="eyebrow">COOK SOMETHING GOOD?</span><h3>Your kitchen has a place here.</h3><p>Share what you make with the people just around the corner.</p></div><button onClick={onBecomeSeller}>Meet the seller community <Icon name="arrow" size={16} /></button></div>
      </section>
    </main>
  )
}

function WorkspaceSidebar({ role, active, onSelect, user, store }) {
  const sellerItems = [
    { label: 'Overview', icon: 'grid' },
    { label: 'Orders', icon: 'package' },
    { label: 'Messages', icon: 'messages' },
    { label: 'My menu', icon: 'store' },
    { label: 'Settings', icon: 'home' },
    { label: 'Plans & storefront', icon: 'grid' },
    { label: 'Payouts', icon: 'chart' },
    { label: 'Help & complaints', icon: 'bell' },
  ]
  const adminItems = [
    { label: 'Overview', icon: 'grid' },
    { label: 'Seller approvals', icon: 'users' },
    { label: 'Sellers', icon: 'store' },
    { label: 'Listings', icon: 'store' },
    { label: 'Listing history', icon: 'clock' },
    { label: 'Orders & issues', icon: 'package' },
    { label: 'Support inbox', icon: 'bell' },
    { label: 'Buyers', icon: 'users' },
    { label: 'Settings', icon: 'grid' },
    { label: 'Subscription plans', icon: 'chart' },
  ]
  const items = role === 'seller' ? sellerItems : adminItems
  return (
    <aside className="workspace-sidebar">
      <div className="workspace-label">{role === 'seller' ? 'YOUR BUSINESS' : 'WORKSPACE'}</div>
      <div className="workspace-switch"><span className="store-avatar">{(store?.name || user?.name || 'S')[0]}</span><span><strong>{store?.name || user?.name || 'Savorly'}</strong><small>{[store?.city, store?.state].filter(Boolean).join(', ') || user?.email}</small></span><Icon name="chevron" size={15} /></div>
      <nav className="workspace-nav" aria-label={`${role} navigation`}>
        {items.map((item) => <button key={item.label} className={active === item.label ? 'workspace-nav-item active' : 'workspace-nav-item'} onClick={() => onSelect(item.label)}><Icon name={item.icon} size={17} /><span>{item.label}</span></button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-plant">✿</span><strong>Here when you need us.</strong><p>Get a hand from our local support team.</p><button type="button" onClick={() => onSelect(role === 'seller' ? 'Help & complaints' : 'Support inbox')}>Visit help center <Icon name="arrow" size={13} /></button></div>
        <div className="profile-row"><span className="profile-avatar">{user?.name?.slice(0, 2).toUpperCase()}</span><span><strong>{user?.name}</strong><small>{role === 'seller' ? 'Store owner' : 'Administrator'}</small></span></div>
      </div>
    </aside>
  )
}

function SellerStoreSettings({ store, onStoreUpdated }) {
  const toDeliveryAreaForm = (areas) => (areas || []).map(({ state, city, area, deliveryFeeCents }) => ({
    state,
    city,
    area,
    deliveryFeeNaira: ((deliveryFeeCents || 0) / 100).toFixed(2),
  }))
  const [deliveryAreas, setDeliveryAreas] = useState(() => toDeliveryAreaForm(store.deliveryAreas))
  const [deliveryEnabled, setDeliveryEnabled] = useState(Boolean(store.sellerDeliveryEnabled))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function saveSettings(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const sellerDeliveryEnabled = form.get('sellerDeliveryEnabled') === 'on'
    if (sellerDeliveryEnabled && !deliveryAreas.length) {
      setError('Add at least one delivery area before enabling seller delivery.')
      return
    }
    if (deliveryAreas.some((area) => {
      const fee = Number(area.deliveryFeeNaira)
      return !Number.isFinite(fee) || fee < 0 || fee > 1_000_000
    })) {
      setError('Enter a delivery fee between ₦0 and ₦1,000,000 for each area.')
      return
    }

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/seller/store', {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.get('name'),
          description: form.get('description'),
          city: form.get('city'),
          state: form.get('state'),
          pickupEnabled: form.get('pickupEnabled') === 'on',
          sellerDeliveryEnabled,
          deliveryAreas: deliveryAreas.map(({ state, city, area, deliveryFeeNaira }) => ({
            state,
            city,
            area,
            deliveryFeeCents: Math.round(Number(deliveryFeeNaira) * 100),
          })),
        }),
      })
      onStoreUpdated(result.store)
      setDeliveryAreas(toDeliveryAreaForm(result.store.deliveryAreas))
      setNotice('Store profile and delivery locations updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function updateArea(index, field, value) {
    setDeliveryAreas((current) => current.map((area, areaIndex) => areaIndex === index ? { ...area, [field]: value } : area))
  }

  return (
    <section className="panel seller-live-panel">
      <div className="panel-heading"><div><h2>Seller settings</h2><p>Update your store details, pickup, and delivery coverage.</p></div></div>
      <form className="seller-settings-form" onSubmit={saveSettings}>
        <label>Store name<input name="name" defaultValue={store.name} required /></label>
        <label>City<input name="city" defaultValue={store.city} required /></label>
        <label>State<input name="state" defaultValue={store.state} required /></label>
        <label>Description<textarea name="description" defaultValue={store.description} /></label>
        <label className="checkbox-field"><input type="checkbox" name="pickupEnabled" defaultChecked={store.pickupEnabled} /> Pickup available</label>
        <label className="checkbox-field"><input type="checkbox" name="sellerDeliveryEnabled" checked={deliveryEnabled} onChange={(event) => setDeliveryEnabled(event.currentTarget.checked)} /> Seller delivery available</label>
        <fieldset className="seller-delivery-area-editor">
          <legend>Where can you deliver?</legend>
          <p>Add each state, city, and neighborhood/area you serve, then set its delivery fee in naira. Enter 0 for free delivery.</p>
          {deliveryAreas.map((area, index) => (
            <div className="seller-delivery-area-row" key={`delivery-area-${index}`}>
              <label>State<input value={area.state} maxLength="80" required={deliveryEnabled} onChange={(event) => updateArea(index, 'state', event.currentTarget.value)} /></label>
              <label>City<input value={area.city} maxLength="80" required={deliveryEnabled} onChange={(event) => updateArea(index, 'city', event.currentTarget.value)} /></label>
              <label>Area / neighborhood<input value={area.area} maxLength="80" required={deliveryEnabled} onChange={(event) => updateArea(index, 'area', event.currentTarget.value)} /></label>
              <label>Delivery fee (₦)<input type="number" min="0" max="1000000" step="0.01" value={area.deliveryFeeNaira} required={deliveryEnabled} onChange={(event) => updateArea(index, 'deliveryFeeNaira', event.currentTarget.value)} /></label>
              <button type="button" className="seller-delivery-area-remove" aria-label={`Remove delivery area ${index + 1}`} onClick={() => setDeliveryAreas((current) => current.filter((_, areaIndex) => areaIndex !== index))}>Remove</button>
            </div>
          ))}
          {deliveryAreas.length < 30 && <button type="button" className="seller-delivery-area-add" onClick={() => setDeliveryAreas((current) => [...current, { state: '', city: '', area: '', deliveryFeeNaira: '0.00' }])}>+ Add delivery area</button>}
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="seller-notice" role="status">{notice}</p>}
        <button className="primary-button" disabled={busy}>{busy ? 'Saving settings…' : 'Save settings'}</button>
      </form>
    </section>
  )
}

function SellerView({ user }) {
  const [active, setActive] = useState('Overview')
  const [store, setStore] = useState(null)
  const [sellerOrders, setSellerOrders] = useState([])
  const [sellerListings, setSellerListings] = useState([])
  const [paystackStatus, setPaystackStatus] = useState(null)
  const [banks, setBanks] = useState([])
  const [bankCode, setBankCode] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [verifiedAccount, setVerifiedAccount] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [addingListing, setAddingListing] = useState(false)
  const [listingPhotoUrl, setListingPhotoUrl] = useState('')
  const [acceptingPickupOrder, setAcceptingPickupOrder] = useState(null)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setError('')
    try {
      const [storeResult, orderResult, listingResult] = await Promise.all([
        api('/api/seller/store'),
        api('/api/seller/orders'),
        api('/api/seller/listings'),
      ])
      setStore(storeResult.store)
      setSellerOrders(orderResult.items)
      setSellerListings(listingResult.items)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { Promise.resolve().then(refresh) }, [])

  async function updateOrder(id, action, details = {}) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api(`/api/seller/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ action, ...details }) })
      setNotice(`Order updated: ${action}.`)
      await refresh()
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function acceptPickupOrder(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const accepted = await updateOrder(acceptingPickupOrder._id, 'accept', {
      pickupLocation: form.get('pickupLocation'),
      pickupWindow: form.get('pickupWindow'),
      pickupInstructions: form.get('pickupInstructions'),
    })
    if (accepted) setAcceptingPickupOrder(null)
  }

  async function addListing(event) {
    event.preventDefault()
    setBusy(true)
    const form = new FormData(event.currentTarget)
    try {
      await api('/api/seller/listings', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          description: form.get('description'),
          category: form.get('category'),
          priceCents: Math.round(Number(form.get('price')) * 100),
          quantity: Number(form.get('quantity')),
          photoUrl: listingPhotoUrl,
          pickupAvailable: form.get('pickupAvailable') === 'on',
          sellerDeliveryAvailable: form.get('sellerDeliveryAvailable') === 'on',
        }),
      })
      setAddingListing(false)
      setListingPhotoUrl('')
      setNotice('Listing submitted for admin review.')
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function uploadListingPhoto(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await uploadImageFile('/api/seller/images/listing', file)
      setListingPhotoUrl(result.photoUrl)
      setNotice('Menu photo uploaded.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function updateListingDelivery(item) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api(`/api/seller/listings/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sellerDeliveryAvailable: !item.sellerDeliveryAvailable }),
      })
      setNotice(`${item.name} fulfillment updated and submitted for review.`)
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (active !== 'Payouts') return
    Promise.resolve().then(async () => {
      try {
        const status = await api('/api/seller/paystack/status')
        setPaystackStatus(status)
        if (!status.connected) {
          const result = await api('/api/seller/paystack/banks')
          setBanks(result.items)
        }
      } catch (requestError) {
        setError(requestError.message)
      }
    })
  }, [active])

  async function verifyPaystackAccount(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setVerifiedAccount(null)
    try {
      const result = await api('/api/seller/paystack/resolve-account', {
        method: 'POST',
        body: JSON.stringify({ bankCode, accountNumber }),
      })
      setVerifiedAccount(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function savePaystackAccount() {
    setBusy(true)
    setError('')
    try {
      const status = await api('/api/seller/paystack/onboarding', {
        method: 'POST',
        body: JSON.stringify({ bankCode, accountNumber }),
      })
      setPaystackStatus(status)
      setVerifiedAccount(null)
      setNotice('Your Nigerian bank account is connected for payouts.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function refreshPaystackStatus() {
    setError('')
    try {
      const status = await api('/api/seller/paystack/status')
      setPaystackStatus(status)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <main className="workspace-page">
      <WorkspaceSidebar role="seller" active={active} onSelect={setActive} user={user} store={store} />
      <section className="workspace-main">
        <div className="workspace-top"><div className="breadcrumbs">Your business <Icon name="chevron" size={13} /> {active}</div><span className="date-label">{today}</span></div>
        <div className="workspace-title-row"><div><span className="eyebrow">{store?.status?.replace('_', ' ').toUpperCase() || 'SELLER WORKSPACE'}</span><h1>{active === 'Orders' ? 'Your orders' : `Welcome, ${user.name}`}<span className="brand-period">.</span></h1><p>{store?.status === 'pending_review' ? 'Your store is awaiting admin approval. You can prepare listings in the meantime.' : 'Manage orders, menu items, store details, and payments.'}</p></div>        {active === 'My menu' && <button className="primary-button" onClick={() => { setListingPhotoUrl(''); setAddingListing(true) }}><Icon name="plus" size={17} /> Add a menu item</button>}</div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="seller-notice" role="status">{notice}</p>}
        {active === 'Overview' && <section className="seller-plan-promo">
          <div><span className="eyebrow">GROW YOUR STOREFRONT</span><strong>Choose a seller plan</strong><p>Compare Free, Supper, Ultra and Pro, then customize your storefront to fit your plan.</p></div>
          <button type="button" className="primary-button" onClick={() => setActive('Plans & storefront')}>View plans <Icon name="arrow" size={15} /></button>
        </section>}
        {active === 'Overview' && <div className="stat-grid">
          <div className="stat-card"><span className="stat-label">Total orders</span><strong>{sellerOrders.length}</strong><small className="stat-neutral">From your store</small></div>
          <div className="stat-card"><span className="stat-label">Menu listings</span><strong>{sellerListings.length}</strong><small className="stat-neutral">{sellerListings.filter((item) => item.status === 'active').length} active</small></div>
          <div className="stat-card"><span className="stat-label">Store status</span><strong className="seller-status-value">{store?.status?.replace('_', ' ') || 'Loading'}</strong><small className="stat-neutral">{[store?.city, store?.state].filter(Boolean).join(', ')}</small></div>
        </div>}
        {active === 'Overview' || active === 'Orders' ? <section className="panel orders-panel">
          <div className="panel-heading"><div><h2>{active === 'Orders' ? 'All orders' : 'Recent orders'}</h2><p>Live orders and their current status.</p></div></div>
          <div className="seller-live-list">{sellerOrders.map((order) => {
            const nextAction = { awaiting_seller: 'accept', accepted: 'preparing', preparing: 'ready', ready: 'complete' }[order.status]
            return <div className="seller-live-row" key={order._id}>
              <span><strong>Order {order._id.slice(-6).toUpperCase()}</strong><small>{order.buyer?.name || 'Buyer'} · {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</small><small>Paystack · payment {order.paymentStatus.replaceAll('_', ' ')} · payout {order.payoutStatus.replaceAll('_', ' ')}</small>{order.fulfillment === 'seller_delivery' ? <small className="seller-order-delivery">Deliver to: {order.deliveryArea} · {order.deliveryAddress} · Fee: {formatMinorUnits(order.deliveryFeeCents || 0, order.currency)}</small> : order.status === 'awaiting_seller' ? <small className="seller-order-delivery">Add pickup location and collection time when accepting.</small> : <small className="seller-order-delivery">Pickup: {order.pickupLocation} · {order.pickupWindow}{order.pickupInstructions ? ` · ${order.pickupInstructions}` : ''}</small>}</span>
              <span className="status-pill blue"><i />{order.status.replaceAll('_', ' ')}</span>
              <strong>{formatMinorUnits(order.totalCents, order.currency)}</strong>
              {nextAction && <div className="seller-row-actions"><button className="accept-button" disabled={busy} onClick={() => nextAction === 'accept' && order.fulfillment === 'pickup' ? setAcceptingPickupOrder(order) : updateOrder(order._id, nextAction)}>{nextAction === 'accept' && order.fulfillment === 'pickup' ? 'Confirm pickup & accept' : nextAction}</button>{order.status === 'awaiting_seller' && <button className="review-button" disabled={busy} onClick={() => updateOrder(order._id, 'decline')}>Decline</button>}</div>}
            </div>
          })}{!sellerOrders.length && <p className="seller-empty">No orders yet.</p>}</div>
        </section> : null}
        {active === 'My menu' && <section className="panel seller-live-panel"><div className="panel-heading"><div><h2>Your listings</h2><p>New and edited listings need admin approval before they appear publicly.</p></div></div>
          {sellerListings.map((item) => <div className="seller-live-row" key={item._id}><span><strong>{item.name}</strong><small>{item.category} · {item.quantity} available</small></span><span className="status-pill blue"><i />{item.status.replaceAll('_', ' ')}</span><strong>{formatMinorUnits(item.priceCents)}</strong>{store?.sellerDeliveryEnabled && store.deliveryAreas?.length > 0 && <button type="button" className="seller-delivery-toggle" disabled={busy} onClick={() => updateListingDelivery(item)}>{item.sellerDeliveryAvailable ? 'Disable delivery' : 'Enable delivery'}</button>}</div>)}
          {!sellerListings.length && <p className="seller-empty">You have not added any listings.</p>}
        </section>}
        {active === 'Settings' && store && <SellerStoreSettings store={store} onStoreUpdated={setStore} />}
        {active === 'Plans & storefront' && (store
          ? <SellerPlansAndStorefront store={store} listings={sellerListings} onStoreUpdated={setStore} />
          : <p className="seller-empty">Loading your store and plan options…</p>)}
        {active === 'Payouts' && <section className="panel seller-live-panel"><div className="panel-heading"><div><h2>Payments & payouts</h2><p>Paystack processes buyer payments. Seller payouts are sent after the buyer confirms receipt.</p></div></div>
          <p>{paystackStatus ? `Connected: ${paystackStatus.connected ? 'yes' : 'no'} · Payments enabled: ${paystackStatus.chargesEnabled ? 'yes' : 'no'} · Payouts enabled: ${paystackStatus.payoutsEnabled ? 'yes' : 'no'}` : 'Check your Paystack account status or connect a payout account.'}</p>
          {paystackStatus?.connected
            ? <p className="seller-empty">Your payout account is connected. Contact marketplace support if you need to change the bank account.</p>
            : store?.status === 'approved'
              ? <form className="seller-settings-form payout-account-form" onSubmit={verifyPaystackAccount}>
              <label>Bank<select value={bankCode} onChange={(event) => { setBankCode(event.currentTarget.value); setVerifiedAccount(null) }} required><option value="">Choose your bank</option>{banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}</select></label>
              <label>Account number<input value={accountNumber} onChange={(event) => { setAccountNumber(event.currentTarget.value.replace(/\D/g, '').slice(0, 10)); setVerifiedAccount(null) }} inputMode="numeric" autoComplete="off" maxLength="10" required /></label>
              <div className="seller-action-buttons"><button className="outline-button" type="submit" disabled={busy || !bankCode || accountNumber.length !== 10}>{busy ? 'Verifying…' : 'Verify bank account'}</button>
                {verifiedAccount && <button className="primary-button" type="button" disabled={busy} onClick={savePaystackAccount}>{busy ? 'Connecting…' : 'Connect payout account'}</button>}
              </div>
              {verifiedAccount && <p className="seller-notice" role="status">Verified: {verifiedAccount.accountName} · account ending {verifiedAccount.accountNumber.slice(-4)}. Paystack will hold the payout details.</p>}
              </form>
              : <p className="seller-empty">Payout setup becomes available after your store is approved.</p>}
          <div className="seller-action-buttons"><button className="outline-button" onClick={refreshPaystackStatus}>Refresh payout status</button></div>
        </section>}
        {active === 'Messages' && <section className="panel seller-live-panel seller-messages-panel"><div className="panel-heading"><div><h2>Buyer conversations</h2><p>Answer questions, review offers, and agree on a price before checkout.</p></div></div><ConversationWorkspace role="seller" user={user} /></section>}
        {active === 'Help & complaints' && <SellerSupportRequest user={user} />}
        {acceptingPickupOrder && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setAcceptingPickupOrder(null) }}><section className="app-dialog" role="dialog" aria-modal="true" aria-labelledby="pickup-confirmation-title"><button className="dialog-close" type="button" disabled={busy} onClick={() => setAcceptingPickupOrder(null)} aria-label="Close dialog">×</button><span className="eyebrow">ORDER {acceptingPickupOrder._id.slice(-6).toUpperCase()}</span><h2 id="pickup-confirmation-title">Confirm pickup details.</h2><p>Share where and when the buyer can collect this order. They’ll see these details after you accept.</p><form className="app-form" onSubmit={acceptPickupOrder}>
          <label>Pickup location<input name="pickupLocation" required minLength="5" maxLength="500" placeholder="Street address, shop name, or clear meeting point" /></label>
          <label>Collection time<input name="pickupWindow" required minLength="3" maxLength="120" placeholder="For example, today between 3pm and 5pm" /></label>
          <label>Extra instructions<textarea name="pickupInstructions" maxLength="1000" placeholder="Optional directions or what the buyer should look for" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button dialog-submit" disabled={busy}>{busy ? 'Accepting order…' : 'Save pickup details & accept'}</button>
        </form></section></div>}
        {addingListing && <div className="dialog-backdrop"><section className="app-dialog" role="dialog" aria-modal="true" aria-labelledby="listing-form-title"><button className="dialog-close" type="button" onClick={() => { setAddingListing(false); setListingPhotoUrl('') }} aria-label="Close dialog">×</button><span className="eyebrow">YOUR MENU</span><h2 id="listing-form-title">Add a dish.</h2><form className="app-form" onSubmit={addListing}>
          <label>Name<input name="name" required minLength="2" maxLength="120" /></label><label>Description<textarea name="description" required minLength="5" maxLength="1500" /></label><label>Category<input name="category" required /></label><label>Price in naira<input name="price" type="number" min="0.50" step="0.01" required /></label><label>Quantity<input name="quantity" type="number" min="0" max="10000" required /></label><label>Menu photo<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={busy} onChange={uploadListingPhoto} /></label>{listingPhotoUrl && <img className="seller-cover-preview" src={listingPhotoUrl} alt="Uploaded menu item preview" />}
          <label className="checkbox-field"><input name="pickupAvailable" type="checkbox" defaultChecked /> Pickup available</label>
          <label className="checkbox-field"><input name="sellerDeliveryAvailable" type="checkbox" disabled={!store?.sellerDeliveryEnabled || !store?.deliveryAreas?.length} /> Local delivery available{(!store?.sellerDeliveryEnabled || !store?.deliveryAreas?.length) && <small>Add delivery areas and enable delivery in Settings first.</small>}</label>
          <button className="primary-button dialog-submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
        </form></section></div>}
      </section>
    </main>
  )
}

function SellerPlansAndStorefront({ store, listings, onStoreUpdated }) {
  const [planData, setPlanData] = useState(null)
  const [autoRenew, setAutoRenew] = useState(false)
  const [accentColor, setAccentColor] = useState(store.accentColor || '#66804c')
  const [coverImageUrl, setCoverImageUrl] = useState(store.coverImageUrl || '')
  const [layoutStyle, setLayoutStyle] = useState(store.layoutStyle || 'classic')
  const [featuredListingIds, setFeaturedListingIds] = useState((store.featuredListingIds || []).map(String))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.resolve().then(async () => {
      try {
        setPlanData(await api('/api/seller/plans'))
      } catch (requestError) {
        setError(requestError.message)
      }
    })
  }, [])

  const currentPlan = planData?.plans.find((plan) => plan.key === planData.current.key)
  const features = currentPlan?.features || {}
  const activeListings = listings.filter((listing) => listing.status === 'active')

  async function purchase(planKey) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/seller/plans/checkout', {
        method: 'POST',
        body: JSON.stringify({ planKey, autoRenew }),
      })
      window.location.assign(result.checkoutUrl)
    } catch (requestError) {
      setError(requestError.message)
      setBusy(false)
    }
  }

  async function cancelRenewal() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/seller/plans/cancel-renewal', { method: 'POST' })
      setNotice(`Automatic renewal cancelled. Your current plan remains active until ${new Date(result.expiresAt).toLocaleDateString()}.`)
      setPlanData(await api('/api/seller/plans'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveStorefront(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/seller/store', {
        method: 'PATCH',
        body: JSON.stringify({ accentColor, coverImageUrl, layoutStyle, featuredListingIds }),
      })
      onStoreUpdated(result.store)
      setNotice('Your storefront design has been saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function uploadStoreCover(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await uploadImageFile('/api/seller/images/store-cover', file)
      setCoverImageUrl(result.coverImageUrl)
      onStoreUpdated({ ...store, coverImageUrl: result.coverImageUrl })
      setNotice('Store cover uploaded.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function toggleFeaturedListing(id) {
    setFeaturedListingIds((current) => current.includes(id)
      ? current.filter((listingId) => listingId !== id)
      : current.length < (features.featuredListingsLimit || 0) ? [...current, id] : current)
  }

  return (
    <>
      <section className="panel seller-live-panel seller-plan-panel">
        <div className="panel-heading"><div><h2>Your seller plan</h2><p>Choose the storefront tools that fit your business. Buyers always order for free.</p></div></div>
        {!planData
          ? <p className="seller-empty">Loading seller plans…</p>
          : <>
            <div className="seller-current-plan">
              <span><small>CURRENT PLAN</small><strong>{planData.current.name}</strong></span>
              <span><small>RENEWAL</small><strong>{planData.current.autoRenew ? 'Automatic' : 'Manual'}</strong></span>
              {planData.current.expiresAt && <span><small>ACTIVE UNTIL</small><strong>{new Date(planData.current.expiresAt).toLocaleDateString()}</strong></span>}
              {planData.current.canCancelRenewal && <button className="review-button" type="button" disabled={busy} onClick={cancelRenewal}>Cancel auto-renewal</button>}
              {planData.current.autoRenew && !planData.current.canCancelRenewal && <small className="seller-plan-sync-note">Automatic renewal is syncing with Paystack. Cancellation controls will appear shortly.</small>}
              {planData.current.autoRenew && planData.current.key === 'free' && <small className="seller-plan-sync-note">Your renewal payment is processing. Paid storefront features resume after Paystack confirms payment.</small>}
            </div>
            <label className="seller-auto-renew"><input type="checkbox" checked={autoRenew} onChange={(event) => setAutoRenew(event.target.checked)} /> Opt in to automatic recurring charges through Paystack. You can cancel renewal any time.</label>
            <div className="seller-plan-options">
              {planData.plans.filter((plan) => plan.key !== 'free').map((plan) => <article className={`seller-plan-option${plan.enabled ? '' : ' unavailable'}`} key={plan.key}>
                <span className="eyebrow">{plan.billingInterval === 'annually' ? 'BILLED ANNUALLY' : 'BILLED MONTHLY'}</span>
                <h3>{plan.name}</h3>
                <strong className="seller-plan-price">{plan.priceKobo ? formatMinorUnits(plan.priceKobo) : 'Price not set'}{plan.priceKobo > 0 && <small> / {plan.billingInterval === 'annually' ? 'year' : 'month'}</small>}</strong>
                <small className="seller-plan-renewal-copy">{plan.enabled ? autoRenew ? 'Automatically renews each billing period until you cancel.' : 'One-time payment for this billing period; renew manually.' : 'Not available yet. The marketplace admin must set a price and enable this plan.'}</small>
                <ul>
                  {plan.features.accentColor && <li>Custom brand colors</li>}
                  {plan.features.coverImage && <li>Store cover image</li>}
                  {plan.features.customLayout && <li>Advanced storefront layouts</li>}
                  {plan.features.featuredListingsLimit > 0 && <li>Feature up to {plan.features.featuredListingsLimit} menu items</li>}
                </ul>
                <button className="primary-button" type="button" disabled={busy || !plan.enabled || plan.priceKobo < 5000 || planData.current.autoRenew || (planData.current.expiresAt && new Date(planData.current.expiresAt) > new Date())} onClick={() => purchase(plan.key)}>{!plan.enabled ? 'Coming soon' : busy ? 'Preparing checkout…' : `Choose ${plan.name}`}</button>
              </article>)}
            </div>
          </>}
      </section>
      <section className="panel seller-live-panel seller-storefront-editor">
        <div className="panel-heading"><div><h2>Storefront design</h2><p>Customize how your kitchen appears to buyers, based on the features in your current plan.</p></div></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="seller-notice" role="status">{notice}</p>}
        <form className="seller-settings-form" onSubmit={saveStorefront}>
          <label>Brand color<input type="color" value={accentColor} disabled={!features.accentColor} onChange={(event) => setAccentColor(event.target.value)} />{!features.accentColor && <small>Available on an eligible seller plan.</small>}</label>
          <label>Store cover image<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={!features.coverImage || busy} onChange={uploadStoreCover} />{!features.coverImage && <small>Available on an eligible seller plan.</small>}</label>
          {coverImageUrl && <img className="seller-cover-preview" src={coverImageUrl} alt="Store cover preview" />}
          <label>Storefront layout<select value={layoutStyle} disabled={!features.customLayout} onChange={(event) => setLayoutStyle(event.target.value)}><option value="classic">Classic</option><option value="editorial">Editorial</option><option value="grid">Product grid</option></select>{!features.customLayout && <small>Advanced layouts are available on an eligible seller plan.</small>}</label>
          <fieldset className="seller-featured-listings"><legend>Featured menu items ({featuredListingIds.length}/{features.featuredListingsLimit || 0})</legend>
            {!features.featuredListingsLimit && <small>Featured items are available on an eligible seller plan.</small>}
            {activeListings.map((listing) => <label className="checkbox-field" key={listing._id}><input type="checkbox" checked={featuredListingIds.includes(listing._id)} disabled={!features.featuredListingsLimit || (!featuredListingIds.includes(listing._id) && featuredListingIds.length >= features.featuredListingsLimit)} onChange={() => toggleFeaturedListing(listing._id)} />{listing.name}</label>)}
            {!activeListings.length && <small>Only approved active menu items can be featured.</small>}
          </fieldset>
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save storefront design'}</button>
        </form>
      </section>
    </>
  )
}

function SellerSupportRequest({ user }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/support', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          category: form.get('category'),
          orderReference: form.get('orderReference'),
          message: form.get('message'),
        }),
      })
      setNotice(`Your request ${result.ticketId.slice(-6).toUpperCase()} was sent to the admin support inbox.`)
      formElement.reset()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel seller-live-panel seller-support-panel">
      <div className="panel-heading"><div><h2>Help & complaints</h2><p>Send an issue or complaint directly to the admin support inbox. Include an order reference if it relates to an order.</p></div></div>
      <form className="support-request-form seller-support-form" onSubmit={submit}>
        <label>Your name<input name="name" defaultValue={user.name} required minLength="2" maxLength="100" autoComplete="name" /></label>
        <label>Email for a reply<input name="email" type="email" defaultValue={user.email} required maxLength="254" autoComplete="email" /></label>
        <label>What is this about?<select name="category" defaultValue="complaint"><option value="complaint">Complaint or feedback</option><option value="seller">Seller account</option><option value="payment">Payment or payout</option><option value="order">An order</option><option value="account">My account</option><option value="other">Something else</option></select></label>
        <label>Order reference (optional)<input name="orderReference" maxLength="100" /></label>
        <label>Describe the issue<textarea name="message" minLength="10" maxLength="3000" required placeholder="Tell us what happened and how we can help." /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="seller-notice" role="status">{notice}</p>}
        <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Sending…' : 'Send to admin'}</button>
      </form>
    </section>
  )
}

function AdminBuyers() {
  const [buyers, setBuyers] = useState([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const refresh = useCallback(async () => {
    setError('')
    try {
      const params = new URLSearchParams({ q: query, status })
      const result = await api(`/api/admin/buyers?${params}`)
      setBuyers(result.items)
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [query, status])

  useEffect(() => { Promise.resolve().then(refresh) }, [refresh])

  async function updateBuyer(buyer) {
    const nextStatus = buyer.status === 'active' ? 'suspended' : 'active'
    setBusyId(buyer._id)
    setError('')
    try {
      await api(`/api/admin/buyers/${buyer._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="panel seller-live-panel admin-buyers-panel">
      <div className="panel-heading">
        <div><h2>Buyer accounts <span className="heading-count">{buyers.length}</span></h2><p>Buyer registration and ordering remain free and unlimited.</p></div>
        <button className="outline-button" type="button" onClick={refresh}>Refresh</button>
      </div>
      <form className="admin-buyer-filters" onSubmit={(event) => { event.preventDefault(); refresh() }}>
        <label>Search buyers<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" /></label>
        <label>Account status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All buyers</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
        <button className="primary-button" type="submit">Search</button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="admin-buyer-list">
        {buyers.map((buyer) => <article className="admin-buyer-row" key={buyer._id}>
          <div className="admin-buyer-avatar">{buyer.name.slice(0, 1).toUpperCase()}</div>
          <span className="admin-buyer-identity"><strong>{buyer.name}</strong><small>{buyer.email}</small></span>
          <span className={`status-pill ${buyer.status === 'active' ? 'green' : 'blue'}`}><i />{buyer.status}</span>
          <small className="admin-buyer-date">Joined {new Date(buyer.createdAt).toLocaleDateString()}</small>
          <button className={buyer.status === 'active' ? 'review-button' : 'accept-button'} type="button" disabled={busyId === buyer._id} onClick={() => updateBuyer(buyer)}>{busyId === buyer._id ? 'Saving…' : buyer.status === 'active' ? 'Suspend' : 'Restore'}</button>
        </article>)}
        {!buyers.length && !error && <p className="seller-empty">No buyers match these filters.</p>}
      </div>
    </section>
  )
}

function AdminSubscriptionPlanSettings() {
  const [plans, setPlans] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.resolve().then(async () => {
      try {
        const result = await api('/api/admin/seller-plans')
        setPlans(result.plans)
      } catch (requestError) {
        setError(requestError.message)
      }
    })
  }, [])

  function updatePlan(key, update) {
    setPlans((current) => current.map((plan) => plan.key === key ? { ...plan, ...update } : plan))
  }

  function updateFeature(key, feature, value) {
    setPlans((current) => current.map((plan) => plan.key === key
      ? { ...plan, features: { ...plan.features, [feature]: value } }
      : plan))
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        plans: plans.map((plan) => ({
          key: plan.key,
          name: plan.name,
          priceKobo: plan.key === 'free' ? 0 : Math.round(Number(plan.priceNaira ?? (plan.priceKobo / 100)) * 100),
          billingInterval: plan.billingInterval,
          enabled: plan.key === 'free' || plan.enabled,
          features: plan.features,
        })),
      }
      const result = await api('/api/admin/seller-plans', { method: 'PUT', body: JSON.stringify(payload) })
      setPlans(result.plans)
      setNotice('Seller plan settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="admin-plan-settings" onSubmit={save}>
      <section className="panel seller-live-panel">
        <div className="panel-heading"><div><h2>Seller plans</h2><p>Configure seller pricing, billing cadence, and storefront customization limits. Buyers are not charged for registration or orders.</p></div></div>
        <div className="admin-plan-notice" role="note">Sellers can pay manually for one billing period or opt into automatic renewal at checkout. Existing subscriptions retain their purchased price and cadence if you later update these settings.</div>
        <div className="admin-plan-grid">
          {plans.map((plan) => <article className="admin-plan-card" key={plan.key}>
            <div className="admin-plan-card-heading"><span className="eyebrow">{plan.key === 'free' ? 'STARTER TIER' : 'SELLER TIER'}</span><h3>{plan.name}</h3></div>
            <label>Plan name<input value={plan.name} maxLength="40" onChange={(event) => updatePlan(plan.key, { name: event.target.value })} /></label>
            <label>Price per billing period (NGN)<input type="number" min={plan.key === 'free' || !plan.enabled ? '0' : '50'} step="1" value={plan.priceNaira ?? (plan.priceKobo / 100)} disabled={plan.key === 'free'} onChange={(event) => updatePlan(plan.key, { priceNaira: event.target.value })} /></label>
            <label>Billing cadence<select value={plan.billingInterval} onChange={(event) => updatePlan(plan.key, { billingInterval: event.target.value })}><option value="monthly">Monthly</option><option value="annually">Annually</option></select></label>
            <label className="checkbox-field"><input type="checkbox" checked={plan.enabled} disabled={plan.key === 'free'} onChange={(event) => updatePlan(plan.key, { enabled: event.target.checked })} /> Offer this plan</label>
            <div className="admin-plan-features">
              <span className="eyebrow">STOREFRONT FEATURES</span>
              <label className="checkbox-field"><input type="checkbox" checked={plan.features.accentColor} onChange={(event) => updateFeature(plan.key, 'accentColor', event.target.checked)} /> Custom brand color</label>
              <label className="checkbox-field"><input type="checkbox" checked={plan.features.coverImage} onChange={(event) => updateFeature(plan.key, 'coverImage', event.target.checked)} /> Store cover image</label>
              <label className="checkbox-field"><input type="checkbox" checked={plan.features.customLayout} onChange={(event) => updateFeature(plan.key, 'customLayout', event.target.checked)} /> Advanced storefront layout</label>
              <label>Featured menu items<input type="number" min="0" max="12" value={plan.features.featuredListingsLimit} onChange={(event) => updateFeature(plan.key, 'featuredListingsLimit', Number(event.target.value))} /></label>
            </div>
          </article>)}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="seller-notice" role="status">{notice}</p>}
        <div className="seller-action-buttons"><button className="primary-button" type="submit" disabled={busy || plans.length !== 4}>{busy ? 'Saving…' : 'Save plan settings'}</button></div>
      </section>
    </form>
  )
}

function AdminSettings({ user, onUserUpdated }) {
  const [name, setName] = useState(user.name)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [marketplaceSettings, setMarketplaceSettings] = useState({ supportEmail: '', supportPhone: '' })
  const [marketplaceLoading, setMarketplaceLoading] = useState(true)
  const [marketplaceLoaded, setMarketplaceLoaded] = useState(false)
  const [marketplaceLoadAttempt, setMarketplaceLoadAttempt] = useState(0)
  const [marketplaceBusy, setMarketplaceBusy] = useState(false)
  const [marketplaceError, setMarketplaceError] = useState('')
  const [marketplaceNotice, setMarketplaceNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.resolve().then(async () => {
      try {
        const result = await api('/api/admin/settings')
        if (active) {
          setMarketplaceSettings(result.settings)
          setMarketplaceLoaded(true)
          setMarketplaceError('')
        }
      } catch (requestError) {
        if (active) setMarketplaceError(requestError.message)
      } finally {
        if (active) setMarketplaceLoading(false)
      }
    })
    return () => { active = false }
  }, [marketplaceLoadAttempt])

  async function saveProfile(event) {
    event.preventDefault()
    setProfileBusy(true)
    setProfileError('')
    setProfileNotice('')
    try {
      const result = await api('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      })
      onUserUpdated(result.user)
      setName(result.user.name)
      setProfileNotice('Your administrator profile has been updated.')
    } catch (requestError) {
      setProfileError(requestError.message)
    } finally {
      setProfileBusy(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordNotice('')
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.')
      return
    }
    setPasswordBusy(true)
    try {
      await api('/api/auth/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordNotice('Your password has been updated.')
    } catch (requestError) {
      setPasswordError(requestError.message)
    } finally {
      setPasswordBusy(false)
    }
  }

  async function saveMarketplaceSettings(event) {
    event.preventDefault()
    setMarketplaceBusy(true)
    setMarketplaceError('')
    setMarketplaceNotice('')
    try {
      const result = await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(marketplaceSettings),
      })
      setMarketplaceSettings(result.settings)
      setMarketplaceNotice('Marketplace contact settings saved.')
    } catch (requestError) {
      setMarketplaceError(requestError.message)
    } finally {
      setMarketplaceBusy(false)
    }
  }

  return (
    <div className="admin-settings-grid">
      <section className="panel seller-live-panel admin-settings-card">
        <div className="panel-heading"><div><h2>Administrator profile</h2><p>Update the name shown in your admin workspace.</p></div></div>
        <form className="admin-settings-form" onSubmit={saveProfile}>
          <label>Full name<input value={name} onChange={(event) => setName(event.currentTarget.value)} required minLength="2" maxLength="100" autoComplete="name" /></label>
          <label>Email address<input value={user.email} readOnly aria-describedby="admin-email-note" /></label>
          <small id="admin-email-note">Email address changes are managed by the marketplace owner.</small>
          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          {profileNotice && <p className="seller-notice" role="status">{profileNotice}</p>}
          <button type="submit" className="primary-button" disabled={profileBusy || name.trim() === user.name}>{profileBusy ? 'Saving…' : 'Save profile'}</button>
        </form>
      </section>

      <section className="panel seller-live-panel admin-settings-card">
        <div className="panel-heading"><div><h2>Password & security</h2><p>Use your current password to set a new one.</p></div></div>
        <form className="admin-settings-form" onSubmit={changePassword}>
          <label>Current password<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} required maxLength="128" autoComplete="current-password" /></label>
          <label>New password<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.currentTarget.value)} required minLength="12" maxLength="128" autoComplete="new-password" /></label>
          <label>Confirm new password<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.currentTarget.value)} required minLength="12" maxLength="128" autoComplete="new-password" /></label>
          <small>Use at least 12 characters. Your current password is required to confirm this change.</small>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
          {passwordNotice && <p className="seller-notice" role="status">{passwordNotice}</p>}
          <button type="submit" className="primary-button" disabled={passwordBusy}>{passwordBusy ? 'Updating password…' : 'Update password'}</button>
        </form>
      </section>

      <section className="panel seller-live-panel admin-settings-card admin-marketplace-settings">
        <div className="panel-heading"><div><h2>Marketplace contact</h2><p>These details are shown in the public Help section. Leave a field blank to hide it.</p></div></div>
        {marketplaceLoading ? <p className="seller-empty">Loading marketplace settings…</p> : !marketplaceLoaded ? <div className="admin-settings-load-error">
          <p className="form-error" role="alert">{marketplaceError || 'Marketplace settings could not be loaded.'}</p>
          <button type="button" className="outline-button" onClick={() => { setMarketplaceError(''); setMarketplaceLoading(true); setMarketplaceLoadAttempt((attempt) => attempt + 1) }}>Try again</button>
        </div> : <form className="admin-settings-form" onSubmit={saveMarketplaceSettings}>
          <label>Public support email<input type="email" value={marketplaceSettings.supportEmail} onChange={(event) => setMarketplaceSettings((current) => ({ ...current, supportEmail: event.currentTarget.value }))} maxLength="254" autoComplete="email" placeholder="support@example.com" /></label>
          <label>Public support phone<input type="tel" value={marketplaceSettings.supportPhone} onChange={(event) => setMarketplaceSettings((current) => ({ ...current, supportPhone: event.currentTarget.value }))} maxLength="30" pattern="[0-9+() -]{7,30}" autoComplete="tel" placeholder="+234 800 000 0000" /></label>
          {marketplaceError && <p className="form-error" role="alert">{marketplaceError}</p>}
          {marketplaceNotice && <p className="seller-notice" role="status">{marketplaceNotice}</p>}
          <button type="submit" className="primary-button" disabled={marketplaceBusy}>{marketplaceBusy ? 'Saving…' : 'Save marketplace settings'}</button>
        </form>}
      </section>
    </div>
  )
}

function AdminListingHistory() {
  const [listings, setListings] = useState([])
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ status, page: String(page), limit: '25' })
    if (appliedSearch) params.set('q', appliedSearch)
    Promise.resolve().then(async () => {
      setLoading(true)
      setError('')
      try {
        const result = await api(`/api/admin/listings?${params}`)
        if (!active) return
        setListings(result.items)
        setTotal(result.total)
        setPages(Math.max(1, result.pages))
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    })
    return () => { active = false }
  }, [status, page, appliedSearch, reloadCount])

  function submitSearch(event) {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
  }

  function changeStatus(value) {
    setStatus(value)
    setPage(1)
  }

  return (
    <section className="panel seller-live-panel admin-listing-history">
      <div className="panel-heading">
        <div><h2>Listing history <span className="heading-count">{total.toLocaleString()}</span></h2><p>Review every listing and its current status, newest first.</p></div>
        <button type="button" className="outline-button" onClick={() => setReloadCount((count) => count + 1)} disabled={loading}>Refresh history</button>
      </div>
      <form className="admin-listing-history-filters" onSubmit={submitSearch}>
        <label>Search listings
          <input value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Listing name or category" maxLength="100" />
        </label>
        <label>Status
          <select value={status} onChange={(event) => changeStatus(event.currentTarget.value)}>
            <option value="all">All statuses</option>
            <option value="pending_review">Pending review</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <button type="submit" className="primary-button">Search</button>
      </form>
      {error && <div className="admin-listing-history-error" role="alert">
        <p>{error}</p><button type="button" className="outline-button" onClick={() => setReloadCount((count) => count + 1)}>Try again</button>
      </div>}
      {loading && <p className="seller-empty">Loading listing history…</p>}
      {!loading && !error && <div className="admin-listing-history-list">
        {listings.map((listing) => (
          <article className="admin-listing-history-row" key={listing._id}>
            {listing.photoUrl
              ? <img src={listing.photoUrl} alt="" className="admin-listing-history-image" />
              : <span className="admin-listing-history-image placeholder"><Icon name="store" size={18} /></span>}
            <div className="admin-listing-history-details">
              <strong>{listing.name}</strong>
              <span>{listing.store?.name || 'Unknown seller'}{[listing.store?.city, listing.store?.state].filter(Boolean).length ? ` · ${[listing.store?.city, listing.store?.state].filter(Boolean).join(', ')}` : ''}</span>
              <small>{listing.category} · {listing.quantity} available · Added {new Date(listing.createdAt).toLocaleDateString('en-NG')}</small>
            </div>
            <strong className="admin-listing-history-price">{formatMinorUnits(listing.priceCents)}</strong>
            <span className={`status-pill ${listing.status === 'active' ? 'green' : listing.status === 'pending_review' ? 'blue' : 'amber'}`}><i />{listing.status.replaceAll('_', ' ')}</span>
          </article>
        ))}
        {!listings.length && <p className="seller-empty">No listings match these filters.</p>}
      </div>}
      {!loading && !error && total > 0 && <div className="admin-listing-history-pagination">
        <span>Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total.toLocaleString()} listings</span>
        <div><button type="button" className="outline-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" className="outline-button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>
      </div>}
    </section>
  )
}

function AdminView({ user, onUserUpdated }) {
  const [active, setActive] = useState('Overview')
  const [approvals, setApprovals] = useState([])
  const [approvedSellers, setApprovedSellers] = useState([])
  const [pendingListings, setPendingListings] = useState([])
  const [supportOrders, setSupportOrders] = useState([])
  const [supportTickets, setSupportTickets] = useState([])
  const [supportEmailEnabled, setSupportEmailEnabled] = useState(false)
  const [totals, setTotals] = useState({ listings: 0, buyers: 0, sellers: 0 })
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  async function refresh() {
    setError('')
    try {
      const [sellerResult, listingResult, orderResult, ticketResult, approvedSellerResult, summaryResult] = await Promise.all([
        api('/api/admin/seller-applications'),
        api('/api/admin/listings'),
        api('/api/admin/orders'),
        api('/api/admin/support?status=all'),
        api('/api/admin/sellers'),
        api('/api/admin/summary'),
      ])
      setApprovals(sellerResult.items)
      setApprovedSellers(approvedSellerResult.items)
      setPendingListings(listingResult.items)
      setSupportOrders(orderResult.items)
      setSupportTickets(ticketResult.items)
      setSupportEmailEnabled(ticketResult.emailEnabled)
      setTotals(summaryResult.totals)
    } catch (requestError) { setError(requestError.message) }
  }

  useEffect(() => { Promise.resolve().then(refresh) }, [])

  async function reviewSeller(id, status) {
    setBusyId(id)
    try {
      await api(`/api/admin/seller-applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await refresh()
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  async function updateSeller(id, action) {
    setBusyId(id)
    setError('')
    try {
      await api(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      })
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  async function reviewListing(id, status) {
    setBusyId(id)
    try {
      await api(`/api/admin/listings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await refresh()
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  async function updateSupportTicket(id, update) {
    setBusyId(id)
    setError('')
    try {
      await api(`/api/admin/support/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(update),
      })
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <main className="workspace-page admin-workspace">
      <WorkspaceSidebar role="admin" active={active} onSelect={setActive} user={user} />
      <section className="workspace-main">
        <div className="workspace-top"><div className="breadcrumbs">Marketplace <Icon name="chevron" size={13} /> {active}</div><span className="admin-chip"><span /> Admin tools</span></div>
        <div className="workspace-title-row"><div><span className="eyebrow">ADMIN · {today.toUpperCase()}</span><h1>{active}<span className="brand-period">.</span></h1><p>Review and manage the marketplace. Every change is enforced by the API.</p></div></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {active === 'Overview' && <div className="admin-stat-grid">
          <div className="admin-stat"><span className="admin-stat-top"><span>SELLERS TO REVIEW</span></span><strong>{approvals.length}</strong><small>Pending applications</small></div>
          <div className="admin-stat"><span className="admin-stat-top"><span>LISTINGS TO REVIEW</span></span><strong>{pendingListings.length}</strong><small>Pending moderation</small></div>
          <div className="admin-stat"><span className="admin-stat-top"><span>ORDERS NEEDING SUPPORT</span></span><strong>{supportOrders.length}</strong><small>Open order cases</small></div>
          <div className="admin-stat admin-stat-total"><span className="admin-stat-top"><span>TOTAL LISTINGS</span></span><strong>{totals.listings.toLocaleString()}</strong><small>All listing statuses</small></div>
          <div className="admin-stat admin-stat-total"><span className="admin-stat-top"><span>REGISTERED BUYERS</span></span><strong>{totals.buyers.toLocaleString()}</strong><small>All buyer accounts</small></div>
          <div className="admin-stat admin-stat-total"><span className="admin-stat-top"><span>REGISTERED SELLERS</span></span><strong>{totals.sellers.toLocaleString()}</strong><small>All seller accounts</small></div>
          <div className="admin-stat"><span className="admin-stat-top"><span>ADMIN SESSION</span></span><strong>{user.name}</strong><small>Authenticated account</small></div>
        </div>}
        {active === 'Overview' || active === 'Seller approvals' ? <section className="panel seller-live-panel"><div className="panel-heading"><div><h2>Seller applications <span className="heading-count">{approvals.length}</span></h2><p>Review applications and approve stores before their listings can go live.</p></div></div>
          {approvals.map((item) => <div className="seller-live-row" key={item._id}><span><strong>{item.name}</strong><small>{[item.city, item.state].filter(Boolean).join(', ')} · {item.owner?.name} · {item.owner?.email}</small></span><span className="status-pill blue"><i />pending review</span><div className="seller-row-actions"><button className="accept-button" disabled={busyId === item._id} onClick={() => reviewSeller(item._id, 'approved')}>Approve</button><button className="review-button" disabled={busyId === item._id} onClick={() => reviewSeller(item._id, 'rejected')}>Reject</button></div></div>)}
          {!approvals.length && <p className="seller-empty">No seller applications need review.</p>}
        </section> : null}
        {active === 'Sellers' && <section className="panel seller-live-panel admin-sellers-panel">
          <div className="panel-heading"><div><h2>Approved sellers <span className="heading-count">{approvedSellers.length}</span></h2><p>View store details and manage seller or store access.</p></div><button className="outline-button" type="button" onClick={refresh}>Refresh sellers</button></div>
          {approvedSellers.map((item) => <AdminSellerRow key={item._id} store={item} busy={busyId === item._id} onAction={updateSeller} />)}
          {!approvedSellers.length && <p className="seller-empty">No approved or suspended sellers yet. Approved applications will appear here.</p>}
        </section>}
        {active === 'Overview' || active === 'Listings' ? <section className="panel seller-live-panel"><div className="panel-heading"><div><h2>Listings awaiting review <span className="heading-count">{pendingListings.length}</span></h2><p>Only approved sellers can publish listings.</p></div></div>
          {pendingListings.map((item) => <div className="seller-live-row" key={item._id}><span><strong>{item.name}</strong><small>{item.store?.name} · {item.category} · {item.quantity}</small></span><strong>{formatMinorUnits(item.priceCents)}</strong><div className="seller-row-actions"><button className="accept-button" disabled={busyId === item._id} onClick={() => reviewListing(item._id, 'active')}>Approve</button><button className="review-button" disabled={busyId === item._id} onClick={() => reviewListing(item._id, 'rejected')}>Reject</button></div></div>)}
          {!pendingListings.length && <p className="seller-empty">No listings need review.</p>}
        </section> : null}
        {active === 'Listing history' && <AdminListingHistory />}
        {(active === 'Orders & issues' || active === 'Overview') && <section className="panel seller-live-panel"><div className="panel-heading"><div><h2>Orders requiring support</h2><p>Orders flagged for follow-up.</p></div></div>
          {supportOrders.map((order) => <div className="seller-live-row" key={order._id}><span><strong>Order {order._id.slice(-6).toUpperCase()}</strong><small>{order.buyer?.email} · {order.store?.name}</small></span><span className="status-pill blue"><i />{order.status.replaceAll('_', ' ')}</span><strong>{formatMinorUnits(order.totalCents, order.currency)}</strong></div>)}
          {!supportOrders.length && <p className="seller-empty">No orders are flagged for support.</p>}
        </section>}
        {active === 'Support inbox' && <AdminSupportInbox
          tickets={supportTickets}
          emailEnabled={supportEmailEnabled}
          onRefresh={refresh}
          onSave={updateSupportTicket}
          busyId={busyId}
        />}
        {active === 'Buyers' && <AdminBuyers />}
        {active === 'Settings' && <AdminSettings user={user} onUserUpdated={onUserUpdated} />}
        {active === 'Subscription plans' && <AdminSubscriptionPlanSettings />}
      </section>
    </main>
  )
}

function ArchitectureView() {
  const journeys = [
    { title: 'Discover', detail: 'Buyer browses nearby food and maker profiles.' },
    { title: 'Reserve', detail: 'API checks availability and reserves stock.' },
    { title: 'Pay', detail: 'Payment provider creates and confirms checkout.' },
    { title: 'Prepare', detail: 'Verified webhook moves the order to the seller.' },
    { title: 'Fulfil', detail: 'Seller prepares food for pickup or delivery.' },
    { title: 'Settle', detail: 'Completion, refunds, and payouts are tracked.' },
  ]

  return (
    <main className="architecture-page">
      <div className="architecture-heading">
        <div>
          <span className="eyebrow">THE SYSTEM, AT A GLANCE</span>
          <h1>One marketplace.<br /><em>Every side connected.</em></h1>
          <p>How the buyer, seller, and admin experiences connect to the services behind them.</p>
        </div>
        <div className="architecture-stack-badge">
          <span>YOUR STACK</span>
          <strong>React <i /> Node.js <i /> MongoDB</strong>
        </div>
      </div>

      <section className="architecture-canvas" aria-label="Marketplace system architecture">
        <div className="architecture-stage people-stage">
          <div className="stage-heading"><span>01</span><h2>People</h2></div>
          <p className="stage-caption">Use the marketplace</p>
          <div className="actor-card"><span className="actor-icon buyer-icon"><Icon name="search" size={16} /></span><span><strong>Buyer</strong><small>Browse · order · review</small></span></div>
          <div className="actor-card"><span className="actor-icon seller-icon"><Icon name="store" size={16} /></span><span><strong>Seller</strong><small>List · prepare · fulfil</small></span></div>
          <div className="actor-card"><span className="actor-icon admin-icon"><Icon name="users" size={16} /></span><span><strong>Admin</strong><small>Approve · moderate · help</small></span></div>
        </div>

        <div className="architecture-connector"><span>HTTPS</span><Icon name="arrow" size={18} /></div>

        <div className="architecture-stage frontend-stage">
          <div className="stage-heading"><span>02</span><h2>Experience</h2></div>
          <p className="stage-caption">One responsive React application</p>
          <div className="stack-core react-core"><span>FRONTEND</span><strong>React</strong><small>Shared UI · role-based screens</small></div>
          <div className="experience-list">
            <div><Icon name="home" size={14} /> Buyer marketplace</div>
            <div><Icon name="store" size={14} /> Seller workspace</div>
            <div><Icon name="grid" size={14} /> Admin console</div>
          </div>
        </div>

        <div className="architecture-connector"><span>JSON API</span><Icon name="arrow" size={18} /></div>

        <div className="architecture-stage backend-stage">
          <div className="stage-heading"><span>03</span><h2>Application</h2></div>
          <p className="stage-caption">Rules, permissions, and orchestration</p>
          <div className="stack-core node-core"><span>MODULAR REST API</span><strong>Node.js · Express</strong><small>Role-checked routes and marketplace rules</small></div>
          <div className="module-grid">
            <span>Accounts & access</span><span>Stores & listings</span>
            <span>Search & availability</span><span>Orders & inventory</span>
            <span>Payments & refunds</span><span>Moderation & support</span>
          </div>
        </div>

        <div className="architecture-connector data-connector"><span>Persist + notify</span><Icon name="arrow" size={18} /></div>

        <div className="architecture-stage services-stage">
          <div className="stage-heading"><span>04</span><h2>Data & services</h2></div>
          <p className="stage-caption">Managed storage and providers</p>
          <div className="database-card"><span className="database-mark"><Icon name="package" size={17} /></span><span><strong>MongoDB</strong><small>Users · listings · orders · payments</small></span></div>
          <div className="service-card"><Icon name="grid" size={14} /><span><strong>Object storage</strong><small>Food photos</small></span></div>
          <div className="service-card"><Icon name="bag" size={14} /><span><strong>Paystack</strong><small>NGN checkout · refunds · seller transfers</small></span></div>
          <div className="service-card"><Icon name="bell" size={14} /><span><strong>Email / SMS</strong><small>Order updates</small></span></div>
        </div>
      </section>

      <section className="architecture-journey">
        <div className="journey-heading">
          <div><span className="eyebrow">THE ORDER LIFECYCLE</span><h2>From first look to final handoff.</h2></div>
          <span className="journey-live"><i /> Payment confirmed by signed provider webhook</span>
        </div>
        <ol className="journey-list">
          {journeys.map((step, index) => (
            <li key={step.title}>
              <span className="journey-index">0{index + 1}</span>
              <strong>{step.title}</strong>
              <small>{step.detail}</small>
              {index < journeys.length - 1 && <Icon name="arrow" size={15} />}
            </li>
          ))}
        </ol>
      </section>

      <div className="architecture-notes">
        <div><Icon name="check" size={15} /><span>Authorization is enforced by the API, not just the UI.</span></div>
        <div><Icon name="check" size={15} /><span>Checkout and provider webhooks are idempotent.</span></div>
        <div><Icon name="check" size={15} /><span>Paystack credentials and production hosting still require owner setup.</span></div>
      </div>
    </main>
  )
}

function Footer({ onSelectRole, onOpenInfo, onHowItWorks }) {
  const selectRole = (role) => (event) => {
    event.preventDefault()
    onSelectRole(role)
  }
  const openInfo = (page) => (event) => {
    event.preventDefault()
    onOpenInfo(page)
  }

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-brand-block">
            <a className="brand footer-brand" href="#home" onClick={selectRole('buyer')} aria-label="Savorly home">
              <span className="brand-mark"><Icon name="leaf" size={20} /></span>
              <span>savorly<span className="brand-period">.</span></span>
            </a>
            <p>A little closer to the people and places behind your food.</p>
            <span className="footer-location"><Icon name="pin" size={15} /> Proudly Nigerian. Made for good food.</span>
          </div>
          <div className="footer-invite">
            <div className="footer-invite-copy">
              <span className="footer-eyebrow">FOR THE PEOPLE WHO MAKE IT</span>
              <h2>Something good<br />starts in your kitchen.</h2>
              <p>Bring your table to the neighborhood.</p>
            </div>
            <button type="button" onClick={() => onSelectRole('seller')}>Become a seller <Icon name="arrow" size={16} /></button>
            <span className="footer-orbit footer-orbit-one" />
            <span className="footer-orbit footer-orbit-two" />
          </div>
        </div>
        <div className="footer-link-grid">
          <div className="footer-link-column">
            <h3>Discover</h3>
            <a href="#discover" onClick={selectRole('buyer')}>Food near you</a>
            <a href="#food-grid" onClick={selectRole('buyer')}>Today’s good things</a>
            <a href="/how-it-works" onClick={(event) => { event.preventDefault(); onHowItWorks() }}>How it works</a>
          </div>
          <div className="footer-link-column">
            <h3>For makers</h3>
            <a href="#sell" onClick={selectRole('seller')}>Sell on Savorly</a>
            <a href="#sell" onClick={selectRole('seller')}>Seller workspace</a>
          </div>
          <div className="footer-link-column">
            <h3>Our promise</h3>
            <p>Local food, made by real people.</p>
            <p>Good neighbors, always welcome.</p>
          </div>
          <div className="footer-note">
            <span className="footer-note-icon"><Icon name="leaf" size={18} /></span>
            <p>Know your maker.<br />Love what’s on your plate.</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {currentYear} Savorly</span>
          <span>Made for good food & good neighbors</span>
          <div><a href="#privacy" onClick={openInfo('privacy')}>Privacy</a><a href="#terms" onClick={openInfo('terms')}>Terms</a><a href="#help" onClick={openInfo('help')}>Help</a></div>
        </div>
      </div>
    </footer>
  )
}

function InfoDialog({ page, onClose, user }) {
  const [supportBusy, setSupportBusy] = useState(false)
  const [supportError, setSupportError] = useState('')
  const [supportNotice, setSupportNotice] = useState('')
  const [supportContact, setSupportContact] = useState({ supportEmail: '', supportPhone: '' })
  const [supportContactError, setSupportContactError] = useState('')

  useEffect(() => {
    if (page !== 'help') return undefined
    let active = true
    Promise.resolve().then(async () => {
      try {
        const result = await api('/api/marketplace-settings')
        if (active) setSupportContact(result.settings)
      } catch (requestError) {
        if (active) setSupportContactError(requestError.message)
      }
    })
    return () => { active = false }
  }, [page])

  const content = {
    privacy: {
      eyebrow: 'YOUR INFORMATION, HANDLED WITH CARE',
      title: 'Privacy',
      intro: 'This overview explains the information Savorly uses to operate the marketplace. Have the final privacy policy reviewed for your launch region.',
      sections: [
        ['Information you provide', 'Your name and email are used for your account or support requests. Orders include the items you choose and, for seller delivery, the address you provide. Seller accounts also include store and listing details. Support messages and any order reference you submit are stored so the marketplace team can respond.'],
        ['Payments and sessions', 'Paystack processes checkout and payment details; Savorly does not store full payment card numbers or seller bank account numbers. Sign-in uses a secure, HTTP-only session cookie.'],
        ['How information is used', 'Account and order information supports sign-in, order fulfillment, seller tools, marketplace moderation, and customer support.'],
        ['Your choices', 'You can edit your display name in My profile. For account deletion, email changes, or a privacy request, contact the marketplace operator.'],
      ],
    },
    terms: {
      eyebrow: 'A FEW GOOD-NEIGHBOR GUIDELINES',
      title: 'Terms',
      intro: 'These marketplace guidelines describe the current Savorly experience. Final terms should be reviewed for the laws and operating model where you launch.',
      sections: [
        ['Using the marketplace', 'Keep your account details accurate, protect your password, and use the marketplace lawfully and respectfully.'],
        ['Buyers and orders', 'Review listing details before checkout. An order is submitted after payment confirmation; the seller is responsible for preparing the food and arranging the selected pickup or delivery.'],
        ['Sellers and listings', 'Sellers must provide accurate food, ingredient, allergen, availability, and fulfillment information. Seller applications and listings are reviewed before appearing publicly.'],
        ['Payments and issues', 'Payments are processed in naira by Paystack. Seller payouts are held until you confirm receipt. If an order has a problem, use your order details when contacting the marketplace operator so the issue can be reviewed.'],
      ],
    },
    help: {
      eyebrow: 'HERE WHEN YOU NEED US',
      title: 'Help',
      intro: 'A few quick answers for buyers and local makers.',
      sections: [
        ['Creating an account', 'Choose Create account in the header and select Buyer or Seller. Seller stores require marketplace approval before listings go live.'],
        ['Following an order', 'Sign in, open the account menu, and choose My orders. You can see payment and fulfillment status there.'],
        ['Updating your menu', 'Seller accounts can add listings from My menu. New or edited listings are held for review before publication.'],
        ['Need personal help?', 'Send a request below. The support team will review it in the marketplace admin inbox.'],
      ],
    },
  }[page]

  if (!content) return null
  return (
    <div className="dialog-backdrop info-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="app-dialog info-dialog" role="dialog" aria-modal="true" aria-labelledby="info-dialog-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label={`Close ${content.title}`}>×</button>
        <span className="eyebrow">{content.eyebrow}</span>
        <h2 id="info-dialog-title">{content.title}</h2>
        <p className="info-intro">{content.intro}</p>
        <div className="info-sections">
          {content.sections.map(([heading, detail]) => <section key={heading}><h3>{heading}</h3><p>{detail}</p></section>)}
        </div>
        {page === 'help' && supportContactError && <p className="form-error" role="alert">Support contact details could not be loaded: {supportContactError}</p>}
        {page === 'help' && (supportContact.supportEmail || supportContact.supportPhone) && <section className="marketplace-support-contact" aria-label="Marketplace support contact">
          <strong>Contact support directly</strong>
          {supportContact.supportEmail && <a href={`mailto:${supportContact.supportEmail}`}>{supportContact.supportEmail}</a>}
          {supportContact.supportPhone && <a href={`tel:${supportContact.supportPhone.replace(/[^\d+]/g, '')}`}>{supportContact.supportPhone}</a>}
        </section>}
        {page === 'help' && <form className="support-request-form" onSubmit={async (event) => {
          event.preventDefault()
          const formElement = event.currentTarget
          setSupportBusy(true)
          setSupportError('')
          setSupportNotice('')
          const form = new FormData(event.currentTarget)
          try {
            const result = await api('/api/support', {
              method: 'POST',
              body: JSON.stringify({
                name: form.get('name'),
                email: form.get('email'),
                category: form.get('category'),
                orderReference: form.get('orderReference'),
                message: form.get('message'),
              }),
            })
            setSupportNotice(`Request ${result.ticketId.slice(-6).toUpperCase()} was sent. The support team will review it.`)
            formElement.reset()
          } catch (requestError) {
            setSupportError(requestError.message)
          } finally {
            setSupportBusy(false)
          }
        }}>
          <h3>Send a support request</h3>
          <label>Your name<input name="name" defaultValue={user?.name || ''} required minLength="2" maxLength="100" autoComplete="name" /></label>
          <label>Email for a reply<input name="email" type="email" defaultValue={user?.email || ''} required maxLength="254" autoComplete="email" /></label>
          <label>What do you need help with?<select name="category" defaultValue="order"><option value="order">An order</option><option value="payment">Payment or refund</option><option value="account">My account</option><option value="seller">Seller account</option><option value="complaint">Complaint or feedback</option><option value="other">Something else</option></select></label>
          <label>Order reference (optional)<input name="orderReference" maxLength="100" /></label>
          <label>How can we help?<textarea name="message" minLength="10" maxLength="3000" required /></label>
          {supportError && <p className="form-error" role="alert">{supportError}</p>}
          {supportNotice && <p className="seller-notice" role="status">{supportNotice}</p>}
          <button type="submit" className="primary-button dialog-submit" disabled={supportBusy}>{supportBusy ? 'Sending…' : 'Send support request'}</button>
        </form>}
        <button type="button" className="primary-button dialog-submit" onClick={onClose}>Done</button>
      </section>
    </div>
  )
}

function AdminSupportInbox({ tickets, emailEnabled, onRefresh, onSave, busyId }) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedTicketId, setSelectedTicketId] = useState('')
  const openCount = tickets.filter((ticket) => ticket.status === 'open').length
  const inProgressCount = tickets.filter((ticket) => ticket.status === 'in_progress').length
  const resolvedCount = tickets.filter((ticket) => ticket.status === 'resolved').length
  const normalizedQuery = query.trim().toLowerCase()
  const filteredTickets = tickets.filter((ticket) => {
    if (statusFilter !== 'all' && ticket.status !== statusFilter) return false
    if (!normalizedQuery) return true
    return [ticket.name, ticket.email, ticket.category, ticket.message, ticket.orderReference]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(normalizedQuery))
  })
  const selectedTicket = filteredTickets.find((ticket) => ticket._id === selectedTicketId) || filteredTickets[0]

  return (
    <section className="panel seller-live-panel admin-support-inbox">
      <div className="admin-support-inbox-heading">
        <div>
          <span className="eyebrow">CUSTOMER CARE</span>
          <h2>Support inbox <span className="heading-count">{tickets.length}</span></h2>
          <p>Manage customer requests and send replies directly from the inbox.</p>
        </div>
        <button type="button" className="outline-button" onClick={onRefresh}>Refresh inbox</button>
      </div>
      {!emailEnabled && <div className="admin-support-setup-note" role="note">
        <Icon name="bell" size={16} />
        <span>Email replies are not configured. Replies will be saved here; configure <strong>SMTP_URL</strong> and <strong>SUPPORT_FROM_EMAIL</strong> to email requesters.</span>
      </div>}
      <div className="admin-support-workspace">
        <aside className="admin-support-list" aria-label="Support requests">
          <label className="admin-support-search">
            <Icon name="search" size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search requests" aria-label="Search support requests" />
          </label>
          <div className="admin-support-filters" role="group" aria-label="Filter requests by status">
            <button type="button" className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>All <span>{tickets.length}</span></button>
            <button type="button" className={statusFilter === 'open' ? 'active' : ''} onClick={() => setStatusFilter('open')}>Open <span>{openCount}</span></button>
            <button type="button" className={statusFilter === 'in_progress' ? 'active' : ''} onClick={() => setStatusFilter('in_progress')}>In progress <span>{inProgressCount}</span></button>
            <button type="button" className={statusFilter === 'resolved' ? 'active' : ''} onClick={() => setStatusFilter('resolved')}>Resolved <span>{resolvedCount}</span></button>
          </div>
          <div className="admin-support-list-items">
            {filteredTickets.map((ticket) => (
              <button
                type="button"
                key={ticket._id}
                className={`admin-support-list-item${selectedTicket?._id === ticket._id ? ' selected' : ''}`}
                onClick={() => setSelectedTicketId(ticket._id)}
                aria-pressed={selectedTicket?._id === ticket._id}
              >
                <span className="admin-support-list-avatar">{ticket.name?.slice(0, 1).toUpperCase() || '?'}</span>
                <span className="admin-support-list-copy">
                  <span className="admin-support-list-top"><strong>{ticket.name}</strong><time dateTime={ticket.createdAt}>{new Date(ticket.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</time></span>
                  <span className="admin-support-list-category">{ticket.category.replaceAll('_', ' ')}{ticket.orderReference ? ` · Order ${ticket.orderReference}` : ''}</span>
                  <span className="admin-support-list-preview">{ticket.message}</span>
                  <span className={`admin-support-list-status ${ticket.status}`}><i />{ticket.status.replaceAll('_', ' ')}</span>
                </span>
              </button>
            ))}
            {!filteredTickets.length && <div className="admin-support-list-empty">
              <span>{tickets.length ? 'No requests match this search or status.' : 'Your inbox is clear.'}</span>
              <small>{tickets.length ? 'Try another search or filter.' : 'New customer requests will appear here.'}</small>
            </div>}
          </div>
        </aside>
        <section className="admin-support-thread" aria-label="Support conversation">
          {selectedTicket ? <AdminSupportConversation
            key={selectedTicket._id}
            ticket={selectedTicket}
            onSave={onSave}
            busy={busyId === selectedTicket._id}
          /> : <div className="admin-support-thread-empty">
            <span className="admin-support-empty-icon"><Icon name="messages" size={24} /></span>
            <strong>Select a request</strong>
            <p>Choose a customer request from the inbox to review and reply.</p>
          </div>}
        </section>
      </div>
    </section>
  )
}

function AdminSupportConversation({ ticket, onSave, busy }) {
  const [reply, setReply] = useState(ticket.adminReply || '')
  const [status, setStatus] = useState(ticket.status)

  async function submit(event) {
    event.preventDefault()
    await onSave(ticket._id, {
      status,
      adminReply: reply,
    })
  }

  return (
    <div className="admin-support-conversation">
      <header className="admin-support-conversation-header">
        <div className="admin-support-requester">
          <span className="admin-support-avatar">{ticket.name?.slice(0, 1).toUpperCase() || '?'}</span>
          <span><strong>{ticket.name}</strong><a href={`mailto:${ticket.email}`}>{ticket.email}</a></span>
        </div>
        <span className={`status-pill ${ticket.status === 'resolved' ? 'green' : ticket.status === 'in_progress' ? 'amber' : 'blue'}`}><i />{ticket.status.replaceAll('_', ' ')}</span>
      </header>
      <div className="admin-support-thread-meta">
        <span>{ticket.category.replaceAll('_', ' ')}</span>
        {ticket.orderReference && <span>Order reference · {ticket.orderReference}</span>}
        <time dateTime={ticket.createdAt}>Received {new Date(ticket.createdAt).toLocaleString('en-NG')}</time>
      </div>
      <div className="admin-support-messages">
        <article className="admin-support-chat-message customer">
          <span className="admin-support-chat-label">CUSTOMER REQUEST</span>
          <p>{ticket.message}</p>
          <time dateTime={ticket.createdAt}>{new Date(ticket.createdAt).toLocaleString('en-NG')}</time>
        </article>
        {ticket.adminReply && <article className="admin-support-chat-message admin">
          <span className="admin-support-chat-label">YOUR REPLY</span>
          <p>{ticket.adminReply}</p>
          <time>Saved response</time>
        </article>}
      </div>
      {ticket.adminReply && <div className={`admin-support-email-status email-${ticket.emailStatus}`} role="status">
        <strong>{ticket.emailStatus === 'sent' ? 'Reply emailed' : ticket.emailStatus === 'failed' ? 'Email delivery failed' : 'Email replies not configured'}</strong>
        <span>{ticket.emailStatus === 'sent' ? `A reply was sent to ${ticket.email}.` : ticket.emailStatus === 'failed' ? 'Edit the reply and save to retry sending it.' : 'The response is saved in this inbox; configure support email to notify the requester.'}</span>
      </div>}
      <form className="admin-support-composer" onSubmit={submit}>
        <label htmlFor="admin-support-reply">Reply to {ticket.name}</label>
        <textarea id="admin-support-reply" value={reply} onChange={(event) => setReply(event.target.value)} maxLength="3000" placeholder="Write a clear, helpful response…" />
        <div className="admin-support-composer-actions">
          <label>Status
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
            </select>
          </label>
          <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save reply & status'}</button>
        </div>
      </form>
    </div>
  )
}

function AdminSellerRow({ store, busy, onAction }) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const accountSuspended = store.owner?.status === 'suspended'
  const storeSuspended = store.status === 'suspended'

  return (
    <article className="admin-seller-card">
      <div className="admin-seller-row">
        <span className="admin-seller-avatar">{store.name?.slice(0, 1).toUpperCase() || 'S'}</span>
        <span className="admin-seller-identity"><strong>{store.name}</strong><small>{store.owner?.name} · {store.owner?.email}</small></span>
        <span className={`status-pill ${storeSuspended ? 'amber' : 'green'}`}><i />{storeSuspended ? 'store suspended' : 'store approved'}</span>
        <span className={`status-pill ${accountSuspended ? 'amber' : 'green'}`}><i />{accountSuspended ? 'account suspended' : 'account active'}</span>
        <button type="button" className="outline-button admin-seller-details-toggle" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((open) => !open)}>{detailsOpen ? 'Hide details' : 'View details'}</button>
        <div className="admin-seller-actions">
          <button type="button" className={storeSuspended ? 'accept-button' : 'review-button'} disabled={busy || accountSuspended} onClick={() => onAction(store._id, storeSuspended ? 'restore_store' : 'suspend_store')}>{busy ? 'Saving…' : storeSuspended ? 'Restore store' : 'Suspend store'}</button>
          <button type="button" className={accountSuspended ? 'accept-button' : 'review-button'} disabled={busy} onClick={() => onAction(store._id, accountSuspended ? 'restore_account' : 'suspend_account')}>{busy ? 'Saving…' : accountSuspended ? 'Restore account' : 'Suspend account'}</button>
        </div>
      </div>
      {detailsOpen && <div className="admin-seller-details">
        <div><small>LOCATION</small><strong>{[store.city, store.state].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
        <div><small>STORE SLUG</small><strong>{store.slug}</strong></div>
        <div><small>SELLER PLAN</small><strong>{store.planTier || 'free'}</strong></div>
        <div><small>JOINED</small><strong>{new Date(store.createdAt).toLocaleDateString('en-NG')}</strong></div>
        <p>{store.description || 'No store description provided.'}</p>
      </div>}
    </article>
  )
}

function AdminSignIn({ onSuccess }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const result = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.get('adminEmail'),
          password: form.get('adminPassword'),
          role: 'admin',
        }),
      })
      if (result.user.role !== 'admin') {
        setError('This account does not have administrator access.')
        return
      }
      onSuccess(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login-gate">
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-intro">
          <span className="admin-login-badge"><Icon name="grid" size={14} /> SECURE ADMINISTRATION</span>
          <h1>Good marketplaces are built with care.</h1>
          <p>Review sellers, moderate listings, and support the people who make Savorly work.</p>
          <span className="admin-login-restriction">AUTHORIZED MARKETPLACE STAFF ONLY</span>
        </div>
        <div className="admin-login-form-panel">
          <span className="eyebrow">SAVORLY OPERATIONS</span>
          <h2 id="admin-login-title">Administrator sign in</h2>
          <p>Use your administrator account to continue to the marketplace dashboard.</p>
          <form className="admin-login-form" aria-label="Administrator sign in" onSubmit={submit}>
            <label htmlFor="admin-email">Admin email</label>
            <input id="admin-email" name="adminEmail" type="email" autoComplete="username" required maxLength="254" />
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" name="adminPassword" type="password" autoComplete="current-password" required maxLength="128" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Signing in…' : 'Continue to admin dashboard'}</button>
          </form>
          <a className="admin-marketplace-link" href="/">Return to the marketplace</a>
        </div>
      </section>
    </main>
  )
}

function ManagerSignIn({ onSuccess }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const result = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.get('managerEmail'),
          password: form.get('managerPassword'),
          role: 'manager',
        }),
      })
      if (result.user.role !== 'manager') {
        setError('This account does not have manager access.')
        return
      }
      onSuccess(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="manager-login-gate">
      <section className="manager-login-card" aria-labelledby="manager-login-title">
        <div className="manager-login-brand"><span className="brand-mark"><Icon name="users" size={20} /></span><span>SAVORLY · MANAGEMENT</span></div>
        <span className="eyebrow">RESTRICTED ACCESS</span>
        <h1 id="manager-login-title">Manager sign in</h1>
        <p>Sign in with your manager account to create and manage administrator access.</p>
        <form className="app-form" aria-label="Manager sign in" onSubmit={submit}>
          <label>Manager email<input name="managerEmail" type="email" autoComplete="username" required maxLength="254" /></label>
          <label>Password<input name="managerPassword" type="password" autoComplete="current-password" required maxLength="128" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to manager portal'}</button>
        </form>
        <a className="admin-marketplace-link" href="/">Return to the marketplace</a>
      </section>
    </main>
  )
}

function ManagerView({ user, onSignOut }) {
  const [admins, setAdmins] = useState([])
  const [audit, setAudit] = useState([])
  const [totals, setTotals] = useState({ active: 0, suspended: 0 })
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [activeSection, setActiveSection] = useState('overview')

  async function refresh(query = search) {
    setError('')
    const params = new URLSearchParams({ q: query, status: 'all' })
    try {
      const [adminResult, auditResult] = await Promise.all([
        api(`/api/manager/admins?${params}`),
        api('/api/manager/audit?limit=50'),
      ])
      setAdmins(adminResult.items)
      setTotals(adminResult.totals)
      setAudit(auditResult.items)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { Promise.resolve().then(() => refresh('')) }, [])

  async function createAdmin(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusyId('create')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await api('/api/manager/admins', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          password: form.get('password'),
        }),
      })
      formElement.reset()
      setNotice('Administrator account created.')
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  async function updateAdmin(admin, status) {
    if (status === 'suspended' && !window.confirm(`Suspend ${admin.name}'s administrator access?`)) return
    setError('')
    setNotice('')
    setBusyId(admin._id)
    try {
      await api(`/api/manager/admins/${admin._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setNotice(`Administrator ${status === 'active' ? 'reactivated' : 'suspended'}.`)
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  async function deleteAdmin(admin) {
    if (!window.confirm(`Permanently delete the administrator account for ${admin.email}? This cannot be undone.`)) return
    setError('')
    setNotice('')
    setBusyId(admin._id)
    try {
      await api(`/api/manager/admins/${admin._id}`, { method: 'DELETE' })
      setNotice('Administrator account deleted.')
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <main className="manager-dashboard">
      <header className="manager-dashboard-header">
        <div>
          <div className="manager-dashboard-brand"><span className="brand-mark"><Icon name="users" size={18} /></span><span>SAVORLY · MANAGER PORTAL</span></div>
          <h1>Administrator management<span className="brand-period">.</span></h1>
          <p>Manage administrator access. Every change is recorded in the audit history.</p>
        </div>
        <div className="manager-session">
          <span>{user.name}<small>{user.email}</small></span>
          <button type="button" className="outline-button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <div className="manager-workspace">
        <aside className="manager-sidebar">
          <span className="manager-sidebar-label">MANAGER MENU</span>
          <nav aria-label="Manager portal">
            <button type="button" className={activeSection === 'overview' ? 'active' : ''} aria-current={activeSection === 'overview' ? 'page' : undefined} onClick={() => setActiveSection('overview')}><Icon name="grid" size={17} /> Overview</button>
            <button type="button" className={activeSection === 'admins' ? 'active' : ''} aria-current={activeSection === 'admins' ? 'page' : undefined} onClick={() => setActiveSection('admins')}><Icon name="users" size={17} /> Admin accounts</button>
            <button type="button" className={activeSection === 'audit' ? 'active' : ''} aria-current={activeSection === 'audit' ? 'page' : undefined} onClick={() => setActiveSection('audit')}><Icon name="chart" size={17} /> Audit history</button>
          </nav>
          <div className="manager-sidebar-note"><strong>Access control</strong><p>Admin account changes are recorded for review.</p></div>
        </aside>
        <section className="manager-main">
          {error && <p className="form-error manager-feedback" role="alert">{error}</p>}
          {notice && <p className="manager-notice" role="status">{notice}</p>}
          {activeSection === 'overview' && <>
            <div className="manager-section-heading"><span className="eyebrow">MANAGER WORKSPACE</span><h2>Overview<span className="brand-period">.</span></h2><p>Monitor administrator access and manage the team responsible for marketplace operations.</p></div>
            <section className="manager-stat-grid" aria-label="Administrator totals">
              <article><span>ACTIVE ADMINS</span><strong>{totals.active.toLocaleString()}</strong></article>
              <article><span>SUSPENDED ADMINS</span><strong>{totals.suspended.toLocaleString()}</strong></article>
            </section>
            <section className="manager-panel manager-overview-panel">
              <div className="manager-panel-heading"><div><h2>Administrator access</h2><p>Create admin accounts, update access status, or review the record of manager actions.</p></div></div>
              <div className="manager-overview-actions">
                <button type="button" className="primary-button" onClick={() => setActiveSection('admins')}>Manage admins <Icon name="arrow" size={14} /></button>
                <button type="button" className="outline-button" onClick={() => setActiveSection('audit')}>View audit history</button>
              </div>
            </section>
          </>}
          {activeSection === 'admins' && <>
            <div className="manager-section-heading"><span className="eyebrow">ACCESS CONTROL</span><h2>Admin accounts<span className="brand-period">.</span></h2><p>Create accounts, review access, suspend or reactivate users, and remove accounts.</p></div>
            <section className="manager-panel">
              <div className="manager-panel-heading"><div><h2>Create administrator</h2><p>New accounts can sign in to the separate Admin portal.</p></div></div>
              <form className="manager-create-form" onSubmit={createAdmin}>
                <label>Name<input name="name" required minLength="2" maxLength="100" autoComplete="name" /></label>
                <label>Email<input name="email" type="email" required maxLength="254" autoComplete="email" /></label>
                <label>Initial password<input name="password" type="password" required minLength="12" maxLength="128" autoComplete="new-password" /></label>
                <button type="submit" className="primary-button" disabled={busyId === 'create'}>{busyId === 'create' ? 'Creating…' : 'Create admin'}</button>
              </form>
            </section>
            <section className="manager-panel">
              <div className="manager-panel-heading"><div><h2>Administrator accounts</h2><p>Review access, reactivate or suspend accounts, or remove them.</p></div></div>
              <form className="manager-search" onSubmit={(event) => { event.preventDefault(); refresh(search) }}>
                <label htmlFor="manager-admin-search">Search by name or email</label>
                <input id="manager-admin-search" value={search} onChange={(event) => setSearch(event.target.value)} />
                <button type="submit" className="outline-button">Search</button>
              </form>
              <div className="manager-table-wrap">
                <table className="manager-table">
                  <thead><tr><th>Administrator</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
                  <tbody>{admins.map((admin) => <tr key={admin._id}>
                    <td><strong>{admin.name}</strong><small>{admin.email}</small></td>
                    <td><span className={`manager-status manager-status-${admin.status}`}>{admin.status}</span></td>
                    <td>{new Date(admin.createdAt).toLocaleDateString()}</td>
                    <td className="manager-actions">
                      <button type="button" className="outline-button" disabled={busyId === admin._id} onClick={() => updateAdmin(admin, admin.status === 'active' ? 'suspended' : 'active')}>{admin.status === 'active' ? 'Suspend' : 'Reactivate'}</button>
                      <button type="button" className="manager-delete-button" disabled={busyId === admin._id} onClick={() => deleteAdmin(admin)}>Delete</button>
                    </td>
                  </tr>)}
                    {!admins.length && <tr><td className="manager-empty" colSpan="4">No administrator accounts match this search.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>}
          {activeSection === 'audit' && <>
            <div className="manager-section-heading"><span className="eyebrow">ACCOUNTABILITY</span><h2>Audit history<span className="brand-period">.</span></h2><p>Recent administrator account changes and the manager who performed them.</p></div>
            <section className="manager-panel">
              <div className="manager-table-wrap">
                <table className="manager-table manager-audit-table">
                  <thead><tr><th>Action</th><th>Administrator</th><th>Performed by</th><th>Date</th></tr></thead>
                  <tbody>{audit.map((entry) => <tr key={entry._id}>
                    <td>{entry.action.replace('manager.admin_', '').replaceAll('_', ' ')}</td>
                    <td>{entry.note || entry.targetId}</td>
                    <td>{entry.actor?.name || 'Manager'}<small>{entry.actor?.email || ''}</small></td>
                    <td>{new Date(entry.createdAt).toLocaleString()}</td>
                  </tr>)}
                    {!audit.length && <tr><td className="manager-empty" colSpan="4">No manager actions have been recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>}
        </section>
      </div>
    </main>
  )
}

function CustomerSignIn({ role, onSuccess, onSwitchRole, onCreateAccount }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const accountLabel = role === 'seller' ? 'seller' : 'buyer'

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const result = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
          role,
        }),
      })
      if (result.user.role !== role) {
        setError(`This account cannot use ${accountLabel} sign in. Please check your selected account type and credentials.`)
        return
      }
      onSuccess(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login-gate customer-login-gate">
      <section className="admin-login-card" aria-labelledby="customer-login-title">
        <div className="admin-login-intro">
          <span className="admin-login-badge"><Icon name={role === 'seller' ? 'store' : 'bag'} size={14} /> {role === 'seller' ? 'SELLER WORKSPACE' : 'BUYER ACCOUNT'}</span>
          <h1>{role === 'seller' ? 'Your kitchen, your neighborhood.' : 'Good food is waiting nearby.'}</h1>
          <p>{role === 'seller' ? 'Manage your store, orders, payouts, plans, and storefront.' : 'Pick up where you left off and find something lovely from a local maker.'}</p>
          <span className="admin-login-restriction">{role === 'seller' ? 'FOR REGISTERED SAVORLY SELLERS' : 'FOR REGISTERED SAVORLY BUYERS'}</span>
        </div>
        <div className="admin-login-form-panel">
          <span className="eyebrow">SAVORLY</span>
          <h2 id="customer-login-title">{role === 'seller' ? 'Seller sign in' : 'Buyer sign in'}</h2>
          <p>Use your {accountLabel} account credentials to continue.</p>
          <form className="admin-login-form" aria-label={`${role === 'seller' ? 'Seller' : 'Buyer'} sign in`} onSubmit={submit}>
            <label htmlFor={`${role}-email`}>Email address</label>
            <input id={`${role}-email`} name="email" type="email" autoComplete="username" required maxLength="254" />
            <label htmlFor={`${role}-password`}>Password</label>
            <input id={`${role}-password`} name="password" type="password" autoComplete="current-password" required maxLength="128" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Signing in…' : `Continue as ${accountLabel}`}</button>
          </form>
          <div className="customer-login-links">
            <button type="button" onClick={onSwitchRole}>Need {role === 'seller' ? 'buyer' : 'seller'} sign in?</button>
            <button type="button" onClick={onCreateAccount}>Create a {accountLabel} account</button>
          </div>
          <a className="admin-marketplace-link" href="/">Return to the marketplace</a>
        </div>
      </section>
    </main>
  )
}

function BuyerAccountSidebar({ active, onOverview, onPersonalDetails, onOrderOverview, onOrders, onMessages, onDiscover }) {
  return (
    <aside className="buyer-account-sidebar">
      <span className="buyer-account-nav-label">YOUR ACCOUNT</span>
      <nav aria-label="Buyer account">
        <button type="button" className="buyer-account-home-button" onClick={onDiscover}><Icon name="home" size={17} /> Home</button>
        <button type="button" className={active === 'overview' ? 'active' : ''} aria-current={active === 'overview' ? 'page' : undefined} onClick={onOverview} disabled={active === 'overview'}><Icon name="grid" size={17} /> Account overview</button>
        <button type="button" className={active === 'personal' ? 'active' : ''} aria-current={active === 'personal' ? 'page' : undefined} onClick={onPersonalDetails} disabled={active === 'personal'}><Icon name="users" size={17} /> Personal details</button>
        <button type="button" className={active === 'order-overview' ? 'active' : ''} aria-current={active === 'order-overview' ? 'page' : undefined} onClick={onOrderOverview} disabled={active === 'order-overview'}><Icon name="chart" size={17} /> Order overview</button>
        <button type="button" className={active === 'orders' ? 'active' : ''} aria-current={active === 'orders' ? 'page' : undefined} onClick={onOrders} disabled={active === 'orders'}><Icon name="package" size={17} /> Order history</button>
        <button type="button" className={active === 'messages' ? 'active' : ''} aria-current={active === 'messages' ? 'page' : undefined} onClick={onMessages} disabled={active === 'messages'}><Icon name="messages" size={17} /> Messages & offers</button>
      </nav>
      <div className="buyer-account-discover">
        <span className="buyer-account-discover-icon"><Icon name="leaf" size={18} /></span>
        <strong>Something good is nearby.</strong>
        <p>Find a new favorite from local makers.</p>
        <button type="button" onClick={onDiscover}>Explore food <Icon name="arrow" size={14} /></button>
      </div>
    </aside>
  )
}

function ConversationWorkspace({ role, user, initialConversationId = '', onBuyOffer, onSelectionChange }) {
  const [conversations, setConversations] = useState([])
  const [selectedId, setSelectedId] = useState(initialConversationId)
  const [messages, setMessages] = useState([])
  const [messageBody, setMessageBody] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [counterPrice, setCounterPrice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(0)
  const messageListRef = useRef(null)
  const userId = String(user?.id || user?._id || '')
  const conversation = conversations.find((item) => item._id === selectedId)
  const visibleMessages = messages.filter((message) => String(message.conversation) === selectedId)
  const offer = conversation?.currentOffer
  const offerExpired = offer && Date.parse(offer.expiresAt) <= now
  const pendingOffer = offer?.status === 'pending' && !offerExpired
  const acceptedOffer = offer?.status === 'accepted' && !offer.usedAt && !offerExpired
  const offerWasSubmittedByMe = String(offer?.offeredBy || '') === userId
  const canRespond = pendingOffer && !offerWasSubmittedByMe
  const canPropose = !pendingOffer && !acceptedOffer
  const listing = conversation?.listing

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    async function loadConversations() {
      try {
        const result = await api('/api/conversations')
        if (!active) return
        setConversations(result.items)
        setSelectedId((current) => current || result.items[0]?._id || '')
        setError('')
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    Promise.resolve().then(loadConversations)
    const timer = window.setInterval(loadConversations, 12000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [role])

  useEffect(() => {
    if (!selectedId) return undefined
    let active = true
    async function loadMessages() {
      try {
        const result = await api(`/api/conversations/${selectedId}/messages`)
        if (active) {
          setMessages(result.items)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    Promise.resolve().then(loadMessages)
    const timer = window.setInterval(loadMessages, 8000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [selectedId])

  useEffect(() => {
    const messageList = messageListRef.current
    if (messageList && messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight < 80) {
      messageList.scrollTop = messageList.scrollHeight
    }
  }, [visibleMessages])

  async function refreshThread() {
    const [conversationResult, messageResult] = await Promise.all([
      api('/api/conversations'),
      api(`/api/conversations/${selectedId}/messages`),
    ])
    setConversations(conversationResult.items)
    setMessages(messageResult.items)
  }

  async function sendMessage(event) {
    event.preventDefault()
    if (!messageBody.trim()) return
    setBusy(true)
    setError('')
    try {
      await api(`/api/conversations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: messageBody }),
      })
      setMessageBody('')
      await refreshThread()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitOffer(event, action = 'offer') {
    event.preventDefault()
    const amount = Number(action === 'counter' ? counterPrice : offerPrice)
    if (!Number.isFinite(amount) || amount <= 0) return
    setBusy(true)
    setError('')
    try {
      if (action === 'counter') {
        await api(`/api/conversations/${selectedId}/offers/respond`, {
          method: 'POST',
          body: JSON.stringify({ action: 'counter', priceCents: Math.round(amount * 100) }),
        })
        setCounterPrice('')
      } else {
        await api(`/api/conversations/${selectedId}/offers`, {
          method: 'POST',
          body: JSON.stringify({ priceCents: Math.round(amount * 100) }),
        })
        setOfferPrice('')
      }
      await refreshThread()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function respondToOffer(action) {
    setBusy(true)
    setError('')
    try {
      await api(`/api/conversations/${selectedId}/offers/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      })
      await refreshThread()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="conversation-workspace">
      <aside className="conversation-list">
        <h2>Conversations</h2>
        {!conversations.length && <p className="conversation-empty">No conversations yet. Buyers can start one from a food listing.</p>}
        {conversations.map((item) => {
          const otherName = role === 'buyer' ? item.seller?.name : item.buyer?.name
          return <button type="button" className={`conversation-list-item${selectedId === item._id ? ' active' : ''}`} key={item._id} onClick={() => { setSelectedId(item._id); onSelectionChange?.(item._id) }}>
            <strong>{item.listing?.name || 'Food listing'}</strong>
            <span>{otherName || 'Marketplace member'} · {item.store?.name || 'Local seller'}</span>
            <small>{item.lastMessageText || 'Conversation started'}</small>
          </button>
        })}
      </aside>
      <section className="conversation-thread">
        {conversation ? <>
          <header className="conversation-thread-header">
            <div><span className="eyebrow">{conversation.store?.name || 'Savorly seller'}</span><h3>{listing?.name || 'Food listing'}</h3></div>
            <strong>{listing ? formatMinorUnits(listing.priceCents) : ''}</strong>
          </header>
          <div className="conversation-message-list" ref={messageListRef} aria-live="polite">
            {visibleMessages.map((message) => {
              const isMine = String(message.sender?._id || message.sender?.id || '') === userId
              return <article className={`conversation-message${isMine ? ' mine' : ''}${message.kind !== 'text' ? ' offer-message' : ''}`} key={message._id}>
                <span className="conversation-message-author">{isMine ? 'You' : message.sender?.name || (message.senderRole === 'seller' ? 'Seller' : 'Buyer')}</span>
                <p>{message.body}</p>
                {message.priceCents && <strong>{formatMinorUnits(message.priceCents)}</strong>}
                <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </article>
            })}
            {!visibleMessages.length && <p className="conversation-empty">Start with a question about this listing or make a price offer.</p>}
          </div>
          {pendingOffer && <section className="conversation-current-offer">
            <span className="eyebrow">{offerWasSubmittedByMe ? 'OFFER SENT' : 'OFFER TO REVIEW'}</span>
            <strong>{formatMinorUnits(offer.priceCents)}</strong>
            <small>{offerWasSubmittedByMe ? 'Waiting for the other person to respond.' : 'Accept, decline, or send a counteroffer.'}</small>
            {canRespond && <div className="conversation-offer-actions">
              <button type="button" className="primary-button" disabled={busy} onClick={() => respondToOffer('accept')}>Accept</button>
              <button type="button" className="outline-button" disabled={busy} onClick={() => respondToOffer('decline')}>Decline</button>
            </div>}
            {canRespond && <form className="conversation-counter-form" onSubmit={(event) => submitOffer(event, 'counter')}>
              <label>Counteroffer in naira<input type="number" min="0.50" max={listing ? listing.priceCents / 100 : undefined} step="0.01" value={counterPrice} onChange={(event) => setCounterPrice(event.currentTarget.value)} required /></label>
              <button type="submit" className="outline-button" disabled={busy}>{busy ? 'Sending…' : 'Send counteroffer'}</button>
            </form>}
          </section>}
          {acceptedOffer && <section className="conversation-current-offer accepted">
            <span className="eyebrow">AGREED PRICE</span><strong>{formatMinorUnits(offer.priceCents)}</strong>
            <small>Valid for one item and one checkout until {new Date(offer.expiresAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}.</small>
            {role === 'buyer' && <button type="button" className="primary-button" disabled={busy} onClick={() => onBuyOffer(conversation)}>Buy at agreed price</button>}
          </section>}
          {offer?.status === 'accepted' && offer.usedAt && <p className="conversation-offer-used">This one-time accepted offer has been used.</p>}
          {offerExpired && <p className="conversation-offer-used">The latest offer has expired. You can make a new offer.</p>}
          {canPropose && <form className="conversation-offer-form" onSubmit={submitOffer}>
            <label>Your offer in naira<input type="number" min="0.50" max={listing ? listing.priceCents / 100 : undefined} step="0.01" value={offerPrice} onChange={(event) => setOfferPrice(event.currentTarget.value)} placeholder={listing ? (listing.priceCents / 100).toFixed(2) : ''} required /></label>
            <button type="submit" className="outline-button" disabled={busy || listing?.status !== 'active'}>{busy ? 'Sending…' : 'Make an offer'}</button>
          </form>}
          <form className="conversation-compose" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="conversation-message">Write a message</label>
            <textarea id="conversation-message" value={messageBody} onChange={(event) => setMessageBody(event.currentTarget.value)} maxLength="1500" placeholder="Ask a question or discuss the details…" required />
            <button type="submit" className="primary-button" disabled={busy || !messageBody.trim()}>{busy ? 'Sending…' : 'Send'}</button>
          </form>
        </> : <div className="conversation-thread-placeholder"><Icon name="messages" size={28} /><h3>Talk it through.</h3><p>Select a conversation to message the buyer or seller and discuss a fair price.</p></div>}
      </section>
      {error && <p className="form-error conversation-error" role="alert">{error}</p>}
    </div>
  )
}

function BuyerMessages({ user, initialConversationId, onBack, onOverview, onPersonalDetails, onOrderOverview, onOrders, onMessages, onDiscover, onBuyOffer, onSelectionChange }) {
  return (
    <main className="buyer-account-layout">
      <BuyerAccountSidebar active="messages" onOverview={onOverview} onPersonalDetails={onPersonalDetails} onOrderOverview={onOrderOverview} onOrders={onOrders} onMessages={onMessages} onDiscover={onDiscover} />
      <section className="buyer-orders-page buyer-messages-page">
        <button className="text-link" onClick={onBack}><Icon name="chevron" size={15} /> Back to discovering</button>
        <span className="eyebrow">YOUR SAVORLY TABLE</span>
        <h1>Messages & offers<span className="brand-period">.</span></h1>
        <p>Talk directly with local sellers and agree on a price before you order.</p>
        <ConversationWorkspace role="buyer" user={user} initialConversationId={initialConversationId} onBuyOffer={onBuyOffer} onSelectionChange={onSelectionChange} />
      </section>
    </main>
  )
}

function PaymentReceipt({ order, buyer, onClose }) {
  const receiptDate = new Date(order.paidAt || order.createdAt)
  const paymentStatus = order.paymentStatus.replaceAll('_', ' ')
  const fulfillmentDetails = order.fulfillment === 'pickup'
    ? order.pickupLocation
      ? `${order.pickupLocation}${order.pickupWindow ? ` · ${order.pickupWindow}` : ''}`
      : 'The seller will confirm pickup details after accepting the order.'
    : `${order.deliveryAddress} · ${order.deliveryArea}`

  return (
    <div className="dialog-backdrop payment-receipt-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="payment-receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-receipt-title">
        <div className="payment-receipt-actions">
          <button type="button" className="outline-button" onClick={() => window.print()}>Print receipt</button>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close receipt">×</button>
        </div>
        <header className="payment-receipt-header">
          <span className="payment-receipt-brand"><span className="brand-mark"><Icon name="leaf" size={19} /></span><span>savorly<span className="brand-period">.</span></span></span>
          <span className="payment-receipt-label">PAYMENT RECEIPT</span>
          <h2 id="payment-receipt-title">Thank you for ordering local.</h2>
          <p>Processed by Paystack. Seller payout starts after you confirm receipt.</p>
        </header>
        <div className="payment-receipt-status">
          <span><Icon name="check" size={15} /> {paymentStatus}</span>
          <time dateTime={receiptDate.toISOString()}>{receiptDate.toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</time>
        </div>
        <div className="payment-receipt-meta">
          <div><span>RECEIPT / PAYMENT REFERENCE</span><strong>{order.paystackReference || '—'}</strong></div>
          <div><span>ORDER</span><strong>#{order._id.slice(-8).toUpperCase()}</strong></div>
          {order.paystackTransactionId && <div><span>TRANSACTION ID</span><strong>{order.paystackTransactionId}</strong></div>}
        </div>
        <div className="payment-receipt-parties">
          <div><span>PAID BY</span><strong>{buyer?.name || 'Buyer'}</strong><small>{buyer?.email || ''}</small></div>
          <div><span>ORDER FROM</span><strong>{order.store?.name || 'Local seller'}</strong><small>{[order.store?.city, order.store?.state].filter(Boolean).join(', ')}</small></div>
        </div>
        <div className="payment-receipt-items">
          <div className="payment-receipt-items-heading"><span>ITEM</span><span>QTY</span><span>AMOUNT</span></div>
          {order.items.map((item) => <div className="payment-receipt-item" key={`${item.listing}-${item.name}`}>
            <span>{item.name}<small>{formatMinorUnits(item.unitPriceCents, order.currency)} each</small></span>
            <span>{item.quantity}</span>
            <strong>{formatMinorUnits(item.unitPriceCents * item.quantity, order.currency)}</strong>
          </div>)}
        </div>
        <div className="payment-receipt-totals">
          <div><span>Items subtotal</span><strong>{formatMinorUnits(order.subtotalCents, order.currency)}</strong></div>
          {order.fulfillment === 'seller_delivery' && <div><span>Local delivery · {order.deliveryArea}</span><strong>{formatMinorUnits(order.deliveryFeeCents || 0, order.currency)}</strong></div>}
          <div className="payment-receipt-total"><span>Total paid</span><strong>{formatMinorUnits(order.totalCents, order.currency)}</strong></div>
        </div>
        <div className="payment-receipt-fulfillment">
          <span>{order.fulfillment === 'pickup' ? 'PICKUP' : 'LOCAL DELIVERY'}</span>
          <p>{fulfillmentDetails}</p>
          {order.fulfillment === 'pickup' && order.pickupInstructions && <small>{order.pickupInstructions}</small>}
        </div>
        <footer className="payment-receipt-footer">Thank you for supporting neighborhood makers. · savorly</footer>
      </section>
    </div>
  )
}

function BuyerOrders({ user, onBack, onOverview, onPersonalDetails, onOrderOverview, onOrders, onMessages, onDiscover }) {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [receiptOrder, setReceiptOrder] = useState(null)
  const [confirmingOrderId, setConfirmingOrderId] = useState('')

  useEffect(() => {
    Promise.resolve().then(async () => {
      try {
        const result = await api('/api/orders')
        setOrders(result.items)
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setLoading(false)
      }
    })
  }, [])

  async function confirmReceipt(order) {
    setError('')
    setConfirmingOrderId(order._id)
    try {
      const result = await api(`/api/orders/${order._id}/confirm-receipt`, { method: 'POST' })
      setOrders((current) => current.map((item) => item._id === order._id
        ? { ...item, payoutStatus: result.payoutStatus }
        : item))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setConfirmingOrderId('')
    }
  }

  return (
    <main className="buyer-account-layout">
      <BuyerAccountSidebar active="orders" onOverview={onOverview} onPersonalDetails={onPersonalDetails} onOrderOverview={onOrderOverview} onOrders={onOrders} onMessages={onMessages} onDiscover={onDiscover} />
      <section className="buyer-orders-page">
        <button className="text-link" onClick={onBack}><Icon name="chevron" size={15} /> Back to discovering</button>
        <span className="eyebrow">YOUR SAVORLY TABLE</span>
        <h1>My orders<span className="brand-period">.</span></h1>
        <p>Follow each order from payment through pickup or delivery.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && <p>Loading your orders…</p>}
        {!loading && !error && !orders.length && <p>You have no orders yet. Your next neighborhood favorite is waiting.</p>}
        <div className="buyer-order-list">{orders.map((order) => <article className="panel buyer-order-card" key={order._id}>
          <div><span className="eyebrow">{new Date(order.createdAt).toLocaleDateString()}</span><h2>{order.store?.name || 'Local seller'}</h2><p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}</p></div>
          <span className="status-pill blue"><i />{order.status.replaceAll('_', ' ')}</span>
          <strong>{formatMinorUnits(order.totalCents, order.currency)}</strong>
          <small>Payment: {order.paymentStatus.replaceAll('_', ' ')} · Seller payout: {order.payoutStatus.replaceAll('_', ' ')}</small>
          {order.payoutStatus === 'held' && <p className="buyer-payout-note">Your payment is held until you confirm that the order arrived.</p>}
          {order.payoutStatus === 'transfer_pending' && <p className="buyer-payout-note">Receipt confirmed. The seller payout is processing.</p>}
          {order.payoutStatus === 'paid_out' && <p className="buyer-payout-note">Receipt confirmed and seller payout sent.</p>}
          {order.payoutStatus === 'failed' && <p className="buyer-payout-note">The payout needs support review. Your confirmation is recorded; contact marketplace support.</p>}
          {order.fulfillment === 'pickup'
            ? <div className="buyer-order-fulfillment"><strong>Pickup details</strong>{order.status === 'awaiting_seller' ? <p>The seller will confirm where and when to collect after accepting your order.</p> : <><p>{order.pickupLocation} · {order.pickupWindow}</p>{order.pickupInstructions && <p>{order.pickupInstructions}</p>}</>}</div>
            : <div className="buyer-order-fulfillment"><strong>Local delivery · {order.deliveryArea}</strong><p>{order.deliveryAddress}</p><p>Delivery fee: {formatMinorUnits(order.deliveryFeeCents || 0, order.currency)} · Arranged by the seller</p></div>}
          {order.paystackReference && ['paid', 'refund_pending', 'refunded'].includes(order.paymentStatus) && <div className="buyer-order-actions"><button type="button" className="outline-button" onClick={() => setReceiptOrder(order)}>View payment receipt</button></div>}
          {order.status === 'completed' && ['held', 'transfer_pending'].includes(order.payoutStatus) && <div className="buyer-order-actions"><button type="button" className="primary-button" disabled={confirmingOrderId === order._id} onClick={() => confirmReceipt(order)}>{confirmingOrderId === order._id ? 'Processing…' : order.payoutStatus === 'held' ? 'Confirm receipt & release funds' : 'Retry payout request'}</button></div>}
        </article>)}</div>
      </section>
      {receiptOrder && <PaymentReceipt order={receiptOrder} buyer={user} onClose={() => setReceiptOrder(null)} />}
    </main>
  )
}

function BuyerProfile({ user, onUserUpdated, activeSection, onOverview, onPersonalDetails, onOrderOverview, onOrders, onMessages, onDiscover }) {
  const photoInput = useRef(null)
  const [name, setName] = useState(user.name)
  const [deliveryAddress, setDeliveryAddress] = useState(user.deliveryAddress || '')
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [ordersError, setOrdersError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoNotice, setPhotoNotice] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    Promise.resolve().then(async () => {
      try {
        const result = await api('/api/orders')
        setOrders(result.items)
      } catch (requestError) {
        setOrdersError(requestError.message)
      } finally {
        setLoadingOrders(false)
      }
    })
  }, [])

  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Today'

  async function uploadProfilePhoto(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    try {
      imageFileExtension(file)
    } catch (validationError) {
      setPhotoError(validationError.message)
      setPhotoNotice('')
      return
    }

    setPhotoBusy(true)
    setPhotoError('')
    setPhotoNotice('')
    try {
      const result = await uploadImageFile('/api/auth/me/profile-image', file, 'X-Profile-Image')
      onUserUpdated(result.user)
      setPhotoNotice('Your profile photo has been updated.')
    } catch (requestError) {
      setPhotoError(requestError.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  async function removeProfilePhoto() {
    setPhotoBusy(true)
    setPhotoError('')
    setPhotoNotice('')
    try {
      const result = await api('/api/auth/me/profile-image', { method: 'DELETE' })
      onUserUpdated(result.user)
      setPhotoNotice('Your profile photo has been removed.')
    } catch (requestError) {
      setPhotoError(requestError.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, deliveryAddress }),
      })
      onUserUpdated(result.user)
      setName(result.user.name)
      setDeliveryAddress(result.user.deliveryAddress || '')
      setNotice('Your profile has been updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const completedOrders = orders.filter((order) => order.status === 'completed').length
  const spendByCurrency = orders.reduce((totals, order) => {
    if (order.paymentStatus === 'paid') {
      totals.set(order.currency, (totals.get(order.currency) || 0) + order.totalCents)
    }
    return totals
  }, new Map())
  const spendLabel = [...spendByCurrency.entries()].map(([currency, total]) => formatMinorUnits(total, currency)).join(' · ') || formatMinorUnits(0)
  const sectionTitle = activeSection === 'personal'
    ? 'Personal details'
    : activeSection === 'order-overview' ? 'Order overview' : 'Your account'

  return (
    <main className="buyer-account-layout">
      <BuyerAccountSidebar
        active={activeSection}
        onOverview={onOverview}
        onPersonalDetails={onPersonalDetails}
        onOrderOverview={onOrderOverview}
        onOrders={onOrders}
        onMessages={onMessages}
        onDiscover={onDiscover}
      />
      <div className="buyer-profile-page" id="account-profile">
      <header className="buyer-profile-header">
        <div>
          <span className="eyebrow">YOUR SAVORLY ACCOUNT</span>
          <h1>{sectionTitle}<span className="brand-period">.</span></h1>
          <p className="buyer-profile-intro">{activeSection === 'personal'
          ? 'Keep your account details and saved delivery address up to date.'
            : activeSection === 'order-overview'
              ? 'A quick look at your orders and marketplace activity.'
              : `Welcome back, ${user.name}. Here’s your place to manage your Savorly account.`}</p>
        </div>
        <div className="buyer-profile-membership">
          <span>BUYER ACCOUNT</span>
          <strong>Member since {memberSince}</strong>
        </div>
      </header>
      {activeSection === 'overview' && <section className="buyer-account-welcome panel">
        <div>
          <span className="eyebrow">YOUR ACCOUNT AT A GLANCE</span>
          <h2>Good to have you here, {user.name.split(' ')[0]}.</h2>
          <p>Manage your personal information, keep an eye on your orders, or continue exploring neighborhood food.</p>
        </div>
        <div className="buyer-account-shortcuts">
          <button type="button" onClick={onPersonalDetails}><Icon name="users" size={18} /><span><strong>Personal details</strong><small>Update your name, email, address and profile photo</small></span><Icon name="chevron" size={15} /></button>
          <button type="button" onClick={onOrderOverview}><Icon name="chart" size={18} /><span><strong>Order overview</strong><small>{loadingOrders ? 'Loading your account activity…' : `${orders.length} ${orders.length === 1 ? 'order' : 'orders'} · ${completedOrders} completed`}</small></span><Icon name="chevron" size={15} /></button>
        </div>
      </section>}
      <div className={`buyer-profile-grid buyer-profile-section-${activeSection}`}>
        {activeSection === 'personal' && <>
        <section className="panel buyer-profile-card">
          <div className="buyer-profile-heading">
            <span className="buyer-profile-avatar">{user.profileImageUrl ? <img src={user.profileImageUrl} alt={`${user.name}'s profile`} /> : user.name[0]?.toUpperCase()}</span>
            <div className="buyer-profile-heading-copy"><h2>Personal details</h2><p>Update how your account appears to the community.</p></div>
          </div>
          <div className="buyer-profile-photo-controls">
            <input ref={photoInput} className="buyer-profile-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={uploadProfilePhoto} aria-label="Choose profile photo" />
            <button type="button" className="buyer-profile-photo-button" onClick={() => photoInput.current?.click()} disabled={photoBusy}>
              {photoBusy ? 'Updating photo…' : user.profileImageUrl ? 'Change photo' : 'Add profile photo'}
            </button>
            {user.profileImageUrl && <button type="button" className="buyer-profile-photo-remove" onClick={removeProfilePhoto} disabled={photoBusy}>Remove</button>}
            <span>JPG, PNG, or WebP · Max 4 MB</span>
          </div>
          {photoError && <p className="form-error profile-feedback" role="alert">{photoError}</p>}
          {photoNotice && <p className="seller-notice profile-feedback" role="status">{photoNotice}</p>}
          <form className="seller-settings-form" onSubmit={saveProfile}>
            <label>Your name<input value={name} onChange={(event) => setName(event.currentTarget.value)} required minLength="2" maxLength="100" autoComplete="name" /></label>
            <label>Email address<input value={user.email} readOnly aria-describedby="profile-email-note" /></label>
            <small id="profile-email-note" className="profile-email-note">Contact support if you need to change your email address.</small>
            <label>Default delivery address<textarea value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.currentTarget.value)} maxLength="500" autoComplete="street-address" placeholder="House number, street, area, city and state" /></label>
            <small className="profile-email-note">Used to prefill local delivery checkout. You can edit it before placing each order.</small>
            <button className="primary-button" disabled={busy || (name.trim() === user.name && deliveryAddress.trim() === (user.deliveryAddress || ''))}>{busy ? 'Saving…' : 'Save changes'}</button>
          </form>
          {error && <p className="form-error profile-feedback" role="alert">{error}</p>}
          {notice && <p className="seller-notice profile-feedback" role="status">{notice}</p>}
        </section>
        </>}
        {activeSection === 'order-overview' && <>
        <section className="panel buyer-profile-card">
          <div className="panel-heading"><div><h2>Order overview</h2><p>Your neighborhood table, at a glance.</p></div></div>
          <div className="buyer-profile-stats">
            <div><strong>{loadingOrders ? '—' : orders.length}</strong><span>Orders placed</span></div>
            <div><strong>{loadingOrders ? '—' : completedOrders}</strong><span>Completed</span></div>
            <div><strong>{loadingOrders ? '—' : spendLabel}</strong><span>Paid through Savorly</span></div>
          </div>
          {ordersError && <p className="form-error profile-feedback" role="alert">{ordersError}</p>}
          {!loadingOrders && !ordersError && orders.length === 0 && (
            <div className="buyer-profile-empty-orders">
              <span className="buyer-profile-empty-icon"><Icon name="bag" size={19} /></span>
              <div><strong>Your order history starts here.</strong><p>Once you place an order, you can follow its progress and find the details here.</p></div>
            </div>
          )}
          <button type="button" className="text-link profile-orders-link" onClick={onOrders}>View full order history <Icon name="arrow" size={15} /></button>
          {loadingOrders && <p className="seller-empty">Loading your order summary…</p>}
        </section>
        {!loadingOrders && !ordersError && orders.length > 0 && <section className="panel buyer-profile-card buyer-recent-orders">
          <div className="panel-heading"><div><h2>Recent orders</h2><p>Your latest marketplace activity.</p></div></div>
          <div className="buyer-recent-order-list">{orders.slice(0, 3).map((order) => <article key={order._id}>
            <span><strong>{order.store?.name || 'Local seller'}</strong><small>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}</small></span>
            <span className="status-pill blue"><i />{order.status.replaceAll('_', ' ')}</span>
            <strong>{formatMinorUnits(order.totalCents, order.currency)}</strong>
          </article>)}</div>
        </section>}
        </>}
      </div>
      </div>
    </main>
  )
}

function AuthDialog({ mode, onClose, onSuccess }) {
  const [formMode, setFormMode] = useState(mode)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isLogin = formMode === 'login'
  const isRegister = !isLogin

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const payload = {
      email: form.get('email'),
      password: form.get('password'),
    }
    if (isRegister) {
      payload.name = form.get('name')
      payload.role = formMode === 'seller' ? 'seller' : 'buyer'
      if (formMode === 'seller') {
        payload.store = {
          name: form.get('storeName'),
          city: form.get('city'),
          state: form.get('state'),
          description: form.get('description'),
          sellerDeliveryEnabled: form.get('sellerDeliveryEnabled') === 'on',
        }
      }
    }
    try {
      const result = await api(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      onSuccess(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="app-dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Close dialog">×</button>
        <span className="auth-brand"><span className="brand-mark"><Icon name="leaf" size={19} /></span><span>savorly<span className="brand-period">.</span></span></span>
        <span className="eyebrow">{isLogin ? 'WELCOME BACK' : 'JOIN THE NEIGHBORHOOD'}</span>
        <h2 id="auth-dialog-title">{isLogin ? 'Good to see you.' : formMode === 'seller' ? 'Your kitchen belongs here.' : 'Make room at the table.'}</h2>
        <p className="auth-description">{isLogin ? 'Sign in with your buyer or seller account. We’ll open the right workspace for you.' : formMode === 'seller' ? 'Create your seller account and introduce your kitchen.' : 'Create an account to order from local makers.'}</p>
        {isLogin && <div className="auth-signup-switch">
          <span>New to Savorly?</span>
          <button type="button" onClick={() => { setFormMode('buyer'); setError('') }}>Create a buyer account</button>
        </div>}
        {isRegister && <div className="auth-mode-tabs" role="group" aria-label="Choose account type">
          <button type="button" className={formMode === 'buyer' ? 'active' : ''} aria-pressed={formMode === 'buyer'} onClick={() => { setFormMode('buyer'); setError('') }}>Buyer</button>
          <button type="button" className={formMode === 'seller' ? 'active' : ''} aria-pressed={formMode === 'seller'} onClick={() => { setFormMode('seller'); setError('') }}>Seller</button>
        </div>}
        <form className="app-form" onSubmit={submit}>
          {isRegister && <label>Your name<input name="name" required minLength="2" maxLength="100" autoComplete="name" /></label>}
          {formMode === 'seller' && <>
            <label>Store name<input name="storeName" required minLength="2" maxLength="100" /></label>
            <label>City<input name="city" required minLength="2" maxLength="100" autoComplete="address-level2" placeholder="For example, Lagos" /></label>
            <label>State<input name="state" required minLength="2" maxLength="100" autoComplete="address-level1" placeholder="For example, Lagos State" /></label>
            <label>Tell us about your kitchen<textarea name="description" maxLength="1000" /></label>
            <label className="checkbox-field"><input name="sellerDeliveryEnabled" type="checkbox" /> I can offer local delivery</label>
          </>}
          <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength={isRegister ? 12 : 1} maxLength="128" autoComplete={isRegister ? 'new-password' : 'current-password'} /></label>
          {isRegister && <small className="password-help">Use at least 12 characters for account security.</small>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button dialog-submit" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}</button>
        </form>
        {isRegister && <div className="dialog-switch">
          <span>Already have an account?</span><button type="button" onClick={() => { setFormMode('login'); setError('') }}>Sign in</button>
        </div>}
        {!isLogin && formMode === 'seller' && <p className="auth-note">Seller stores and food listings are reviewed before they appear publicly.</p>}
      </section>
    </div>
  )
}

function CartDialog({ items, buyer, onClose, onRemove, onSetQuantity, onCheckout, busy, error, selectedDeliveryArea, onDeliveryAreaChange }) {
  const pickupAvailable = items.every((item) => item.pickupAvailable !== false && item.storePickupEnabled !== false)
  const deliveryAvailable = items.every((item) => item.sellerDeliveryAvailable && item.storeSellerDeliveryEnabled !== false)
  const [fulfillment, setFulfillment] = useState(() => pickupAvailable ? 'pickup' : 'seller_delivery')
  const [address, setAddress] = useState(() => buyer?.deliveryAddress || '')
  const [saveAddressForNextTime, setSaveAddressForNextTime] = useState(false)
  const deliverableAreas = (items[0]?.deliveryAreas || []).filter((area) => (
    items.every((item) => item.deliveryAreas?.some((covered) => covered.key === area.key))
  ))
  const selectedArea = deliverableAreas.find((area) => area.key === selectedDeliveryArea)
  const deliveryFeeCents = fulfillment === 'seller_delivery' ? selectedArea?.deliveryFeeCents || 0 : 0
  const subtotalCents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0)
  const totalCents = subtotalCents + deliveryFeeCents
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const fulfillmentAvailable = fulfillment === 'pickup'
    ? pickupAvailable
    : deliveryAvailable
      && deliverableAreas.some((area) => area.key === selectedDeliveryArea)
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="app-dialog cart-dialog" role="dialog" aria-modal="true" aria-labelledby="cart-dialog-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Close cart">×</button>
        <div className="cart-dialog-heading">
          <div><span className="eyebrow">A LITTLE SOMETHING GOOD</span><h2 id="cart-dialog-title">Your bag<span className="brand-period">.</span></h2></div>
          {items.length > 0 && <span className="cart-item-count">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>}
        </div>
        {items.length ? <>
          {buyer && <div className="cart-buyer-details"><span>ORDERING AS</span><strong>{buyer.name}</strong><small>{buyer.email}</small></div>}
          <div className="cart-lines">{items.map((item) => <article className="cart-line" key={item.id}>
            <img className="cart-line-image" src={item.image} alt="" />
            <div className="cart-line-details">
              <span className="cart-line-seller">{item.seller}</span>
              <strong>{item.name}</strong>
              <span className="cart-line-price">{formatCurrency(item.price)} each</span>
              {item.negotiationOfferId && <small className="cart-negotiated-note">Agreed one-time price · listed at {formatMinorUnits(item.listedPriceCents)}</small>}
              <div className="cart-line-controls">
                <div className="quantity-control" aria-label={`Quantity of ${item.name}`}>
                  <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => onSetQuantity(item.id, item.quantity - 1)}>−</button>
                  <span>{item.quantity}</span>
                  <button type="button" aria-label={`Add one ${item.name}`} disabled={Boolean(item.negotiationOfferId) || item.quantity >= item.quantityAvailable} onClick={() => onSetQuantity(item.id, item.quantity + 1)}>+</button>
                </div>
                <button type="button" className="cart-remove" onClick={() => onRemove(item.id)}>Remove</button>
              </div>
            </div>
            <strong className="cart-line-total">{formatCurrency(item.price * item.quantity)}</strong>
          </article>)}</div>
          <section className="cart-fulfillment">
            <h3>Choose how to receive it</h3>
            <div className="fulfillment-options">
              <button type="button" className={fulfillment === 'pickup' ? 'fulfillment-option selected' : 'fulfillment-option'} disabled={!pickupAvailable} aria-pressed={fulfillment === 'pickup'} onClick={() => setFulfillment('pickup')}>
                <span className="fulfillment-option-icon"><Icon name="store" size={17} /></span><span><strong>Pickup</strong><small>Collect from the seller. They’ll confirm where and when after accepting.</small></span>
              </button>
              <button type="button" className={fulfillment === 'seller_delivery' ? 'fulfillment-option selected' : 'fulfillment-option'} disabled={!deliveryAvailable} aria-pressed={fulfillment === 'seller_delivery'} onClick={() => setFulfillment('seller_delivery')}>
                <span className="fulfillment-option-icon"><Icon name="pin" size={17} /></span><span><strong>Local delivery</strong><small>The seller delivers. Fee depends on your area.</small></span>
              </button>
            </div>
            {fulfillment === 'seller_delivery' && <>
              <label className="delivery-area-field">Delivery area
                <select value={selectedDeliveryArea} onChange={(event) => onDeliveryAreaChange(event.currentTarget.value)} required>
                  <option value="">Choose an area this seller serves</option>
                  {deliverableAreas.map((area) => <option key={area.key} value={area.key}>{area.label} · {formatMinorUnits(area.deliveryFeeCents)}</option>)}
                </select>
              </label>
              {!deliverableAreas.length && <p className="form-error" role="alert">This seller has no delivery areas available for the items in your bag.</p>}
              <label className="delivery-address-field">Delivery address<textarea value={address} onChange={(event) => setAddress(event.currentTarget.value)} placeholder="House number, street, area, city and state" required /></label>
              {buyer && address.trim() && address.trim() !== (buyer.deliveryAddress || '').trim() && <label className="cart-save-address"><input type="checkbox" checked={saveAddressForNextTime} onChange={(event) => setSaveAddressForNextTime(event.currentTarget.checked)} /> Save this address to my account for next time</label>}
            </>}
            {!fulfillmentAvailable && <p className="form-error" role="alert">Choose a fulfillment option available for every item in your bag.</p>}
          </section>
          <div className="cart-summary cart-summary-breakdown">
            <div className="cart-summary-line"><span>Items subtotal <small>{itemCount} {itemCount === 1 ? 'item' : 'items'}</small></span><strong>{formatMinorUnits(subtotalCents)}</strong></div>
            {fulfillment === 'seller_delivery' && <div className="cart-summary-line"><span>Delivery fee <small>{selectedArea?.label || 'Select a delivery area'}</small></span><strong>{selectedArea ? formatMinorUnits(deliveryFeeCents) : '—'}</strong></div>}
            <div className="cart-summary-line cart-summary-total"><span>Total due</span><strong>{selectedArea || fulfillment === 'pickup' ? formatMinorUnits(totalCents) : 'Select an area'}</strong></div>
            <div className="cart-payment-method"><Icon name="check" size={14} /><span>Pay online securely with Paystack</span></div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button dialog-submit cart-checkout-button" disabled={busy || !fulfillmentAvailable || (fulfillment === 'seller_delivery' && address.trim().length < 8)} onClick={() => onCheckout(fulfillment, address, selectedDeliveryArea, fulfillment === 'seller_delivery' ? selectedArea?.deliveryFeeCents || 0 : 0, saveAddressForNextTime)}>{busy ? 'Preparing secure checkout…' : <>Continue to secure checkout <Icon name="arrow" size={16} /></>}</button>
          <p className="cart-secure-note"><Icon name="check" size={14} /> Seller payout is delayed until you confirm receipt. Funds stay in Savorly’s Paystack balance; this is not a formal escrow account.</p>
        </> : <div className="cart-empty-state"><span className="cart-empty-icon"><Icon name="bag" size={25} /></span><h3>Your bag is taking a little break.</h3><p>Find something lovely from a local maker and it’ll show up here.</p><button className="primary-button" type="button" onClick={onClose}>Explore the menu</button></div>}
      </section>
    </div>
  )
}

function OrderSuccessPage({ onHome }) {
  const [secondsRemaining, setSecondsRemaining] = useState(5)
  const onHomeRef = useRef(onHome)

  useEffect(() => {
    onHomeRef.current = onHome
  }, [onHome])

  useEffect(() => {
    const redirectTimer = window.setTimeout(() => onHomeRef.current(), 5000)
    const countdownTimer = window.setInterval(() => {
      setSecondsRemaining((remaining) => Math.max(0, remaining - 1))
    }, 1000)
    return () => {
      window.clearTimeout(redirectTimer)
      window.clearInterval(countdownTimer)
    }
  }, [])

  return (
    <main className="order-success-page">
      <section className="order-success-card" aria-labelledby="order-success-title">
        <a className="order-success-brand" href="/" onClick={(event) => { event.preventDefault(); onHomeRef.current() }}>
          <span className="brand-mark"><Icon name="leaf" size={20} /></span>
          <span>savorly<span className="brand-period">.</span></span>
        </a>
        <span className="order-success-icon"><Icon name="check" size={31} strokeWidth={2.2} /></span>
        <span className="eyebrow">PAYMENT CONFIRMED</span>
        <h1 id="order-success-title">Thank you for your order<span className="brand-period">.</span></h1>
        <p>Your payment was successful and your order has been sent to the seller. Funds stay held until you confirm receipt from your order history.</p>
        <span className="order-success-countdown">Taking you back to the home page in {secondsRemaining} {secondsRemaining === 1 ? 'second' : 'seconds'}.</span>
        <button type="button" className="primary-button order-success-home" onClick={() => onHomeRef.current()}>Go to home now <Icon name="arrow" size={16} /></button>
      </section>
    </main>
  )
}

function App() {
  const [pathname, setPathname] = useState(window.location.pathname)
  const [role, setRole] = useState('buyer')
  const [user, setUser] = useState(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [foodItems, setFoodItems] = useState([])
  const [deliveryAreas, setDeliveryAreas] = useState([])
  const [deliveryAreasError, setDeliveryAreasError] = useState('')
  const [selectedDeliveryArea, setSelectedDeliveryArea] = useState('')
  const [cart, setCart] = useState([])
  const [authMode, setAuthMode] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [showBuyerOrders, setShowBuyerOrders] = useState(false)
  const [showBuyerProfile, setShowBuyerProfile] = useState(false)
  const [showBuyerMessages, setShowBuyerMessages] = useState(false)
  const [buyerProfileSection, setBuyerProfileSection] = useState('overview')
  const [activeConversationId, setActiveConversationId] = useState('')
  const [infoPage, setInfoPage] = useState('')
  const [listingsLoading, setListingsLoading] = useState(true)
  const [listingsError, setListingsError] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState(false)
  const [paymentReference, setPaymentReference] = useState(() => new URLSearchParams(window.location.search).get('reference') || '')
  const [sellerPlanReference, setSellerPlanReference] = useState(() => {
    const searchParams = new URLSearchParams(window.location.search)
    return searchParams.get('sellerPlan') === 'return' ? searchParams.get('reference') || '' : ''
  })
  const [toast, setToast] = useState(() => {
    const searchParams = new URLSearchParams(window.location.search)
    if (searchParams.get('sellerPlan') === 'return') return 'Confirming your seller plan payment…'
    const checkoutState = searchParams.get('checkout')
    if (checkoutState === 'return') return 'Confirming your Paystack payment…'
    if (checkoutState === 'success') return 'Payment submitted. Your order status will update after secure payment confirmation.'
    if (checkoutState === 'cancelled') return 'Checkout was cancelled. Your order remains reserved until the checkout hold expires.'
    return ''
  })

  const loadListings = async (deliveryArea = selectedDeliveryArea) => {
    setListingsLoading(true)
    const query = deliveryArea ? `?deliveryArea=${encodeURIComponent(deliveryArea)}` : ''
    try {
      const result = await api(`/api/listings${query}`)
      setListingsError('')
      setFoodItems(result.items.map(mapListing))
    } catch (error) {
      setListingsError(error.message)
    } finally {
      setListingsLoading(false)
    }
  }

  const loadDeliveryAreas = async () => {
    try {
      const result = await api('/api/listings/delivery-areas')
      setDeliveryAreas(result.items)
      setDeliveryAreasError('')
    } catch (error) {
      setDeliveryAreasError(error.message)
    }
  }

  const changeDeliveryArea = (deliveryArea) => {
    setSelectedDeliveryArea(deliveryArea)
    loadListings(deliveryArea)
  }

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if ((pathname.replace(/\/+$/, '') || '/') === '/admin/login' && user?.role === 'admin') {
      Promise.resolve().then(() => {
        window.history.replaceState({}, '', '/admin')
        setPathname('/admin')
      })
    }
  }, [pathname, user])

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    const checkoutState = searchParams.get('checkout')
    if (checkoutState || searchParams.has('sellerPlan') || searchParams.has('reference')) window.history.replaceState({}, '', window.location.pathname)
    Promise.resolve().then(loadListings)
    Promise.resolve().then(loadDeliveryAreas)
    api('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (!currentUser) return
        setUser(currentUser)
        setRole(currentUser.role)
        if (currentUser.role === 'buyer') {
          setShowBuyerProfile(true)
          setBuyerProfileSection('overview')
        }
      })
      .catch((error) => {
        if (error.status !== 401) setToast(error.message)
      }).finally(() => setSessionLoading(false))
  }, [])

  useEffect(() => {
    if (!paymentReference || user?.role !== 'buyer') return
    let active = true
    api(`/api/orders/verify?reference=${encodeURIComponent(paymentReference)}`)
      .then((result) => {
        if (!active) return
        if (result.orderStatus === 'awaiting_seller') {
          setToast('')
          setOrderSuccess(true)
          loadListings()
        } else if (result.orderStatus === 'needs_support') {
          setToast('Your payment needs a quick review. Contact marketplace support with your order details.')
        } else if (result.status === 'failed') {
          setToast('Payment was not completed. Your reserved items are available again.')
          loadListings()
        } else {
          setToast('Your payment is still processing. We will update your order when it is confirmed.')
        }
        setPaymentReference('')
      })
      .catch((error) => {
        if (active) setToast(error.message)
      })
    return () => { active = false }
  }, [paymentReference, user])

  useEffect(() => {
    if (!sellerPlanReference) return
    if (user?.role !== 'seller') {
      if (user) {
        Promise.resolve().then(() => {
          setToast('Sign in with the seller account that started this plan payment.')
          setSellerPlanReference('')
        })
      }
      return
    }
    let active = true
    api(`/api/seller/plans/verify?reference=${encodeURIComponent(sellerPlanReference)}`)
      .then(({ planTier, expiresAt, autoRenew, needsSupport }) => {
        if (!active) return
        if (needsSupport) {
          setToast('Your payment was confirmed, but an existing plan is active. Contact support so the team can review the payment.')
          setSellerPlanReference('')
          return
        }
        const endDate = expiresAt ? ` through ${new Date(expiresAt).toLocaleDateString()}` : ''
        setToast(`Seller plan payment confirmed. Your ${planTier} plan is active${endDate}.${autoRenew ? ' Automatic renewal is on.' : ''}`)
        setSellerPlanReference('')
      })
      .catch((error) => {
        if (!active) return
        setToast(error.message)
        setSellerPlanReference('')
      })
    return () => { active = false }
  }, [sellerPlanReference, user])

  const changeRole = (nextRole) => {
    if (nextRole === 'seller' && user?.role !== 'seller') {
      setAuthMode('seller')
      return
    }
    if (nextRole === 'admin' && user?.role !== 'admin') {
      window.history.pushState({}, '', '/admin/login')
      setPathname('/admin/login')
      setAuthMode('')
      return
    }
    setRole(nextRole)
    setShowBuyerProfile(false)
    setShowBuyerOrders(false)
    setShowBuyerMessages(false)
    setBuyerProfileSection('overview')
    if (nextRole === 'buyer') {
      loadListings()
      loadDeliveryAreas()
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const addToCart = (id) => {
    const item = typeof id === 'object'
      ? id
      : foodItems.find((foodItem) => foodItem.id === id)
    if (!item) return
    const listingId = typeof id === 'object' ? id.id : id
    if (cart.find((cartItem) => cartItem.id === listingId)?.negotiationOfferId) {
      setToast('An accepted negotiated price applies to one item only.')
      return
    }
    if (cart.length && cart[0].storeId !== item.storeId) {
      setToast('Place a separate order for each local seller.')
      return
    }
    const alreadyAdded = cart.find((cartItem) => cartItem.id === listingId)?.quantity || 0
    if (alreadyAdded >= item.quantityAvailable) {
      setToast(`Only ${item.quantityAvailable} ${item.quantityAvailable === 1 ? 'portion is' : 'portions are'} available.`)
      return
    }
    setCart((current) => {
      const existing = current.find((cartItem) => cartItem.id === listingId)
      return existing
        ? current.map((cartItem) => cartItem.id === listingId ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem)
        : [...current, { ...item, quantity: 1 }]
    })
    setToast('A little something added to your bag.')
    window.setTimeout(() => setToast(''), 2400)
  }

  const setCartQuantity = (id, quantity) => {
    if (quantity <= 0) {
      setCart((current) => current.filter((item) => item.id !== id))
      return
    }
    setCart((current) => current.map((item) => item.id === id
      ? { ...item, quantity: Math.min(quantity, item.negotiationOfferId ? 1 : item.quantityAvailable) }
      : item))
  }

  async function startConversation(item) {
    if (user?.role !== 'buyer') {
      if (!user) setAuthMode('buyer')
      else setToast('Sign in with a buyer account to message sellers.')
      return
    }
    try {
      const result = await api('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ listingId: item.id }),
      })
      setActiveConversationId(result.conversation._id)
      if (pathname !== '/') {
        window.history.pushState({}, '', '/')
        setPathname('/')
      }
      setShowBuyerMessages(true)
      setShowBuyerProfile(false)
      setShowBuyerOrders(false)
    } catch (error) {
      setToast(error.message)
    }
  }

  function buyNegotiatedOffer(conversation) {
    if (cart.length) {
      setToast('Finish or clear your current bag before using a one-time negotiated offer.')
      return
    }
    const listing = conversation.listing
    const store = conversation.store
    const offer = conversation.currentOffer
    if (!listing || !store || !offer || listing.status !== 'active' || listing.quantity < 1) {
      setToast('This listing is no longer available for checkout.')
      return
    }
    const item = {
      id: listing._id,
      storeId: store._id,
      name: listing.name,
      seller: store.name,
      category: 'Local favorite',
      price: offer.priceCents / 100,
      listedPriceCents: listing.priceCents,
      rating: 'New',
      time: `${listing.quantity} available`,
      image: listing.photoUrl || food[0].image,
      tag: 'Agreed price',
      pickupAvailable: listing.pickupAvailable,
      sellerDeliveryAvailable: listing.sellerDeliveryAvailable,
      deliveryAreas: (store.deliveryAreas || []).map(({ key, state, city, area, deliveryFeeCents }) => ({
        key,
        state,
        city,
        area,
        deliveryFeeCents,
        label: [area, city, state].join(', '),
      })),
      quantityAvailable: 1,
      quantity: 1,
      negotiationConversationId: conversation._id,
      negotiationOfferId: offer._id,
    }
    setCart([item])
    setShowBuyerMessages(false)
    setCartOpen(true)
  }

  const focusSearch = () => {
    const searchInput = document.getElementById('market-search')
    searchInput?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    searchInput?.focus()
  }

  const goToHowItWorks = () => {
    if (pathname !== '/how-it-works') {
      window.history.pushState({}, '', '/how-it-works')
      setPathname('/how-it-works')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openProductPreview = (item) => {
    const productPath = `/products/${encodeURIComponent(item.id)}`
    window.history.pushState({}, '', productPath)
    setPathname(productPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goToMarketplace = () => {
    if (pathname !== '/') {
      window.history.pushState({}, '', '/')
      setPathname('/')
    }
    if (user?.role === 'buyer') {
      setShowBuyerProfile(false)
      setShowBuyerOrders(false)
      setShowBuyerMessages(false)
    } else {
      setRole('buyer')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goToDiscover = () => {
    goToMarketplace()
    if (role !== 'buyer') changeRole('buyer')
  }

  const goToSeller = () => {
    goToMarketplace()
    changeRole('seller')
  }

  const selectFooterRole = (nextRole) => {
    goToMarketplace()
    changeRole(nextRole)
  }

  async function checkout(fulfillment, deliveryAddress, deliveryAreaKey, deliveryFeeQuoteCents, saveAddressForNextTime = false) {
    if (user?.role !== 'buyer') {
      setCartOpen(false)
      openCustomerLogin('buyer')
      return
    }
    setCheckoutBusy(true)
    setCheckoutError('')
    try {
      if (saveAddressForNextTime && fulfillment === 'seller_delivery') {
        const profileResult = await api('/api/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ name: user.name, deliveryAddress }),
        })
        setUser(profileResult.user)
      }
      const result = await api('/api/orders/checkout', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          items: cart.map((item) => ({
            listingId: item.id,
            quantity: item.quantity,
            negotiationConversationId: item.negotiationConversationId,
            negotiationOfferId: item.negotiationOfferId,
          })),
          fulfillment,
          deliveryAddress,
          deliveryAreaKey,
          deliveryFeeQuoteCents,
        }),
      })
      window.location.assign(result.checkoutUrl)
    } catch (error) {
      setCheckoutError(error.message)
      setCheckoutBusy(false)
    }
  }

  async function signOut() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
      setUser(null)
      setRole('buyer')
      setShowBuyerOrders(false)
      setShowBuyerProfile(false)
      setShowBuyerMessages(false)
      setBuyerProfileSection('overview')
      if (pathname.replace(/\/+$/, '') === '/admin' || pathname.replace(/\/+$/, '') === '/admin/login') {
        window.history.pushState({}, '', '/')
        setPathname('/')
      } else if (pathname.replace(/\/+$/, '') === '/manager' || pathname.replace(/\/+$/, '') === '/manager/login') {
        window.history.pushState({}, '', '/manager/login')
        setPathname('/manager/login')
      }
    } catch (error) {
      setToast(error.message)
    }
  }

  const cartCount = cart.reduce((count, item) => count + item.quantity, 0)
  const normalizedPathname = pathname.replace(/\/+$/, '') || '/'
  const adminRoute = normalizedPathname === '/admin' || normalizedPathname === '/admin/login'
  const managerRoute = normalizedPathname === '/manager' || normalizedPathname === '/manager/login'
  const howItWorksRoute = normalizedPathname === '/how-it-works'
  const productRouteMatch = normalizedPathname.match(/^\/products\/([a-f\d]{24})$/i)
  const productRouteId = productRouteMatch?.[1] || ''
  const customerAuthRole = normalizedPathname === '/buyer/login'
    ? 'buyer'
    : normalizedPathname === '/seller/login' ? 'seller' : ''

  useEffect(() => {
    if (customerAuthRole && user?.role === customerAuthRole) {
      Promise.resolve().then(() => {
        window.history.replaceState({}, '', '/')
        setPathname('/')
      })
    }
  }, [customerAuthRole, user])

  useEffect(() => {
    if (user?.role !== 'manager') return
    if (normalizedPathname !== '/manager') {
      window.location.replace('/manager')
    }
  }, [normalizedPathname, user])

  const openCustomerLogin = (targetRole) => {
    const route = `/${targetRole}/login`
    window.history.pushState({}, '', route)
    setPathname(route)
    setAuthMode('')
  }

  const handleAuthSuccess = (nextUser) => {
    if (adminRoute && nextUser.role !== 'admin') {
      setAuthMode('')
      setToast('This account does not have administrator access.')
      return
    }
    if (managerRoute && nextUser.role !== 'manager') {
      setAuthMode('')
      setToast('This account does not have manager access.')
      return
    }
    setUser(nextUser)
    setRole(nextUser.role)
    setAuthMode('')
    if (nextUser.role === 'buyer') {
      setShowBuyerProfile(true)
      setShowBuyerOrders(false)
      setShowBuyerMessages(false)
      setBuyerProfileSection('overview')
    }
    if (adminRoute && nextUser.role === 'admin' && normalizedPathname !== '/admin') {
      window.history.replaceState({}, '', '/admin')
      setPathname('/admin')
    }
    if (managerRoute && nextUser.role === 'manager' && normalizedPathname !== '/manager') {
      window.history.replaceState({}, '', '/manager')
      setPathname('/manager')
    }
    if (nextUser.role === 'admin' && !adminRoute) {
      window.history.pushState({}, '', '/admin')
      setPathname('/admin')
    } else if (nextUser.role === 'manager' && !managerRoute) {
      window.history.pushState({}, '', '/manager')
      setPathname('/manager')
    } else if (customerAuthRole && nextUser.role === customerAuthRole) {
      window.history.replaceState({}, '', '/')
      setPathname('/')
    }
  }

  if (orderSuccess) {
    return <OrderSuccessPage onHome={() => { setOrderSuccess(false); setToast(''); goToMarketplace() }} />
  }

  return (
    <div className={`app-shell role-${adminRoute || role === 'admin' ? 'admin' : managerRoute || role === 'manager' ? 'manager' : role}`}>
      {!customerAuthRole && !managerRoute && <Header
        role={adminRoute ? 'admin' : role}
        setRole={changeRole}
        cartCount={cartCount}
        onSearch={focusSearch}
        onHowItWorks={goToHowItWorks}
        onHome={goToMarketplace}
        onDiscover={goToDiscover}
        onBecomeSeller={goToSeller}
        user={user}
        onAccount={signOut}
        onBuyerSignIn={() => openCustomerLogin('buyer')}
        onSellerSignIn={() => openCustomerLogin('seller')}
        onProfile={() => { setShowBuyerProfile(true); setShowBuyerOrders(false); setShowBuyerMessages(false); setBuyerProfileSection('overview') }}
        onMessages={() => { setShowBuyerMessages(true); setShowBuyerProfile(false); setShowBuyerOrders(false) }}
        onRegister={() => setAuthMode('buyer')}
        onCart={() => { setCheckoutError(''); setCartOpen(true) }}
        onOrders={() => { setShowBuyerProfile(false); setShowBuyerOrders(true); setShowBuyerMessages(false) }}
        isAdminRoute={adminRoute}
      />}
      {adminRoute && !sessionLoading && user?.role !== 'admin' && <AdminSignIn onSuccess={handleAuthSuccess} />}
      {managerRoute && !sessionLoading && user?.role !== 'manager' && <ManagerSignIn onSuccess={handleAuthSuccess} />}
      {managerRoute && user?.role === 'manager' && <ManagerView user={user} onSignOut={signOut} />}
      {customerAuthRole && !sessionLoading && <CustomerSignIn
        role={customerAuthRole}
        onSuccess={handleAuthSuccess}
        onSwitchRole={() => openCustomerLogin(customerAuthRole === 'buyer' ? 'seller' : 'buyer')}
        onCreateAccount={() => {
          window.history.replaceState({}, '', '/')
          setPathname('/')
          setAuthMode(customerAuthRole)
        }}
      />}
      {!adminRoute && !customerAuthRole && howItWorksRoute && <HowItWorksPage onBrowse={goToDiscover} onBecomeSeller={goToSeller} />}
      {!adminRoute && !customerAuthRole && productRouteId && <ProductDetailsPage
        listingId={productRouteId}
        onBack={goToMarketplace}
        onAdd={addToCart}
        onNegotiate={startConversation}
      />}
      {!adminRoute && !customerAuthRole && !howItWorksRoute && !productRouteId && role === 'buyer' && (showBuyerProfile
        ? <BuyerProfile
          user={user}
          onUserUpdated={setUser}
          activeSection={buyerProfileSection}
          onOverview={() => { setShowBuyerProfile(true); setShowBuyerOrders(false); setShowBuyerMessages(false); setBuyerProfileSection('overview') }}
          onPersonalDetails={() => { setShowBuyerProfile(true); setShowBuyerOrders(false); setShowBuyerMessages(false); setBuyerProfileSection('personal') }}
          onOrderOverview={() => { setShowBuyerProfile(true); setShowBuyerOrders(false); setShowBuyerMessages(false); setBuyerProfileSection('order-overview') }}
          onOrders={() => { setShowBuyerProfile(false); setShowBuyerOrders(true); setShowBuyerMessages(false) }}
          onMessages={() => { setShowBuyerMessages(true); setShowBuyerProfile(false); setShowBuyerOrders(false) }}
          onDiscover={() => { setShowBuyerProfile(false); setShowBuyerOrders(false); setShowBuyerMessages(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        />
        : showBuyerOrders
          ? <BuyerOrders
            user={user}
            onBack={() => { setShowBuyerOrders(false); setShowBuyerProfile(false); setShowBuyerMessages(false) }}
            onOverview={() => { setShowBuyerOrders(false); setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('overview') }}
            onPersonalDetails={() => { setShowBuyerOrders(false); setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('personal') }}
            onOrderOverview={() => { setShowBuyerOrders(false); setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('order-overview') }}
            onOrders={() => setShowBuyerOrders(true)}
            onMessages={() => { setShowBuyerOrders(false); setShowBuyerMessages(true) }}
            onDiscover={() => { setShowBuyerOrders(false); setShowBuyerProfile(false); setShowBuyerMessages(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          />
          : showBuyerMessages
            ? <BuyerMessages
              user={user}
              initialConversationId={activeConversationId}
              onBack={() => { setShowBuyerMessages(false); setActiveConversationId('') }}
              onOverview={() => { setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('overview') }}
              onPersonalDetails={() => { setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('personal') }}
              onOrderOverview={() => { setShowBuyerMessages(false); setShowBuyerProfile(true); setBuyerProfileSection('order-overview') }}
              onOrders={() => { setShowBuyerMessages(false); setShowBuyerOrders(true) }}
              onMessages={() => setShowBuyerMessages(true)}
              onDiscover={() => { setShowBuyerMessages(false); setActiveConversationId(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              onBuyOffer={buyNegotiatedOffer}
              onSelectionChange={setActiveConversationId}
            />
            : <BuyerView
            onAdd={addToCart}
            onNegotiate={startConversation}
            onPreview={openProductPreview}
            onBecomeSeller={() => changeRole('seller')}
            foodItems={foodItems}
            loading={listingsLoading}
            loadError={listingsError}
            onRetry={() => loadListings()}
            deliveryAreas={deliveryAreas}
            deliveryAreasError={deliveryAreasError}
            selectedDeliveryArea={selectedDeliveryArea}
            onDeliveryAreaChange={changeDeliveryArea}
          />)}
      {!adminRoute && !customerAuthRole && !howItWorksRoute && !productRouteId && role === 'seller' && <SellerView user={user} />}
      {!managerRoute && !howItWorksRoute && !productRouteId && (adminRoute || role === 'admin') && user?.role === 'admin' && <AdminView user={user} onUserUpdated={setUser} />}
      {!howItWorksRoute && !productRouteId && !adminRoute && role === 'architecture' && <ArchitectureView />}
      {toast && <div className="toast"><span><Icon name="check" size={16} /></span>{toast}</div>}
      {!adminRoute && !managerRoute && !customerAuthRole && <Footer onSelectRole={selectFooterRole} onOpenInfo={setInfoPage} onHowItWorks={goToHowItWorks} />}
      {authMode && !customerAuthRole && <AuthDialog mode={authMode} onClose={() => setAuthMode('')} onSuccess={handleAuthSuccess} />}
      {infoPage && !customerAuthRole && <InfoDialog page={infoPage} user={user} onClose={() => setInfoPage('')} />}
      {cartOpen && <CartDialog
        items={cart}
        buyer={user?.role === 'buyer' ? user : null}
        busy={checkoutBusy}
        error={checkoutError}
        selectedDeliveryArea={selectedDeliveryArea}
        onDeliveryAreaChange={changeDeliveryArea}
        onClose={() => setCartOpen(false)}
        onRemove={(id) => setCart((current) => current.filter((item) => item.id !== id))}
        onSetQuantity={setCartQuantity}
        onCheckout={checkout}
      />}
    </div>
  )
}

export default App
