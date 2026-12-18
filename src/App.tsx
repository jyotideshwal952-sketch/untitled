import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Baby,
  Check,
  ChevronDown,
  CircleUserRound,
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
  Shirt,
} from 'lucide-react';
import atelierImage from './assets/images/hero_atelier_tailoring_1797254717530.jpg';
import fabricImage from './assets/images/fabric_swatch_collection_1797254719253.jpg';
import mensJacketImage from './assets/images/category_mens_tailored_1797254720425.jpg';
import womensKurtaImage from './assets/images/category_womens_kurti_1797254717262.jpg';
import { AvatarViewer } from './components/3d/AvatarViewer';

type Category = 'Women' | 'Men' | 'Kids' | 'Accessories';

type Audience = 'Men' | 'Women' | 'Baby Boy' | 'Baby Girl' | 'Old Men' | 'Old Women';

const audiences: { name: Audience; note: string; icon: typeof Shirt }[] = [
  { name: 'Men', note: 'Everyday & occasion', icon: Shirt },
  { name: 'Women', note: 'Ethnic & contemporary', icon: CircleUserRound },
  { name: 'Baby Boy', note: 'Soft little essentials', icon: Baby },
  { name: 'Baby Girl', note: 'Sweet little outfits', icon: Baby },
  { name: 'Old Men', note: 'Comfort with style', icon: CircleUserRound },
  { name: 'Old Women', note: 'Easy, graceful fits', icon: CircleUserRound },
];

type Product = {
  id: number;
  name: string;
  category: Category;
  price: number;
  oldPrice?: number;
  image: string;
  tag?: string;
  color: string;
  audience: Audience;
  garment: string;
};

type CartItem = {
  product: Product;
  quantity: number;
};

const products: Product[] = [
  {
    id: 1,
    name: 'Saanjh Embroidered Kurta',
    category: 'Women',
    price: 1899,
    oldPrice: 2499,
    image: '/assets/frock.jpg',
    tag: 'Bestseller',
    color: 'Soft blush',
    audience: 'Women', garment: 'Kurtas & Kurtis',
  },
  {
    id: 2,
    name: 'Ivory Everyday Kurta',
    category: 'Women',
    price: 1499,
    image: womensKurtaImage,
    tag: 'New',
    color: 'Ivory',
    audience: 'Women', garment: 'Kurtas & Kurtis',
  },
  {
    id: 3,
    name: 'Varsity Weekend Jacket',
    category: 'Men',
    price: 2799,
    oldPrice: 3299,
    image: mensJacketImage,
    tag: 'Popular',
    color: 'Midnight navy',
    audience: 'Men', garment: 'Jackets',
  },
  {
    id: 4,
    name: 'The Atelier Edit',
    category: 'Women',
    price: 2199,
    image: atelierImage,
    color: 'Natural tones',
    audience: 'Women', garment: 'Dresses',
  },
  {
    id: 5,
    name: 'Little Bloom Frock',
    category: 'Kids',
    price: 1199,
    oldPrice: 1499,
    image: '/assets/frock.jpg',
    tag: 'Just in',
    color: 'Blush floral',
    audience: 'Baby Girl', garment: 'Frocks & Dresses',
  },
  {
    id: 6,
    name: 'Everyday Potli Bag',
    category: 'Accessories',
    price: 799,
    image: fabricImage,
    color: 'Earthy mix',
    audience: 'Women', garment: 'Accessories',
  },
  { id: 7, name: 'Little Explorer Romper', category: 'Kids', price: 899, image: mensJacketImage, tag: 'Soft cotton', color: 'Sky blue', audience: 'Baby Boy', garment: 'Rompers & Sets' },
  { id: 8, name: 'Mini Meadow Set', category: 'Kids', price: 999, image: womensKurtaImage, color: 'Floral ivory', audience: 'Baby Girl', garment: 'Frocks & Dresses' },
  { id: 9, name: 'Classic Everyday Shirt', category: 'Men', price: 1599, image: mensJacketImage, color: 'Warm ivory', audience: 'Men', garment: 'Shirts & Kurtas' },
  { id: 10, name: 'Easy Comfort Kurta', category: 'Men', price: 1799, image: womensKurtaImage, color: 'Soft sage', audience: 'Old Men', garment: 'Kurtas & Shirts' },
  { id: 11, name: 'Graceful Printed Kurta', category: 'Women', price: 1699, image: womensKurtaImage, color: 'Lavender', audience: 'Old Women', garment: 'Kurtas & Sets' },
  { id: 12, name: 'Everyday Cozy Cardigan', category: 'Women', price: 1899, image: atelierImage, color: 'Natural beige', audience: 'Old Women', garment: 'Layers & Cardigans' },
  { id: 13, name: 'Soft Cotton Day Shirt', category: 'Men', price: 1399, image: mensJacketImage, color: 'Stone blue', audience: 'Old Men', garment: 'Shirts & Layers' },
  { id: 14, name: 'Tiny Day-Out Co-ord', category: 'Kids', price: 1099, image: atelierImage, color: 'Butter yellow', audience: 'Baby Boy', garment: 'Rompers & Sets' },
];

