function ProductApp() {
  const [product, setProduct] = React.useState(null);
  const [selectedImage, setSelectedImage] = React.useState(0);
  const [quantity, setQuantity] = React.useState(1);
  const [cart, setCart] = React.useState(() => {
    const savedCart = localStorage.getItem('grocery_cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });
  const [showCart, setShowCart] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [currentUser, setCurrentUser] = React.useState(null);

  React.useEffect(() => {
    try {
      const user = AuthService.getCurrentUser
        ? AuthService.getCurrentUser()
        : JSON.parse(localStorage.getItem('grocery_user') || 'null');
      if (user) setCurrentUser(user);
    } catch (e) {
      console.warn('Failed to load current user', e);
    }
  }, []);

  React.useEffect(() => {
    localStorage.setItem('grocery_cart', JSON.stringify(cart));
  }, [cart]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get('id');
    if (productId) {
      const foundProduct = PRODUCTS.find((p) => p.id === parseInt(productId));
      if (foundProduct) setProduct(foundProduct);
      else window.location.href = 'index.html';
    } else {
      window.location.href = 'index.html';
    }
  }, []);

  const addToCart = () => {
    try {
      const existingItem = cart.find((item) => item.id === product.id);
      if (existingItem) {
        setCart(
          cart.map((item) =>
            item.id === product.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          )
        );
      } else {
        setCart([...cart, { ...product, quantity }]);
      }

      const successMsg = document.createElement('div');
      successMsg.className =
        'fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow transition-opacity';
      successMsg.innerText = 'Added to cart';
      document.body.appendChild(successMsg);
      setTimeout(() => successMsg.remove(), 2000);
    } catch (error) {
      console.error('Add to cart error:', error);
    }
  };

  const updateQuantity = (productId, newQuantity) => {
    if (newQuantity === 0) {
      setCart(cart.filter((item) => item.id !== productId));
    } else {
      setCart(
        cart.map((item) =>
          item.id === productId
            ? { ...item, quantity: newQuantity }
            : item
        )
      );
    }
  };

  const getTotalItems = () => cart.reduce((sum, item) => sum + item.quantity, 0);
  const getTotalPrice = () =>
    cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = () => {
    alert('Checkout functionality - redirecting to main page');
    window.location.href = 'index.html';
  };

  if (!product)
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );

  const images = [product.image, product.image, product.image, product.image];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* ✅ Integrated global Header */}
      <Header
        cartCount={getTotalItems()}
        onCartClick={() => setShowCart(true)}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        currentUser={currentUser}
      />

      <main className="flex-1 mt-20">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-6">
            <a href="index.html" className="hover:text-[var(--primary-color)]">
              Home
            </a>
            <span>›</span>
            <span className="text-gray-900">{product.name}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left: Product Images */}
            <div className="bg-white rounded-xl p-6">
              <div className="mb-4">
                <img
                  src={images[selectedImage]}
                  alt={product.name}
                  className="w-full h-96 object-contain rounded-lg"
                />
              </div>

              {/* Aligned thumbnails */}
              <div className="grid grid-cols-4 gap-3 mt-4">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`border-2 rounded-lg p-1 transition-all duration-200 ${
                      selectedImage === idx
                        ? 'border-[var(--primary-color)] scale-105'
                        : 'border-gray-200 hover:border-[var(--primary-light)]'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-20 object-contain rounded"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Product Details */}
            <div className="bg-white rounded-xl p-6">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                {product.name}
              </h1>
              <p className="text-gray-600 mb-4">
                Net Qty: {product.unit} • ⭐ 4.8 (32.7k)
              </p>

              <div className="flex items-baseline gap-3 mb-6">
                <span className="text-sm text-gray-500">MRP</span>
                {product.originalPrice && (
                  <span className="text-lg text-gray-400 line-through">
                    ₹{product.originalPrice}
                  </span>
                )}
                <span className="text-3xl font-bold text-gray-900">
                  ₹{product.price}
                </span>
                <span className="text-sm text-gray-500">(incl. of all taxes)</span>
              </div>

              {/* Quantity controls */}
              <div className="flex items-center gap-3 mb-4">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-3 py-1 border rounded text-lg"
                >
                  −
                </button>
                <span className="text-lg font-semibold">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-3 py-1 border rounded text-lg"
                >
                  +
                </button>
              </div>

              {/* Add to Cart */}
              <button
                onClick={addToCart}
                className="w-full bg-[#f9105e] text-white py-4 rounded-lg font-semibold text-lg hover:bg-[#d90d4e] transition-colors mb-6"
              >
                Add To Cart
              </button>

              {/* Highlights */}
              <div className="border-t pt-6">
                <h3 className="font-bold text-lg mb-4">Highlights</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Brand</span>
                    <span className="font-medium">{product.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Product Type</span>
                    <span className="font-medium">{product.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Weight</span>
                    <span className="font-medium">{product.unit}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Similar products */}
          <div className="mt-8 bg-white rounded-xl p-6">
            <h3 className="font-bold text-lg mb-4">Similar Products</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {PRODUCTS.filter(
                (p) => p.category === product.category && p.id !== product.id
              )
                .slice(0, 6)
                .map((p) => (
                  <a
                    key={p.id}
                    href={`product.html?id=${p.id}`}
                    className="border rounded-lg p-3 hover:shadow-lg transition-shadow"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-full h-32 object-contain mb-2"
                    />
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {p.name}
                    </p>
                    <p className="text-xs text-gray-500">{p.unit}</p>
                    <p className="font-bold text-sm mt-1">₹{p.price}</p>
                  </a>
                ))}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <Footer />

      {/* Cart Modal */}
      {showCart && (
        <CartModal
          cart={cart}
          onClose={() => setShowCart(false)}
          onUpdateQuantity={updateQuantity}
          onCheckout={handleCheckout}
          total={getTotalPrice()}
        />
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<ProductApp />);
