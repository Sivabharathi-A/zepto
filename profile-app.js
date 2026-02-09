function ProfileApp() {
  const [user, setUser] = React.useState({ name: '', phone: '', email: '', id: null });
  const [loading, setLoading] = React.useState(true);
  const [active, setActive] = React.useState('profile'); // orders, support, referrals, addresses, profile

  // Orders state
  const [orders, setOrders] = React.useState([]);
  const [ordersLoading, setOrdersLoading] = React.useState(false);
  const [expandedOrderIds, setExpandedOrderIds] = React.useState([]);

  // Support state
  const [supportSubject, setSupportSubject] = React.useState('');
  const [supportMessage, setSupportMessage] = React.useState('');

  // Addresses
  const [addresses, setAddresses] = React.useState([]);
  const [showAddAddress, setShowAddAddress] = React.useState(false);
  const [newAddress, setNewAddress] = React.useState('');

React.useEffect(() => {
  // 1️⃣ Load user info from AuthService or localStorage
  const u = AuthService.getCurrentUser
    ? AuthService.getCurrentUser()
    : JSON.parse(localStorage.getItem('grocery_user') || 'null');

  if (!u) {
    window.location.href = 'signin.html';
    return;
  }

  const loadedUser = {
    name: u.name || '',
    phone: u.phone || u.mobile || '',
    email: u.email || '',
    id: u.id || u._id || null
  };
  setUser(loadedUser);

  // 2️⃣ Load addresses from MongoDB backend
  (async () => {
    try {
      const res = await fetch(`http://localhost:4000/api/addresses/${loadedUser.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.success) {
          setAddresses(data.addresses || []);

          // Cache locally for faster reloads
          localStorage.setItem('grocery_addresses', JSON.stringify(data.addresses || []));
          return;
        }
      }
      console.warn('No addresses found or server returned non-ok response');
    } catch (err) {
      console.warn('❗ Error fetching addresses from backend:', err);
    }

    // 3️⃣ Fallback: try to load cached addresses
    try {
      const cached = localStorage.getItem('grocery_addresses');
      if (cached) {
        setAddresses(JSON.parse(cached));
      } else {
        setAddresses([]);
      }
    } catch (e) {
      console.error('LocalStorage load failed:', e);
      setAddresses([]);
    }
  })();

  setLoading(false);
}, []);

// ➕ Add new address — stored in MongoDB with user name
const addAddress = async () => {
  if (!newAddress) return alert('Enter address');

  if (!user.id) {
    alert('User ID not found — please log in again.');
    return;
  }

  try {
    const payload = {
      userId: user.id,
      userName: user.name, // ✅ Added this line
      text: newAddress,
      label: 'Home',
    };

    const res = await fetch('http://localhost:4000/api/addresses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      // ✅ Add new address to current state
      setAddresses(prev => [data.address, ...prev]);

      // Update local cache
      localStorage.setItem('grocery_addresses', JSON.stringify([data.address, ...addresses]));

      setNewAddress('');
      setShowAddAddress(false);

      // Feedback
      const el = document.createElement('div');
      el.className =
        'fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow';
      el.innerText = 'Address added successfully';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1600);
    } else {
      alert('❌ Failed to add address: ' + (data.message || 'Unknown error'));
    }
  } catch (err) {
    console.error('⚠️ Error adding address:', err);
    alert('Server connection error.');
  }
};

// 🗑️ Remove address (server + local fallback)
const removeAddressRemote = async (id) => {
  if (!id) return;
  try {
    const res = await fetch(`http://localhost:4000/api/addresses/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    });

    if (res.ok) {
      setAddresses(prev => prev.filter(a => a._id !== id));
      localStorage.setItem('grocery_addresses', JSON.stringify(addresses.filter(a => a._id !== id)));
      return;
    }
    console.warn('Server delete failed, status:', res.status);
  } catch (err) {
    console.warn('Delete address error:', err);
  }

  // fallback: remove locally if server fails
  const list = addresses.filter(a => (a._id ? a._id !== id : a.id !== id));
  setAddresses(list);
  localStorage.setItem('grocery_addresses', JSON.stringify(list));
};

// 🌟 Set default address
const setDefaultAddress = async (index) => {
  const selected = addresses[index];
  if (!selected) return alert('Address not found');

  try {
    const res = await fetch('http://localhost:4000/api/addresses/default', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addressId: selected._id, userId: user.id }),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      localStorage.setItem('grocery_default_address', JSON.stringify(selected));
      alert('Default address saved successfully.');
    } else {
      alert('Failed to set default address.');
    }
  } catch (err) {
    console.warn('Default address error:', err);
    localStorage.setItem('grocery_default_address', JSON.stringify(selected));
  }
};

  // fetch orders when user opens Orders
  React.useEffect(() => {
    let cancelled = false;
    async function loadOrders() {
      if (!user || !user.id) return;
      setOrdersLoading(true);
      try {
        const res = await AuthService.getUserOrders(user.id);
        if (!cancelled) setOrders(res || []);
      } catch (err) {
        console.error('Failed to load orders', err);
      } finally {
        if (!cancelled) setOrdersLoading(false);
      }
    }
    if (active === 'orders') loadOrders();
    return () => { cancelled = true; };
  }, [active, user]);

  const handleSubmitProfile = (e) => {
    e.preventDefault();
    try {
      const raw = localStorage.getItem('grocery_user');
      const existing = raw ? JSON.parse(raw) : {};
      const updated = { ...existing, name: user.name, email: user.email };
      localStorage.setItem('grocery_user', JSON.stringify(updated));
      if (AuthService.setCurrentUser) { try { AuthService.setCurrentUser(updated); } catch (e) {} }
      const el = document.createElement('div'); el.className = 'fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow'; el.innerText = 'Profile saved'; document.body.appendChild(el); setTimeout(() => el.remove(), 1600);
    } catch (err) { console.error(err); }
  };

  const handleLogout = () => {
    if (AuthService.signOut) AuthService.signOut();
    localStorage.removeItem('grocery_token');
    localStorage.removeItem('grocery_user');
    window.location.href = 'signin.html';
  };

// Support submit: send to MongoDB and fallback to localStorage
const submitSupport = async () => {
  if (!supportSubject || !supportMessage) {
    alert('Please enter subject and message');
    return;
  }

  // Prepare data to send, including user info
  const payload = {
    userId: user.id || null,
    name: user.name || 'Guest User',
    email: user.email || 'Not provided',
    subject: supportSubject,
    message: supportMessage
  };

  // Try sending to backend server
  try {
    const base =
      (typeof AuthService !== 'undefined' && AuthService.API_BASE)
        ? AuthService.API_BASE
        : 'http://localhost:4000'; // ✅ fallback if not defined

    const res = await fetch(`${base}/api/support`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(AuthService.getAuthHeaders ? AuthService.getAuthHeaders() : {})
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      setSupportSubject('');
      setSupportMessage('');
      const el = document.createElement('div');
      el.className =
        'fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow';
      el.innerText = 'Support request sent successfully';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1600);
      return;
    }

    console.warn('Support server returned status', res.status);
  } catch (err) {
    console.warn('Server error — saving offline', err);
  }

  // 🧭 Fallback: Save offline in localStorage
  try {
    const key = 'support_requests';
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    existing.push({
      id: Date.now(),
      userId: user.id,
      name: user.name,
      email: user.email,
      subject: supportSubject,
      message: supportMessage,
      createdAt: new Date().toISOString(),
      _local: true
    });
    localStorage.setItem(key, JSON.stringify(existing));
    setSupportSubject('');
    setSupportMessage('');
    const el = document.createElement('div');
    el.className =
      'fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow';
    el.innerText = 'Request saved offline';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  } catch (err) {
    console.error('Local save failed', err);
  }
};

  if (loading) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm fixed top-0 left-0 right-0 z-40">
        <div className="container mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)]">zepto</h1>
            </div>
            <div className="flex items-center gap-4">
              <button onClick={() => (window.location.href = 'index.html')} className="text-sm text-gray-700">Home</button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 pt-28 pb-12">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="grid grid-cols-12">
            {/* Left nav */}
            <aside className="col-span-12 lg:col-span-4 border-r border-gray-100 p-8">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-full bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)] flex items-center justify-center text-white text-2xl">{(user.name || 'U').charAt(0)}</div>
                <div>
                  <div className="font-semibold text-lg">{user.name}</div>
                  <div className="text-sm text-gray-500">{user.phone}</div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <div className="flex items-center justify-between">
                  <div className="font-medium">Zepto Cash & Gift Card</div>
                  <div className="text-sm text-gray-400">›</div>
                </div>
                <div className="mt-3 text-sm text-gray-500">Available Balance: <span className="font-bold">₹0</span></div>
                <div className="mt-3">
                  <button className="px-3 py-2 rounded bg-black text-white text-sm">Add Balance</button>
                </div>
              </div>

              <nav className="space-y-2">
                {[
                  { key: 'orders', label: 'Orders', icon: 'icon-package' },
                  { key: 'support', label: 'Customer Support', icon: 'icon-message-circle' },
                  { key: 'referrals', label: 'Manage Referrals', icon: 'icon-heart' },
                  { key: 'addresses', label: 'Addresses', icon: 'icon-map-pin' },
                  { key: 'profile', label: 'Profile', icon: 'icon-user' }
                ].map((it) => (
                  <div key={it.key} onClick={() => setActive(it.key)} className={`flex items-center gap-3 p-3 rounded cursor-pointer ${active === it.key ? 'bg-gray-100' : 'hover:bg-gray-50'}`}>
                    <div className="text-gray-600"><i className={`${it.icon} text-lg`}></i></div>
                    <div className="flex-1 text-sm font-medium">{it.label}</div>
                  </div>
                ))}
              </nav>

              <div className="mt-8">
                <button onClick={handleLogout} className="text-sm text-red-500 font-medium">Log Out</button>
              </div>
            </aside>

            {/* Right content */}
            <section className="col-span-12 lg:col-span-8 p-8">
              <div className="mb-6 flex items-center gap-4">
                <button onClick={() => (window.history.back())} className="p-2 rounded-full bg-gray-100">
                  <i className="icon-arrow-left"></i>
                </button>
                <h2 className="text-xl font-semibold">{active === 'profile' ? 'Profile' : active === 'orders' ? 'Orders' : active === 'support' ? 'Customer Support' : active === 'addresses' ? 'Addresses' : 'Referrals'}</h2>
              </div>

              {active === 'profile' && (
                <form onSubmit={handleSubmitProfile} className="space-y-6 bg-white">
                  <div className="grid grid-cols-1 gap-4">
                    <label className="block">
                      <div className="text-sm font-medium mb-1">Name *</div>
                      <input value={user.name} onChange={(e) => setUser({ ...user, name: e.target.value })} className="w-full px-4 py-3 border border-gray-200 rounded-lg" />
                    </label>

                    <label className="block">
                      <div className="text-sm font-medium mb-1">Email Address *</div>
                      <input value={user.email} onChange={(e) => setUser({ ...user, email: e.target.value })} className="w-full px-4 py-3 border border-gray-200 rounded-lg" />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button type="submit" className="px-6 py-3 rounded-lg bg-gradient-to-r from-pink-500 to-pink-400 text-white font-medium">Submit</button>
                  </div>

                  <div className="pt-6 border-t">
                    <h3 className="text-pink-600 font-semibold">Delete Account</h3>
                    <p className="text-sm text-gray-600">Deleting your account will remove all your orders, wallet amount and any active referral</p>
                  </div>
                </form>
              )}

              {active === 'orders' && (
                <div>
                  {ordersLoading ? (
                    <div className="text-center py-12">Loading orders...</div>
                  ) : orders.length === 0 ? (
                    <div className="text-center py-12">No orders found</div>
                  ) : (
                    <div className="space-y-6">
                      {orders.map(order => {
                        const id = order._id || order.orderId || order.id;
                        const expanded = expandedOrderIds.includes(id);
                        return (
                          <div key={id} className="bg-white rounded-xl shadow-md overflow-hidden">
                            <div className="px-6 py-4 flex justify-between items-center border-b">
                              <div>
                                <p className="text-sm text-gray-600">Order ID</p>
                                <p className="font-bold text-gray-900">{order.orderId || order._id}</p>
                              </div>
                              <div className="text-right flex items-center gap-4">
                                <div>
                                  <p className="text-sm text-gray-600">Date</p>
                                  <p className="font-semibold text-gray-900">{order.date || (order.createdAt ? new Date(order.createdAt).toLocaleString() : '')}</p>
                                </div>
                                <button onClick={() => {
                                  setExpandedOrderIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
                                }} className="px-3 py-1 rounded border text-sm">{expanded ? 'Hide' : 'View'}</button>
                              </div>
                            </div>

                            <div className="p-6">
                              <div className="space-y-3 mb-4">
                                {(order.items || []).map(item => (
                                  <div key={item.id || item._id} className="flex items-center gap-4">
                                    <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded-lg" />
                                    <div className="flex-1">
                                      <p className="font-semibold text-gray-800">{item.name}</p>
                                      <p className="text-sm text-gray-500">Qty: {item.quantity} × ₹{item.price}</p>
                                    </div>
                                    <p className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)]">₹{((item.price || 0) * (item.quantity || 1)).toFixed(2)}</p>
                                  </div>
                                ))}
                              </div>

                              <div className="border-t pt-4 space-y-2">
                                <div className="flex justify-between text-gray-600">
                                  <span>Subtotal</span>
                                  <span>₹{(order.subtotal || order.total || 0).toFixed ? (order.subtotal || order.total).toFixed(2) : (order.subtotal || order.total)}</span>
                                </div>
                                {expanded && (
                                  <div className="mt-4 bg-gray-50 p-4 rounded">
                                    <p className="font-medium">Bill Summary</p>
                                    <div className="mt-2 text-sm text-gray-700 space-y-1">
                                      <div className="flex justify-between"><span>Items Total</span><span>₹{(order.subtotal || 0).toFixed(2)}</span></div>
                                      <div className="flex justify-between"><span>Delivery Fee</span><span>₹{(order.deliveryFee || 0).toFixed(2)}</span></div>
                                      <div className="flex justify-between font-bold"><span>Total</span><span>₹{(order.total || (order.subtotal || 0) + (order.deliveryFee || 0)).toFixed(2)}</span></div>
                                      <div className="pt-2"><span className="text-sm">Status: <strong>{order.status || 'Confirmed'}</strong></span></div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {active === 'support' && (
                <div className="max-w-2xl">
                  <div className="mb-4">
                    <label className="block text-sm font-medium">Subject</label>
                    <input value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} className="w-full border border-gray-200 rounded px-3 py-2" />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium">Message</label>
                    <textarea value={supportMessage} onChange={(e) => setSupportMessage(e.target.value)} className="w-full border border-gray-200 rounded px-3 py-2" rows={6}></textarea>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={submitSupport} className="px-4 py-2 rounded bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)] text-white">Send</button>
                    <button onClick={() => { setSupportSubject(''); setSupportMessage(''); }} className="px-4 py-2 rounded border">Clear</button>
                  </div>
                </div>
              )}

              {active === 'addresses' && (
                <div>
                  <div className="mb-4 flex justify-between items-center">
                    <h3 className="font-semibold">Saved Addresses</h3>
                    <button onClick={() => setShowAddAddress(true)} className="px-3 py-2 rounded bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)] text-white">Add New Address</button>
                  </div>
                  {addresses.length === 0 ? (
                    <div className="text-gray-500">No addresses saved</div>
                  ) : (
                    <div className="space-y-3">
                      {addresses.map((a, idx) => (
                        <div key={a._id || a.id || idx} className="p-4 border rounded flex justify-between items-center">
                          <div>
                            <div className="font-medium">{a.text}</div>
                            {a.label && <div className="text-sm text-gray-500">{a.label}</div>}
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => removeAddressRemote(a._id || a.id || idx)} className="px-2 py-1 rounded border text-sm">Delete</button>
                            <button onClick={() => setDefaultAddress(idx)} className="px-2 py-1 rounded border text-sm">Set Default</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {showAddAddress && (
                    <div className="mt-4">
                      <input value={newAddress} onChange={(e) => setNewAddress(e.target.value)} placeholder="Enter new address" className="w-full border border-gray-200 rounded px-3 py-2 mb-2" />
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => setShowAddAddress(false)} className="px-3 py-2 rounded border">Cancel</button>
                        <button onClick={addAddress} className="px-3 py-2 rounded bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-light)] text-white">Save</button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {active === 'referrals' && (
                <div>
                  <p className="mb-2">Your referral code</p>
                  <div className="flex items-center gap-3">
                    <div className="px-4 py-2 border rounded bg-gray-50">{user.referralCode || 'ZEPT0FREE'}</div>
                    <button onClick={() => { navigator.clipboard?.writeText(user.referralCode || 'ZEPT0FREE'); const el = document.createElement('div'); el.className='fixed bottom-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow'; el.innerText='Copied'; document.body.appendChild(el); setTimeout(()=>el.remove(),1400); }} className="px-3 py-2 rounded border">Copy</button>
                    {navigator.share && <button onClick={() => navigator.share({ title: 'Join Zepto', text: `Use my code ${user.referralCode || 'ZEPT0FREE'}`, url: window.location.href })} className="px-3 py-2 rounded border">Share</button>}
                  </div>
                </div>
              )}

            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<ProfileApp />);
