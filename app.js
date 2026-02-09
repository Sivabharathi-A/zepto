class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Something went wrong</h1>
            <p className="text-gray-600 mb-4">We're sorry, but something unexpected happened.</p>
            <button onClick={() => window.location.reload()} className="btn-primary">
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  try {
    const [cart, setCart] = React.useState(() => {
      const savedCart = localStorage.getItem("grocery_cart");
      return savedCart ? JSON.parse(savedCart) : [];
    });
    const [showCart, setShowCart] = React.useState(false);
    const [showReceipt, setShowReceipt] = React.useState(false);
    const [orderDetails, setOrderDetails] = React.useState(null);
    const [searchTerm, setSearchTerm] = React.useState("");
    const [selectedCategory, setSelectedCategory] = React.useState("All");
    const [currentUser, setCurrentUser] = React.useState(null);
    const [isPlacingOrder, setIsPlacingOrder] = React.useState(false); // prevent duplicates

    // Load user on first render
    React.useEffect(() => {
      const user = AuthService.getCurrentUser();
      setCurrentUser(user);
    }, []);

    // Persist cart
    React.useEffect(() => {
      localStorage.setItem("grocery_cart", JSON.stringify(cart));
    }, [cart]);

    const addToCart = (product) => {
      const existingItem = cart.find((item) => item.id === product.id);
      if (existingItem) {
        setCart(
          cart.map((item) =>
            item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
          )
        );
      } else {
        setCart([...cart, { ...product, quantity: 1 }]);
      }
    };

    const updateQuantity = (productId, newQuantity) => {
      if (newQuantity === 0) {
        setCart(cart.filter((item) => item.id !== productId));
      } else {
        setCart(
          cart.map((item) =>
            item.id === productId ? { ...item, quantity: newQuantity } : item
          )
        );
      }
    };

    const getTotalItems = () => cart.reduce((sum, item) => sum + item.quantity, 0);
    const getTotalPrice = () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const handleCheckout = async () => {
      if (isPlacingOrder) return; // prevent duplicate submissions
      setIsPlacingOrder(true);

      if (!currentUser) {
        window.location.href = "signin.html";
        return;
      }

      // Get delivery address from available sources
      let chosenAddress = null;
      try {
        const me = await AuthService.whoami();
        if (me && me.defaultAddress) chosenAddress = me.defaultAddress;
      } catch (e) {
        console.warn("whoami() failed:", e);
      }

      if (!chosenAddress) {
        try {
          chosenAddress = JSON.parse(localStorage.getItem("grocery_default_address"));
        } catch (e) {
          chosenAddress = null;
        }
      }

      if (!chosenAddress) {
        try {
          chosenAddress = JSON.parse(localStorage.getItem("zepto_location"));
        } catch (e) {
          chosenAddress = null;
        }
      }

      // Construct order object
      const order = {
        orderId: "ORD" + Date.now(),
        items: cart,
        subtotal: getTotalPrice(),
        deliveryFee: 29,
        total: getTotalPrice() + 29,
        date: new Date().toISOString(),
        userId: currentUser.id,
        status: "Confirmed",
        address: chosenAddress || { name: "No address specified" },
        courier: { name: "Zepto Logistics", trackingId: "TRK" + Date.now() },
        timeline: [
          {
            time: new Date(),
            status: "Order Placed",
            note: "Order received by Zepto",
          },
        ],
      };

      try {
        // Save to backend
        const saved = await AuthService.saveOrder(order);
        setOrderDetails(saved || order);
        console.log("✅ Order placed successfully:", saved || order);
      } catch (err) {
        console.error("❌ Failed to save order to server:", err);

        // Save locally if backend fails
        try {
          const key = "grocery_orders";
          const orders = JSON.parse(localStorage.getItem(key)) || [];
          orders.push(order);
          localStorage.setItem(key, JSON.stringify(orders));
        } catch (lsErr) {
          console.error("⚠️ LocalStorage save failed:", lsErr);
        }

        setOrderDetails(order);
      }

      // Reset states
      setShowReceipt(true);
      setShowCart(false);
      setCart([]);
      setIsPlacingOrder(false);
    };

    return (
      <div
        className="min-h-screen bg-gray-50"
        data-name="app"
        data-file="app.js"
      >
        <Header
          cartCount={getTotalItems()}
          onCartClick={() => setShowCart(true)}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          currentUser={currentUser}
        />

        <CategoryBar
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />
        <AllBanners />

        <main className="container mx-auto px-4 pt-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {PRODUCTS.filter(
              (p) =>
                (selectedCategory === "All" || p.category === selectedCategory) &&
                (searchTerm === "" ||
                  p.name.toLowerCase().includes(searchTerm.toLowerCase()))
            ).map((product) => (
              <ProductCard key={product.id} product={product} onAdd={addToCart} />
            ))}
          </div>
        </main>

        <Footer />

        {cart.length > 0 && (
          <FloatingCart count={getTotalItems()} onClick={() => setShowCart(true)} />
        )}

        {showCart && (
          <CartModal
            cart={cart}
            onClose={() => setShowCart(false)}
            onUpdateQuantity={updateQuantity}
            onCheckout={handleCheckout}
            total={getTotalPrice()}
            loading={isPlacingOrder}
          />
        )}

        {showReceipt && orderDetails && (
          <Receipt
            order={orderDetails}
            onClose={() => setShowReceipt(false)}
          />
        )}
      </div>
    );
  } catch (error) {
    console.error("App component error:", error);
    return null;
  }
}

// Mount React
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<ErrorBoundary><App /></ErrorBoundary>);