const categories = ['All', 'Women', 'Men', 'Kids', 'Accessories'] as const;
type CategoryFilter = (typeof categories)[number];
const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`;

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [selectedAudience, setSelectedAudience] = useState<Audience | null>(null);
  const [selectedGarment, setSelectedGarment] = useState('All styles');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [fashion3dOpen, setFashion3dOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('vastra-cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    window.localStorage.setItem('vastra-cart', JSON.stringify(cart));
  }, [cart]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesAudience = !selectedAudience || product.audience === selectedAudience;
      const matchesGarment = selectedGarment === 'All styles' || product.garment === selectedGarment;
      const matchesCategory = selectedAudience || activeCategory === 'All' || product.category === activeCategory;
      const matchesQuery =
        !normalizedQuery ||
        `${product.name} ${product.category} ${product.color}`.toLowerCase().includes(normalizedQuery);
      return matchesAudience && matchesGarment && matchesCategory && matchesQuery;
    });
  }, [activeCategory, query, selectedAudience, selectedGarment]);

  const garmentOptions = selectedAudience
    ? ['All styles', ...new Set(products.filter((product) => product.audience === selectedAudience).map((product) => product.garment))]
    : [];

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);

  if (fashion3dOpen) return <AvatarViewer audience={selectedAudience === 'Men' ? 'Men' : selectedAudience === 'Baby Girl' ? 'Girl' : selectedAudience === 'Baby Boy' ? 'Children' : selectedAudience === 'Old Women' ? 'OldWomen' : selectedAudience === 'Old Men' ? 'OldMen' : 'Women'} onBack={() => setFashion3dOpen(false)} />;

  const addToCart = (product: Product) => {
    setOrderPlaced(false);
    setCart((items) => {
      const existing = items.find((item) => item.product.id === product.id);
      if (existing) {
        return items.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...items, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: number, change: number) => {
    setCart((items) =>
      items
        .map((item) =>
          item.product.id === productId ? { ...item, quantity: item.quantity + change } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const toggleFavorite = (productId: number) => {
    setFavorites((items) =>
      items.includes(productId) ? items.filter((id) => id !== productId) : [...items, productId],
    );
  };

  const handleCheckout = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCart([]);
    setOrderPlaced(true);
  };

  const selectCategory = (category: CategoryFilter) => {
    setActiveCategory(category);
    setMobileMenuOpen(false);
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="shop-app">
      <div className="announcement">
        <span>Thoughtful style, delivered to your door.</span>
        <span className="announcement-detail">Free shipping on orders over ₹1,999</span>
      </div>

      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="icon-button mobile-menu-button"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <button type="button" className="brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            vastra<span>.</span>
          </button>
          <nav className={`main-nav ${mobileMenuOpen ? 'is-open' : ''}`} aria-label="Shop categories">
            {categories.slice(1).map((category) => (
              <button
                type="button"
                key={category}
                className={activeCategory === category ? 'nav-link active' : 'nav-link'}
                onClick={() => selectCategory(category)}
              >
                {category}
              </button>
            ))}
            <button type="button" className="nav-link" onClick={() => selectCategory('All')}>
              New arrivals
            </button>
            <button type="button" className="nav-link nav-link-3d" onClick={() => { setFashion3dOpen(true); setMobileMenuOpen(false); }}>
              3D Designer
            </button>
          </nav>
          <div className="header-actions">
            {searchOpen && (
              <input
                autoFocus
                className="header-search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Search pieces..."
                aria-label="Search products"
              />
            )}
            <button
              type="button"
              className="icon-button"
              aria-label={searchOpen ? 'Close search' : 'Search'}
              onClick={() => {
                setSearchOpen((open) => !open);
                if (searchOpen) setQuery('');
              }}
            >
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </button>
            <button type="button" className="icon-button bag-button" aria-label={`Shopping bag, ${cartCount} items`} onClick={() => setCartOpen(true)}>
              <ShoppingBag size={20} />
              <span className="bag-count">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <img
            className="hero-image"
            src={atelierImage}
            alt="A calm, light-filled clothing atelier"
          />
          <div className="hero-shade" />
          <div className="hero-copy">
            <span className="eyebrow hero-eyebrow">A little more you</span>
            <h1>Made for the<br />everyday beautiful.</h1>
            <p>Considered clothing, lovely details, and pieces you’ll reach for again and again.</p>
            <button type="button" className="button button-light" onClick={() => selectCategory('All')}>
              Shop the collection <ArrowRight size={17} />
            </button>
            <button type="button" className="button button-customize" onClick={() => setCustomizeOpen(true)}>
              <Shirt size={16} /> Customize <ArrowRight size={16} />
            </button>
          </div>
          <span className="hero-note">THE EVERYDAY EDIT&nbsp; · &nbsp;01 / 04</span>
          <button type="button" className="hero-scroll" onClick={() => selectCategory('All')} aria-label="Scroll to collection">
            <ArrowDown size={17} />
          </button>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Good things, picked for you</span>
              <h2>Find your new favourite.</h2>
            </div>
            <button type="button" className="text-link" onClick={() => selectCategory('All')}>
              Explore all <ArrowRight size={16} />
            </button>
          </div>

          {selectedAudience && <div className="audience-heading"><div><span className="eyebrow">Selected for {selectedAudience}</span><h3>Find their kind of comfort.</h3></div><button type="button" className="text-link" onClick={() => { setSelectedAudience(null); setSelectedGarment('All styles'); }}>Change person <ArrowRight size={15} /></button></div>}
          <div className="category-row" aria-label={selectedAudience ? 'Filter clothes by style' : 'Filter products by category'}>
            {(selectedAudience ? garmentOptions : categories).map((category) => (
              <button
                type="button"
                key={category}
                className={(selectedAudience ? selectedGarment === category : activeCategory === category) ? 'category-chip selected' : 'category-chip'}
                onClick={() => selectedAudience ? setSelectedGarment(category) : setActiveCategory(category as CategoryFilter)}
              >
                {category}
              </button>
            ))}
            <span className="product-count">{visibleProducts.length} lovely finds</span>
          </div>

          {visibleProducts.length ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-image-wrap">
                    <img className="product-image" src={product.image} alt={product.name} loading="lazy" />
                    {product.tag && <span className="product-tag">{product.tag}</span>}
                    <button
                      type="button"
                      className={`favorite-button ${favorites.includes(product.id) ? 'is-favorite' : ''}`}
                      onClick={() => toggleFavorite(product.id)}
                      aria-label={favorites.includes(product.id) ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                    >
                      <Heart size={18} fill={favorites.includes(product.id) ? 'currentColor' : 'none'} />
                    </button>
                    <button type="button" className="quick-add" onClick={() => addToCart(product)}>
                      <Plus size={16} /> Quick add
                    </button>
                  </div>
                  <div className="product-info">
                    <div className="product-title-line">
                      <h3>{product.name}</h3>
                      <span className="product-price">{formatPrice(product.price)}</span>
                    </div>
                    <div className="product-subline">
                      <span>{product.color}</span>
                      {product.oldPrice && <span className="old-price">{formatPrice(product.oldPrice)}</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-search">
              <Search size={25} />
              <h3>No pieces found just yet.</h3>
              <p>Try a different search or browse the full collection.</p>
              <button type="button" className="text-link" onClick={() => { setQuery(''); setActiveCategory('All'); }}>
                See everything <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>

        <section className="promise-strip">
          <div className="promise-item"><span>01</span><p>Made with care<br /><small>Quality you can feel</small></p></div>
          <div className="promise-item"><span>02</span><p>Easy returns<br /><small>7-day hassle-free returns</small></p></div>
          <div className="promise-item"><span>03</span><p>Made to be worn<br /><small>Pieces for real life</small></p></div>
        </section>
      </main>

      {customizeOpen && <div className="customize-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomizeOpen(false); }}>
        <section className="customize-panel" role="dialog" aria-modal="true" aria-labelledby="customize-title">
          <button type="button" className="customize-close icon-button" aria-label="Close customize options" onClick={() => setCustomizeOpen(false)}><X size={21} /></button>
          <span className="eyebrow">A thoughtful fit for everyone</span>
          <h2 id="customize-title">Who are we shopping for?</h2>
          <p>Choose someone to explore clothes picked just for them.</p>
          <div className="audience-grid">{audiences.map(({ name, note, icon: Icon }) => <button type="button" className="audience-card" key={name} onClick={() => { setSelectedAudience(name); setSelectedGarment('All styles'); setActiveCategory('All'); setCustomizeOpen(false); if (name === 'Women' || name === 'Men' || name === 'Baby Boy' || name === 'Baby Girl' || name === 'Old Women' || name === 'Old Men') { setFashion3dOpen(true); return; } document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="audience-icon"><Icon size={25} strokeWidth={1.5} /></span><span className="audience-name">{name}</span><span className="audience-note">{note}</span><ArrowRight className="audience-arrow" size={17} /></button>)}</div>
        </section>
      </div>}

      <footer className="site-footer">
        <div className="footer-main">
          <div>
            <button type="button" className="brand footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>vastra<span>.</span></button>
            <p>Easy pieces. Meaningful details.<br />A little something for every day.</p>
          </div>
          <div className="footer-links">
            <span className="eyebrow">Need a hand?</span>
            <a href="mailto:hello@vastra.example">Contact us</a>
            <a href="#shop">Shipping & returns</a>
          </div>
          <div className="footer-links">
            <span className="eyebrow">Stay in the loop</span>
            <p>New finds and little notes from us.</p>
            <form className="subscribe-form" onSubmit={(event) => event.preventDefault()}>
              <input type="email" placeholder="Your email address" aria-label="Your email address" />
              <button type="submit" aria-label="Subscribe"><ArrowRight size={17} /></button>
            </form>
          </div>
        </div>
        <div className="footer-bottom"><span>© 2026 Vastra. Made with care.</span><span>Easy shopping, lovely living.</span></div>
      </footer>

      {cartOpen && (
        <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
          <aside className="cart-drawer" aria-label="Shopping bag">
            <div className="drawer-heading">
              <div><span className="eyebrow">Your good finds</span><h2>Your bag <span>({cartCount})</span></h2></div>
              <button type="button" className="icon-button" aria-label="Close bag" onClick={() => setCartOpen(false)}><X size={21} /></button>
            </div>
            {orderPlaced ? (
              <div className="order-success">
                <span className="success-icon"><Check size={26} /></span>
                <h3>Order received!</h3>
                <p>Thanks for shopping with us. This demo order has been placed.</p>
                <button type="button" className="button button-dark" onClick={() => { setOrderPlaced(false); setCartOpen(false); }}>Keep browsing <ArrowRight size={16} /></button>
              </div>
            ) : cart.length === 0 ? (
              <div className="empty-bag">
                <ShoppingBag size={34} strokeWidth={1.4} />
                <h3>Your bag is taking a little break.</h3>
                <p>Find something lovely to bring home.</p>
                <button type="button" className="button button-dark" onClick={() => setCartOpen(false)}>Explore the collection <ArrowRight size={16} /></button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map(({ product, quantity }) => (
                    <div className="cart-item" key={product.id}>
                      <img src={product.image} alt="" />
                      <div className="cart-item-details">
                        <div className="cart-item-title"><h3>{product.name}</h3><span>{formatPrice(product.price * quantity)}</span></div>
                        <p>{product.color}</p>
                        <div className="quantity-control">
                          <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => updateQuantity(product.id, -1)}><Minus size={13} /></button>
                          <span>{quantity}</span>
                          <button type="button" aria-label={`Add one ${product.name}`} onClick={() => updateQuantity(product.id, 1)}><Plus size={13} /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-bottom">
                  <div className="shipping-note"><span>Lovely! You’re {subtotal >= 1999 ? 'all set for' : `${formatPrice(1999 - subtotal)} away from`} free shipping.</span><ChevronDown size={16} /></div>
                  <div className="subtotal-line"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
                  <p className="tax-note">Shipping and taxes calculated at checkout.</p>
                  <form className="checkout-form" onSubmit={handleCheckout}>
                    <label htmlFor="checkout-name">Name</label>
                    <input id="checkout-name" name="name" placeholder="Your name" required />
                    <label htmlFor="checkout-address">Delivery address</label>
                    <textarea id="checkout-address" name="address" placeholder="Street, city, PIN code" rows={2} required />
                    <button type="submit" className="button button-dark checkout-button">Place demo order <ArrowRight size={16} /></button>
                  </form>
                  <button type="button" className="continue-shopping" onClick={() => setCartOpen(false)}>Continue shopping</button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
