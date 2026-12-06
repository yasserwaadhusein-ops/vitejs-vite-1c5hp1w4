
import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import Staff from './staff';

const money = (value) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
    Number(value || 0)
  );

const dateText = (value) =>
  value ? new Date(value).toLocaleDateString('ar-IQ') : '—';

const daysLeft = (value) => {
  if (!value) return null;
  return Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86400000));
};

const statusName = (status) => ({
  trial: 'تجربة مجانية',
  active: 'نشط',
  expired: 'منتهي',
  cancelled: 'ملغي',
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  rejected: 'مرفوض',
}[status] || status || '—');

const methodName = (method) => ({
  zain_cash: 'زين كاش',
  asia_hawala: 'آسيا حوالة',
  bank_transfer: 'تحويل مصرفي',
  mastercard: 'ماستركارد',
  other: 'أخرى',
}[method] || method || '—');

export default function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [organization, setOrganization] = useState(null);
  const [page, setPage] = useState('الرئيسية');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [payments, setPayments] = useState([]);
  const [platformAdmin, setPlatformAdmin] = useState(false);

  const [selectedPlan, setSelectedPlan] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('zain_cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('signup');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  const [productName, setProductName] = useState('');
  const [productSku, setProductSku] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [minQuantity, setMinQuantity] = useState('0');

  const [movementProduct, setMovementProduct] = useState('');
  const [movementType, setMovementType] = useState('in');
  const [movementQuantity, setMovementQuantity] = useState('');
  const [movementNotes, setMovementNotes] = useState('');

  const [orderCustomer, setOrderCustomer] = useState('');
  const [orderDescription, setOrderDescription] = useState('');
  const [orderAmount, setOrderAmount] = useState('');
  const [orderStatus, setOrderStatus] = useState('new');
  const [deliveryStatus, setDeliveryStatus] = useState('pending');
  const [orderNotes, setOrderNotes] = useState('');

  const [saleCustomer, setSaleCustomer] = useState('');
  const [saleOrder, setSaleOrder] = useState('');
  const [saleProduct, setSaleProduct] = useState('');
  const [saleQuantity, setSaleQuantity] = useState('1');

  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;

    async function start() {
      const { data, error } = await supabase.auth.getSession();
      if (mounted) {
        if (error) showMessage(error.message, 'error');
        setSession(data?.session || null);
        setChecking(false);
      }
    }

    start();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (mounted) setSession(newSession);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user) {
      setupOrganization();
    } else {
      setOrganization(null);
      setCustomers([]);
      setOrders([]);
      setSales([]);
      setProducts([]);
      setMovements([]);
      setPlans([]);
      setSubscription(null);
      setPayments([]);
      setPlatformAdmin(false);
    }
  }, [session]);

  function showMessage(text, type = 'success') {
    setMessage(text);
    setMessageType(type);
  }

  async function setupOrganization() {
    setLoading(true);
    setMessage('');

    try {
      const user = session.user;

      const { data: existing, error: searchError } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('owner_id', user.id)
        .limit(1)
        .maybeSingle();

      if (searchError) throw searchError;

      let org = existing;

      if (!org) {
        const { data: membership, error: memberError } = await supabase
          .from('organization_members')
          .select('organization_id')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();

        if (memberError) throw memberError;

        if (membership?.organization_id) {
          const { data: sharedOrg, error: orgError } = await supabase
            .from('organizations')
            .select('id, name')
            .eq('id', membership.organization_id)
            .single();

          if (orgError) throw orgError;
          org = sharedOrg;
        }
      }

      if (!org) {
        const { data: created, error: createError } = await supabase
          .from('organizations')
          .insert({
            name: user.user_metadata?.full_name || 'تجارتي',
            owner_id: user.id,
          })
          .select('id, name')
          .single();

        if (createError) throw createError;
        org = created;
      }

      setOrganization(org);
      await loadAll(org.id);
    } catch (error) {
      showMessage('تعذر تجهيز المؤسسة: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function loadAll(orgId = organization?.id) {
    if (!orgId) return;

    const results = await Promise.all([
      supabase.from('customers').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      supabase.from('orders').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      supabase.from('sales').select('*').eq('organization_id', orgId).order('sold_at', { ascending: false }),
      supabase.from('products').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      supabase.from('stock_movements').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
    ]);

    const labels = ['العملاء', 'الطلبات', 'المبيعات', 'المنتجات', 'حركات المخزون'];

    for (let i = 0; i < results.length; i++) {
      if (results[i].error) {
        throw new Error(`تعذر تحميل ${labels[i]}: ${results[i].error.message}`);
      }
    }

    setCustomers(results[0].data || []);
    setOrders(results[1].data || []);
    setSales(results[2].data || []);
    setProducts(results[3].data || []);
    setMovements(results[4].data || []);

    // التحقق من صلاحية مدير المنصة
    const { data: adminResult, error: adminError } =
      await supabase.rpc('is_platform_admin');

    if (adminError) throw adminError;

    const isAdmin = Boolean(adminResult);
    setPlatformAdmin(isAdmin);

    // تحميل الباقات
    const { data: plansData, error: plansError } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('monthly_price', { ascending: true });

    if (plansError) throw plansError;
    setPlans(plansData || []);

    // تحميل اشتراك المؤسسة
    const { data: subData, error: subError } = await supabase
      .from('organization_subscriptions')
      .select('*, plan:subscription_plans(name, monthly_price)')
      .eq('organization_id', orgId)
      .maybeSingle();

    if (subError) throw subError;
    setSubscription(subData || null);

    // مدير المنصة يرى كل الطلبات، وباقي المستخدمين يرون طلبات مؤسستهم فقط
    let paymentQuery = supabase
      .from('subscription_payments')
      .select('*, plan:subscription_plans(name, monthly_price)')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      paymentQuery = paymentQuery.eq('organization_id', orgId);
    }

    const { data: paymentData, error: paymentError } = await paymentQuery;

    if (paymentError) throw paymentError;
    setPayments(paymentData || []);
  }

  async function refresh() {
    try {
      await loadAll();
      showMessage('تم تحديث البيانات.');
    } catch (error) {
      showMessage(error.message, 'error');
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        });

        if (error) throw error;

        showMessage(
          data.session
            ? 'تم إنشاء الحساب بنجاح.'
            : 'تم إنشاء الحساب. افتح بريدك لتأكيد الحساب ثم سجّل الدخول.'
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
      }
    } catch (error) {
      showMessage(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function addCustomer(e) {
    e.preventDefault();
    if (!organization) return;

    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase.from('customers').insert({
        organization_id: organization.id,
        full_name: customerName.trim(),
        phone: customerPhone.trim() || null,
        email: customerEmail.trim() || null,
        notes: customerNotes.trim() || null,
        created_by: session.user.id,
      });

      if (error) throw error;

      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setCustomerNotes('');
      await loadAll();
      showMessage('تمت إضافة العميل بنجاح.');
    } catch (error) {
      showMessage('تعذر إضافة العميل: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function addProduct(e) {
    e.preventDefault();
    if (!organization) return;

    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase.from('products').insert({
        organization_id: organization.id,
        name: productName.trim(),
        sku: productSku.trim() || null,
        category: productCategory.trim() || null,
        purchase_price: Number(purchasePrice || 0),
        selling_price: Number(sellingPrice || 0),
        min_quantity: Number(minQuantity || 0),
        quantity: 0,
        created_by: session.user.id,
      });

      if (error) throw error;

      setProductName('');
      setProductSku('');
      setProductCategory('');
      setPurchasePrice('');
      setSellingPrice('');
      setMinQuantity('0');
      await loadAll();
      showMessage('تمت إضافة المنتج. رصيده الابتدائي صفر، سجّل إدخال المخزون.');
    } catch (error) {
      showMessage('تعذر إضافة المنتج: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function addMovement(e) {
    e.preventDefault();
    if (!organization || !movementProduct) return;

    const qty = Number(movementQuantity);

    if (!Number.isFinite(qty) || qty < 0 || (movementType !== 'adjustment' && qty <= 0)) {
      showMessage('أدخل كمية صحيحة.', 'error');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase.from('stock_movements').insert({
        organization_id: organization.id,
        product_id: movementProduct,
        movement_type: movementType,
        quantity: qty,
        notes: movementNotes.trim() || null,
        created_by: session.user.id,
      });

      if (error) throw error;

      setMovementQuantity('');
      setMovementNotes('');
      await loadAll();
      showMessage('تم تسجيل حركة المخزون وتحديث الرصيد.');
    } catch (error) {
      showMessage('تعذر تسجيل الحركة: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function addOrder(e) {
    e.preventDefault();

    if (!organization || !orderCustomer) {
      showMessage('اختر العميل أولاً.', 'error');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase.from('orders').insert({
        organization_id: organization.id,
        customer_id: orderCustomer,
        order_number: `TF-${Date.now()}`,
        description: orderDescription.trim() || null,
        total_amount: Number(orderAmount || 0),
        status: orderStatus,
        delivery_status: deliveryStatus,
        notes: orderNotes.trim() || null,
        created_by: session.user.id,
      });

      if (error) throw error;

      setOrderCustomer('');
      setOrderDescription('');
      setOrderAmount('');
      setOrderStatus('new');
      setDeliveryStatus('pending');
      setOrderNotes('');
      await loadAll();
      showMessage('تم إنشاء الطلب بنجاح.');
    } catch (error) {
      showMessage('تعذر إنشاء الطلب: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function updateOrder(orderId, field, value) {
    setLoading(true);

    try {
      const { error } = await supabase
        .from('orders')
        .update({ [field]: value })
        .eq('id', orderId)
        .eq('organization_id', organization.id);

      if (error) throw error;

      await loadAll();
      showMessage('تم تحديث الطلب.');
    } catch (error) {
      showMessage('تعذر تحديث الطلب: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function addSale(e) {
    e.preventDefault();

    if (!organization || !saleCustomer || !saleProduct) {
      showMessage('اختر العميل والمنتج لإتمام البيع.', 'error');
      return;
    }

    const qty = Number(saleQuantity);

    if (!Number.isFinite(qty) || qty <= 0) {
      showMessage('أدخل كمية صحيحة أكبر من صفر.', 'error');
      return;
    }

    const product = products.find((p) => p.id === saleProduct);

    if (!product) {
      showMessage('المنتج غير موجود.', 'error');
      return;
    }

    if (Number(product.quantity) < qty) {
      showMessage(`المخزون المتوفر ${money(product.quantity)} فقط.`, 'error');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const selectedOrder = saleOrder
        ? orders.find((o) => o.id === saleOrder && o.customer_id === saleCustomer)
        : null;

      if (saleOrder && !selectedOrder) {
        throw new Error('الطلب المحدد لا يتبع العميل المختار.');
      }

      const { error } = await supabase.from('sales').insert({
        organization_id: organization.id,
        customer_id: saleCustomer,
        order_id: selectedOrder?.id || null,
        product_id: product.id,
        quantity: qty,
        amount: 0,
        cost: 0,
        created_by: session.user.id,
      });

      if (error) throw error;

      setSaleCustomer('');
      setSaleOrder('');
      setSaleProduct('');
      setSaleQuantity('1');
      await loadAll();
      showMessage('تم البيع بنجاح، وحُسب الربح وخُصم المخزون تلقائياً.');
    } catch (error) {
      showMessage('تعذر تسجيل البيع: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // إرسال طلب اشتراك مدفوع
  async function submitSubscriptionPayment(e) {
    e.preventDefault();

    const plan = plans.find((p) => p.id === selectedPlan);

    if (!plan || Number(plan.monthly_price) <= 0) {
      showMessage('اختر باقة مدفوعة صحيحة.', 'error');
      return;
    }

    const pending = payments.some((p) => p.status === 'pending');

    if (pending) {
      showMessage('لديك طلب دفع قيد المراجعة بالفعل.', 'error');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('subscription_payments')
        .insert({
          organization_id: organization.id,
          plan_id: plan.id,
          amount: Number(plan.monthly_price),
          payment_method: paymentMethod,
          transaction_reference: paymentReference.trim() || null,
          notes: paymentNotes.trim() || null,
          status: 'pending',
          created_by: session.user.id,
        });

      if (error) throw error;

      setPaymentReference('');
      setPaymentNotes('');
      await loadAll();
      showMessage('تم إرسال طلب الاشتراك بنجاح. انتظر مراجعة الإدارة.');
    } catch (error) {
      showMessage('تعذر إرسال الطلب: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // اعتماد أو رفض طلب دفع من مدير المنصة
  async function reviewPayment(paymentId, approve) {
    const action = approve ? 'اعتماد' : 'رفض';

    if (!window.confirm(`هل أنت متأكد من ${action} طلب الدفع؟`)) return;

    setLoading(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc(
        'review_subscription_payment',
        {
          p_payment_id: paymentId,
          p_approve: approve,
          p_notes: null,
        }
      );

      if (error) throw error;
      if (!data?.success) throw new Error(data?.message || 'تعذرت مراجعة الطلب');

      await loadAll();
      showMessage(data.message || 'تمت مراجعة طلب الدفع.');
    } catch (error) {
      showMessage('تعذرت مراجعة الطلب: ' + error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  const totalSales = useMemo(
    () => sales.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [sales]
  );

  const totalProfit = useMemo(
    () => sales.reduce((sum, item) => sum + Number(item.profit || 0), 0),
    [sales]
  );

  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + Number(p.quantity || 0) * Number(p.purchase_price || 0), 0),
    [products]
  );

  const lowStock = products.filter(
    (p) => Number(p.quantity) <= Number(p.min_quantity)
  );

  const filteredCustomers = customers.filter((c) =>
    `${c.full_name} ${c.phone || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredProducts = products.filter((p) =>
    `${p.name} ${p.sku || ''} ${p.category || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const productById = (id) => products.find((p) => p.id === id);
  const customerById = (id) => customers.find((c) => c.id === id);

  const currentPlan = subscription?.plan;
  const remainingDays = daysLeft(subscription?.ends_at);
  const currentSubscriptionStatus =
    subscription?.status === 'trial' && remainingDays === 0
      ? 'expired'
      : subscription?.status;

  const menu = [
    { name: 'الرئيسية', icon: '⌂' },
    { name: 'العملاء', icon: '♙' },
    { name: 'الطلبات', icon: '▤' },
    { name: 'المبيعات', icon: 'د.ع' },
    { name: 'المنتجات', icon: '▣' },
    { name: 'المخزون', icon: '▥' },
    { name: 'التقارير', icon: '▧' },
    { name: 'فريق العمل', icon: '♙' },
    { name: 'الاشتراكات', icon: '◇' },
    ...(platformAdmin ? [{ name: 'إدارة الاشتراكات', icon: '★' }] : []),
    { name: 'الإعدادات', icon: '⚙' },
  ];

  if (checking) {
    return <div style={styles.loading}><h2>TRADE FLOW</h2>جاري التحميل...</div>;
  }

  if (!session) {
    return (
      <div style={styles.authPage}>
        <form style={styles.authCard} onSubmit={handleAuth}>
          <h1 style={styles.logo}>TRADE FLOW</h1>
          <p style={styles.muted}>إدارة تجارتك بذكاء</p>
          <h2>{mode === 'signup' ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}</h2>

          {mode === 'signup' && (
            <input style={styles.input} placeholder="الاسم الكامل" value={name}
              onChange={(e) => setName(e.target.value)} required />
          )}

          <input style={styles.input} type="email" placeholder="البريد الإلكتروني"
            value={email} onChange={(e) => setEmail(e.target.value)} required />

          <input style={styles.input} type="password" placeholder="كلمة المرور"
            value={password} onChange={(e) => setPassword(e.target.value)}
            minLength={6} required />

          <button style={styles.mainButton} disabled={loading}>
            {loading ? 'يرجى الانتظار...' : mode === 'signup' ? 'إنشاء الحساب' : 'تسجيل الدخول'}
          </button>

          <button type="button" style={styles.switchButton}
            onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMessage(''); }}>
            {mode === 'signup' ? 'لدي حساب بالفعل' : 'إنشاء حساب جديد'}
          </button>

          {message && <p style={messageType === 'error' ? styles.error : styles.message}>{message}</p>}
        </form>
      </div>
    );
  }

  if (loading && !organization) {
    return <div style={styles.loading}><h2>TRADE FLOW</h2>جاري تجهيز حسابك...</div>;
  }

  if (!organization) {
    return (
      <div style={styles.loading}>
        <h2>TRADE FLOW</h2>
        <p>{message || 'جاري تجهيز المؤسسة...'}</p>
        <button style={styles.mainButton} onClick={setupOrganization}>إعادة المحاولة</button>
      </div>
    );
  }

  return (
    <div style={styles.app} dir="rtl">
      <header style={styles.header}>
        <div>
          <h2 style={styles.logo}>TRADE FLOW</h2>
          <small style={styles.muted}>منصة إدارة التجارة</small>
        </div>
        <div style={styles.headerActions}>
          <button style={styles.refreshButton} onClick={refresh}>تحديث ↻</button>
          <button style={styles.logout} onClick={logout}>خروج</button>
        </div>
      </header>

      <div style={styles.layout}>
        <aside style={styles.sidebar}>
          <p style={styles.muted}>القائمة الرئيسية</p>

          {menu.map((item) => (
            <button key={item.name} onClick={() => { setPage(item.name); setMessage(''); }}
              style={{
                ...styles.menuButton,
                background: page === item.name ? '#214638' : 'transparent',
                color: page === item.name ? '#42D6A0' : '#d1ddd7',
              }}>
              <span>{item.icon}</span> {item.name}
            </button>
          ))}

          <div style={styles.orgBox}>
            <small style={styles.muted}>مؤسستك</small>
            <strong>{organization.name}</strong>
            {subscription && (
              <small style={styles.goodText}>
                {currentPlan?.name || 'الباقة'} — {statusName(currentSubscriptionStatus)}
              </small>
            )}
          </div>
        </aside>

        <main style={styles.content}>
          <div style={styles.pageHeading}>
            <div>
              <h1>{page}</h1>
              <p style={styles.muted}>أهلاً بك في لوحة إدارة {organization.name}</p>
            </div>
          </div>

          {message && (
            <div style={messageType === 'error' ? styles.errorBox : styles.messageBox}>
              {message}
            </div>
          )}

          {page === 'الرئيسية' && (
            <>
              <div style={styles.stats}>
                <Stat title="العملاء" value={customers.length} />
                <Stat title="الطلبات" value={orders.length} />
                <Stat title="إجمالي المبيعات" value={`${money(totalSales)} د.ع`} />
                <Stat title="صافي الأرباح" value={`${money(totalProfit)} د.ع`} />
                <Stat title="المنتجات" value={products.length} />
                <Stat title="قيمة المخزون" value={`${money(inventoryValue)} د.ع`} />
              </div>

              <section style={styles.panel}>
                <h3>اشتراك مؤسستك</h3>
                {subscription ? (
                  <>
                    <div style={styles.listRow}>
                      <strong>{currentPlan?.name || 'الباقة الحالية'}</strong>
                      <span style={styles.goodText}>{statusName(currentSubscriptionStatus)}</span>
                    </div>
                    <p style={styles.muted}>تاريخ البداية: {dateText(subscription.starts_at)}</p>
                    <p style={styles.muted}>تاريخ الانتهاء: {dateText(subscription.ends_at)}</p>
                    <p style={styles.goodText}>
                      {remainingDays === null ? 'لا يوجد تاريخ انتهاء' : `المتبقي: ${remainingDays} يوم`}
                    </p>
                  </>
                ) : (
                  <p style={styles.warningText}>لم يتم العثور على اشتراك لهذه المؤسسة.</p>
                )}
                <button style={styles.secondaryButton} onClick={() => setPage('الاشتراكات')}>
                  عرض الباقات وإدارة الاشتراك
                </button>
              </section>

              <section style={styles.panel}>
                <h3>مرحباً بك في TRADE FLOW</h3>
                <p style={styles.muted}>تابع تجارتك وعملاءك ومبيعاتك ومخزونك من مكان واحد.</p>
                <div style={styles.quickActions}>
                  <button style={styles.mainButton} onClick={() => setPage('العملاء')}>إضافة عميل</button>
                  <button style={styles.secondaryButton} onClick={() => setPage('المنتجات')}>إضافة منتج</button>
                  <button style={styles.secondaryButton} onClick={() => setPage('المبيعات')}>تسجيل بيع</button>
                </div>
              </section>

              <section style={styles.panel}>
                <h3>تنبيهات المخزون</h3>
                {lowStock.length === 0
                  ? <p style={styles.muted}>لا توجد منتجات منخفضة المخزون.</p>
                  : lowStock.map((p) => (
                    <div key={p.id} style={styles.listRow}>
                      <strong>{p.name}</strong>
                      <span style={styles.warningText}>المتوفر: {money(p.quantity)} — الحد: {money(p.min_quantity)}</span>
                    </div>
                  ))}
              </section>

              <section style={styles.panel}>
                <h3>آخر المبيعات</h3>
                {sales.slice(0, 5).length === 0
                  ? <p style={styles.muted}>لا توجد مبيعات حتى الآن.</p>
                  : sales.slice(0, 5).map((s) => (
                    <div key={s.id} style={styles.listRow}>
                      <span>{productById(s.product_id)?.name || 'بيع سابق'}</span>
                      <strong>{money(s.amount)} د.ع</strong>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'العملاء' && (
            <>
              <section style={styles.panel}>
                <h3>إضافة عميل جديد</h3>
                <form onSubmit={addCustomer}>
                  <input style={styles.input} placeholder="اسم العميل" value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)} required />
                  <input style={styles.input} placeholder="رقم الهاتف" value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)} />
                  <input style={styles.input} type="email" placeholder="البريد الإلكتروني (اختياري)"
                    value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
                  <textarea style={styles.input} placeholder="ملاحظات" value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)} />
                  <button style={styles.mainButton} disabled={loading}>{loading ? 'جاري الحفظ...' : 'حفظ العميل'}</button>
                </form>
              </section>

              <section style={styles.panel}>
                <h3>قائمة العملاء ({customers.length})</h3>
                <input style={styles.input} placeholder="ابحث عن عميل..." value={search}
                  onChange={(e) => setSearch(e.target.value)} />
                {filteredCustomers.length === 0
                  ? <p style={styles.muted}>لا يوجد عملاء مطابقون.</p>
                  : filteredCustomers.map((c) => (
                    <div key={c.id} style={styles.listRow}>
                      <div><strong>{c.full_name}</strong><p style={styles.muted}>{c.phone || 'لا يوجد رقم هاتف'}</p></div>
                      <small>{dateText(c.created_at)}</small>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'المنتجات' && (
            <>
              <section style={styles.panel}>
                <h3>إضافة منتج جديد</h3>
                <form onSubmit={addProduct}>
                  <input style={styles.input} placeholder="اسم المنتج" value={productName}
                    onChange={(e) => setProductName(e.target.value)} required />
                  <input style={styles.input} placeholder="رمز المنتج SKU (اختياري)" value={productSku}
                    onChange={(e) => setProductSku(e.target.value)} />
                  <input style={styles.input} placeholder="التصنيف" value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)} />
                  <input style={styles.input} type="number" min="0" step="0.01"
                    placeholder="سعر الشراء" value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)} required />
                  <input style={styles.input} type="number" min="0" step="0.01"
                    placeholder="سعر البيع" value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)} required />
                  <input style={styles.input} type="number" min="0" step="0.01"
                    placeholder="حد التنبيه للمخزون" value={minQuantity}
                    onChange={(e) => setMinQuantity(e.target.value)} />
                  <p style={styles.muted}>يبدأ رصيد المنتج بصفر. أضف الكمية من صفحة المخزون.</p>
                  <button style={styles.mainButton} disabled={loading}>حفظ المنتج</button>
                </form>
              </section>

              <section style={styles.panel}>
                <h3>قائمة المنتجات ({products.length})</h3>
                <input style={styles.input} placeholder="ابحث عن منتج..." value={search}
                  onChange={(e) => setSearch(e.target.value)} />
                {filteredProducts.length === 0
                  ? <p style={styles.muted}>لا توجد منتجات.</p>
                  : filteredProducts.map((p) => (
                    <div key={p.id} style={styles.productCard}>
                      <div style={styles.listRow}>
                        <strong>{p.name}</strong>
                        <span style={Number(p.quantity) <= Number(p.min_quantity) ? styles.warningText : styles.goodText}>
                          {money(p.quantity)} قطعة
                        </span>
                      </div>
                      <p style={styles.muted}>رمز: {p.sku || '—'} | التصنيف: {p.category || '—'}</p>
                      <p style={styles.muted}>شراء: {money(p.purchase_price)} د.ع | بيع: {money(p.selling_price)} د.ع</p>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'المخزون' && (
            <>
              <section style={styles.panel}>
                <h3>تسجيل حركة مخزون</h3>
                <form onSubmit={addMovement}>
                  <label style={styles.label}>المنتج</label>
                  <select style={styles.input} value={movementProduct}
                    onChange={(e) => setMovementProduct(e.target.value)} required>
                    <option value="">اختر المنتج</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} — المتوفر {money(p.quantity)}</option>)}
                  </select>

                  <label style={styles.label}>نوع الحركة</label>
                  <select style={styles.input} value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}>
                    <option value="in">إدخال كمية</option>
                    <option value="out">إخراج كمية</option>
                    <option value="adjustment">تسوية الجرد (الرصيد الفعلي)</option>
                  </select>

                  <input style={styles.input} type="number"
                    min={movementType === 'adjustment' ? '0' : '0.01'} step="0.01"
                    placeholder={movementType === 'adjustment' ? 'الرصيد الفعلي بعد الجرد' : 'الكمية'}
                    value={movementQuantity} onChange={(e) => setMovementQuantity(e.target.value)} required />

                  <input style={styles.input} placeholder="ملاحظات الحركة (اختياري)"
                    value={movementNotes} onChange={(e) => setMovementNotes(e.target.value)} />
                  <button style={styles.mainButton} disabled={loading || !products.length}>تأكيد حركة المخزون</button>
                </form>
              </section>

              <section style={styles.panel}>
                <h3>أرصدة المخزون</h3>
                {products.map((p) => (
                  <div key={p.id} style={styles.listRow}>
                    <div><strong>{p.name}</strong><p style={styles.muted}>الحد الأدنى: {money(p.min_quantity)}</p></div>
                    <strong style={Number(p.quantity) <= Number(p.min_quantity) ? styles.warningText : styles.goodText}>
                      {money(p.quantity)}
                    </strong>
                  </div>
                ))}
              </section>

              <section style={styles.panel}>
                <h3>سجل حركات المخزون</h3>
                {movements.length === 0
                  ? <p style={styles.muted}>لا توجد حركات مسجلة.</p>
                  : movements.map((m) => (
                    <div key={m.id} style={styles.listRow}>
                      <div>
                        <strong>{productById(m.product_id)?.name || 'منتج'}</strong>
                        <p style={styles.muted}>{m.notes || 'بدون ملاحظات'} — {dateText(m.created_at)}</p>
                      </div>
                      <strong style={m.movement_type === 'in' ? styles.goodText : styles.warningText}>
                        {m.movement_type === 'in' ? '+' : m.movement_type === 'out' ? '-' : 'تسوية '}
                        {money(m.quantity)}
                      </strong>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'الطلبات' && (
            <>
              <section style={styles.panel}>
                <h3>إنشاء طلب جديد</h3>
                <form onSubmit={addOrder}>
                  <label style={styles.label}>العميل</label>
                  <select style={styles.input} value={orderCustomer}
                    onChange={(e) => setOrderCustomer(e.target.value)} required>
                    <option value="">اختر العميل</option>
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                  </select>
                  <input style={styles.input} placeholder="وصف الطلب" value={orderDescription}
                    onChange={(e) => setOrderDescription(e.target.value)} />
                  <input style={styles.input} type="number" min="0" step="0.01"
                    placeholder="قيمة الطلب" value={orderAmount}
                    onChange={(e) => setOrderAmount(e.target.value)} required />
                  <label style={styles.label}>حالة الطلب</label>
                  <select style={styles.input} value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value)}>
                    <option value="new">جديد</option>
                    <option value="processing">قيد التنفيذ</option>
                    <option value="completed">مكتمل</option>
                    <option value="cancelled">ملغي</option>
                  </select>
                  <label style={styles.label}>حالة التوصيل</label>
                  <select style={styles.input} value={deliveryStatus}
                    onChange={(e) => setDeliveryStatus(e.target.value)}>
                    <option value="pending">معلق</option>
                    <option value="preparing">قيد التجهيز</option>
                    <option value="shipped">تم الشحن</option>
                    <option value="delivered">تم التسليم</option>
                    <option value="cancelled">ملغي</option>
                  </select>
                  <textarea style={styles.input} placeholder="ملاحظات" value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)} />
                  <button style={styles.mainButton} disabled={loading || !customers.length}>حفظ الطلب</button>
                </form>
              </section>

              <section style={styles.panel}>
                <h3>قائمة الطلبات ({orders.length})</h3>
                {orders.length === 0
                  ? <p style={styles.muted}>لا توجد طلبات حتى الآن.</p>
                  : orders.map((o) => (
                    <div key={o.id} style={styles.productCard}>
                      <div style={styles.listRow}>
                        <strong>{o.order_number || 'طلب'}</strong>
                        <strong>{money(o.total_amount)} د.ع</strong>
                      </div>
                      <p style={styles.muted}>العميل: {customerById(o.customer_id)?.full_name || '—'}</p>
                      <p>{o.description || 'بدون وصف'}</p>
                      <label style={styles.label}>حالة الطلب</label>
                      <select style={styles.input} value={o.status}
                        onChange={(e) => updateOrder(o.id, 'status', e.target.value)}>
                        <option value="new">جديد</option>
                        <option value="processing">قيد التنفيذ</option>
                        <option value="completed">مكتمل</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                      <label style={styles.label}>حالة التوصيل</label>
                      <select style={styles.input} value={o.delivery_status}
                        onChange={(e) => updateOrder(o.id, 'delivery_status', e.target.value)}>
                        <option value="pending">معلق</option>
                        <option value="preparing">قيد التجهيز</option>
                        <option value="shipped">تم الشحن</option>
                        <option value="delivered">تم التسليم</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'المبيعات' && (
            <>
              <div style={styles.stats}>
                <Stat title="إجمالي المبيعات" value={`${money(totalSales)} د.ع`} />
                <Stat title="إجمالي الأرباح" value={`${money(totalProfit)} د.ع`} />
              </div>

              <section style={styles.panel}>
                <h3>تسجيل بيع منتج</h3>
                <p style={styles.muted}>
                  يحدد النظام سعر البيع والتكلفة والربح تلقائياً، ويخصم الكمية من المخزون عند نجاح البيع.
                </p>
                <form onSubmit={addSale}>
                  <label style={styles.label}>العميل</label>
                  <select style={styles.input} value={saleCustomer}
                    onChange={(e) => { setSaleCustomer(e.target.value); setSaleOrder(''); }} required>
                    <option value="">اختر العميل</option>
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                  </select>

                  <label style={styles.label}>ربط بطلب (اختياري)</label>
                  <select style={styles.input} value={saleOrder}
                    onChange={(e) => setSaleOrder(e.target.value)}>
                    <option value="">بدون طلب</option>
                    {orders.filter((o) => o.customer_id === saleCustomer).map((o) => (
                      <option key={o.id} value={o.id}>{o.order_number || o.id} — {money(o.total_amount)} د.ع</option>
                    ))}
                  </select>

                  <label style={styles.label}>المنتج</label>
                  <select style={styles.input} value={saleProduct}
                    onChange={(e) => setSaleProduct(e.target.value)} required>
                    <option value="">اختر المنتج</option>
                    {products.filter((p) => p.is_active && Number(p.quantity) > 0).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — السعر {money(p.selling_price)} — المتوفر {money(p.quantity)}
                      </option>
                    ))}
                  </select>

                  <input style={styles.input} type="number" min="0.01" step="0.01"
                    placeholder="الكمية" value={saleQuantity}
                    onChange={(e) => setSaleQuantity(e.target.value)} required />

                  {saleProduct && (() => {
                    const p = products.find((x) => x.id === saleProduct);
                    const q = Number(saleQuantity || 0);

                    return p ? (
                      <div style={styles.preview}>
                        <p>سعر الوحدة: <strong>{money(p.selling_price)} د.ع</strong></p>
                        <p>إجمالي البيع المتوقع: <strong>{money(p.selling_price * q)} د.ع</strong></p>
                        <p>الربح المتوقع: <strong style={styles.goodText}>{money((p.selling_price - p.purchase_price) * q)} د.ع</strong></p>
                        <p>المخزون بعد البيع: <strong>{money(Number(p.quantity) - q)}</strong></p>
                      </div>
                    ) : null;
                  })()}

                  <button style={styles.mainButton}
                    disabled={loading || !customers.length || !products.some((p) => p.is_active && Number(p.quantity) > 0)}>
                    {loading ? 'جاري تسجيل البيع...' : 'تأكيد البيع وخصم المخزون'}
                  </button>
                </form>
              </section>

              <section style={styles.panel}>
                <h3>سجل المبيعات ({sales.length})</h3>
                {sales.length === 0
                  ? <p style={styles.muted}>لا توجد مبيعات حتى الآن.</p>
                  : sales.map((s) => (
                    <div key={s.id} style={styles.productCard}>
                      <div style={styles.listRow}>
                        <strong>{productById(s.product_id)?.name || 'بيع سابق'}</strong>
                        <strong>{money(s.amount)} د.ع</strong>
                      </div>
                      <p style={styles.muted}>العميل: {customerById(s.customer_id)?.full_name || '—'}</p>
                      <p style={styles.muted}>الكمية: {money(s.quantity)} | التكلفة: {money(s.cost)} د.ع</p>
                      <p style={styles.goodText}>الربح: {money(s.profit)} د.ع</p>
                      <small style={styles.muted}>{dateText(s.sold_at || s.created_at)}</small>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'التقارير' && (
            <>
              <div style={styles.stats}>
                <Stat title="عدد العملاء" value={customers.length} />
                <Stat title="عدد الطلبات" value={orders.length} />
                <Stat title="عدد المبيعات" value={sales.length} />
                <Stat title="إجمالي المبيعات" value={`${money(totalSales)} د.ع`} />
                <Stat title="إجمالي الأرباح" value={`${money(totalProfit)} د.ع`} />
                <Stat title="قيمة المخزون بالتكلفة" value={`${money(inventoryValue)} د.ع`} />
              </div>
              <section style={styles.panel}>
                <h3>ملخص المنتجات</h3>
                <p style={styles.muted}>عدد المنتجات: {products.length}</p>
                <p style={styles.muted}>منتجات منخفضة المخزون: {lowStock.length}</p>
                <p style={styles.muted}>إجمالي وحدات المخزون: {money(products.reduce((sum, p) => sum + Number(p.quantity || 0), 0))}</p>
              </section>
            </>
          )}

          {page === 'فريق العمل' && (
            <Staff organization={organization} session={session} />
          )}

          {page === 'الاشتراكات' && (
            <>
              <section style={styles.panel}>
                <h3>اشتراك مؤسستك الحالي</h3>
                {subscription ? (
                  <>
                    <div style={styles.listRow}>
                      <strong>{currentPlan?.name || 'الباقة الحالية'}</strong>
                      <strong style={styles.goodText}>{statusName(currentSubscriptionStatus)}</strong>
                    </div>
                    <p style={styles.muted}>السعر الشهري: {money(currentPlan?.monthly_price)} د.ع</p>
                    <p style={styles.muted}>تاريخ البداية: {dateText(subscription.starts_at)}</p>
                    <p style={styles.muted}>تاريخ الانتهاء: {dateText(subscription.ends_at)}</p>
                    <h2 style={styles.statValue}>
                      {remainingDays === null ? '—' : `${remainingDays} يوم متبقي`}
                    </h2>
                  </>
                ) : (
                  <p style={styles.warningText}>لا يوجد اشتراك مسجل حالياً. يرجى تحديث الصفحة أو التواصل مع الإدارة.</p>
                )}
              </section>

              <section style={styles.panel}>
                <h3>باقات TRADE FLOW</h3>
                <p style={styles.muted}>اختر الباقة المناسبة لنشاطك التجاري. يتم تفعيل الاشتراك بعد مراجعة الدفع من الإدارة.</p>
                <div style={styles.planGrid}>
                  {plans.filter((p) => Number(p.monthly_price) > 0).map((plan) => (
                    <div key={plan.id} style={{
                      ...styles.planCard,
                      border: selectedPlan === plan.id ? '2px solid #42D6A0' : '1px solid #315444',
                    }}>
                      <h2 style={styles.logo}>{plan.name}</h2>
                      <h2 style={styles.price}>{money(plan.monthly_price)} <small>د.ع / شهرياً</small></h2>
                      <p style={styles.muted}>{plan.description || 'إدارة تجارتك من مكان واحد.'}</p>
                      <button
                        type="button"
                        style={selectedPlan === plan.id ? styles.mainButton : styles.secondaryButton}
                        onClick={() => setSelectedPlan(plan.id)}
                      >
                        {selectedPlan === plan.id ? 'تم اختيار هذه الباقة' : 'اختيار الباقة'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section style={styles.panel}>
                <h3>إرسال طلب اشتراك</h3>
                {payments.some((p) => p.status === 'pending') ? (
                  <p style={styles.warningText}>لديك طلب دفع قيد المراجعة. انتظر قرار الإدارة قبل إرسال طلب جديد.</p>
                ) : (
                  <form onSubmit={submitSubscriptionPayment}>
                    <label style={styles.label}>الباقة المختارة</label>
                    <select style={styles.input} value={selectedPlan}
                      onChange={(e) => setSelectedPlan(e.target.value)} required>
                      <option value="">اختر الباقة</option>
                      {plans.filter((p) => Number(p.monthly_price) > 0).map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {money(p.monthly_price)} د.ع</option>
                      ))}
                    </select>

                    {selectedPlan && (
                      <div style={styles.preview}>
                        المبلغ المطلوب: <strong>{money(plans.find((p) => p.id === selectedPlan)?.monthly_price)} د.ع</strong>
                      </div>
                    )}

                    <label style={styles.label}>طريقة الدفع</label>
                    <select style={styles.input} value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}>
                      <option value="zain_cash">زين كاش</option>
                      <option value="asia_hawala">آسيا حوالة</option>
                      <option value="bank_transfer">تحويل مصرفي</option>
                      <option value="mastercard">ماستركارد</option>
                      <option value="other">طريقة أخرى</option>
                    </select>

                    <input style={styles.input}
                      placeholder="رقم الحوالة أو مرجع الدفع (اختياري)"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)} />

                    <textarea style={styles.input}
                      placeholder="ملاحظات إضافية (اختياري)"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)} />

                    <button style={styles.mainButton} disabled={loading || !selectedPlan}>
                      {loading ? 'جاري إرسال الطلب...' : 'إرسال طلب الاشتراك'}
                    </button>
                  </form>
                )}
                <p style={styles.muted}>هذه النسخة تسجل طلب الدفع للمراجعة اليدوية. لا يوجد ربط تلقائي ببوابة دفع حالياً.</p>
              </section>

              <section style={styles.panel}>
                <h3>سجل طلبات الدفع</h3>
                {payments.length === 0
                  ? <p style={styles.muted}>لا توجد طلبات دفع.</p>
                  : payments.map((p) => (
                    <div key={p.id} style={styles.productCard}>
                      <div style={styles.listRow}>
                        <strong>{p.plan?.name || 'باقة'}</strong>
                        <strong>{money(p.amount)} د.ع</strong>
                      </div>
                      <p style={styles.muted}>طريقة الدفع: {methodName(p.payment_method)}</p>
                      <p style={styles.muted}>رقم العملية: {p.transaction_reference || '—'}</p>
                      <p style={styles.muted}>التاريخ: {dateText(p.created_at)}</p>
                      <strong style={p.status === 'approved' ? styles.goodText : p.status === 'rejected' ? styles.warningText : styles.pendingText}>
                        {statusName(p.status)}
                      </strong>
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'إدارة الاشتراكات' && platformAdmin && (
            <>
              <div style={styles.stats}>
                <Stat title="طلبات الدفع" value={payments.length} />
                <Stat title="طلبات معلقة" value={payments.filter((p) => p.status === 'pending').length} />
                <Stat title="طلبات مقبولة" value={payments.filter((p) => p.status === 'approved').length} />
                <Stat title="طلبات مرفوضة" value={payments.filter((p) => p.status === 'rejected').length} />
              </div>

              <section style={styles.panel}>
                <h3>إدارة طلبات اشتراكات المؤسسات</h3>
                <p style={styles.muted}>راجع بيانات كل طلب، ثم اعتمد الدفع أو ارفضه. عند الاعتماد يتم تفعيل الاشتراك تلقائياً لمدة شهر.</p>
                {payments.length === 0
                  ? <p style={styles.muted}>لا توجد طلبات دفع حتى الآن.</p>
                  : payments.map((p) => (
                    <div key={p.id} style={styles.productCard}>
                      <div style={styles.listRow}>
                        <strong>{p.plan?.name || 'باقة'}</strong>
                        <strong>{money(p.amount)} د.ع</strong>
                      </div>
                      <p style={styles.muted}>معرّف المؤسسة: {p.organization_id}</p>
                      <p style={styles.muted}>طريقة الدفع: {methodName(p.payment_method)}</p>
                      <p style={styles.muted}>مرجع العملية: {p.transaction_reference || 'لم يذكر'}</p>
                      <p style={styles.muted}>ملاحظات: {p.notes || 'لا توجد'}</p>
                      <p style={styles.muted}>تاريخ الطلب: {dateText(p.created_at)}</p>
                      <p style={p.status === 'approved' ? styles.goodText : p.status === 'rejected' ? styles.warningText : styles.pendingText}>
                        الحالة: {statusName(p.status)}
                      </p>
                      {p.status === 'pending' && (
                        <div style={styles.quickActions}>
                          <button style={styles.mainButton} disabled={loading}
                            onClick={() => reviewPayment(p.id, true)}>
                            اعتماد الدفع وتفعيل الاشتراك
                          </button>
                          <button style={styles.rejectButton} disabled={loading}
                            onClick={() => reviewPayment(p.id, false)}>
                            رفض الطلب
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </section>
            </>
          )}

          {page === 'الإعدادات' && (
            <section style={styles.panel}>
              <h3>إعدادات المؤسسة</h3>
              <p style={styles.muted}>اسم المؤسسة: {organization.name}</p>
              <p style={styles.muted}>البريد: {session.user.email}</p>
              <p style={styles.muted}>إدارة البيانات تتم وفق صلاحيات المؤسسة المسجلة في قاعدة البيانات.</p>
              <button style={styles.secondaryButton} onClick={refresh}>تحديث بيانات النظام</button>
              <button style={styles.logout} onClick={logout}>تسجيل الخروج</button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function Stat({ title, value }) {
  return (
    <div style={styles.statCard}>
      <span style={styles.muted}>{title}</span>
      <h2 style={styles.statValue}>{value}</h2>
    </div>
  );
}

const styles = {
  app: {
    minHeight: '100vh',
    background: '#101C19',
    color: '#F2F7F4',
    fontFamily: 'Arial, sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '16px 22px',
    background: '#172722',
    borderBottom: '1px solid #29483C',
    flexWrap: 'wrap',
  },
  headerActions: { display: 'flex', gap: 8 },
  logo: { color: '#42D6A0', margin: '0 0 5px', letterSpacing: 1 },
  muted: { color: '#9EB5AA', lineHeight: 1.7, marginTop: 5 },
  layout: { display: 'flex', flexWrap: 'wrap', minHeight: 'calc(100vh - 75px)' },
  sidebar: {
    width: 210,
    padding: 18,
    background: '#14231E',
    boxSizing: 'border-box',
  },
  menuButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: 13,
    margin: '6px 0',
    border: 0,
    borderRadius: 9,
    textAlign: 'right',
    fontSize: 15,
    cursor: 'pointer',
  },
  orgBox: {
    marginTop: 30,
    padding: 12,
    border: '1px solid #315444',
    borderRadius: 10,
    display: 'grid',
    gap: 8,
    overflowWrap: 'anywhere',
  },
  content: { flex: 1, minWidth: 260, padding: 22, boxSizing: 'border-box' },
  pageHeading: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
    gap: 14,
    margin: '20px 0',
  },
  statCard: {
    background: '#1A3028',
    border: '1px solid #315444',
    borderRadius: 13,
    padding: 18,
    minWidth: 0,
  },
  statValue: { color: '#42D6A0', overflowWrap: 'anywhere' },
  panel: {
    background: '#172722',
    border: '1px solid #29483C',
    borderRadius: 14,
    padding: 20,
    marginTop: 18,
    minWidth: 0,
  },
  input: {
    display: 'block',
    width: '100%',
    padding: 14,
    margin: '12px 0',
    border: '1px solid #426457',
    borderRadius: 9,
    background: '#101C19',
    color: 'white',
    boxSizing: 'border-box',
    fontSize: 15,
  },
  label: { display: 'block', color: '#9EB5AA', marginTop: 12 },
  mainButton: {
    width: '100%',
    padding: 14,
    marginTop: 10,
    border: 0,
    borderRadius: 9,
    background: '#42D6A0',
    color: '#10251D',
    fontWeight: 'bold',
    fontSize: 16,
    cursor: 'pointer',
  },
  secondaryButton: {
    width: '100%',
    padding: 13,
    marginTop: 10,
    border: '1px solid #42D6A0',
    borderRadius: 9,
    background: 'transparent',
    color: '#42D6A0',
    cursor: 'pointer',
  },
  switchButton: {
    width: '100%',
    padding: 13,
    marginTop: 12,
    border: '1px solid #42D6A0',
    borderRadius: 9,
    background: 'transparent',
    color: '#42D6A0',
    cursor: 'pointer',
  },
  logout: {
    padding: '10px 18px',
    border: '1px solid #42D6A0',
    borderRadius: 8,
    background: 'transparent',
    color: '#42D6A0',
    cursor: 'pointer',
  },
  refreshButton: {
    padding: '10px 14px',
    border: '1px solid #426457',
    borderRadius: 8,
    background: 'transparent',
    color: '#d1ddd7',
    cursor: 'pointer',
  },
  authPage: {
    minHeight: '100vh',
    background: '#101C19',
    display: 'grid',
    placeItems: 'center',
    padding: 18,
    boxSizing: 'border-box',
    color: 'white',
    fontFamily: 'Arial, sans-serif',
  },
  authCard: {
    width: '100%',
    maxWidth: 420,
    padding: 25,
    background: '#172722',
    border: '1px solid #315444',
    borderRadius: 18,
    boxSizing: 'border-box',
  },
  message: { color: '#42D6A0', lineHeight: 1.8, overflowWrap: 'anywhere' },
  error: { color: '#FF8C8C', lineHeight: 1.8, overflowWrap: 'anywhere' },
  messageBox: {
    padding: 12,
    borderRadius: 9,
    background: '#173B2D',
    color: '#42D6A0',
    marginTop: 12,
    overflowWrap: 'anywhere',
  },
  errorBox: {
    padding: 12,
    borderRadius: 9,
    background: '#452323',
    color: '#FFB0B0',
    marginTop: 12,
    overflowWrap: 'anywhere',
  },
  listRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '13px 0',
    borderBottom: '1px solid #315444',
    flexWrap: 'wrap',
  },
  productCard: {
    padding: 13,
    borderBottom: '1px solid #315444',
    overflowWrap: 'anywhere',
  },
  goodText: { color: '#42D6A0' },
  warningText: { color: '#F3C46B' },
  pendingText: { color: '#F3C46B' },
  preview: {
    background: '#10251D',
    border: '1px solid #315444',
    borderRadius: 10,
    padding: 14,
    margin: '12px 0',
    lineHeight: 1.8,
  },
  quickActions: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: 10,
  },
  planGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: 14,
    marginTop: 18,
  },
  planCard: {
    background: '#10251D',
    borderRadius: 13,
    padding: 18,
    minWidth: 0,
  },
  price: { color: '#42D6A0', overflowWrap: 'anywhere' },
  rejectButton: {
    width: '100%',
    padding: 14,
    marginTop: 10,
    border: '1px solid #F3C46B',
    borderRadius: 9,
    background: 'transparent',
    color: '#F3C46B',
    fontWeight: 'bold',
    fontSize: 16,
    cursor: 'pointer',
  },
  loading: {
    minHeight: '100vh',
    background: '#101C19',
    color: '#42D6A0',
    display: 'grid',
    placeContent: 'center',
    textAlign: 'center',
    padding: 20,
    fontFamily: 'Arial, sans-serif',
  },
};
