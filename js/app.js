// GAYA — application logic, state and rendering. Ported from the Claude Design source
// (Gaya.dc.html) into a plain state -> render() -> innerHTML loop with delegated events.

function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nl2br(str) { return esc(str).replace(/\n/g, '<br>'); }

// The staff passcode is never in this file: the gate sends what was typed to
// /api/admin-check, and every admin request carries it for the server to
// check again. It is kept in sessionStorage, so it is gone when the tab closes.
const ADMIN_PASS_KEY = 'gaya_admin_pass';
function storedAdminPass() {
  try { return sessionStorage.getItem(ADMIN_PASS_KEY) || ''; } catch (e) { return ''; }
}

// Public VAPID key for Web Push — safe to ship client-side by design (the
// matching private key that actually authorizes sends stays server-only).
const VAPID_PUBLIC_KEY = 'BOfKdSatWguKG5FN2pR5bV-cOpct_QLxwrEzro9oNoW7vo7qw9GaURnOMOLNeck-H-HoB2rzSvMBU0Z6JO7iDkY';

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const base64safe = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64safe);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Home-delivery service area: coastal/central strip from Ashkelon to Netanya,
// including the Ramla/Lod area and the moshavim/kibbutzim of the regional
// councils that fall between the two — nothing south of Ashkelon or north of
// Netanya (e.g. Hof Ashkelon and Emek Hefer settlements are excluded).
const DELIVERY_CITIES = [
  // ערים
  'אשקלון', 'אשדוד', 'יבנה', 'נס ציונה', 'רחובות', 'ראשון לציון', 'חולון', 'בת ים',
  'תל אביב-יפו', 'גבעתיים', 'רמת גן', 'בני ברק', 'פתח תקווה', 'אור יהודה', 'קריית אונו',
  'הרצליה', 'רמת השרון', 'כפר סבא', 'רעננה', 'הוד השרון', 'נתניה', 'רמלה', 'לוד',
  // מועצה אזורית באר טוביה
  'חצור אשדוד', 'אביגדור', 'אורות', 'אמונים', 'באר טוביה', 'ביצרון', 'בית עזרא', 'גבעתי',
  'חצב', 'ינון', 'כפר אחים', 'כפר ורבורג', 'נווה מבטח', 'ניר בנים', 'עזריקם', 'ערוגות',
  'שדה עוזיהו', 'שתולים', 'תימורים', 'תלמי יחיאל', 'אחווה', 'עזר', 'כנות',
  // מועצה אזורית חבל יבנה
  'בית גמליאל', 'בן זכאי', 'בני דרום', 'גבעת ושינגטון', 'קבוצת יבנה', 'כרם ביבנה',
  'ניר גלים', 'צופיה',
  // מועצה אזורית גן רווה
  'אירוס', 'בית חנן', 'בית עובד', 'גאליה', 'גן שורק', 'כפר הנגיד', 'מחנה הילה', 'נטעים',
  'עיינות', 'פלמחים',
  // מועצה אזורית נחל שורק
  'בית חלקיה', 'בני ראם', 'גני טל', 'חפץ חיים', 'יד בנימין', 'יסודות', 'נצר חזני',
  // מועצה אזורית גזר
  'גזר', 'חולדה', 'נען', 'שעלבים', 'נצר סרני', 'בית עוזיאל', 'גני יוחנן', 'יד רמב"ם',
  'יציץ', 'ישרש', 'כפר ביל"ו', 'כפר בן נון', 'כפר שמואל', 'מצליח', 'משמר איילון',
  'סתריה', 'עזריה', 'פדיה', 'פתחיה', 'רמות מאיר', 'בית חשמונאי', 'גני הדר', 'כרמי יוסף',
  'משמר דוד', 'נוף איילון',
  // מועצה אזורית שדות דן (לשעבר עמק לוד)
  'אחיעזר', 'גנות', 'זיתן', 'חמ"ד', 'יגל', 'כפר חב"ד', 'משמר השבעה', 'ניר צבי', 'צפריה',
  // מועצה אזורית דרום השרון
  'אייל', 'גבעת השלושה', 'חורשים', 'נחשונים', 'ניר אליהו', 'עינת', 'רמת הכובש', 'אלישמע',
  'גבעת ח"ן', 'גן חיים', 'גני עם', 'גת רימון', 'חגור', 'ירחיב', 'ירקונה', 'כפר מל"ל',
  'כפר מעש', 'כפר סירקין', 'מגשימים', 'נווה ימין', 'נווה ירק', 'עדנים', 'צופית',
  'צור נתן', 'רמות השבים', 'שדה ורבורג', 'שדי חמד', 'מתן', 'נירית', 'צור יצחק', 'בית ברל',
  // מועצה אזורית לב השרון
  'בני דרור', 'גאולים', 'גנות הדר', 'חרות', 'ינוב', 'יעף', 'כפר הס', 'כפר יעבץ',
  'משמרת', 'נורדיה', 'ניצני עוז', 'עזריאל', 'עין ורד', 'עין שריד', 'פורת', 'צור משה',
  'שער אפרים', 'תנובות',
  // מועצה אזורית חוף השרון, ומועצה מקומית כפר שמריהו
  'גליל ים', 'געש', 'יקום', 'שפיים', 'תל יצחק', 'אודים', 'בית יהושע', 'בני ציון',
  'בצרה', 'כפר נטר', 'רשפון', 'ארסוף', 'חרוצים', 'כפר שמריהו'
];

class App {
  constructor(root) {
    this.root = root;
    let admAuthed = false;
    admAuthed = !!storedAdminPass();
    this.state = {
      screen: 'home', cat: CATS[0].id, catSize: 'all', prod: 'p1', cart: {}, open: false, navOpen: false, method: 'ship', pay: 'card',
      a11y: false, font: 100, contrast: false, links: false, scrolled: false, fading: false,
      admTab: 'products', site: Object.assign({}, SITE, SAVED_DATA.site),
      ordFilter: 'all', ordOpenRef: null, ordActionError: '', pendingOrderRef: null,
      admFilter: 'all', admForm: false, editId: null, edits: SAVED_DATA.edits, removed: SAVED_DATA.removed, stock: Object.assign({}, STOCK, SAVED_DATA.stock), extra: SAVED_DATA.extra,
      nf: this.blankNf(), nfImgStatus: 'idle', nfImgError: '', nfNewId: null, nfStands: [],
      nfImages: [], nfImgSel: 0, nfImgProgress: null,
      prodImg: 0, prodStand: null, prodColor: null,
      potColors: Array.isArray(SAVED_DATA.potColors) ? SAVED_DATA.potColors : POT_COLORS, potImgBusy: {}, potImgError: '',
      admAuthed, admPass: '', admGateError: false, admGateBusy: false, catalogSyncStatus: 'idle', catalogSyncError: '',
      orderSubmitting: false, orderError: '', lastOrderId: '',
      orders: [], ordersStatus: 'idle', ordersError: '',
      pushStatus: 'idle', pushError: '',
      storyImgStatus1: 'idle', storyImgError1: '', storyImgBust1: 0,
      storyImgStatus2: 'idle', storyImgError2: '', storyImgBust2: 0
    };
    this._fadeT = null;
    root.addEventListener('click', (e) => this.handleClick(e));
    root.addEventListener('change', (e) => this.handleChange(e));
    root.addEventListener('pointerdown', (e) => this.handleImgDragStart(e));
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.dataset.admPass) {
        e.preventDefault();
        this.state.admPass = e.target.value;
        this.tryAdminGate();
      }
    });
    window.addEventListener('scroll', () => {
      const past = window.scrollY > 64;
      if (past !== this.state.scrolled) { this.state.scrolled = past; this.render(); }
    }, { passive: true });
    // Pages have real addresses (/care/p2). Links from before that change
    // still say /#/care/p2 — printed tags, old notifications — so a #/ address
    // is read the same way and then swapped for the clean one.
    const onRoute = () => {
      const route = this.parseRoute(this.currentRoutePath());
      if (!route) return;
      Object.assign(this.state, route);
      this.render();
      window.scrollTo(0, 0);
      this.syncUrl(true);
      if (this.state.screen === 'admin' && this.state.admTab === 'orders') this.loadOrders();
    };
    window.addEventListener('popstate', onRoute);
    window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) onRoute(); });
    const initialRoute = this.parseRoute(this.currentRoutePath());
    if (initialRoute) Object.assign(this.state, initialRoute);
    this.syncUrl(true);
    this.render();
    if (this.state.screen === 'admin' && this.state.admTab === 'orders') this.loadOrders();
    // Visitors get the catalog from saved-data.js alone. Only the admin panel
    // asks for what's on main, which can be a deploy ahead of this page.
    this._catalogVersion = SAVED_DATA.version;
    this._catalogLoadPromise = this.state.admAuthed ? this.loadCatalogOverrides() : null;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }

  setState(patch) {
    const p = typeof patch === 'function' ? patch(this.state) : patch;
    Object.assign(this.state, p);
    if (!this._skipRender) this.render();
  }
  async loadCatalogOverrides() {
    try {
      const res = await this.adminFetch('/api/save-catalog', { cache: 'no-store' });
      // If the latest saved data can't be read, remember that so a save
      // can't replace it with this page's possibly older copy.
      this._catalogLoadFailed = !res.ok;
      if (!res.ok) return;
      const data = await res.json();
      if (!data || typeof data !== 'object') { this._catalogLoadFailed = true; return; }
      this._catalogVersion = Number(data.version) || 0;
      if (!this._catalogVersion) return; // nothing saved yet, keep the shipped defaults
      this.setState({
        edits: (data.edits && typeof data.edits === 'object') ? data.edits : {},
        removed: (data.removed && typeof data.removed === 'object') ? data.removed : {},
        stock: Object.assign({}, STOCK, (data.stock && typeof data.stock === 'object') ? data.stock : {}),
        extra: Array.isArray(data.extra) ? data.extra : [],
        site: Object.assign({}, SITE, (data.site && typeof data.site === 'object') ? data.site : {}),
        potColors: Array.isArray(data.potColors) ? data.potColors : POT_COLORS
      });
    } catch (e) {
      this._catalogLoadFailed = true;
    }
  }
  async persistCatalog() {
    // Make sure this session has the latest saved catalog before writing —
    // otherwise an action fired right after page load could send a stale
    // snapshot and silently undo changes saved from another session.
    if (this._catalogLoadPromise) { await this._catalogLoadPromise; this._catalogLoadPromise = null; }
    if (this._catalogLoadFailed) await this.loadCatalogOverrides();
    if (this._catalogLoadFailed) {
      this.setState({ catalogSyncStatus: 'error', catalogSyncError: 'לא ניתן לטעון את הנתונים השמורים כרגע, ולכן השמירה נחסמה כדי לא למחוק אותם. נסו שוב מאוחר יותר.' });
      return;
    }
    this.setState({ catalogSyncStatus: 'saving' });
    const payload = { edits: this.state.edits, removed: this.state.removed, stock: this.state.stock, extra: this.state.extra, site: this.state.site, potColors: this.state.potColors };
    try {
      const res = await this.adminFetch('/api/save-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Catalog-Version': String(this._catalogVersion || 0) },
        body: JSON.stringify(payload)
      });
      if (res.status === 409) {
        // Someone else (another tab/device) saved in between — refuse to
        // silently clobber it. Re-sync and let the admin retry deliberately.
        await this.loadCatalogOverrides();
        throw new Error('מישהו אחר שמר שינויים באותו רגע. הנתונים עודכנו לגרסה העדכנית — בדקו ונסו שוב.');
      }
      if (!res.ok) throw new Error('save failed');
      const data = await res.json().catch(() => ({}));
      if (data.version) this._catalogVersion = data.version;
      this.setState({ catalogSyncStatus: 'saved' });
    } catch (e) {
      this.setState({ catalogSyncStatus: 'error', catalogSyncError: (e && e.message) || '' });
    }
  }
  routeFromState(s) {
    switch (s.screen) {
      case 'home': return '/';
      case 'category': return '/category/' + catInfo(s.cat).id + (catInfo(s.cat).id === 'boutique' && sizeInfo(s.catSize) ? '/' + s.catSize : '');
      case 'product': return '/product/' + encodeURIComponent(s.prod);
      case 'checkout': return '/checkout';
      case 'access': return '/access';
      case 'terms': return '/terms';
      case 'care': return '/care';
      case 'careItem': return '/care/' + encodeURIComponent(s.careId);
      case 'shipping': return '/shipping';
      default: return null; // admin screens stay out of the URL
    }
  }
  currentRoutePath() {
    return location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname;
  }
  // Put the canonical address for the current screen in the bar. replace is
  // for corrections (old #/ links, unknown paths); a real move pushes.
  syncUrl(replace) {
    const route = this.routeFromState(this.state);
    if (!route) return;
    if (location.pathname === route && !location.hash) return;
    history[replace ? 'replaceState' : 'pushState'](null, '', route);
  }
  parseRoute(path) {
    const parts = String(path || '').replace(/^#/, '').replace(/^\/+/, '').split('/').filter(Boolean).map((p) => decodeURIComponent(p));
    if (parts.length === 0) return { screen: 'home' };
    if (parts[0] === 'category') { const cat = catInfo(parts[1]).id; return { screen: 'category', cat, catSize: cat === 'boutique' && sizeInfo(parts[2]) ? parts[2] : 'all' }; }
    if (parts[0] === 'product' && parts[1]) return { screen: 'product', prod: parts[1], prodImg: 0, prodStand: null, prodColor: null };
    if (parts[0] === 'checkout') return { screen: 'checkout' };
    if (parts[0] === 'access') return { screen: 'access' };
    if (parts[0] === 'terms') return { screen: 'terms' };
    if (parts[0] === 'care' && parts[1]) return { screen: 'careItem', careId: parts[1], prodImg: 0 };
    if (parts[0] === 'care') return { screen: 'care' };
    if (parts[0] === 'shipping') return { screen: 'shipping' };
    if (parts[0] === 'admin' && parts[1] === 'orders' && parts[2]) {
      // Deep link from a push notification — jump straight past the tab
      // list into that order's detail. If the admin session already lapsed
      // (sessionStorage cleared, fresh PWA launch), stash the ref and pick
      // this back up right after the passcode gate succeeds.
      let admAuthed = false;
      admAuthed = !!storedAdminPass();
      return admAuthed
        ? { screen: 'admin', admTab: 'orders', ordOpenRef: parts[2] }
        : { screen: 'adminGate', admPass: '', admGateError: false, pendingOrderRef: parts[2] };
    }
    return { screen: 'home' };
  }
  nav(patch) {
    this.setState(patch);
    window.scrollTo(0, 0);
    this.syncUrl(false);
  }

  // ── data helpers (ported 1:1) ──────────────────────────────────────────
  catalog() {
    const { edits, removed } = this.state;
    return CATALOG.concat(this.state.extra)
      .filter((p) => !removed[p.id])
      .map((p) => (edits[p.id] ? Object.assign({}, p, edits[p.id]) : p))
      .map((p) => this.withImages(p));
  }
  // A product's photos are an ordered list; the first is the one cards show.
  // Records saved before galleries existed carry a single img/imgV/imgPos/
  // imgFit instead — read those as a one-photo gallery. img is then always
  // the main photo's full URL, so code that only needs one photo keeps
  // working unchanged.
  withImages(p) {
    let images;
    if (Array.isArray(p.images)) images = p.images.filter((i) => i && typeof i.url === 'string' && i.url);
    else if (p.img) images = [{ url: p.img + (p.imgV ? '?v=' + p.imgV : ''), pos: p.imgPos, fit: p.imgFit }];
    else images = [];
    return Object.assign({}, p, { images, img: images.length ? images[0].url : '' });
  }
  ordStateOf(ref) { return (this.state.orders.find((o) => o.ref === ref) || {}).state || 'new'; }
  async ordAdvanceRef(ref) {
    const order = this.state.orders.find((o) => o.ref === ref);
    const next = order && ORD_STATE[order.state] ? ORD_STATE[order.state].next : null;
    if (!order || !next) return;
    this.setState({ ordActionError: '' });
    try {
      const res = await this.withTimeout(this.adminFetch('/api/update-order-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref, state: next }),
      }), 15000, 'תם הזמן הקצוב');
      if (!res.ok) throw new Error('שגיאה בעדכון מצב ההזמנה (' + res.status + ')');
      this.setState((st) => ({ orders: st.orders.map((o) => o.ref === ref ? Object.assign({}, o, { state: next }) : o) }));
    } catch (err) {
      this.setState({ ordActionError: err.message || 'עדכון מצב ההזמנה נכשל' });
    }
  }
  ordSubtotalOf(o) { return Number.isFinite(o.subtotal) ? o.subtotal : o.items.reduce((t, it) => t + it.price * it.qty, 0); }
  ordShipOf(o) { if (Number.isFinite(o.shipping)) return o.shipping; const subtotal = this.ordSubtotalOf(o); return o.method === 'איסוף' || subtotal >= 300 ? 0 : 39; }
  ordTotalOf(o) { return Number.isFinite(o.total) ? o.total : this.ordSubtotalOf(o) + this.ordShipOf(o); }
  async loadOrders() {
    if (this.state.ordersStatus === 'loading') return;
    this.setState({ ordersStatus: 'loading', ordersError: '' });
    try {
      const res = await this.withTimeout(this.adminFetch('/api/list-orders', { cache: 'no-store' }), 15000, 'תם הזמן הקצוב');
      if (!res.ok) throw new Error('שגיאה בטעינת ההזמנות (' + res.status + ')');
      const data = await res.json();
      this.setState({ orders: Array.isArray(data.orders) ? data.orders : [], ordersStatus: 'done' });
    } catch (err) {
      this.setState({ ordersStatus: 'error', ordersError: err.message || 'שגיאה בטעינת ההזמנות' });
    }
  }

  async enablePushNotifications() {
    if (this.state.pushStatus === 'working') return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      this.setState({ pushStatus: 'error', pushError: 'הדפדפן הזה לא תומך בהתראות. באייפון צריך קודם להוסיף את האתר למסך הבית (שיתוף ← הוספה למסך הבית) ולפתוח אותו משם.' });
      return;
    }
    this.setState({ pushStatus: 'working', pushError: '' });
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        this.setState({ pushStatus: 'denied', pushError: 'ההרשאה נדחתה. אפשר להפעיל התראות מהגדרות הדפדפן/האתר בטלפון ולנסות שוב.' });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
      }
      const res = await this.withTimeout(this.adminFetch('/api/save-push-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      }), 15000, 'תם הזמן הקצוב');
      if (!res.ok) throw new Error('שמירת המנוי נכשלה (' + res.status + ')');
      this.setState({ pushStatus: 'enabled' });
    } catch (err) {
      this.setState({ pushStatus: 'error', pushError: err.message || 'הפעלת ההתראות נכשלה' });
    }
  }

  setSite(k, v) { this.setState((st) => ({ site: Object.assign({}, st.site, { [k]: v }) })); }
  resetSite() { this.setState({ site: Object.assign({}, SITE) }); }
  blankNf() { return { name: '', price: '', priceMax: '', stock: '', cat: CATS[0].id, sizeCat: '', size: '', light: '', water: '', desc: '' }; }

  openEditor(id) {
    const p = this.catalog().find((x) => x.id === id);
    if (!p) return;
    this.setState({
      admForm: true, editId: id,
      nf: { name: p.name, price: String(p.price), priceMax: this.isRange(p) ? String(p.priceMax) : '', stock: String(this.stockOf(id)),
            cat: catOf(p), sizeCat: sizeCatOf(p),
            size: p.size || '', light: p.light || '', water: p.water || '', desc: p.desc || '' },
      nfImgStatus: 'idle', nfImgError: '', nfNewId: null,
      nfImages: p.images.map((i) => Object.assign({}, i)), nfImgSel: 0, nfImgProgress: null,
      nfStands: Array.isArray(p.stands) ? p.stands.map((x) => Object.assign({}, x)) : []
    });
  }
  saveEdit() {
    const { editId, nf } = this.state;
    const name = (nf.name || '').trim();
    if (!editId || !name) return;
    const patch = {
      name, price: Number(nf.price) || 0,
      cat: catField(nf.cat), sizeCat: sizeField(nf.cat, nf.sizeCat),
      size: (nf.size || '').trim(), light: (nf.light || '').trim(),
      water: (nf.water || '').trim(), desc: (nf.desc || '').trim(),
      images: this.state.nfImages, stands: this.state.nfStands
    };
    // No range → drop priceMax; null only when the base record carries one
    // that must be overridden (undefined vanishes from the saved JSON).
    const priceMax = this.nfPriceMax(nf);
    const baseHasMax = CATALOG.concat(this.state.extra).some((x) => x.id === editId && x.priceMax != null);
    patch.priceMax = priceMax !== undefined ? priceMax : (baseHasMax ? null : undefined);
    // A product that never had a photo (img: '' in its base catalog entry)
    // needs its edits.img set explicitly here, or the upload succeeds but
    // the catalog record never starts pointing at it — the site keeps
    // showing the "בצילום" placeholder forever even though the real photo
    // is sitting in Blob storage at the right path.
    this.setState((st) => ({
      edits: Object.assign({}, st.edits, { [editId]: Object.assign({}, st.edits[editId], patch) }),
      stock: Object.assign({}, st.stock, { [editId]: Number(nf.stock) || 0 }),
      admForm: false, editId: null, nf: this.blankNf()
    }));
    this.persistCatalog();
  }
  // A 3D model takes priority over the photo on the product page, so a
  // product shipped with one can't be switched to a photo from the panel
  // without this.
  dropModel() {
    const id = this.state.editId;
    if (!id) return;
    this.setState((st) => ({
      edits: Object.assign({}, st.edits, { [id]: Object.assign({}, st.edits[id], { model: '', embed: '' }) })
    }));
    this.persistCatalog();
  }
  // Drag the photo inside its frame to choose what stays visible. The
  // position is written straight to the element while dragging and only
  // committed to state on release — a re-render mid-drag would replace the
  // very node being dragged.
  handleImgDragStart(e) {
    const frame = e.target.closest('[data-img-frame]');
    const sel = this.state.nfImages[this.state.nfImgSel];
    if (!frame || !sel || this.fitOf(sel) === 'contain') return;
    const img = frame.querySelector('img');
    if (!img) return;
    e.preventDefault();
    const rect = frame.getBoundingClientRect();
    const start = this.posOf(sel).split(' ').map((v) => parseFloat(v) || 0);
    let next = start;
    const clamp = (v) => Math.max(0, Math.min(100, v));
    const move = (ev) => {
      next = [
        clamp(start[0] - ((ev.clientX - e.clientX) / rect.width) * 100),
        clamp(start[1] - ((ev.clientY - e.clientY) / rect.height) * 100)
      ];
      img.style.objectPosition = next[0].toFixed(1) + '% ' + next[1].toFixed(1) + '%';
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this.setSelImg({ pos: next[0].toFixed(1) + '% ' + next[1].toFixed(1) + '%' });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  removeProduct() {
    const id = this.state.editId;
    if (!id) return;
    this.setState((st) => ({
      removed: Object.assign({}, st.removed, { [id]: true }),
      admForm: false, editId: null, nf: this.blankNf()
    }));
    this.persistCatalog();
  }
  stockOf(id) { const v = this.state.stock[id]; return v === undefined ? 0 : v; }
  bumpStock(id, d) {
    this.setState((st) => {
      const stock = Object.assign({}, st.stock);
      stock[id] = Math.max(0, (stock[id] === undefined ? 0 : stock[id]) + d);
      return { stock };
    });
    clearTimeout(this._stockPersistT);
    this._stockPersistT = setTimeout(() => this.persistCatalog(), 800);
  }
  setNf(k, v) { this.setState((st) => ({ nf: Object.assign({}, st.nf, { [k]: v }) })); }
  saveNf() {
    const nf = this.state.nf;
    const name = (nf.name || '').trim();
    if (!name) return;
    const id = this.state.nfNewId || ('x' + (this.state.extra.length + 1));
    const item = {
      id, images: this.state.nfImages, stands: this.state.nfStands, cat: catField(nf.cat), sizeCat: sizeField(nf.cat, nf.sizeCat),
      name, price: Number(nf.price) || 0,
      size: (nf.size || '').trim() || 'בינונית',
      light: (nf.light || '').trim() || 'אור עקיף בהיר',
      water: (nf.water || '').trim() || catInfo(nf.cat).water,
      desc: (nf.desc || '').trim() || 'תיאור להשלמה.',
      isNew: true
    };
    const priceMax = this.nfPriceMax(nf);
    if (priceMax !== undefined) item.priceMax = priceMax;
    this.setState((st) => ({
      extra: st.extra.concat([item]),
      stock: Object.assign({}, st.stock, { [id]: Number(nf.stock) || 0 }),
      admForm: false,
      nf: this.blankNf(), nfNewId: null, nfImgStatus: 'idle', nfImgError: '', nfImages: [], nfImgSel: 0, nfImgProgress: null, nfStands: []
    }));
    this.persistCatalog();
  }

  swapCat(cat) {
    if (cat === this.state.cat) return;
    this.setState({ fading: true });
    clearTimeout(this._fadeT);
    this._fadeT = setTimeout(() => this.setState({ cat, catSize: 'all', fading: false }), 220);
  }
  fmt(n) { return n.toLocaleString('he-IL') + ' ' + SHEKEL; }

  // ── price ranges ─────────────────────────────────────────────────────
  // A product may quote a range instead of one price: `price` is the low end
  // and the optional `priceMax` the high end, and the final amount is agreed
  // with the customer after ordering. A stand adds its price to both ends.
  isRange(p) { return !!p && Number(p.priceMax) > Number(p.price); }
  priceMaxOf(p) { return this.isRange(p) ? Number(p.priceMax) : p.price; }
  // HTML: the numbers sit in an LTR isolate so "800–1,200" reads low→high
  // inside the RTL page. Equal ends fall back to a plain fmt().
  fmtRange(lo, hi) {
    return hi > lo ? `<bdi dir="ltr">${lo.toLocaleString('he-IL')}–${hi.toLocaleString('he-IL')}</bdi> ${SHEKEL}` : this.fmt(lo);
  }
  // Plain text (WhatsApp): LRMs around the dash keep the same order.
  rangeText(lo, hi) {
    return hi > lo ? `${lo.toLocaleString('he-IL')}\u200E–\u200E${hi.toLocaleString('he-IL')} ${SHEKEL}` : this.fmt(lo);
  }
  priceText(p, add = 0) { return this.fmtRange(p.price + add, this.priceMaxOf(p) + add); }
  // A cart line's high end — equal to l.total unless the product is a range.
  lineMaxTotal(l) { return (this.priceMaxOf(l.p) + this.standPrice(l.stand)) * l.qty; }
  lineLabel(l) { return this.fmtRange(l.total, this.lineMaxTotal(l)); }
  subtotalMax() { return this.cartLines().reduce((sum, l) => sum + this.lineMaxTotal(l), 0); }
  // The admin form's "מחיר עד" — only a value above the base price makes a range.
  nfPriceMax(nf) {
    const lo = Number(nf.price) || 0, hi = Number(nf.priceMax);
    return String(nf.priceMax || '').trim() !== '' && Number.isFinite(hi) && hi > lo ? hi : undefined;
  }
  // Stored orders: items carry priceMax only when they were range lines;
  // older orders have none, so their extra is 0.
  ordItemMax(it) { return Number.isFinite(it.priceMax) && it.priceMax > it.price ? it.priceMax : it.price; }
  ordRangeExtra(o) { return o.items.reduce((t, it) => t + (this.ordItemMax(it) - it.price) * it.qty, 0); }
  setQty(key, delta) {
    this.setState((s) => {
      const cart = Object.assign({}, s.cart);
      const next = (cart[key] || 0) + delta;
      if (next <= 0) delete cart[key]; else cart[key] = next;
      return { cart };
    });
  }
  // With no explicit stand, a product goes in with its cheapest stand — the
  // same one its card's "החל מ" price is quoted on — and, for a boutique
  // pot, in the first color on the list.
  add(id, standId, colorId) {
    const p = this.catalog().find((x) => x.id === id);
    const stand = standId !== undefined ? standId : (this.defaultStand(p) || {}).id;
    const color = colorId !== undefined ? colorId : (this.colorsFor(p)[0] || {}).id;
    this.setQty(this.cartKey(id, stand, color), 1);
    const narrow = window.innerWidth < 900;
    if (!narrow) this.setState({ open: true });
  }
  cartCount() { return Object.values(this.state.cart).reduce((a, b) => a + b, 0); }

  // ── stand sizes ──────────────────────────────────────────────────────
  // Cart lines are keyed by product, stand and pot color, so the same plant
  // on two stands (or in two colors) is two lines: id~stand~color, with an
  // empty stand segment when there's none. Keys without a color stay id~stand
  // or just id, as they were before colors existed.
  cartKey(id, standId, colorId) {
    if (colorId) return id + '~' + (standId || '') + '~' + colorId;
    return standId ? id + '~' + standId : id;
  }
  cartLines() {
    const s = this.state;
    const all = this.catalog();
    return Object.keys(s.cart).map((key) => {
      const [id, standId, colorId] = key.split('~');
      const p = all.find((x) => x.id === id);
      if (!p) return null;
      const stand = standId ? (this.standsFor(p).find((x) => x.id === standId) || null) : null;
      // A color deleted from the list after it went in the cart keeps its
      // line, named by its id, rather than vanishing from the order.
      const color = colorId ? (this.potColorList().find((c) => c.id === colorId) || { id: colorId, label: colorId, hex: '' }) : null;
      const unit = p.price + this.standPrice(stand);
      const qty = s.cart[key];
      return { key, id, p, stand, color, qty, unit, total: unit * qty, name: p.name };
    }).filter(Boolean);
  }
  lineName(l) {
    const name = l.stand ? `${l.name} · סטנד ${l.stand.label}` : l.name;
    return l.color ? `${name} · כד ${l.color.label}` : name;
  }
  standPrice(stand) { return stand ? Math.max(0, Number(stand.price) || 0) : 0; }
  // Each plant's stand sizes are set by hand in its edit screen; a plant
  // with none is sold with no stand choice.
  standsFor(p) {
    return p && Array.isArray(p.stands) ? p.stands : [];
  }
  defaultStand(p) {
    return this.standsFor(p).reduce((best, x) => (!best || this.standPrice(x) < this.standPrice(best) ? x : best), null);
  }
  selectedStand(p) {
    return this.standsFor(p).find((x) => x.id === this.state.prodStand) || this.defaultStand(p);
  }
  priceFrom(p) {
    const opts = this.standsFor(p);
    if (!opts.length) return { amount: p.price, from: false };
    const adds = opts.map((x) => this.standPrice(x));
    const min = Math.min(...adds);
    return { amount: p.price + min, from: Math.max(...adds) > min };
  }
  // ── pot colors ───────────────────────────────────────────────────────
  // One shop-wide list (admin → ניהול האתר), offered on every boutique pot.
  potColorList() { return Array.isArray(this.state.potColors) ? this.state.potColors : []; }
  colorsFor(p) { return p && catOf(p) === 'boutique' ? this.potColorList() : []; }
  selectedColor(p) {
    const list = this.colorsFor(p);
    return list.find((c) => c.id === this.state.prodColor) || list[0] || null;
  }
  potHex(c) { return c && /^#[0-9a-fA-F]{6}$/.test(c.hex || '') ? c.hex : 'transparent'; }
  // The pot's photo, if it has one — site-local paths only (same rule the
  // server applies when saving), so it is safe to drop into src="".
  potImg(c) { return c && /^\/assets\/images\/(pots|products)\/[A-Za-z0-9_-]{1,64}\.jpg$/.test(c.img || '') ? c.img : ''; }
  // Swatch for a color: a small photo of the pot when there is one, else a dot.
  potSwatch(c, cls) {
    const img = this.potImg(c);
    return img
      ? `<img class="${cls}-img" src="${img}" alt="" aria-hidden="true" loading="lazy">`
      : `<span class="color-dot" aria-hidden="true" style="background: ${this.potHex(c)}"></span>`;
  }
  async uploadPotImage(colorId, file) {
    this.setState((st) => ({ potImgBusy: Object.assign({}, st.potImgBusy, { [colorId]: true }), potImgError: '' }));
    try {
      const url = await this._uploadImageFile(colorId, file, { unique: true });
      this.editPotColors((l) => l.map((c) => (c.id === colorId ? Object.assign({}, c, { img: url }) : c)));
    } catch (err) {
      this.setState({ potImgError: (err && err.message) || 'ההעלאה נכשלה' });
    } finally {
      this.setState((st) => ({ potImgBusy: Object.assign({}, st.potImgBusy, { [colorId]: false }) }));
    }
  }
  newPotColorId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  editPotColors(fn) { this.setState((st) => ({ potColors: fn(Array.isArray(st.potColors) ? st.potColors : []) })); }
  newStandId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  // The open product's stand list, saved with the product.
  editNfStands(fn) {
    this.setState((st) => ({ nfStands: fn(Array.isArray(st.nfStands) ? st.nfStands : []) }));
  }
  patchStandList(list, idx, patch) {
    if (idx < 0) return list;
    return list.map((x, i) => (i !== idx ? x : Object.assign({}, x, patch.price !== undefined
      ? { price: Math.max(0, Math.round(Number(patch.price) || 0)) }
      : { label: String(patch.label || '').trim() || x.label })));
  }
  moveInList(list, idx, dir) {
    const to = idx + dir;
    if (idx < 0 || to < 0 || to >= list.length) return list;
    const next = list.slice();
    [next[idx], next[to]] = [next[to], next[idx]];
    return next;
  }

  // ── gallery editing ──────────────────────────────────────────────────
  setSelImg(patch) {
    this.setState((st) => ({ nfImages: st.nfImages.map((img, i) => (i === st.nfImgSel ? Object.assign({}, img, patch) : img)) }));
  }
  removeNfImg(idx) {
    this.setState((st) => {
      const nfImages = st.nfImages.filter((_, i) => i !== idx);
      return { nfImages, nfImgSel: Math.min(st.nfImgSel > idx ? st.nfImgSel - 1 : st.nfImgSel, Math.max(0, nfImages.length - 1)) };
    });
  }
  makeNfImgMain(idx) {
    this.setState((st) => {
      if (!st.nfImages[idx]) return {};
      const nfImages = [st.nfImages[idx]].concat(st.nfImages.filter((_, i) => i !== idx));
      return { nfImages, nfImgSel: 0 };
    });
  }
  stepProdImg(step) {
    const pid = this.state.screen === 'careItem' ? this.state.careId : this.state.prod;
    const p = this.catalog().find((x) => x.id === pid);
    const n = p ? p.images.length : 0;
    if (n < 2) return;
    this.setState((st) => ({ prodImg: (st.prodImg + step + n) % n }));
  }

  // ── events ───────────────────────────────────────────────────────────
  handleClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    e.preventDefault();
    const act = el.dataset.act;
    const id = el.dataset.id;
    const s = this.state;
    switch (act) {
      case 'goHome': this.nav({ screen: 'home', navOpen: false }); break;
      case 'goCat': this.nav({ screen: 'category', cat: catInfo(id).id, catSize: sizeInfo(el.dataset.size) ? el.dataset.size : 'all', navOpen: false }); break;
      case 'goCare': this.nav({ screen: 'care', navOpen: false }); break;
      case 'openCare': this.nav({ screen: 'careItem', careId: id, prodImg: 0 }); break;
      case 'goCheckout': this.nav({ screen: 'checkout', open: false }); break;
      case 'goAdmin': this.nav(s.admAuthed ? { screen: 'admin' } : { screen: 'adminGate', admPass: '', admGateError: false }); break;
      case 'admGateSubmit': this.tryAdminGate(); break;
      case 'goAccess': this.nav({ screen: 'access', a11y: false }); break;
      case 'goTerms': this.nav({ screen: 'terms' }); break;
      case 'goShipping': this.nav({ screen: 'shipping' }); break;
      case 'goCatFromProduct': {
        const prod = this.catalog().find((x) => x.id === s.prod) || CATALOG[0];
        this.nav({ screen: 'category', cat: catOf(prod), catSize: 'all' });
        break;
      }
      case 'setCat': this.swapCat(catInfo(id).id); break;
      // The size sub-filter stays on the page; on /category it also swaps the
      // address in place, so a filtered view can be linked to.
      case 'setCatSize': this.setState({ catSize: sizeInfo(id) ? id : 'all' }); if (s.screen === 'category') this.syncUrl(true); break;
      case 'toggleCart': this.setState((st) => ({ open: !st.open })); break;
      case 'closeCart': this.setState({ open: false }); break;
      case 'toggleNav': this.setState((st) => ({ navOpen: !st.navOpen })); break;
      case 'closeNav': this.setState({ navOpen: false }); break;
      case 'openCartBar': this.setState({ open: true }); break;
      case 'open': this.nav({ screen: 'product', prod: id, prodImg: 0, prodStand: null, prodColor: null }); break;
      case 'add': this.add(id); break;
      case 'qtyInc': this.setQty(id, 1); break;
      case 'qtyDec': this.setQty(id, -1); break;
      case 'qtyRemove': this.setQty(id, -(s.cart[id] || 0)); break;
      case 'addCurrent': { const cp = this.catalog().find((x) => x.id === s.prod); this.add(s.prod, (this.selectedStand(cp) || {}).id, (this.selectedColor(cp) || {}).id); break; }
      case 'pickShip': this.setState({ method: 'ship' }); break;
      case 'pickPickup': this.setState({ method: 'pickup' }); break;
      case 'payCard': this.setState({ pay: 'card' }); break;
      case 'payApple': this.setState({ pay: 'apple' }); break;
      case 'payGoogle': this.setState({ pay: 'google' }); break;
      case 'expressApple': this.nav({ screen: 'checkout', open: false, pay: 'apple' }); break;
      case 'expressGoogle': this.nav({ screen: 'checkout', open: false, pay: 'google' }); break;
      case 'submitOrder': this.submitOrder(); break;
      case 'toggleA11y': this.setState((st) => ({ a11y: !st.a11y })); break;
      case 'closeA11y': this.setState({ a11y: false }); break;
      case 'fontUp': this.setState((st) => ({ font: Math.min(150, st.font + 10) })); break;
      case 'fontDown': this.setState((st) => ({ font: Math.max(90, st.font - 10) })); break;
      case 'toggleContrast': this.setState((st) => ({ contrast: !st.contrast })); break;
      case 'toggleLinks': this.setState((st) => ({ links: !st.links })); break;
      case 'resetA11y': this.setState({ font: 100, contrast: false, links: false }); break;
      case 'admGoProducts': this.setState({ admTab: 'products' }); break;
      case 'admGoOrders': this.setState({ admTab: 'orders' }); this.loadOrders(); break;
      case 'enablePush': this.enablePushNotifications(); break;
      case 'admGoSite': this.setState({ admTab: 'site' }); break;
      case 'admGoQr':
        this.setState({ admTab: 'qr' });
        this.loadQrLib().then(() => this.mountSiteQr()).catch(() => {});
        break;
      case 'qrPrint': window.print(); break;
      case 'qrDownload': this.downloadSiteQr(); break;
      case 'admShowAll': this.setState({ admFilter: 'all' }); break;
      case 'admShowCat': this.setState({ admFilter: 'cat:' + catInfo(id).id }); break;
      case 'admShowLow': this.setState({ admFilter: 'low' }); break;
      case 'admShowNew': this.setState({ admFilter: 'new' }); break;
      case 'admEdit': this.openEditor(id); break;
      case 'admInc': this.bumpStock(id, 1); break;
      case 'admDec': this.bumpStock(id, -1); break;
      case 'admOpenNew': this.setState((st) => ({ admForm: true, editId: null, nf: this.blankNf(), nfImgStatus: 'idle', nfImgError: '', nfImages: [], nfImgSel: 0, nfImgProgress: null, nfStands: [], nfNewId: 'x' + (st.extra.length + 1) })); break;
      case 'admCloseNew': this.setState({ admForm: false, editId: null, nf: this.blankNf(), nfImgStatus: 'idle', nfImgError: '', nfImages: [], nfImgSel: 0, nfImgProgress: null, nfStands: [], nfNewId: null }); break;
      case 'nfFitCover': this.setSelImg({ fit: 'cover' }); break;
      case 'nfFitContain': this.setSelImg({ fit: 'contain' }); break;
      case 'nfPosCenter': this.setSelImg({ pos: '50% 50%' }); break;
      case 'nfImgPick': this.setState({ nfImgSel: Number(id) || 0 }); break;
      case 'nfImgRemove': this.removeNfImg(Number(id) || 0); break;
      case 'nfImgMain': this.makeNfImgMain(Number(id) || 0); break;
      case 'nfStandAdd': this.editNfStands((l) => l.concat([{ id: this.newStandId(), label: 'גודל חדש', price: 0 }])); break;
      case 'nfStandDel': this.editNfStands((l) => l.filter((_, i) => i !== Number(id))); break;
      case 'nfStandUp': this.editNfStands((l) => this.moveInList(l, Number(id), -1)); break;
      case 'nfStandDown': this.editNfStands((l) => this.moveInList(l, Number(id), 1)); break;
      case 'prodImg': this.setState({ prodImg: Number(id) || 0 }); break;
      case 'prodImgStep': this.stepProdImg(Number(el.dataset.step) || 0); break;
      case 'pickStand': this.setState({ prodStand: id }); break;
      case 'pickColor': this.setState({ prodColor: id }); break;
      case 'potColorAdd': this.editPotColors((l) => l.concat([{ id: this.newPotColorId(), label: 'צבע חדש', hex: '#8e8f8a' }])); break;
      case 'potColorDel': this.editPotColors((l) => l.filter((_, i) => i !== Number(id))); break;
      case 'potColorUp': this.editPotColors((l) => this.moveInList(l, Number(id), -1)); break;
      case 'potColorDown': this.editPotColors((l) => this.moveInList(l, Number(id), 1)); break;
      case 'nfDropModel': this.dropModel(); break;
      case 'nfSetCat': this.setNf('cat', catInfo(id).id); break;
      case 'nfSave': (s.editId ? this.saveEdit() : this.saveNf()); break;
      case 'nfDelete': this.removeProduct(); break;
      case 'retryCatalogSync': this.persistCatalog(); break;
      case 'ordShowAll': this.setState({ ordFilter: 'all' }); break;
      case 'ordShowNew': this.setState({ ordFilter: 'new' }); break;
      case 'ordShowPrep': this.setState({ ordFilter: 'prep' }); break;
      case 'ordShowSent': this.setState({ ordFilter: 'sent' }); break;
      case 'ordOpen': this.setState({ ordOpenRef: id }); break;
      case 'ordClose': this.setState({ ordOpenRef: null }); break;
      case 'ordAdvance': this.ordAdvanceRef(id || s.ordOpenRef); break;
      case 'siteReset': this.resetSite(); break;
      case 'siteSave': this.persistCatalog(); break;
      default: break;
    }
  }
  handleChange(e) {
    const t = e.target;
    // A text field commits on blur, which comes between the press and the
    // release of a click elsewhere. Re-rendering then replaced the button
    // under the pointer, so clicking "save" straight from a field was
    // swallowed and needed a second click. The field already shows its
    // value, so store it without rendering; the click's own update renders.
    const typed = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['file', 'checkbox', 'radio'].includes(t.type));
    this._skipRender = typed;
    try { this.applyChange(t); } finally { this._skipRender = false; }
  }
  applyChange(t) {
    if (t.dataset.siteKey) this.setSite(t.dataset.siteKey, t.value);
    else if (t.dataset.nfField) this.setNf(t.dataset.nfField, t.value);
    else if (t.dataset.admPass) this.state.admPass = t.value;
    else if (t.dataset.nfImgFile) { const fs = Array.from(t.files || []); t.value = ''; if (fs.length) this.uploadProductImages(this.state.editId || this.state.nfNewId, fs); }
    else if (t.dataset.nfStandLabel !== undefined) { const i = Number(t.dataset.nfStandLabel), v = t.value; this.editNfStands((l) => this.patchStandList(l, i, { label: v })); }
    else if (t.dataset.nfStandPrice !== undefined) { const i = Number(t.dataset.nfStandPrice), v = t.value; this.editNfStands((l) => this.patchStandList(l, i, { price: v })); }
    else if (t.dataset.potColorLabel !== undefined) { const i = Number(t.dataset.potColorLabel), v = t.value.trim().slice(0, 40); if (v) this.editPotColors((l) => l.map((c, j) => (j === i ? Object.assign({}, c, { label: v }) : c))); }
    else if (t.dataset.potColorHex !== undefined) { const i = Number(t.dataset.potColorHex), v = t.value; if (/^#[0-9a-fA-F]{6}$/.test(v)) this.editPotColors((l) => l.map((c, j) => (j === i ? Object.assign({}, c, { hex: v }) : c))); }
    else if (t.dataset.potImgFile) { const f = t.files && t.files[0]; const cid = t.dataset.potImgFile; t.value = ''; if (f) this.uploadPotImage(cid, f); }
    else if (t.dataset.storyImgFile) { const f = t.files && t.files[0]; const slot = t.dataset.storyImgFile; t.value = ''; if (f) this.uploadStoryImage(slot, f); }
  }

  withTimeout(promise, ms, message) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(message)), ms);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  looksLikeHeic(file) {
    const type = (file.type || '').toLowerCase();
    const name = (file.name || '').toLowerCase();
    return type === 'image/heic' || type === 'image/heif' || name.endsWith('.heic') || name.endsWith('.heif');
  }

  resizeImageFile(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (!width || !height) { reject(new Error('לא הצלחנו לקרוא את התמונה — ייתכן שהפורמט לא נתמך. יש לשמור כ-JPG או PNG ולנסות שוב.')); return; }
        if (width > maxDim || height > maxDim) {
          if (width >= height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
          else { width = Math.round(width * (maxDim / height)); height = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('שינוי גודל התמונה נכשל')), 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('לא הצלחנו לקרוא את התמונה — ייתכן שהפורמט לא נתמך. יש לשמור כ-JPG או PNG ולנסות שוב.')); };
      img.src = url;
    });
  }

  // Uploads used to fail on first try and work on the second. Phone HEIC went
  // up raw (3–8 MB) and the server spent ~8–10s converting it, so on a home
  // connection the request outlived the browser's 30s limit — by the retry
  // the server was warm. Now every photo is decoded and shrunk here first,
  // HEIC included (Safari reads it natively), so what's sent is a ~400 KB
  // JPEG. Only a HEIC this browser can't read (Chrome) still goes up raw,
  // with a timeout sized for the conversion. Dropped connections, timeouts
  // and 5xx retry on their own.
  async _uploadImageFile(id, file, { unique = false, onConverting } = {}) {
    let body, contentType, timeoutMs = 45000;
    try {
      body = await this.withTimeout(this.resizeImageFile(file, 1600, 0.85), 25000, 'decode-timeout');
      contentType = 'image/jpeg';
    } catch (decodeErr) {
      if (!this.looksLikeHeic(file)) throw new Error('לא הצלחנו לקרוא את התמונה — ייתכן שהפורמט לא נתמך. יש לשמור כ-JPG או PNG ולנסות שוב.');
      if (file.size > 4.4 * 1024 * 1024) throw new Error('תמונת HEIC גדולה מדי בשביל הדפדפן הזה. אפשר להעלות אותה מ-Safari (שקורא HEIC ישירות), או לייצא אותה קודם כ-JPG.');
      body = file;
      contentType = file.type || 'image/heic';
      timeoutMs = 120000;
      if (onConverting) onConverting();
    }
    const url = '/api/upload-image?id=' + encodeURIComponent(id) + (unique ? '&unique=1' : '');
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await this._postImage(url, body, contentType, timeoutMs);
      } catch (err) {
        lastErr = err;
        if (!err.retryable || attempt === 3) break;
        await new Promise((r) => setTimeout(r, attempt * 1500));
      }
    }
    throw lastErr;
  }
  async _postImage(url, body, contentType, timeoutMs) {
    const controller = new AbortController();
    const abortT = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await this.adminFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body,
        signal: controller.signal
      });
    } catch (fetchErr) {
      const err = new Error(fetchErr && fetchErr.name === 'AbortError'
        ? 'ההעלאה נמשכה יותר מדי זמן — יש לבדוק את החיבור לאינטרנט ולנסות שוב.'
        : 'שגיאת רשת בהעלאה — יש לבדוק את החיבור לאינטרנט ולנסות שוב.');
      err.retryable = true;
      throw err;
    } finally {
      clearTimeout(abortT);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const known = {
        'heic conversion failed': 'לא הצלחנו להמיר את קובץ ה-HEIC. אפשר לנסות תמונה אחרת או לשמור אותה כ-JPG.',
        'image too large': 'התמונה גדולה מדי. אפשר לצמצם אותה ולנסות שוב.',
        'unsupported image type': 'סוג הקובץ לא נתמך. יש להעלות JPG, PNG, WEBP או תמונת אייפון (HEIC).',
        'unauthorized': 'ההעלאה נחסמה — יש להתחבר מחדש לפאנל הניהול ולנסות שוב.'
      };
      const err = new Error(known[data.error] || data.error || ('שגיאה בהעלאה (' + res.status + ')'));
      err.retryable = res.status >= 500 || res.status === 408 || res.status === 429;
      throw err;
    }
    if (!data.url) {
      const err = new Error('השרת לא החזיר כתובת לתמונה. יש לנסות שוב.');
      err.retryable = true;
      throw err;
    }
    return data.url;
  }
  // Several photos can be picked at once; they go up one at a time (steadier
  // on a phone connection than in parallel) and each lands in the gallery as
  // soon as it's done, so a failure midway keeps everything before it.
  async uploadProductImages(id, files) {
    if (!id || !files.length) return;
    const total = files.length;
    this.setState({ nfImgStatus: 'uploading', nfImgError: '', nfImgProgress: { done: 0, total, converting: false } });
    for (let i = 0; i < total; i++) {
      try {
        const url = await this._uploadImageFile(id, files[i], {
          unique: true,
          onConverting: () => this.setState((st) => ({ nfImgProgress: Object.assign({}, st.nfImgProgress, { converting: true }) }))
        });
        this.setState((st) => ({
          nfImages: st.nfImages.concat([{ url, pos: '50% 50%', fit: 'cover' }]),
          nfImgSel: st.nfImages.length,
          nfImgProgress: { done: i + 1, total, converting: false }
        }));
      } catch (err) {
        const prefix = total > 1 ? `תמונה ${i + 1} מתוך ${total}: ` : '';
        this.setState({ nfImgStatus: 'error', nfImgError: prefix + ((err && err.message) || 'ההעלאה נכשלה') });
        return;
      }
    }
    this.setState({ nfImgStatus: 'done' });
  }
  async uploadStoryImage(slot, file) {
    const statusKey = 'storyImgStatus' + slot, errorKey = 'storyImgError' + slot, bustKey = 'storyImgBust' + slot;
    this.setState({ [statusKey]: 'uploading', [errorKey]: '' });
    try {
      await this._uploadImageFile('story' + slot, file);
      this.setState({ [statusKey]: 'done', [bustKey]: Date.now() });
    } catch (err) {
      this.setState({ [statusKey]: 'error', [errorKey]: (err && err.message) || 'ההעלאה נכשלה' });
    }
  }

  // ── QR care tags ────────────────────────────────────────────────────
  // The QR library is only ever needed on one admin tab, so it is fetched
  // on first use instead of shipping with every customer page load. It is
  // vendored rather than loaded from a CDN because the page CSP only
  // allows same-origin scripts.
  loadQrLib() {
    if (window.QRCode) return Promise.resolve();
    if (!this._qrLibPromise) {
      this._qrLibPromise = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = '/assets/vendor/qrcode.min.js';
        el.onload = resolve;
        el.onerror = () => { this._qrLibPromise = null; reject(new Error('qr lib failed')); };
        document.head.appendChild(el);
      });
    }
    return this._qrLibPromise;
  }
  // model-viewer is a megabyte of library. No product ships with a 3D model
  // now, so it is fetched only if one ever shows up again rather than on
  // every customer's first paint.
  loadModelViewer() {
    if (!this._mvPromise) {
      this._mvPromise = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.type = 'module';
        el.src = '/js/vendor/model-viewer.min.js';
        el.onload = resolve;
        el.onerror = () => { this._mvPromise = null; reject(new Error('model-viewer failed')); };
        document.head.appendChild(el);
      });
    }
    return this._mvPromise;
  }
  // render() replaces the whole tree, so each pass leaves an empty mount to
  // refill. Drawn at 1024px so both the print and the download stay sharp.
  mountSiteQr() {
    if (!window.QRCode) return;
    const el = this.root.querySelector('[data-site-qr]');
    if (!el || el.childElementCount > 0) return;
    new window.QRCode(el, {
      text: SITE_URL,
      width: 1024,
      height: 1024,
      colorDark: '#241f18',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M
    });
  }
  // The download is the round sticker itself: a white disc on a transparent
  // background, the brand name in the top cap and the code below it. The
  // geometry matches .site-qr in the CSS, so the PNG and the print agree.
  // The code's square corners stay well inside the circle, and the white
  // around it is the quiet zone scanners need.
  downloadSiteQr() {
    const src = this.root.querySelector('[data-site-qr] canvas');
    if (!src) return;
    const brandEl = this.root.querySelector('.site-qr-brand');
    const cs = brandEl ? getComputedStyle(brandEl) : null;
    const D = 1600;
    const c = document.createElement('canvas');
    c.width = D;
    c.height = D;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(D / 2, D / 2, D / 2 - 2, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(45, 36, 28, 0.18)';
    g.stroke();
    g.imageSmoothingEnabled = false;
    g.drawImage(src, D * 0.22, D * 0.29, D * 0.56, D * 0.56);
    g.fillStyle = (cs && cs.color) || '#8a5c1e';
    g.font = `${(cs && cs.fontWeight) || 600} ${Math.round(D * 0.095)}px ${(cs && cs.fontFamily) || 'Assistant, sans-serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'rtl';
    if ('letterSpacing' in g) g.letterSpacing = `${Math.round(D * 0.095 * 0.12)}px`;
    g.fillText('גאיה', D / 2, D * 0.18);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'gaya-qr-sticker.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // Adds the staff passcode to an admin API call. A 401 means the passcode
  // is no longer right (it was changed on the server), so the session ends
  // and the gate asks for the new one.
  async adminFetch(url, opts) {
    const o = Object.assign({}, opts);
    o.headers = Object.assign({}, o.headers, { 'X-Admin-Passcode': storedAdminPass() });
    const res = await fetch(url, o);
    if (res.status === 401) this.adminSignOut('קוד הצוות השתנה. הזינו את הקוד החדש.');
    return res;
  }
  adminSignOut(message) {
    try { sessionStorage.removeItem(ADMIN_PASS_KEY); } catch (e) {}
    if (!this.state.admAuthed) return;
    this.nav({ screen: 'adminGate', admAuthed: false, admPass: '', admGateError: message || false, orders: [], ordersStatus: 'idle' });
  }

  async tryAdminGate() {
    if (this.state.admGateBusy) return;
    const pass = this.state.admPass;
    if (!pass) { this.setState({ admGateError: 'הזינו את קוד הצוות.' }); return; }
    this.setState({ admGateBusy: true, admGateError: false });
    let res;
    try {
      res = await this.withTimeout(fetch('/api/admin-check', { method: 'POST', headers: { 'X-Admin-Passcode': pass } }), 15000, 'תם הזמן הקצוב');
    } catch (err) {
      this.setState({ admGateBusy: false, admGateError: 'אין חיבור לשרת כרגע. נסו שוב.' });
      return;
    }
    if (!res.ok) {
      this.setState({
        admGateBusy: false,
        admGateError: res.status === 401 ? 'קוד שגוי, נסו שוב.'
          : res.status === 429 ? 'יותר מדי ניסיונות שגויים. נסו שוב בעוד רבע שעה.'
          : 'שגיאה בבדיקת הקוד (' + res.status + '). נסו שוב.'
      });
      return;
    }
    try { sessionStorage.setItem(ADMIN_PASS_KEY, pass); } catch (e) {}
    if (!this._catalogLoadPromise) this._catalogLoadPromise = this.loadCatalogOverrides();
    const pendingRef = this.state.pendingOrderRef;
    this.state.admGateBusy = false;
    this.nav(pendingRef
      ? { screen: 'admin', admAuthed: true, admPass: '', admTab: 'orders', ordOpenRef: pendingRef, pendingOrderRef: null }
      : { screen: 'admin', admAuthed: true, admPass: '' });
    if (pendingRef) this.loadOrders();
  }

  // ── render ───────────────────────────────────────────────────────────
  render() {
    const s = this.state;
    const html = `
      <div style="flex: 1; min-width: 0">
        <a href="#main" class="skip">דילוג לתוכן הראשי</a>
        ${this.renderHeader()}
        <div id="main" role="main">
          ${s.screen === 'home' ? this.renderHome() : ''}
          ${s.screen === 'category' ? this.renderCategory() : ''}
          ${s.screen === 'product' ? this.renderProductScreen() : ''}
          ${s.screen === 'checkout' ? this.renderCheckout() : ''}
          ${s.screen === 'orderThanks' ? this.renderOrderThanks() : ''}
          ${s.screen === 'access' ? this.renderAccess() : ''}
          ${s.screen === 'terms' ? this.renderTerms() : ''}
          ${s.screen === 'care' ? this.renderCareGuide() : ''}
          ${s.screen === 'careItem' ? this.renderCareItem() : ''}
          ${s.screen === 'shipping' ? this.renderShippingPolicy() : ''}
          ${s.screen === 'adminGate' ? this.renderAdminGate() : ''}
          ${s.screen === 'admin' ? this.renderAdmin() : ''}
        </div>
        ${this.renderFooter()}
      </div>
      ${this.renderCartBar()}
      ${this.renderA11yWidget()}
      ${this.renderProductEditorPanel()}
      ${this.renderOrderPanel()}
      ${this.renderCartAside()}
      ${this.renderNavAside()}
    `;
    this.root.innerHTML = html;
    // The whole app is styled with hardcoded px (including inside clamp()
    // expressions), not rem/em, so scaling the root font-size percentage has
    // no effect on anything. `zoom` scales the actual rendered content —
    // the only reliable way to make "increase text" do something here
    // without rewriting every font-size in the codebase to a relative unit.
    document.documentElement.style.fontSize = s.font + '%';
    this.root.style.zoom = (s.font / 100);
    document.documentElement.style.filter = s.contrast ? 'contrast(1.35) saturate(1.1)' : 'none';
    this.root.setAttribute('data-a11y-links', s.links ? '1' : '0');
    if (s.screen === 'admin' && s.admTab === 'qr') this.mountSiteQr();
  }

  // Photos are shot at whatever aspect the phone gives; the frames on site
  // are 4:5. Rather than crop the file, each photo carries how it should sit
  // in that frame — fill and pan, or show whole. These take a photo entry
  // from a product's images list (or nothing, for the defaults).
  fitOf(img) { return img && img.fit === 'contain' ? 'contain' : 'cover'; }
  posOf(img) { return (img && typeof img.pos === 'string' && img.pos) ? img.pos : '50% 50%'; }
  imgBgStyle(img) { return `background-size: ${this.fitOf(img)}; background-position: ${this.posOf(img)}; background-repeat: no-repeat`; }
  imgTagStyle(img) { return `object-fit: ${this.fitOf(img)}; object-position: ${this.posOf(img)}`; }
  mainImg(p) { return (p && p.images && p.images[0]) || null; }
  // ── shared: product tile ────────────────────────────────────────────
  shape(p) {
    const stock = this.stockOf(p.id);
    return {
      id: p.id, name: p.name, size: p.size, desc: p.desc,
      bg: p.img ? `url('${p.img}')` : 'none',
      bgFraming: this.imgBgStyle(this.mainImg(p)),
      has3d: !!p.embed || !!p.model, noPhoto: !p.img && !p.embed && !p.model,
      stockLabel: stock === 0 ? 'לא זמין' : (stock <= 2 ? 'יחידות אחרונות' : 'זמין במלאי'),
      stockTag: stock === 0 ? 'tag-outline' : (stock <= 2 ? 'tag-accent' : 'tag-neutral'),
      soldOut: stock === 0, inStock: stock > 0,
      priceLabel: this.priceLabel(p)
    };
  }
  priceLabel(p) {
    const pf = this.priceFrom(p);
    // A range already says "it varies", so span every stand instead of "החל מ־".
    if (this.isRange(p)) {
      const adds = this.standsFor(p).map((x) => this.standPrice(x));
      return this.fmtRange(pf.amount, this.priceMaxOf(p) + (adds.length ? Math.max(...adds) : 0));
    }
    return (pf.from ? 'החל מ־' : '') + this.fmt(pf.amount);
  }
  productCard(p, { featured = false } = {}) {
    const sh = this.shape(p);
    return `
      <article style="display: flex; flex-direction: column; gap: ${featured ? '14px' : '13px'}; min-width: 0">
        <div data-act="open" data-id="${p.id}" class="plate" role="img" aria-label="${esc(p.name)}" style="position: relative; aspect-ratio: 4/5; cursor: pointer; min-width: 0; overflow: hidden; background-color: var(--color-neutral-200); background-image: ${sh.bg}; ${sh.bgFraming}">
          ${sh.has3d ? `<span style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--color-neutral-800)">${ICON.cube}<span style="font-family: var(--font-heading); font-size: 13px; letter-spacing: 0.22em">מודל תלת־ממדי</span></span>` : ''}
          ${sh.noPhoto ? `<span style="position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font-heading); font-size: 13px; letter-spacing: 0.22em; color: var(--color-neutral-800)">בצילום</span>` : ''}
        </div>
        <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 12px">
          <h3 style="font-size: 19px; font-weight: 400; min-width: 0"><a href="#" data-act="open" data-id="${p.id}" style="color: inherit">${esc(p.name)}</a></h3>
          <span style="flex: 0 0 auto; white-space: nowrap; font-size: 15px; font-variant-numeric: tabular-nums; color: var(--color-neutral-700)">${sh.priceLabel}</span>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap">
          <span style="display: flex; gap: 6px; flex-wrap: wrap">
            <span class="tag ${sh.stockTag}">${sh.stockLabel}</span>
            ${sh.has3d ? `<span class="tag tag-accent">תלת־ממד</span>` : ''}
          </span>
          ${sh.inStock ? `<button class="btn ${featured ? 'btn-secondary' : 'btn-primary'}" data-act="add" data-id="${p.id}">${featured ? 'הוספה לעגלה' : 'הוספה'}</button>` : ''}
          ${sh.soldOut ? `<button class="btn btn-secondary" disabled>אזל</button>` : ''}
        </div>
      </article>`;
  }

  // ── header / footer / floating chrome ──────────────────────────────
  renderHeader() {
    const s = this.state;
    const logoScale = s.scrolled ? 0.72 : 1;
    return `
    <header style="display: flex; align-items: center; gap: 20px; padding: ${s.scrolled ? '6px' : '10px'} var(--pg); border-bottom: 1px solid var(--color-divider); position: sticky; top: 0; background: var(--color-bg); z-index: 20; transition: padding 0.28s ease, box-shadow 0.28s ease; box-shadow: ${s.scrolled ? '0 1px 0 rgba(35,42,34,0.10), var(--shadow-sm)' : 'none'}">
      <a href="#" data-act="goHome" style="display: flex; align-items: center; gap: 12px; text-decoration: none; color: inherit; flex: 0 0 auto">
        <img src="${LOGO_IMG}" alt="GAYA" style="height: calc(var(--logo-h, 42px) * ${logoScale}); width: auto; display: block; transition: height 0.28s ease">
        <span style="font-family: var(--font-heading); font-size: 20px; font-weight: 400; letter-spacing: 0.12em; overflow: hidden; white-space: nowrap; flex: 0 0 auto; transition: max-width 0.3s ease, opacity 0.24s ease; max-width: ${s.scrolled ? '0px' : '120px'}; opacity: ${s.scrolled ? 0 : 1}">גאיה</span>
      </a>
      <nav style="display: var(--nav-display, flex); gap: 28px; font-size: 15px; margin-inline-start: auto; margin-inline-end: 8px">
        <a href="#" data-act="goHome">דף הבית</a>
        ${CATS.map((c) => `<a href="#" data-act="goCat" data-id="${c.id}">${c.label}</a>`).join('')}
        <a href="#" data-act="goCare">מדריך טיפול</a>
      </nav>
      <a class="btn btn-secondary btn-icon" href="https://wa.me/972507673034" target="_blank" rel="noopener noreferrer" aria-label="פנייה בוואטסאפ" style="margin-inline-start: auto; color: #25D366">${ICON.whatsapp}</a>
      <button class="btn btn-secondary btn-icon" data-act="toggleNav" aria-label="פתיחת תפריט" aria-expanded="${s.navOpen}" style="display: var(--menu-btn-display, none)">${ICON.menu}</button>
      <button class="btn btn-primary" data-act="toggleCart" style="display: var(--cart-btn-display, flex); gap: 8px; white-space: nowrap; padding: 7px 14px; min-height: 0; font-size: 14px">
        ${ICON.bag}<span>עגלה</span><span style="font-variant-numeric: tabular-nums">(${this.cartCount()})</span>
      </button>
    </header>`;
  }

  renderNavAside() {
    const s = this.state;
    return `
    <div data-act="closeNav" aria-hidden="true" style="position: fixed; inset: 0; z-index: 64; background: rgba(24,30,24,0.34); transition: opacity 0.3s ease; display: var(--nav-drawer-display, none); opacity: ${s.navOpen ? 1 : 0}; pointer-events: ${s.navOpen ? 'auto' : 'none'}"></div>
    <aside role="dialog" aria-label="תפריט" style="position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 66; width: min(300px, 84vw); background: var(--color-neutral-100); border-inline-start: 1px solid var(--color-divider); box-shadow: var(--shadow-lg); display: var(--nav-drawer-display, none); transition: transform 0.32s cubic-bezier(0.22,0.61,0.36,1), visibility 0s linear ${s.navOpen ? '0s' : '0.32s'}; transform: ${s.navOpen ? 'translateX(0)' : 'translateX(-105%)'}; visibility: ${s.navOpen ? 'visible' : 'hidden'}">
      <div style="display: flex; align-items: center; justify-content: space-between; padding: 21px 26px; border-bottom: 1px solid var(--color-divider)">
        <span style="font-family: var(--font-heading); font-size: 19px; font-weight: 400; letter-spacing: 0.12em">גאיה</span>
        <button class="btn btn-secondary btn-icon" data-act="closeNav" aria-label="סגירת התפריט">${ICON.close16}</button>
      </div>
      <nav style="display: flex; flex-direction: column; padding: 10px; gap: 2px; font-size: 16px">
        <a href="#" data-act="goHome" style="padding: 15px 16px">דף הבית</a>
        ${CATS.map((c) => `<a href="#" data-act="goCat" data-id="${c.id}" style="padding: 15px 16px">${c.label}</a>`).join('')}
        <a href="#" data-act="goCare" style="padding: 15px 16px">מדריך טיפול</a>
      </nav>
    </aside>`;
  }

  renderFooter() {
    const s = this.state;
    const cartBarShown = !s.open && this.cartCount() > 0 && s.screen !== 'checkout' && s.screen !== 'admin' && s.screen !== 'adminGate';
    return `
    <footer style="padding: clamp(44px, 6vw, 68px) var(--pg) ${cartBarShown ? 'calc(48px + var(--cart-bar-h, 0px))' : '48px'}; border-top: 1px solid var(--color-divider); font-size: 13.5px; color: var(--color-neutral-600)">
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr)); gap: clamp(28px, 4vw, 56px); align-items: start">
        <div style="display: flex; flex-direction: column; gap: 14px; min-width: 0">
          <img src="${LOGO_IMG}" alt="GAYA" style="height: 64px; width: auto; align-self: flex-start; display: block">
          <span style="line-height: 1.8; max-width: 34ch">${esc(s.site.footer)}</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 11px; min-width: 0">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.28em; color: var(--color-accent-700)">חנות</span>
          ${CATS.map((c) => `<a href="#" data-act="goCat" data-id="${c.id}">${c.label}</a>`).join('')}
        </div>
        <div style="display: flex; flex-direction: column; gap: 11px; min-width: 0">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.28em; color: var(--color-accent-700)">מידע</span>
          <a href="#" data-act="goCare">מדריך טיפול</a>
          <a href="#" data-act="goTerms">תקנון, ביטולים ופרטיות</a>
          <a href="#" data-act="goShipping">משלוחים והחזרות</a>
          <a href="#" data-act="goAccess">הצהרת נגישות</a>
        </div>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-top: clamp(30px, 4vw, 46px); padding-top: 20px; border-top: 1px solid var(--color-divider)">
        <span style="font-family: var(--font-heading); font-size: 12px; letter-spacing: 0.16em; color: var(--color-neutral-700)">GAYA · סטודיו צמחים · רחובות</span>
        <span style="display: flex; align-items: center; gap: 14px">
          <span>כל הזכויות שמורות</span>
          <a href="#" data-act="goAdmin" style="font-size: 11px; color: var(--color-neutral-500)">כניסת צוות</a>
        </span>
      </div>
    </footer>`;
  }

  renderCartBar() {
    const s = this.state;
    const shown = !s.open && this.cartCount() > 0 && s.screen !== 'checkout' && s.screen !== 'admin' && s.screen !== 'adminGate';
    return `
    <div style="position: fixed; inset-block-end: 0; inset-inline: 0; z-index: 57; display: var(--cart-bar, none); pointer-events: ${shown ? 'auto' : 'none'}; transform: ${shown ? 'translateY(0)' : 'translateY(105%)'}; transition: transform 0.3s cubic-bezier(0.22,0.61,0.36,1)">
      <button data-act="openCartBar" style="width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 20px calc(14px + env(safe-area-inset-bottom)); min-height: 60px; border: 0; border-top: 1px solid var(--color-accent); background: var(--color-accent-100); box-shadow: 0 -6px 22px rgba(24,30,24,0.12); font-family: var(--font-body); color: var(--color-accent-900); cursor: pointer">
        <span style="display: flex; align-items: center; gap: 11px">
          ${ICON.bagLg}
          <span style="font-size: 15px">לעגלה</span>
          <span style="display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px; border: 1px solid var(--color-accent-700); border-radius: 999px; font-size: 12px; font-variant-numeric: tabular-nums; color: var(--color-accent-900)">${this.cartCount()}</span>
        </span>
        <span style="display: flex; align-items: center; gap: 10px">
          <span style="font-family: var(--font-heading); font-size: 19px; font-variant-numeric: tabular-nums">${this.fmtRange(this.subtotal(), this.subtotalMax())}</span>
          ${ICON.chevronBack}
        </span>
      </button>
    </div>`;
  }

  renderA11yWidget() {
    const s = this.state;
    return `
    <div data-act="closeA11y" aria-hidden="true" style="position: fixed; inset: 0; z-index: 69; background: transparent; display: ${s.a11y ? 'block' : 'none'}"></div>
    <button data-act="toggleA11y" aria-label="תפריט נגישות" aria-expanded="${s.a11y}" class="btn btn-secondary btn-icon" style="position: fixed; inset-inline-end: 18px; bottom: var(--a11y-b, 18px); z-index: 70; width: 46px; height: 46px; border-radius: 999px; background: var(--color-bg); box-shadow: var(--shadow-md)">${ICON.a11y}</button>
    <aside role="dialog" aria-label="הגדרות נגישות" style="position: fixed; inset-inline-end: 18px; bottom: var(--a11y-p, 74px); z-index: 70; width: 268px; background: var(--color-bg); border: 1px solid var(--color-divider); border-radius: var(--radius-sm); box-shadow: var(--shadow-lg); padding: 18px; display: ${s.a11y ? 'flex' : 'none'}; flex-direction: column; gap: 14px">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px">
        <h2 style="font-size: 17px; font-weight: 400">נגישות</h2>
        <button class="btn btn-secondary btn-icon" data-act="closeA11y" aria-label="סגירת תפריט הנגישות">${ICON.close}</button>
      </div>
      <div style="display: flex; flex-direction: column; gap: 8px">
        <span style="font-size: 12px; letter-spacing: 0.14em; color: var(--color-neutral-600)">גודל טקסט</span>
        <div class="seg">
          <button class="seg-opt" data-act="fontDown" aria-label="הקטנת טקסט">${ICON.minus}</button>
          <span class="seg-opt" style="min-width: 58px; justify-content: center; font-variant-numeric: tabular-nums">${s.font}%</span>
          <button class="seg-opt" data-act="fontUp" aria-label="הגדלת טקסט">${ICON.plus}</button>
        </div>
      </div>
      <button class="btn ${s.contrast ? 'btn-primary' : 'btn-secondary'}" data-act="toggleContrast" aria-pressed="${s.contrast}">ניגודיות גבוהה</button>
      <button class="btn ${s.links ? 'btn-primary' : 'btn-secondary'}" data-act="toggleLinks" aria-pressed="${s.links}">הדגשת קישורים</button>
      <button class="btn btn-ghost" data-act="resetA11y">איפוס</button>
      <hr class="hr" style="margin: 2px 0">
      <a href="#" data-act="goAccess" style="font-size: 13px">הצהרת הנגישות המלאה</a>
    </aside>`;
  }

  subtotal() {
    return this.cartLines().reduce((sum, l) => sum + l.total, 0);
  }

  async submitOrder() {
    const s = this.state;
    if (this.cartCount() === 0 || s.orderSubmitting) return;
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const name = val('f-name');
    const phone = val('f-phone');
    const email = val('f-email');
    const address = val('f-addr');
    const city = val('f-city');
    const zip = val('f-zip');
    const note = val('f-note');
    const pickup = s.method === 'pickup';

    if (!name || !phone) {
      this.setState({ orderError: 'נא למלא שם מלא וטלפון.' });
      return;
    }
    if (!pickup && (!address || !city)) {
      this.setState({ orderError: 'נא למלא כתובת ועיר למשלוח, או לבחור באיסוף עצמי.' });
      return;
    }
    if (!pickup && !DELIVERY_CITIES.includes(city)) {
      this.setState({ orderError: 'העיר שהוזנה אינה באזור החלוקה שלנו (מאשקלון ועד נתניה). ניתן לבחור עיר מהרשימה, או לעבור לאיסוף עצמי.' });
      return;
    }

    const subtotal = this.subtotal();
    const freeShip = subtotal >= 600;
    const shipping = pickup || freeShip ? 0 : 39;
    // Range lines send their low end as price plus priceMax; the server
    // derives the range totals from these.
    const items = this.cartLines().map((l) => {
      const it = { id: l.key, name: this.lineName(l), qty: l.qty, price: l.unit };
      if (this.isRange(l.p)) it.priceMax = this.lineMaxTotal(l) / l.qty;
      return it;
    });

    this.setState({ orderSubmitting: true, orderError: '' });
    try {
      const controller = new AbortController();
      const abortT = setTimeout(() => controller.abort(), 20000);
      let res;
      try {
        res = await fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name, phone, email, method: s.method, address, city, zip, note,
            pay: s.pay, items, subtotal, shipping, total: subtotal + shipping
          }),
          signal: controller.signal
        });
      } catch (fetchErr) {
        if (fetchErr && fetchErr.name === 'AbortError') throw new Error('ההזמנה נמשכה יותר מדי זמן — יש לבדוק את החיבור לאינטרנט ולנסות שוב.');
        throw new Error('שגיאת רשת — יש לבדוק את החיבור לאינטרנט ולנסות שוב.');
      } finally {
        clearTimeout(abortT);
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error === 'invalid payload' ? 'חסרים פרטים בטופס — יש לבדוק ולנסות שוב.' : ('שליחת ההזמנה נכשלה (' + res.status + '). ניתן ליצור קשר בוואטסאפ במקום.'));
      }
      const data = await res.json();
      this.setState({ orderSubmitting: false, cart: {}, screen: 'orderThanks', lastOrderId: data.orderId || '' });
      window.scrollTo(0, 0);
    } catch (err) {
      this.setState({ orderSubmitting: false, orderError: err.message || 'שליחת ההזמנה נכשלה. יש לנסות שוב.' });
    }
  }

  renderCartAside() {
    const s = this.state;
    const subtotal = this.subtotal();
    const pickup = s.method === 'pickup';
    const freeShip = subtotal >= 600;
    const shipping = subtotal === 0 || pickup || freeShip ? 0 : 39;
    const lines = this.cartLines();
    const subtotalMax = this.subtotalMax();
    const ranged = subtotalMax > subtotal;
    return `
    <div data-act="closeCart" aria-hidden="true" style="position: fixed; inset: 0; z-index: 58; background: rgba(24,30,24,0.34); transition: opacity 0.3s ease; display: var(--cart-scrim, none); opacity: ${s.open ? 1 : 0}; pointer-events: ${s.open ? 'auto' : 'none'}"></div>
    <aside data-cart="1" style="position: var(--cart-pos, sticky); top: 0; height: 100vh; flex: 0 0 auto; overflow: hidden; border-inline-end: 1px solid var(--color-divider); background: var(--color-neutral-100); transition: width 0.34s cubic-bezier(0.22,0.61,0.36,1), visibility 0s linear ${s.open ? '0s' : '0.34s'}; width: ${s.open ? 'var(--cart-w)' : '0px'}; visibility: ${s.open ? 'visible' : 'hidden'}">
      <div style="width: var(--cart-w); height: 100%; display: flex; flex-direction: column">
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 21px 26px; border-bottom: 1px solid var(--color-divider)">
          <h2 style="font-size: 22px; font-weight: 400">העגלה</h2>
          <button class="btn btn-secondary btn-icon" data-act="closeCart" aria-label="סגירת העגלה">${ICON.close16}</button>
        </div>
        <div style="flex: 1; overflow-y: auto; padding: 0 26px">
          ${lines.length === 0 ? `<div style="padding: 70px 0; text-align: center; color: var(--color-neutral-600); font-size: 14px; line-height: 1.9">העגלה ריקה.<br>אפשר להתחיל בכריכה אחת.</div>` : ''}
          ${lines.map((l) => `
          <div style="display: grid; grid-template-columns: 62px 1fr; gap: 16px; padding: 20px 0; border-bottom: 1px solid var(--color-divider)">
            <div style="width: 62px; height: 78px; border: 1px solid var(--color-divider); background-color: var(--color-surface); ${l.p.img ? `background-image: url('${esc(l.p.img)}'); ${this.imgBgStyle(this.mainImg(l.p))}` : ''}"></div>
            <div style="display: flex; flex-direction: column; gap: 7px">
              <div style="display: flex; justify-content: space-between; gap: 10px; align-items: baseline">
                <span style="font-family: var(--font-heading); font-size: 16px">${esc(l.name)}</span>
                <span style="font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--color-neutral-700)">${this.lineLabel(l)}</span>
              </div>
              ${l.stand ? `<span style="font-size: 13px; color: var(--color-neutral-600)">סטנד ${esc(l.stand.label)}</span>` : ''}
              ${l.color ? `<span class="cart-color">${this.potSwatch(l.color, 'cart-color')}כד ${esc(l.color.label)}</span>` : ''}
              <div style="display: flex; align-items: center; gap: 14px; margin-top: 3px">
                <div class="seg">
                  <button class="seg-opt" data-act="qtyDec" data-id="${esc(l.key)}" aria-label="הפחתה">${ICON.minus15}</button>
                  <span class="seg-opt" style="min-width: 34px; justify-content: center; font-variant-numeric: tabular-nums">${l.qty}</span>
                  <button class="seg-opt" data-act="qtyInc" data-id="${esc(l.key)}" aria-label="הוספה">${ICON.plus15}</button>
                </div>
                <button class="btn btn-ghost" data-act="qtyRemove" data-id="${esc(l.key)}" style="border: 0; font-size: 13px">הסרה</button>
              </div>
            </div>
          </div>`).join('')}
        </div>
        <div style="border-top: 1px solid var(--color-divider); padding: 22px 26px 26px; display: flex; flex-direction: column; gap: 12px">
          <div style="display: flex; justify-content: space-between; font-size: 14px; color: var(--color-neutral-700)"><span>משלוח</span><span style="font-variant-numeric: tabular-nums">${subtotal === 0 ? '—' : (pickup ? 'איסוף' : (freeShip ? 'חינם' : this.fmt(39)))}</span></div>
          <div style="display: flex; justify-content: space-between; align-items: baseline">
            <span style="font-size: 15px">${ranged ? 'סה״כ משוער' : 'סה״כ'}</span>
            <span style="font-family: var(--font-heading); font-size: 26px; font-variant-numeric: tabular-nums; white-space: nowrap">${this.fmtRange(subtotal + shipping, subtotalMax + shipping)}</span>
          </div>
          ${ranged ? `<p style="margin: 0; font-size: 12px; line-height: 1.7; color: var(--color-accent-700)">המחיר הסופי למוצרים בטווח מחיר ייקבע בתיאום איתכם.</p>` : ''}
          <p style="margin: 0; font-size: 12px; line-height: 1.7; color: var(--color-neutral-600)">${subtotal === 0 ? 'משלוח חינם בהזמנה מעל 600 ₪.' : (pickup ? 'איסוף מהסטודיו ברחובות, בלי עלות משלוח.' : (freeShip ? 'המשלוח כלול בהזמנה.' : 'עוד ' + this.fmt(600 - subtotal) + ' למשלוח חינם.'))}</p>
          <button class="btn btn-primary btn-block" data-act="goCheckout" style="min-height: 46px">המשך להזמנה</button>
        </div>
      </div>
    </aside>`;
  }

  // ── HOME ─────────────────────────────────────────────────────────────
  renderHome() {
    const s = this.state;
    const site = s.site;
    const cat = catInfo(s.cat).id;
    const all = this.catalog();
    const sized = this.sizeFilter(cat, all.filter((p) => catOf(p) === cat));
    const catItems = sized.items;
    return `
    <div data-screen-label="בית">
      <section style="position: relative; min-height: var(--hero-min-h, 92vh); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--hero-gap, clamp(30px, 5vh, 56px)); padding: var(--hero-pad, clamp(56px, 10vh, 120px) var(--pg) clamp(48px, 8vh, 92px)); text-align: center; background: var(--color-bg); border-bottom: 1px solid var(--color-divider)">
        <img src="${LOGO_IMG}" alt="GAYA — styled by nature" style="width: var(--hero-logo-w, clamp(200px, 26vw, 340px)); height: auto; display: block">
        <div style="display: flex; flex-direction: column; align-items: center; gap: 16px; max-width: 62ch">
          <span style="font-family: var(--font-heading); font-size: 12px; letter-spacing: 0.3em; color: var(--color-accent-700)">${esc(site.heroKicker)}</span>
          <h1 style="font-size: clamp(30px, 3.8vw, 54px); font-weight: 400; line-height: 1.1; text-wrap: pretty; max-width: 22ch">${esc(site.heroTitle)}</h1>
          <hr class="hr" style="width: 64px; margin: 4px 0">
        </div>
      </section>


      <section style="padding: clamp(48px, 7vw, 86px) var(--pg); border-bottom: 1px solid var(--color-divider); max-width: 1180px; margin-inline: auto">
        <div style="display: flex; align-items: baseline; gap: 18px; margin-bottom: 34px">
          <span aria-hidden="true" style="font-family: var(--font-heading); font-size: clamp(30px, 3.4vw, 46px); font-weight: 300; font-variant-numeric: tabular-nums; line-height: 1; color: color-mix(in srgb, var(--color-accent) 42%, transparent)">I</span>
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">${esc(site.storyKicker)}</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(330px, 100%), 1fr)); gap: clamp(30px, 4vw, 60px); align-items: stretch">
          <div style="display: flex; flex-direction: column; gap: 20px; min-width: 0">
            <h2 style="font-size: clamp(27px, 2.9vw, 38px); font-weight: 400; line-height: 1.16; text-wrap: pretty">${esc(site.storyTitle)}</h2>
            <p style="margin: 0; font-size: 16.5px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">${esc(site.storyIntro)}</p>
            <hr class="hr" style="margin: 2px 0">
            <p style="margin: 0; font-size: 15.5px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">${esc(site.storyFounders)}</p>
            <div class="plate" style="position: relative; flex: 1; max-width: 420px; min-height: clamp(220px, 24vw, 340px); min-width: 0; overflow: hidden"><img src="${STORY_IMG_2}${s.storyImgBust2 ? '?v=' + s.storyImgBust2 : ''}" alt="פינה בסטודיו"></div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 20px; min-width: 0">
            <div class="plate" style="position: relative; max-width: 420px; min-width: 0; overflow: hidden"><img src="${STORY_IMG_1}${s.storyImgBust1 ? '?v=' + s.storyImgBust1 : ''}" alt="הסטודיו של GAYA" style="height: auto"></div>
            <div style="display: flex; flex-direction: column; gap: 12px">
              <h3 style="font-size: 22px; font-weight: 400">${esc(site.kokedamaQ)}</h3>
              <p style="margin: 0; font-size: 15px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">${esc(site.kokedamaA)}</p>
            </div>
          </div>
        </div>
      </section>

      <section style="padding: clamp(44px, 6vw, 68px) var(--pg) 30px; border-top: 1px solid var(--color-divider)">
        <div style="display: flex; align-items: baseline; gap: 18px">
          <span aria-hidden="true" style="font-family: var(--font-heading); font-size: clamp(30px, 3.4vw, 46px); font-weight: 300; font-variant-numeric: tabular-nums; line-height: 1; color: color-mix(in srgb, var(--color-accent) 42%, transparent)">II</span>
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">קטלוג</span>
        </div>
        <div style="display: flex; gap: 10px; margin-top: 20px; padding-bottom: 24px; border-bottom: 1px solid var(--color-divider)">
          ${CATS.map((c) => `<button class="btn ${c.id === cat ? 'btn-primary' : 'btn-secondary'}" data-act="setCat" data-id="${c.id}">${c.label}</button>`).join('')}
          <span style="margin-inline-start: auto; align-self: center; font-size: 13px; color: var(--color-neutral-600); font-variant-numeric: tabular-nums">${catItems.length} ${catItems.length === 1 ? 'פריט' : 'פריטים'}</span>
        </div>
        ${sized.bar}
      </section>

      <section style="padding: 38px var(--pg) 80px">
        <div style="display: grid; grid-template-columns: var(--cards, repeat(auto-fill, minmax(min(230px, 100%), 1fr))); gap: var(--cards-gap, 48px 30px); transition: opacity 0.22s ease; opacity: ${s.fading ? 0 : 1}">
          ${catItems.map((p) => this.productCard(p)).join('')}
        </div>
        ${sized.empty}
      </section>
    </div>`;
  }

  // ── CARE GUIDE (/care) ───────────────────────────────────────────────
  // For someone who already has the plant: pick it, read how to keep it.
  // Same photos as the catalog, but no price or cart — each card leads to
  // the plant's page, where the full care notes live.
  renderCareGuide() {
    const site = this.state.site;
    const all = this.catalog();
    const groups = CATS
      .map((c) => ({ label: c.label, items: all.filter((p) => catOf(p) === c.id) }))
      .filter((g) => g.items.length);
    return `
    <div data-screen-label="מדריך טיפול">
      <section style="padding: clamp(36px, 5vw, 60px) var(--pg) 84px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">מדריך טיפול</span>
        <h1 style="font-size: clamp(30px, 3.4vw, 46px); font-weight: 400; line-height: 1.14; margin-top: 14px; text-wrap: balance">${esc(site.careTitle)}</h1>
        <p style="margin: 12px 0 0; font-size: clamp(16px, 1.3vw, 19px); line-height: 1.6; color: var(--color-neutral-700); text-wrap: balance">${esc(site.careSub)}</p>
        <div style="display: flex; flex-direction: column; gap: clamp(30px, 4vw, 48px); margin-top: clamp(30px, 4vw, 44px)">
          ${groups.map((g) => `
          <div style="display: flex; flex-direction: column; gap: 22px">
            ${groups.length > 1 ? `<h2 style="font-size: 18px; font-weight: 400; padding-bottom: 10px; border-bottom: 1px solid var(--color-divider)">${g.label}</h2>` : ''}
            <div style="display: grid; grid-template-columns: var(--cards, repeat(auto-fill, minmax(min(230px, 100%), 1fr))); gap: var(--cards-gap, 48px 30px)">
              ${g.items.map((p) => this.careCard(p)).join('')}
            </div>
          </div>`).join('')}
        </div>
      </section>
    </div>`;
  }
  careCard(p) {
    return `
      <a href="/care/${encodeURIComponent(p.id)}" class="care-card" data-act="openCare" data-id="${esc(p.id)}">
        <span class="plate care-photo" style="background-image: ${p.img ? `url('${esc(p.img)}')` : 'none'}; ${this.imgBgStyle(this.mainImg(p))}">
          ${p.img ? '' : '<span class="care-nophoto">בצילום</span>'}
        </span>
        <span class="care-name">${esc(p.name)}</span>
      </a>`;
  }
  // One plant's care page: its photos, what it is and how to keep it. No
  // price, stand or cart — this is for after the purchase, not the shop.
  renderCareItem() {
    const s = this.state;
    const prod = this.catalog().find((x) => x.id === s.careId);
    if (!prod) return this.renderCareGuide();
    return `
    <div data-screen-label="מדריך טיפול — ${esc(prod.name)}">
      <nav style="padding: 22px var(--pg); font-size: 13px; color: var(--color-neutral-600); display: flex; gap: 8px; align-items: center; flex-wrap: wrap">
        <a href="#" data-act="goHome">בית</a><span style="opacity: 0.5">${ICON.crumb}</span>
        <a href="#" data-act="goCare">מדריך טיפול</a><span style="opacity: 0.5">${ICON.crumb}</span>
        <span>${esc(prod.name)}</span>
      </nav>
      <section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr)); gap: 56px; padding: 12px var(--pg) 80px; align-items: start; max-width: 1180px; margin-inline: auto">
        <div style="display: grid; gap: 14px; min-width: 0">${this.renderGallery(prod)}</div>
        <div style="display: flex; flex-direction: column; gap: 22px; padding-top: 10px">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">מדריך טיפול · ${catInfo(prod.cat).one}</span>
          <h1 style="font-size: clamp(30px, 3.2vw, 44px); font-weight: 400; line-height: 1.14">${esc(prod.name)}</h1>
          <p style="margin: 0; font-size: 16px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">${esc(prod.desc)}</p>
          <hr class="hr">
          <table class="table">
            <tbody>
              <tr><td style="color: var(--color-neutral-600); width: 34%">גודל</td><td>${esc(prod.size)}</td></tr>
              <tr><td style="color: var(--color-neutral-600)">אור</td><td>${esc(prod.light)}</td></tr>
              <tr><td style="color: var(--color-neutral-600)">השקיה</td><td>${esc(prod.water)}</td></tr>
            </tbody>
          </table>
          <a href="#" data-act="goCare" style="align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; font-size: 14px; margin-top: 6px"><span style="display: block; transform: scaleX(-1)">${ICON.crumb}</span>לכל הצמחים במדריך</a>
        </div>
      </section>
    </div>`;
  }

  // ── CATEGORY ─────────────────────────────────────────────────────────
  renderCategory() {
    const s = this.state;
    const cat = catInfo(s.cat).id;
    const all = this.catalog();
    const sized = this.sizeFilter(cat, all.filter((p) => catOf(p) === cat));
    const catItems = sized.items;
    return `
    <div data-screen-label="קטגוריה">
      <section style="padding: clamp(36px, 5vw, 56px) var(--pg) 30px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">קטלוג</span>
        <h1 style="font-size: clamp(34px, 3.6vw, 48px); font-weight: 400; margin: 14px 0 20px">${esc(catInfo(cat).label)}</h1>
        <div style="display: flex; gap: 10px; margin-top: 10px; padding-bottom: 26px; border-bottom: 1px solid var(--color-divider)">
          ${CATS.map((c) => `<button class="btn ${c.id === cat ? 'btn-primary' : 'btn-secondary'}" data-act="goCat" data-id="${c.id}">${c.label}</button>`).join('')}
          <span style="margin-inline-start: auto; align-self: center; font-size: 13px; color: var(--color-neutral-600); font-variant-numeric: tabular-nums">${catItems.length} ${catItems.length === 1 ? 'פריט' : 'פריטים'}</span>
        </div>
        ${sized.bar}
      </section>
      <section style="padding: 40px var(--pg) 84px">
        <div style="display: grid; grid-template-columns: var(--cards, repeat(auto-fill, minmax(min(230px, 100%), 1fr))); gap: var(--cards-gap, 48px 30px)">
          ${catItems.map((p) => this.productCard(p)).join('')}
        </div>
        ${sized.empty}
      </section>
    </div>`;
  }
  // The boutique size sub-filter, shared by the home catalog and /category:
  // the open category's products narrowed to the chosen size, plus the chips
  // that pick it. The chips show only once at least one boutique product has
  // a size, so an unclassified catalog never offers a filter that empties the
  // grid. Unclassified products are listed under "all" only.
  sizeFilter(cat, items) {
    if (cat !== 'boutique' || !items.some((p) => sizeCatOf(p))) return { items, bar: '', empty: '' };
    const cur = sizeInfo(this.state.catSize) ? this.state.catSize : 'all';
    const shown = cur === 'all' ? items : items.filter((p) => sizeCatOf(p) === cur);
    const opts = [{ id: 'all', label: 'הכל' }].concat(BOUTIQUE_SIZES);
    return {
      items: shown,
      bar: `
        <div class="size-chips" role="group" aria-label="סינון לפי גודל">
          ${opts.map((o) => `<button class="btn btn-sm ${o.id === cur ? 'btn-primary' : 'btn-secondary'}" data-act="setCatSize" data-id="${o.id}" aria-pressed="${o.id === cur}">${o.label}</button>`).join('')}
        </div>`,
      empty: shown.length ? '' : `<p style="margin: 0; font-size: 15px; color: var(--color-neutral-600)">אין כרגע עציצים בגודל הזה.</p>`
    };
  }

  // Photo + arrows + thumbnails, shared by the product page and the care
  // page. Both show one product at a time, so they share the prodImg index.
  renderGallery(prod) {
    const s = this.state;
    const imgs = prod.images;
    const idx = Math.min(s.prodImg || 0, Math.max(0, imgs.length - 1));
    const cur = imgs[idx];
    return `
          <div class="plate" style="position: relative; aspect-ratio: 4/5; max-width: 420px; min-width: 0; overflow: hidden; background: var(--color-neutral-200)">
            ${cur ? `<img src="${esc(cur.url)}" alt="${esc(prod.name)}${imgs.length > 1 ? ` — תמונה ${idx + 1} מתוך ${imgs.length}` : ''}" style="${this.imgTagStyle(cur)}">` : `<span style="position:absolute; inset:0; display:grid; place-items:center; font-family: var(--font-heading); font-size: 13px; letter-spacing: 0.22em; color: var(--color-neutral-800)">בצילום</span>`}
            ${imgs.length > 1 ? `
            <button class="gal-nav" data-act="prodImgStep" data-step="-1" aria-label="התמונה הקודמת" style="inset-inline-start: 10px"><span style="display: block; transform: scaleX(-1)">${ICON.crumb}</span></button>
            <button class="gal-nav" data-act="prodImgStep" data-step="1" aria-label="התמונה הבאה" style="inset-inline-end: 10px">${ICON.crumb}</button>
            <span class="gal-count" aria-hidden="true">${idx + 1} / ${imgs.length}</span>` : ''}
          </div>
          ${imgs.length > 1 ? `
          <div style="display: flex; gap: 8px; flex-wrap: wrap; max-width: 420px">
            ${imgs.map((im, i) => `<button class="gal-thumb${i === idx ? ' is-on' : ''}" data-act="prodImg" data-id="${i}" aria-label="תמונה ${i + 1}" aria-pressed="${i === idx}" style="background-image: url('${esc(im.url)}'); ${this.imgBgStyle(im)}"></button>`).join('')}
          </div>` : ''}`;
  }
  // ── PRODUCT ──────────────────────────────────────────────────────────
  renderProductScreen() {
    const s = this.state;
    const all = this.catalog();
    const prod = all.find((x) => x.id === s.prod) || CATALOG[0];
    const stock = this.stockOf(prod.id);
    const stockLabel = stock === 0 ? 'לא זמין' : (stock <= 2 ? 'יחידות אחרונות' : 'זמין במלאי');
    const stockTag = stock === 0 ? 'tag-outline' : (stock <= 2 ? 'tag-accent' : 'tag-neutral');
    const relPool = all.filter((p) => p.id !== prod.id && p.light === prod.light);
    const related = relPool.slice()
      .sort((a, b) => (a.water === prod.water ? 0 : 1) - (b.water === prod.water ? 0 : 1))
      .slice(0, 3);
    if (prod.model) this.loadModelViewer().catch(() => {});
    const stands = this.standsFor(prod);
    const stand = this.selectedStand(prod);
    const unitPrice = prod.price + this.standPrice(stand);
    const colors = this.colorsFor(prod);
    const color = this.selectedColor(prod);
    const unitMax = this.priceMaxOf(prod) + this.standPrice(stand);
    const desc = prod.desc;
    const sizeCls = sizeInfo(sizeCatOf(prod));
    return `
    <div data-screen-label="מוצר">
      <nav style="padding: 22px var(--pg); font-size: 13px; color: var(--color-neutral-600); display: flex; gap: 8px; align-items: center">
        <a href="#" data-act="goHome">בית</a><span style="opacity: 0.5">${ICON.crumb}</span>
        <a href="#" data-act="goCatFromProduct">${catInfo(prod.cat).label}</a><span style="opacity: 0.5">${ICON.crumb}</span>
        ${sizeCls ? `<a href="#" data-act="goCat" data-id="boutique" data-size="${sizeCls.id}">${sizeCls.short}</a><span style="opacity: 0.5">${ICON.crumb}</span>` : ''}
        <span>${esc(prod.name)}</span>
      </nav>
      <section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr)); gap: 56px; padding: 12px var(--pg) 80px; align-items: start; max-width: 1180px; margin-inline: auto">
        <div style="display: grid; gap: 14px; min-width: 0">
          ${prod.model ? `
          <div class="plate" style="position: relative; aspect-ratio: 4/5; max-width: 420px; min-width: 0; overflow: hidden">
            <model-viewer src="${esc(prod.model)}" alt="${esc(prod.name)} — סריקה תלת־ממדית" camera-controls auto-rotate loading="eager" interaction-prompt="none" interpolation-decay="200" shadow-intensity="1" style="position: absolute; inset: 0; width: 100%; height: 100%; background: var(--color-neutral-200); display: block"></model-viewer>
          </div>
          <p style="margin: 0; font-size: 13px; line-height: 1.75; color: var(--color-neutral-600)">סריקה תלת־ממדית — מסתובבת לבד, ואפשר לגרור כדי לסובב ידנית.</p>
          ` : prod.embed ? `
          <div class="plate" style="position: relative; aspect-ratio: 4/5; max-width: 420px; min-width: 0; overflow: hidden">
            <iframe src="${prod.embed}" title="${esc(prod.name)} — סריקה תלת־ממדית" allow="fullscreen; xr-spatial-tracking" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" loading="lazy" style="position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block"></iframe>
          </div>
          <p style="margin: 0; font-size: 13px; line-height: 1.75; color: var(--color-neutral-600)">סריקה תלת־ממדית — מסתובבת לבד, ואפשר לגרור כדי לסובב ידנית.</p>
          ` : `
          ${this.renderGallery(prod)}`}
        </div>

        <div style="display: flex; flex-direction: column; gap: 22px; padding-top: 10px">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">${catInfo(prod.cat).kicker}</span>
          <h1 style="font-size: clamp(30px, 3.2vw, 44px); font-weight: 400; line-height: 1.14">${esc(prod.name)}</h1>
          <span style="display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap">
            <span style="font-size: 24px; font-family: var(--font-heading); font-variant-numeric: tabular-nums">${this.fmtRange(unitPrice, unitMax)}</span>
            <span class="tag ${stockTag}">${stockLabel}</span>
          </span>
          ${unitMax > unitPrice ? `<p style="margin: -12px 0 0; font-size: 13px; line-height: 1.7; color: var(--color-neutral-600)">המחיר הסופי ייקבע בתיאום איתכם לאחר ההזמנה.</p>` : ''}
          <p style="margin: 0; font-size: 16px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">${esc(desc)}</p>
          <hr class="hr">
          <table class="table">
            <tbody>
              ${sizeCls ? `<tr><td style="color: var(--color-neutral-600); width: 34%">קטגוריית גודל</td><td>${sizeCls.one}</td></tr>` : ''}
              <tr><td style="color: var(--color-neutral-600); width: 34%">גודל</td><td>${esc(prod.size)}</td></tr>
              <tr><td style="color: var(--color-neutral-600)">אור</td><td>${esc(prod.light)}</td></tr>
              <tr><td style="color: var(--color-neutral-600)">השקיה</td><td>${esc(prod.water)}</td></tr>
              ${stands.length ? `<tr><td style="color: var(--color-neutral-600); vertical-align: top; padding-top: 15px">גודל הסטנד לבחירה</td><td>
                <div class="stand-opts" role="radiogroup" aria-label="גודל הסטנד">
                  ${stands.map((x) => `<button class="stand-opt" role="radio" aria-checked="${!!stand && stand.id === x.id}" data-act="pickStand" data-id="${esc(x.id)}">${esc(x.label)}${this.standPrice(x) ? `<span class="stand-add">+${this.fmt(this.standPrice(x))}</span>` : ''}</button>`).join('')}
                </div>
              </td></tr>` : ''}
              ${colors.length ? `<tr><td style="color: var(--color-neutral-600); vertical-align: top; padding-top: 15px">צבע הכד</td><td>
                <div class="stand-opts" role="radiogroup" aria-label="צבע הכד">
                  ${colors.map((c) => `<button class="stand-opt color-opt" role="radio" aria-checked="${!!color && color.id === c.id}" data-act="pickColor" data-id="${esc(c.id)}">${this.potSwatch(c, 'color-opt')}${esc(c.label)}</button>`).join('')}
                </div>
                ${color && this.potImg(color) ? `<figure class="pot-preview"><img src="${this.potImg(color)}" alt="הכד בצבע ${esc(color.label)}"><figcaption>כד ${esc(color.label)}</figcaption></figure>` : ''}
              </td></tr>` : ''}
            </tbody>
          </table>
          <div style="display: flex; gap: 12px; align-items: center; margin-top: 6px">
            ${stock > 0 ? `<button class="btn btn-primary" data-act="addCurrent" style="flex: 1; min-height: 46px">הוספה לעגלה</button>` : `<button class="btn btn-secondary" disabled style="flex: 1; min-height: 46px">אזל מהמלאי</button>`}
            <button class="btn btn-secondary" data-act="goCatFromProduct" style="min-height: 46px">לקטלוג</button>
          </div>
          <p style="margin: 0; font-size: 13px; color: var(--color-neutral-600)">משלוח חינם בהזמנה מעל 600 ₪ · עד חמישה ימי עסקים</p>
          ${related.length > 0 ? `
          <div style="display: flex; flex-direction: column; gap: 16px; padding-top: 8px">
            <div style="display: flex; align-items: baseline; gap: 14px; padding-bottom: 10px; border-bottom: 1px solid var(--color-divider)">
              ${ICON.dot}
              <h2 style="font-size: 19px; font-weight: 400">צמחים באותם תנאים</h2>
            </div>
            <p style="margin: 0; font-size: 13.5px; line-height: 1.8; color: var(--color-neutral-700)">כולם מבקשים ${esc(prod.light)} — אפשר להעמיד אותם באותה פינה. קצב ההשקיה מצוין מתחת לכל אחד.</p>
            <div style="display: grid; grid-template-columns: var(--rel, repeat(3, minmax(0, 1fr))); gap: 14px">
              ${related.map((r) => `
              <article style="display: flex; flex-direction: column; gap: 9px; min-width: 0">
                <div data-act="open" data-id="${r.id}" class="plate" role="img" aria-label="${esc(r.name)}" style="position: relative; aspect-ratio: 1; cursor: pointer; min-width: 0; overflow: hidden; background-color: var(--color-neutral-200); background-image: ${r.img ? `url('${r.img}')` : 'none'}; ${this.imgBgStyle(this.mainImg(r))}">
                  ${!r.img && !r.embed && !r.model ? `<span style="position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font-heading); font-size: 12px; letter-spacing: 0.2em; color: var(--color-neutral-800)">בצילום</span>` : ''}
                  ${r.embed || r.model ? `<span style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: var(--color-neutral-800)">${ICON.cubeSm}<span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.18em">תלת־ממד</span></span>` : ''}
                </div>
                <a href="#" data-act="open" data-id="${r.id}" style="font-size: 14px; line-height: 1.5; color: inherit">${esc(r.name)}</a>
                <span style="font-size: 13px; font-variant-numeric: tabular-nums; color: var(--color-neutral-700)">${this.priceLabel(r)}</span>
                <span style="font-size: 12px; line-height: 1.5; color: var(--color-neutral-700)">${esc(r.water)}</span>
              </article>`).join('')}
            </div>
          </div>` : ''}
        </div>
      </section>
    </div>`;
  }

  // ── CHECKOUT ─────────────────────────────────────────────────────────
  renderCheckout() {
    const subtotal = this.subtotal();
    const subtotalMax = this.subtotalMax();
    const ranged = subtotalMax > subtotal;
    const lines = this.cartLines().map((l) => ({ name: this.lineName(l), qty: l.qty, lineLabel: this.lineLabel(l),
      waRange: this.lineMaxTotal(l) > l.total ? this.rangeText(l.total, this.lineMaxTotal(l)) : '' }));
    // Checkout doesn't collect real payment yet (no סליקה set up) — routing
    // straight to WhatsApp instead of the old order form avoids customers
    // thinking they've completed a real purchase.
    const waText = ['שלום! אשמח להזמין מ-GAYA:', '', ...lines.map((l) => `${l.name} × ${l.qty}${l.waRange ? ` (טווח מחיר: ${l.waRange})` : ''}`), '',
      ranged ? `סה"כ משוער: ${this.rangeText(subtotal, subtotalMax)}` : `סה"כ: ${this.fmt(subtotal)}`,
      ...(ranged ? ['(המחיר הסופי למוצרים בטווח מחיר ייקבע בתיאום איתכם)'] : []), '', '(פרטי משלוח/איסוף ותשלום נתאם כאן)'].join('\n');
    const waHref = 'https://wa.me/972507673034?text=' + encodeURIComponent(waText);
    return `
    <div data-screen-label="סיום ההזמנה">
      <section style="padding: clamp(36px, 5vw, 56px) var(--pg) 90px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); gap: 64px; align-items: start">
        <div style="display: flex; flex-direction: column; gap: 22px">
          <div>
            <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">סיום ההזמנה</span>
            <h1 style="font-size: clamp(30px, 3.2vw, 44px); font-weight: 400; margin-top: 14px">נשלים את זה יחד בוואטסאפ</h1>
            <p style="margin: 10px 0 0; font-size: 15px; line-height: 1.85; color: var(--color-neutral-700)">האתר עדיין לא מחובר למערכת סליקה, ולכן לא ניתן להשלים כאן תשלום. לוחצים על הכפתור למטה — ההודעה תיפתח בוואטסאפ עם פרטי העגלה שלך כבר בפנים, ואנחנו נתאם איתך משלוח/איסוף ותשלום ישירות.</p>
          </div>
          <a class="btn btn-primary btn-block" href="${waHref}" target="_blank" rel="noopener noreferrer" style="min-height: 50px; gap: 10px; font-size: 16px">${ICON.whatsapp}<span>פנייה בוואטסאפ להשלמת ההזמנה</span></a>
          <p style="margin: 0; font-size: 13px; color: var(--color-neutral-600)">אפשר גם בטלפון: <a href="tel:0507673034" style="color: inherit">050-7673034</a></p>
        </div>

        <aside class="card" style="padding: clamp(20px, 3vw, 30px); gap: 18px; position: sticky; top: 100px">
          <span class="card-kicker">סיכום</span>
          <h3 style="font-size: 24px; font-weight: 400">${this.cartCount()} פריטים בהזמנה</h3>
          <hr class="hr" style="margin: 0">
          ${lines.map((l) => `
          <div style="display: flex; justify-content: space-between; gap: 14px; font-size: 14px; line-height: 1.6">
            <span>${esc(l.name)} <span style="color: var(--color-neutral-600)">× ${l.qty}</span></span>
            <span style="font-variant-numeric: tabular-nums; white-space: nowrap">${l.lineLabel}</span>
          </div>`).join('')}
          <hr class="hr" style="margin: 0">
          <div style="display: flex; justify-content: space-between; align-items: baseline; padding-top: 6px">
            <span style="font-size: 16px">${ranged ? 'ביניים משוער' : 'ביניים'}</span>
            <span style="font-family: var(--font-heading); font-size: 28px; font-variant-numeric: tabular-nums; white-space: nowrap">${this.fmtRange(subtotal, subtotalMax)}</span>
          </div>
          ${ranged ? `<p style="margin: 0; font-size: 12px; line-height: 1.7; color: var(--color-accent-700)">המחיר הסופי למוצרים בטווח מחיר ייקבע בתיאום איתכם.</p>` : ''}
          <p style="margin: 0; font-size: 12px; line-height: 1.7; color: var(--color-neutral-600)">משלוח/איסוף נסגר בוואטסאפ. כל כריכה נבדקת ביד לפני האריזה.</p>
        </aside>
      </section>
    </div>`;
  }

  // ── ORDER THANKS ─────────────────────────────────────────────────────
  renderOrderThanks() {
    const s = this.state;
    return `
    <div data-screen-label="בקשה נשלחה" style="display: flex; align-items: center; justify-content: center; min-height: 60vh; padding: 40px var(--pg)">
      <div class="card" style="max-width: 460px; width: 100%; padding: clamp(28px, 4vw, 40px); gap: 18px; text-align: center; align-items: center">
        <span class="card-kicker">תודה</span>
        <h1 style="font-size: clamp(26px, 3vw, 34px); font-weight: 400; margin: 0">בקשת ההזמנה שלך התקבלה</h1>
        <p style="margin: 0; font-size: 15px; line-height: 1.9; color: var(--color-neutral-700)">ניצור איתך קשר בהקדם לתיאום התשלום והאספקה. אם משהו דחוף — אפשר לפנות אלינו גם בוואטסאפ.</p>
        ${s.lastOrderId ? `<p style="margin: 0; font-size: 13px; color: var(--color-neutral-600)">מספר הבקשה: ${esc(s.lastOrderId)}</p>` : ''}
        <button class="btn btn-primary" data-act="goHome" style="margin-top: 8px">חזרה לחנות</button>
      </div>
    </div>`;
  }

  // ── ACCESSIBILITY STATEMENT ──────────────────────────────────────────
  renderAccess() {
    return `
    <div data-screen-label="הצהרת נגישות">
      <section style="padding: clamp(36px, 5vw, 60px) var(--pg) 84px; max-width: 760px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">נגישות</span>
        <h1 style="font-size: clamp(30px, 3.4vw, 44px); font-weight: 400; margin: 14px 0 26px">הצהרת נגישות</h1>
        <div style="display: flex; flex-direction: column; gap: 22px; font-size: 15.5px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">
          <p style="margin: 0">GAYA רואה בנגישות האתר חלק מהשירות. האתר נבנה בהתאם לתקן הישראלי 5568 ברמת AA, המבוסס על הנחיות WCAG 2.0 של ארגון W3C, ובהתאם לתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), תשע״ג-2013.</p>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">מה הונגש באתר</h2>
            <ul style="margin: 0; padding-inline-start: 20px; display: flex; flex-direction: column; gap: 7px">
              <li>ניווט מלא במקלדת, עם קישור דילוג לתוכן הראשי וסימון מיקוד ברור.</li>
              <li>מבנה כותרות היררכי, אזורי תוכן מסומנים וטקסט חלופי לתמונות.</li>
              <li>ניגודיות צבע בהתאם לתקן, וטקסט הניתן להגדלה עד 150% בלי אובדן תוכן.</li>
              <li>תפריט נגישות בפינת המסך: הגדלת טקסט, ניגודיות גבוהה והדגשת קישורים.</li>
              <li>כיבוד העדפת המשתמש להפחתת אנימציות במערכת ההפעלה.</li>
              <li>האתר נבדק בדפדפנים Chrome, Safari ו־Firefox, בשולחן עבודה ובנייד.</li>
            </ul>
          </div>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">התאמות בסטודיו</h2>
            <p style="margin: 0">GAYA היא חנות מקוונת, והסטודיו ברחובות הוא מרחב עבודה פנימי שאינו פתוח לקהל ואינו מארח ביקורי לקוחות. הדרך היחידה להגיע אליו פיזית היא איסוף עצמי בתיאום מראש בלבד, ולכן המקום אינו מותאם נגישות פיזית (אין חניית נכים ייעודית, גישה לכיסא גלגלים או שירותים נגישים). לקוח הזקוק להתאמה לצורך איסוף מוזמן לפנות אלינו מראש, ונשמח למצוא פתרון מתאים — לרבות משלוח עד הבית במקום איסוף עצמי.</p>
          </div>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">מגבלות ידועות</h2>
            <p style="margin: 0">חלק מהתמונות באתר מקורן בצילומי הסטודיו ומתווסף להן תיאור חלופי באופן שוטף. אם נתקלתם בתוכן שאינו נגיש, נשמח לדעת ונטפל בו.</p>
          </div>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">פנייה בנושא נגישות</h2>
            <p style="margin: 0">רכז הנגישות: גיל · טלפון: 050-7673034 · דואר אלקטרוני: giljabes22@gmail.com. נשיב לכל פנייה בתוך שני ימי עסקים.</p>
          </div>
          <p style="margin: 0; font-size: 13.5px; color: var(--color-neutral-600)">ההצהרה עודכנה בתאריך [להשלים].</p>
        </div>
      </section>
    </div>`;
  }

  // ── TERMS / RETURNS / PRIVACY ───────────────────────────────────────
  renderTerms() {
    return `
    <div data-screen-label="תקנון">
      <section style="padding: clamp(36px, 5vw, 60px) var(--pg) 84px; max-width: 760px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">מידע משפטי</span>
        <h1 style="font-size: clamp(30px, 3.4vw, 44px); font-weight: 400; margin: 14px 0 26px">תקנון, ביטולים ופרטיות</h1>
        <div style="display: flex; flex-direction: column; gap: 24px; font-size: 15.5px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">כללי</h2><p style="margin: 0">האתר בבעלות בעלת האתר ומנוהל על ידה, ומשמש כחנות מקוונת לרכישת מוצרי הסטודיו על ידי ציבור הגולשים. תנאי מוקדם לכל טיפול בהזמנה הוא קבלת אישור חברת האשראי לעסקה. תקנון זה חל על כל רכישה באתר ומהווה חוזה מחייב בין הרוכש לבין בעלת האתר; רכישת מוצר או שירות באתר מהווה אישור לקריאתו ולהסכמה לתוכנו. לבעלת האתר שמורה הזכות הבלעדית לסרב להזמנה, לבטלה או למנוע שימוש מצרכן, לפי שיקול דעתה ובלי הודעה מוקדמת. כל מזמין מתחייב למסור פרטים מדויקים ואישיים בלבד. בעלת האתר רשאית לשנות תקנון זה בכל עת, לפי שיקול דעתה.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">פרטי העוסק</h2><p style="margin: 0">גאיה, מס׳ עוסק 300286986, כתובת: הדגניות 27, רחובות. טלפון: 050-7673034. דואר אלקטרוני: giljabes22@gmail.com.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">מחירים ותשלום</h2><p style="margin: 0">כל המחירים באתר בשקלים חדשים וכוללים מע״מ כדין. האתר אינו גובה תשלום במעמד ההזמנה — לאחר שליחת פרטי העגלה דרך וואטסאפ, ניצור איתך קשר לתיאום אמצעי התשלום, המשלוח או האיסוף. ההזמנה תיחשב סופית רק לאחר תיאום ואישור בפועל מול נציג/ת GAYA.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">ביצוע ההזמנה</h2><p style="margin: 0">על הלקוח למלא את מלוא פרטיו האישיים — שם מלא, כתובת, דואר אלקטרוני, טלפון ופרטי אמצעי התשלום — באופן ברור ומדויק, כתנאי מוקדם לביצוע הרכישה. יש לוודא שהפרטים נכונים לפני משלוח ההזמנה; שליחתה מהווה אישור לנכונותם. מסירת פרטים כוזבים עלולה להוות עבירה פלילית ולחשוף את המוסר לסעדים הנובעים מכך, פליליים או אזרחיים.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">אספקת המוצרים</h2><p style="margin: 0">התמונות באתר להמחשה בלבד. השלמת הרכישה מותנית בקיום המוצר במלאי בעת סיום ההזמנה. אם הצמח או הפרח המוזמן אינו בעונה, יסופק צמח מקביל; ואם המוצר אזל מהמלאי או שיש בעיה באספקתו, רשאית בעלת האתר להודיע על ביטול ההזמנה בתוך 72 שעות ממועד ההזמנה, בהודעת דואר אלקטרוני או בטלפון. בעלת האתר אינה אחראית למצבם של הצמחים לאחר האספקה — צמחים עלולים לנבול כתוצאה מהעדר טיפול מתאים או מחלוף הזמן בלבד, ואין בכך עילה להחזרתם. פרטי אזורי החלוקה, זמני האספקה ותנאי הנגישות מפורטים בעמוד <a href="#" data-act="goShipping">מדיניות המשלוחים</a>. בעלת האתר לא תהיה אחראית לאיחור באספקה שמקורו באי-תיאום מול הלקוח, במסירת כתובת שגויה או פרטים חסרים, בכוח עליון (ובכלל זה מלחמה, פעולות איבה, מצבי חירום או נזקי טבע) או בגורמים אחרים שאינם בשליטתה.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">ביטול עסקה והחזרות</h2><p style="margin: 0 0 14px">התברר כי הרוכש מוגבל באמצעים, שכרטיס האשראי שלו לא כובד, או שלא פעל להסדרת אישור העסקה — רשאית בעלת האתר לבטל את העסקה ולא תהא חייבת במסירת המוצר, מבלי לגרוע מזכותה לתבוע מהרוכש את התשלומים שהתחייב בהם. בעלת האתר שומרת לעצמה את הזכות להפסיק בכל עת את מכירתו של מוצר מסוים, לבטל מכירה או להפסיק את פעילות האתר כולה — ובכלל זה כאשר לא נקלטו פרטי האשראי או פרטי הרוכש במלואם, כאשר חברת האשראי לא אישרה את העסקה, כאשר הרוכש מוגבל באמצעים, או כאשר בוצעה עסקה שלא כדין.</p><p style="margin: 0">ביטול הזמנה על ידי הרוכש ייעשה בכתב בלבד, ויכלול את פרטיו, מספר תעודת הזהות ומספר ההזמנה או החשבונית. בוטלה ההזמנה לפני שנשלחה, לא יחויב הרוכש בדמי ביטול. מרבית מוצרי האתר — צמחים ופרחים — הם ״טובין פסידים״ כהגדרתם בחוק הגנת הצרכן, תשמ״א-1981, ולכן אינם ניתנים להחזרה או לביטול לאחר קבלתם, לרבות בשל נבילה או התכלות. במקרים החריגים שבהם המוצר אינו טובין פסיד ולא יוצר במיוחד עבור הרוכש בעקבות ההזמנה, ניתן לבטל את הרכישה בהודעה בכתב בתוך 14 יום מקבלתו, להחזירו שלם ובאריזתו המקורית למקום ניהול עסקיה של בעלת האתר, ולקבל החזר בניכוי דמי ביטול בשיעור של 5% ממחיר העסקה או 100 ₪, לפי הנמוך, בהתאם להוראות חוק הגנת הצרכן. דמי המשלוח ישולמו במלואם גם אם ההזמנה טרם התקבלה בפועל, כל עוד יצאה מבית העסק לחברת השילוח.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">שמירה על פרטיות</h2><p style="margin: 0">הפרטים הנאספים בעת ההזמנה — שם, טלפון, דואר אלקטרוני וכתובת — נדרשים לביצוע ההזמנה ולאספקתה בלבד. בעלת האתר נוקטת באמצעי זהירות מקובלים לשמירת סודיות המידע, וכל העברה של פרטי אשראי מהאתר מוצפנת בהתאם לתקן. הפרטים נשמרים בהתאם לחוק הגנת הפרטיות, תשמ״א-1981, ואינם מועברים לצד שלישי ללא הסכמת הלקוח, למעט לספקי המשלוחים והסליקה הדרושים לביצוע ההזמנה. ייתכן שימוש בפרטי הלקוח למשלוח עדכונים על מוצרים חדשים ומבצעים, אלא אם יבקש הלקוח להסירו מרשימת התפוצה. בעלת האתר לא תהיה אחראית לנזק שייגרם כתוצאה מגורמים שאינם בשליטתה, ובכלל זה כוח עליון או מעשה פלילי שיבוצע נגד האתר. האתר משתמש בעוגיות תפעוליות לשמירת תוכן העגלה. לכל פנייה בנושא מידע אישי, כולל בקשת עיון, תיקון או מחיקה: giljabes22@gmail.com.</p></div>
          <div><h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">שיפוט</h2><p style="margin: 0">על תקנון זה יחולו דיני מדינת ישראל, וסמכות השיפוט הייחודית תהיה לבתי המשפט במחוז תל אביב.</p></div>
          <p style="margin: 0; font-size: 13.5px; color: var(--color-neutral-600)">התקנון עודכן בתאריך [להשלים]. הסעיפים בסוגריים מרובעים דורשים השלמה בפרטים האמיתיים לפני עלייה לאוויר.</p>
        </div>
      </section>
    </div>`;
  }

  renderShippingPolicy() {
    return `
    <div data-screen-label="משלוחים והחזרות">
      <section style="padding: clamp(36px, 5vw, 60px) var(--pg) 84px; max-width: 760px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">מידע לפני הזמנה</span>
        <h1 style="font-size: clamp(30px, 3.4vw, 44px); font-weight: 400; margin: 14px 0 26px">מדיניות משלוחים, תנאי רכישה והחזרות</h1>
        <div style="display: flex; flex-direction: column; gap: 28px; font-size: 15.5px; line-height: 1.9; text-align: justify; color: var(--color-neutral-800)">
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">מדיניות משלוחים</h2>
            <ul style="margin: 0; padding-inline-start: 20px; display: flex; flex-direction: column; gap: 10px">
              <li>ניתן לבצע איסוף עצמי, בתיאום מראש, מ-GAYA — ללא תשלום.</li>
              <li>אזור החלוקה של המשלוחים הוא מאשקלון בדרום ועד נתניה בצפון.</li>
              <li>זמני אספקה: באיסוף עצמי — עד 48 שעות. במשלוח — עד 5 ימי עסקים.</li>
              <li>במקרה שמוצר או צבע חסרים, והלקוח מעודכן בכך על ידי הסטודיו ובוחר שלא להחליף לצמח או לצבע אחר — המשלוח יישלח כשהחוסרים יגיעו, בתוספת דמי משלוח בהתאם לעיר המגורים, בטווח שבין 28 ₪ ל־100 ₪.</li>
              <li>עבור "מוצרים כבדים" — עצים, שקי תערובת, שקי טוף ושקי דישון — עלות ההובלה נקבעת בהתאם למשקל המוצרים ולכמות השקים.</li>
              <li>אספקה לאזורים מחוץ לטווח החלוקה מותנית בתיאום מול המשתלה.</li>
              <li>האספקה היא עד לבית הלקוח, ומותנית בנגישות סבירה — לרבות מעלית בבניינים רבי קומות. יש לציין בהערות ההזמנה כל בעיית נגישות, כגון היעדר מעלית; במקרה של אי-נגישות, יתואם עם הלקוח חיוב נוסף בשיחה חוזרת מהמשתלה.</li>
              <li>הזמנות למשרדים, למגדלים או ללקוחות פרטיים שאין בקרבת ביתם חניה מוסדרת — האיסוף ייעשה ישירות מהרכב, אלא אם הלקוח דואג מראש לאישור כניסה או חניה המאפשרים פריקה במקום. ביצוע ההזמנה מהווה הסכמה לתנאי זה.</li>
              <li>לאחר קבלת ההזמנה ניצור קשר במקרה של שינויים, חוסרים או הבדלי צבע, וכן לתיאום מועד האספקה הסופי כשההזמנה מוכנה.</li>
            </ul>
          </div>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">תנאי רכישה</h2>
            <p style="margin: 0">כל טקסט באתר הכתוב בלשון זכר מכוון לנשים ולגברים כאחד. על הרוכש להיות בגיר, בגיל 18 ומעלה, ובעל כרטיס אשראי תקף ופעיל.</p>
          </div>
          <div>
            <h2 style="font-size: 21px; font-weight: 400; margin-bottom: 10px">מדיניות החזרות</h2>
            <p style="margin: 0">מוצרי הסטודיו — צמחים ופרחים — הם ״טובין פסידים״, ולכן אינם ניתנים להחזרה או להחלפה לאחר קבלתם. אין באפשרות הלקוח לטעון לביטול העסקה בשל נבילת הצמח או הפרח, שכן מדובר במוצרים המתכלים מטבעם. פירוט זכות הביטול המלאה, לרבות המקרים החריגים שבהם היא כן חלה, מופיע בעמוד <a href="#" data-act="goTerms">התקנון</a>.</p>
          </div>
        </div>
      </section>
    </div>`;
  }

  // ── ADMIN GATE ───────────────────────────────────────────────────────
  renderAdminGate() {
    const s = this.state;
    return `
    <div data-screen-label="כניסת צוות" style="display: flex; align-items: center; justify-content: center; min-height: 60vh; padding: 40px var(--pg)">
      <div class="card" style="max-width: 360px; width: 100%; padding: clamp(24px, 4vw, 34px); gap: 18px">
        <span class="card-kicker">כניסת צוות</span>
        <h1 style="font-size: 24px; font-weight: 400">אזור ניהול</h1>
        <p style="margin: 0; font-size: 13.5px; line-height: 1.8; color: var(--color-neutral-700)">${s.pendingOrderRef ? 'המסך הזה מיועד לצוות GAYA בלבד. הזינו את קוד הצוות כדי לפתוח את ההזמנה.' : 'המסך הזה מיועד לצוות GAYA בלבד. הזינו את קוד הצוות כדי להמשיך.'}</p>
        <div class="field">
          <label for="adm-pass">קוד צוות</label>
          <input class="input" id="adm-pass" type="password" data-adm-pass="1" value="${esc(s.admPass)}" placeholder="••••••••" autocomplete="off">
        </div>
        ${s.admGateError ? `<p role="alert" style="margin: 0; font-size: 13px; color: var(--color-accent-700)">${esc(s.admGateError === true ? 'קוד שגוי, נסו שוב.' : s.admGateError)}</p>` : ''}
        <button class="btn btn-primary btn-block" data-act="admGateSubmit"${s.admGateBusy ? ' disabled' : ''}>${s.admGateBusy ? 'בודק…' : 'כניסה'}</button>
        <button class="btn btn-ghost" data-act="goHome" style="border: 0">חזרה לחנות</button>
      </div>
    </div>`;
  }

  // ── ADMIN ────────────────────────────────────────────────────────────
  renderAdmin() {
    const s = this.state;
    const all = this.catalog();
    const admTotal = all.length;
    const admUnits = all.reduce((t, p) => t + this.stockOf(p.id), 0);
    const admLow = all.filter((p) => { const q = this.stockOf(p.id); return q > 0 && q <= 2; }).length;
    const admOut = all.filter((p) => this.stockOf(p.id) === 0).length;
    const admNoImg = all.filter((p) => !p.img && !p.embed && !p.model).length;
    return `
    <div data-screen-label="ניהול">
      <section style="padding: clamp(36px, 5vw, 56px) var(--pg) 28px">
        <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.3em; color: var(--color-accent-700)">ניהול</span>
        <h1 style="font-size: clamp(30px, 3.4vw, 44px); font-weight: 400; margin: 14px 0 18px">ניהול</h1>
        <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px">
          ${s.pushStatus === 'enabled'
            ? `<span style="font-size: 13.5px; color: var(--color-neutral-700)">🔔 התראות על הזמנות פעילות במכשיר הזה</span>`
            : `<button class="btn btn-secondary" data-act="enablePush" ${s.pushStatus === 'working' ? 'disabled' : ''}>${s.pushStatus === 'working' ? 'מפעיל…' : 'הפעלת התראות על הזמנות במכשיר הזה'}</button>`}
          ${s.pushError ? `<span style="font-size: 13px; color: var(--color-accent-700)">${esc(s.pushError)}</span>` : ''}
        </div>
        <div style="display: flex; gap: 10px; margin-bottom: 26px; flex-wrap: wrap">
          <button class="btn ${s.admTab === 'products' ? 'btn-primary' : 'btn-secondary'}" data-act="admGoProducts" style="gap: 8px">${ICON.bag}<span>מוצרים ומלאי</span></button>
          <button class="btn ${s.admTab === 'orders' ? 'btn-primary' : 'btn-secondary'}" data-act="admGoOrders" style="gap: 8px">${ICON.calendar}<span>יומן הזמנות</span></button>
          <button class="btn ${s.admTab === 'site' ? 'btn-primary' : 'btn-secondary'}" data-act="admGoSite" style="gap: 8px">${ICON.site}<span>ניהול האתר</span></button>
          <button class="btn ${s.admTab === 'qr' ? 'btn-primary' : 'btn-secondary'}" data-act="admGoQr" style="gap: 8px">${ICON.qr}<span>קוד QR לאתר</span></button>
        </div>
        ${s.admTab === 'products' ? `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(140px, 100%), 1fr)); gap: 14px; padding-bottom: 26px; border-bottom: 1px solid var(--color-divider)">
          <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">פריטים בקטלוג</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${admTotal}</span></div>
          <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">יחידות במלאי</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${admUnits}</span></div>
          <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">מלאי נמוך</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums; color: var(--color-accent-700)">${admLow}</span></div>
          <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">אזל</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${admOut}</span></div>
          <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">חסרה תמונה</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${admNoImg}</span></div>
        </div>` : ''}
      </section>
      ${s.admTab === 'products' ? this.renderAdminProducts() : ''}
      ${s.admTab === 'orders' ? this.renderAdminOrders() : ''}
      ${s.admTab === 'site' ? this.renderAdminSite() : ''}
      ${s.admTab === 'qr' ? this.renderAdminQr() : ''}
    </div>`;
  }

  renderAdminProducts() {
    const s = this.state;
    const all = this.catalog();
    const rows = all.filter((p) => {
      const q = this.stockOf(p.id);
      if (s.admFilter.startsWith('cat:')) return 'cat:' + catOf(p) === s.admFilter;
      if (s.admFilter === 'low') return q <= 2;
      if (s.admFilter === 'new') return !!p.isNew;
      return true;
    });
    return `
    <section style="padding: 0 var(--pg) 30px">
      <div class="card" style="padding: clamp(18px, 2.4vw, 26px); gap: 18px; margin-top: 16px; flex-direction: row; align-items: flex-start; flex-wrap: wrap">
        <div class="plate" style="position: relative; width: 132px; overflow: hidden; flex: 0 0 auto"><img src="${STORY_IMG_1}${s.storyImgBust1 ? '?v=' + s.storyImgBust1 : ''}" alt="תמונת מדור הסטודיו" style="height: auto"></div>
        <div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 8px">
          <span class="card-kicker">מדור הסטודיו</span>
          <h2 style="font-size: 20px; font-weight: 400">התמונה בסיפור העסק</h2>
          <p style="margin: 0; font-size: 13.5px; line-height: 1.8; color: var(--color-neutral-700)">התמונה שמופיעה לצד הסיפור בדף הבית. המסגרת מתאימה את עצמה ליחס של התמונה, כך שהיא מוצגת במלואה — אנכית או לרוחב. את הטקסט עצמו משנים בלשונית ניהול האתר.</p>
          <label class="btn btn-secondary" for="a-story-img-1" style="align-self: flex-start; cursor: pointer; margin-top: 4px; ${s.storyImgStatus1 === 'uploading' ? 'opacity: 0.6; pointer-events: none' : ''}">${s.storyImgStatus1 === 'uploading' ? 'מעלה…' : 'החלפת תמונה'}</label>
          <input type="file" id="a-story-img-1" accept="image/*,.heic,.heif" data-story-img-file="1" style="display: none">
          ${s.storyImgStatus1 === 'done' ? `<p style="margin: 0; font-size: 13px; color: var(--color-accent-700)">התמונה עודכנה — תופיע באתר החי תוך כדקה.</p>` : ''}
          ${s.storyImgStatus1 === 'error' ? `<p style="margin: 0; font-size: 13px; color: #b3261e">${esc(s.storyImgError1)}</p>` : ''}
        </div>
      </div>
      <div class="card" style="padding: clamp(18px, 2.4vw, 26px); gap: 18px; margin-top: 16px; flex-direction: row; align-items: flex-start; flex-wrap: wrap">
        <div class="plate" style="position: relative; width: 168px; aspect-ratio: 3/2; overflow: hidden; flex: 0 0 auto"><img src="${STORY_IMG_2}${s.storyImgBust2 ? '?v=' + s.storyImgBust2 : ''}" alt="פינה בסטודיו"></div>
        <div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 8px">
          <span class="card-kicker">מדור הסטודיו</span>
          <h2 style="font-size: 20px; font-weight: 400">התמונה השנייה בסיפור</h2>
          <p style="margin: 0; font-size: 13.5px; line-height: 1.8; color: var(--color-neutral-700)">התמונה שיושבת מתחת לסיפור, מול ההסבר על הקוקודמה.</p>
          <label class="btn btn-secondary" for="a-story-img-2" style="align-self: flex-start; cursor: pointer; margin-top: 4px; ${s.storyImgStatus2 === 'uploading' ? 'opacity: 0.6; pointer-events: none' : ''}">${s.storyImgStatus2 === 'uploading' ? 'מעלה…' : 'החלפת תמונה'}</label>
          <input type="file" id="a-story-img-2" accept="image/*,.heic,.heif" data-story-img-file="2" style="display: none">
          ${s.storyImgStatus2 === 'done' ? `<p style="margin: 0; font-size: 13px; color: var(--color-accent-700)">התמונה עודכנה — תופיע באתר החי תוך כדקה.</p>` : ''}
          ${s.storyImgStatus2 === 'error' ? `<p style="margin: 0; font-size: 13px; color: #b3261e">${esc(s.storyImgError2)}</p>` : ''}
        </div>
      </div>

      ${s.catalogSyncStatus === 'saving' ? `<p style="margin: 18px 0 0; font-size: 12.5px; color: var(--color-neutral-600)">שומר שינויים…</p>`
        : s.catalogSyncStatus === 'saved' ? `<p style="margin: 18px 0 0; font-size: 12.5px; color: var(--color-accent-700)">נשמר — יופיע לכל המבקרים באתר תוך כדקה.</p>`
        : s.catalogSyncStatus === 'error' ? `<p style="margin: 18px 0 0; font-size: 12.5px; color: #b3261e">${esc(s.catalogSyncError) || 'השמירה נכשלה, השינוי נשאר רק אצלך.'} <button class="btn btn-ghost" data-act="retryCatalogSync" style="border: 0; padding: 0; font-size: 12.5px; text-decoration: underline">לנסות שוב</button></p>`
        : ''}
      <div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; flex-wrap: wrap; padding: 24px 0">
        <div style="display: flex; gap: 10px; flex-wrap: wrap">
          <button class="btn ${s.admFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-act="admShowAll">הכל</button>
          ${CATS.map((c) => `<button class="btn ${s.admFilter === 'cat:' + c.id ? 'btn-primary' : 'btn-secondary'}" data-act="admShowCat" data-id="${c.id}">${c.label}</button>`).join('')}
          <button class="btn ${s.admFilter === 'low' ? 'btn-primary' : 'btn-secondary'}" data-act="admShowLow">מלאי נמוך</button>
          <button class="btn ${s.admFilter === 'new' ? 'btn-primary' : 'btn-secondary'}" data-act="admShowNew">חדשים</button>
        </div>
        <button class="btn btn-primary" data-act="admOpenNew" style="gap: 8px">${ICON.plus15}<span>מוצר חדש</span></button>
      </div>

      <div style="overflow-x: auto; -webkit-overflow-scrolling: touch">
      <table class="table" style="min-width: 680px">
        <thead><tr>
          <th style="text-align: start">מוצר</th><th style="text-align: start">קטגוריה</th><th style="text-align: start">מחיר</th>
          <th style="text-align: start">מלאי</th><th style="text-align: start">מצב</th><th style="text-align: start">תמונה</th><th style="text-align: start">פעולות</th>
        </tr></thead>
        <tbody>
          ${rows.map((p) => {
            const q = this.stockOf(p.id);
            const stateLabel = q === 0 ? 'אזל' : (q <= 2 ? 'מלאי נמוך' : 'במלאי');
            const stateTag = q === 0 ? 'tag-outline' : (q <= 2 ? 'tag-accent' : 'tag-neutral');
            const imgLabel = p.img ? '—' : ((p.embed || p.model) ? 'תלת־ממד' : 'חסרה');
            return `
          <tr>
            <td><span style="display: flex; align-items: center; gap: 12px">
              <span role="img" aria-label="${esc(p.name)}" style="position: relative; width: 40px; height: 50px; flex: 0 0 auto; border: 1px solid var(--color-divider); background-color: var(--color-neutral-200); background-image: ${p.img ? `url('${p.img}')` : 'none'}; ${this.imgBgStyle(this.mainImg(p))}; display: block"></span>
              <span>
                <button data-act="admEdit" data-id="${p.id}" style="background: none; border: 0; padding: 0; font-family: var(--font-body); font-size: inherit; color: inherit; cursor: pointer; text-align: start; text-decoration: underline; text-decoration-color: var(--color-neutral-400)">${esc(p.name)}</button>
                ${p.isNew ? `<span class="tag tag-accent" style="margin-inline-start: 8px">חדש</span>` : ''}
              </span>
            </span></td>
            <td>${catInfo(p.cat).one}${catOf(p) === 'boutique' ? `<span style="display: block; font-size: 12px; color: var(--color-neutral-600)">${sizeCatOf(p) ? sizeInfo(sizeCatOf(p)).one : 'גודל לא מסווג'}</span>` : ''}</td>
            <td style="font-variant-numeric: tabular-nums; white-space: nowrap">${this.priceText(p)}</td>
            <td><span class="seg" style="display: inline-flex">
              <button class="seg-opt" data-act="admDec" data-id="${p.id}" aria-label="הפחתת יחידה">${ICON.minus}</button>
              <span class="seg-opt" style="min-width: 40px; justify-content: center; font-variant-numeric: tabular-nums">${q}</span>
              <button class="seg-opt" data-act="admInc" data-id="${p.id}" aria-label="הוספת יחידה">${ICON.plus}</button>
            </span></td>
            <td><span class="tag ${stateTag}">${stateLabel}</span></td>
            <td>${imgLabel}</td>
            <td><span style="display: flex; gap: 6px">
              <button class="btn btn-secondary btn-icon" data-act="admEdit" data-id="${p.id}" aria-label="עריכת ${esc(p.name)}">${ICON.edit}</button>
              <button class="btn btn-secondary btn-icon" data-act="open" data-id="${p.id}" aria-label="צפייה בחנות ב${esc(p.name)}">${ICON.eye}</button>
            </span></td>
          </tr>`;
          }).join('')}
        </tbody>
      </table>
      </div>
      <p style="margin: 22px 0 0; font-size: 13px; line-height: 1.8; color: var(--color-neutral-600)">שינויי מלאי ומוצרים חדשים נשמרים בזיכרון הדפדפן לצורך התצוגה, וחוזרים לערכי המקור ברענון העמוד. חיבור למערכת אמיתית דורש שרת.</p>
    </section>`;
  }

  renderAdminOrders() {
    const s = this.state;
    const shaped = s.orders.map((o) => {
      const st = this.ordStateOf(o.ref);
      const meta = ORD_STATE[st];
      const qty = o.items.reduce((t, it) => t + it.qty, 0);
      const total = this.ordTotalOf(o);
      return { o, state: st, meta, qty, total, totalMax: total + this.ordRangeExtra(o) };
    });
    const rows = shaped.filter((r) => s.ordFilter === 'all' || r.state === s.ordFilter);
    if (s.ordersStatus === 'loading' || s.ordersStatus === 'idle') {
      return `<section style="padding: 40px var(--pg) 80px"><p style="margin: 0; color: var(--color-neutral-600)">טוען הזמנות…</p></section>`;
    }
    if (s.ordersStatus === 'error') {
      return `<section style="padding: 40px var(--pg) 80px; display: flex; flex-direction: column; gap: 14px; align-items: flex-start">
        <p style="margin: 0; color: var(--color-accent-700)">${esc(s.ordersError)}</p>
        <button class="btn btn-secondary" data-act="admGoOrders">ניסיון נוסף</button>
      </section>`;
    }
    return `
    <section style="padding: 0 var(--pg) 80px">
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 14px; padding-bottom: 26px; border-bottom: 1px solid var(--color-divider)">
        <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">סה״כ הזמנות</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${s.orders.length}</span></div>
        <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">ממתינות לטיפול</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums; color: var(--color-accent-700)">${shaped.filter((r) => r.state !== 'sent').length}</span></div>
        <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">נשלחו</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${shaped.filter((r) => r.state === 'sent').length}</span></div>
        <div class="card" style="padding: 18px; gap: 6px"><span class="card-kicker">מחזור</span><span style="font-family: var(--font-heading); font-size: 30px; font-variant-numeric: tabular-nums">${this.fmtRange(shaped.reduce((t, r) => t + r.total, 0), shaped.reduce((t, r) => t + r.totalMax, 0))}</span></div>
      </div>
      ${s.ordActionError ? `<p style="margin: 14px 0 0; font-size: 13px; color: var(--color-accent-700)">${esc(s.ordActionError)}</p>` : ''}
      <div style="display: flex; gap: 10px; flex-wrap: wrap; padding: 24px 0">
        <button class="btn ${s.ordFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-act="ordShowAll">הכל</button>
        <button class="btn ${s.ordFilter === 'new' ? 'btn-primary' : 'btn-secondary'}" data-act="ordShowNew">חדשות</button>
        <button class="btn ${s.ordFilter === 'prep' ? 'btn-primary' : 'btn-secondary'}" data-act="ordShowPrep">בהכנה</button>
        <button class="btn ${s.ordFilter === 'sent' ? 'btn-primary' : 'btn-secondary'}" data-act="ordShowSent">נשלחו</button>
        <button class="btn btn-ghost" data-act="admGoOrders" style="margin-inline-start: auto">רענון</button>
      </div>
      ${rows.length === 0 ? `<p style="margin: 20px 0; color: var(--color-neutral-600)">${s.orders.length === 0 ? 'עדיין לא התקבלו הזמנות מהאתר.' : 'אין הזמנות בסינון הזה.'}</p>` : `
      <div style="overflow-x: auto; -webkit-overflow-scrolling: touch">
      <table class="table" style="min-width: 680px">
        <thead><tr>
          <th style="text-align: start">הזמנה</th><th style="text-align: start">תאריך</th><th style="text-align: start">לקוח</th><th style="text-align: start">פריטים</th>
          <th style="text-align: start">סכום</th><th style="text-align: start">אספקה</th><th style="text-align: start">מצב</th><th style="text-align: start">פעולות</th>
        </tr></thead>
        <tbody>
          ${rows.map((r) => `
          <tr>
            <td style="font-variant-numeric: tabular-nums">${esc(r.o.ref)}</td>
            <td style="font-variant-numeric: tabular-nums; color: var(--color-neutral-700)">${esc(r.o.date)}</td>
            <td>${esc(r.o.customer)}</td>
            <td style="color: var(--color-neutral-700)">${r.qty}${r.qty === 1 ? ' פריט' : ' פריטים'}</td>
            <td style="font-variant-numeric: tabular-nums; white-space: nowrap">${this.fmtRange(r.total, r.totalMax)}</td>
            <td style="color: var(--color-neutral-700)">${esc(r.o.method)}</td>
            <td><span class="tag ${r.meta.tag}">${r.meta.label}</span></td>
            <td><span style="display: flex; gap: 6px">
              ${r.meta.next ? `<button class="btn btn-secondary" data-act="ordAdvance" data-id="${esc(r.o.ref)}" style="padding: 6px 12px; font-size: 13px; min-height: 0">${r.meta.nextLabel}</button>` : ''}
              <button class="btn btn-secondary btn-icon" data-act="ordOpen" data-id="${esc(r.o.ref)}" aria-label="פרטי הזמנה ${esc(r.o.ref)}">${ICON.eye}</button>
            </span></td>
          </tr>`).join('')}
        </tbody>
      </table>
      </div>`}
      <p style="margin: 22px 0 0; font-size: 13px; line-height: 1.8; color: var(--color-neutral-600)">פרטי ההזמנות ומצבן (חדשה/בהכנה/נשלחה) נשמרים באופן קבוע במאגר פרטי, ולא רק בדפדפן.</p>
    </section>`;
  }

  renderAdminSite() {
    const s = this.state;
    const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return `
    <section style="padding: 0 var(--pg) 80px; max-width: 900px">
      <p style="margin: 0 0 30px; font-size: 15px; line-height: 1.85; text-align: justify; color: var(--color-neutral-800)">שינוי כאן מתעדכן מיד בתצוגה המקדימה שלך, אבל לא נשמר אצל שאר המבקרים עד שלוחצים על "שמירת שינויים". השדות מסודרים לפי המדור שבו הטקסט מוצג.</p>
      <div style="display: flex; flex-direction: column; gap: 34px">
        ${SITE_FIELDS.map((grp, gi) => `
        <div style="display: flex; flex-direction: column; gap: 16px">
          <div style="display: flex; align-items: baseline; gap: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--color-divider)">
            <span aria-hidden="true" style="font-family: var(--font-heading); font-size: 26px; font-weight: 300; line-height: 1; color: color-mix(in srgb, var(--color-accent) 42%, transparent)">${numerals[gi] || String(gi + 1)}</span>
            <h2 style="font-size: 21px; font-weight: 400">${esc(grp.group)}</h2>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 18px">
            ${grp.keys.map(([key, label, kind]) => `
            <div class="field">
              <label for="site-${key}">${esc(label)}</label>
              ${kind === 'line'
                ? `<input class="input" id="site-${key}" data-site-key="${key}" value="${esc(s.site[key])}">`
                : `<textarea class="input" id="site-${key}" data-site-key="${key}" style="min-height: 88px">${esc(s.site[key])}</textarea>`}
            </div>`).join('')}
          </div>
        </div>`).join('')}
        ${this.renderAdminPotColors(numerals[SITE_FIELDS.length] || String(SITE_FIELDS.length + 1))}
      </div>
      <div style="display: flex; gap: 12px; align-items: center; margin-top: 34px; padding-top: 24px; border-top: 1px solid var(--color-divider); flex-wrap: wrap">
        <button class="btn btn-primary" data-act="siteSave">${s.catalogSyncStatus === 'saving' ? 'שומר…' : 'שמירת שינויים'}</button>
        <button class="btn btn-secondary" data-act="goHome">צפייה בדף הבית</button>
        <button class="btn btn-ghost" data-act="siteReset" style="border: 0">החזרה לטקסטים המקוריים</button>
      </div>
      ${s.catalogSyncStatus === 'saving' ? `<p style="margin: 14px 0 0; font-size: 12.5px; color: var(--color-neutral-600)">שומר שינויים…</p>`
        : s.catalogSyncStatus === 'saved' ? `<p style="margin: 14px 0 0; font-size: 12.5px; color: var(--color-accent-700)">נשמר — יופיע לכל המבקרים באתר תוך כדקה.</p>`
        : s.catalogSyncStatus === 'error' ? `<p style="margin: 14px 0 0; font-size: 12.5px; color: #b3261e">${esc(s.catalogSyncError) || 'השמירה נכשלה, השינוי נשאר רק אצלך.'} <button class="btn btn-ghost" data-act="siteSave" style="border: 0; padding: 0; font-size: 12.5px; text-decoration: underline">לנסות שוב</button></p>`
        : ''}
    </section>`;
  }

  // The pot colors boutique customers choose from, edited like a product's
  // stand list and saved with the site texts.
  renderAdminPotColors(numeral) {
    const rows = this.potColorList();
    return `
        <div style="display: flex; flex-direction: column; gap: 16px">
          <div style="display: flex; align-items: baseline; gap: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--color-divider)">
            <span aria-hidden="true" style="font-family: var(--font-heading); font-size: 26px; font-weight: 300; line-height: 1; color: color-mix(in srgb, var(--color-accent) 42%, transparent)">${numeral}</span>
            <h2 style="font-size: 21px; font-weight: 400">צבעי כדים</h2>
          </div>
          ${rows.length ? `
          <div style="display: flex; flex-direction: column; gap: 8px; max-width: 520px">
            <div class="pot-color-row" style="font-size: 12px; color: var(--color-neutral-600)"><span>תמונה</span><span>גוון</span><span>שם הצבע</span><span></span></div>
            ${rows.map((c, i) => {
              const busy = !!(this.state.potImgBusy || {})[c.id];
              const img = this.potImg(c);
              return `
            <div class="pot-color-row">
              <label class="pot-color-photo" for="pot-img-${i}" title="${img ? 'החלפת התמונה' : 'העלאת תמונה של הכד'}" style="${busy ? 'opacity: 0.5; pointer-events: none' : ''}">
                ${img ? `<img src="${img}" alt="הכד ${esc(c.label)}">` : `<span aria-hidden="true">${busy ? '…' : ICON.plus15}</span>`}
                <span class="visually-hidden">${img ? 'החלפת התמונה של' : 'העלאת תמונה של'} ${esc(c.label)}</span>
              </label>
              <input type="file" id="pot-img-${i}" accept="image/*,.heic,.heif" data-pot-img-file="${esc(c.id)}" style="display: none">
              <input class="pot-color-hex" type="color" id="pot-color-hex-${i}" data-pot-color-hex="${i}" value="${esc(this.potHex(c) === 'transparent' ? '#8e8f8a' : c.hex.toLowerCase())}" aria-label="הגוון של ${esc(c.label)}">
              <input class="input" id="pot-color-label-${i}" data-pot-color-label="${i}" value="${esc(c.label)}" maxlength="40" placeholder="למשל ירוק זית" aria-label="שם הצבע ${i + 1}">
              <span class="nf-stand-tools">
                <button class="btn btn-secondary btn-icon" data-act="potColorUp" data-id="${i}" aria-label="להזיז את ${esc(c.label)} למעלה" ${i === 0 ? 'disabled' : ''}><span style="display: block; transform: rotate(90deg)">${ICON.crumb}</span></button>
                <button class="btn btn-secondary btn-icon" data-act="potColorDown" data-id="${i}" aria-label="להזיז את ${esc(c.label)} למטה" ${i === rows.length - 1 ? 'disabled' : ''}><span style="display: block; transform: rotate(-90deg)">${ICON.crumb}</span></button>
                <button class="btn btn-secondary btn-icon" data-act="potColorDel" data-id="${i}" aria-label="להסיר את ${esc(c.label)}">${ICON.close}</button>
              </span>
            </div>`;
            }).join('')}
            ${this.state.potImgError ? `<p style="margin: 0; font-size: 13px; color: #b3261e">${esc(this.state.potImgError)}</p>` : ''}
          </div>` : `<p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">אין צבעים ברשימה — עציצי הבוטיק נמכרים בלי בחירת צבע כד.</p>`}
          <button class="btn btn-secondary" data-act="potColorAdd" style="align-self: flex-start; gap: 8px" ${rows.length >= 20 ? 'disabled' : ''}>${ICON.plus15}<span>הוספת צבע</span></button>
          <p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">הלקוח בוחר צבע כד בכל עציץ בוטיק, באותו מחיר. הצבע הראשון נבחר מראש, והסדר כאן הוא הסדר שהלקוח רואה. לחיצה על התמונה מחליפה את תמונת הכד, שמוצגת ללקוח ליד הבחירה. נשמר בלחיצה על "שמירת שינויים".</p>
        </div>`;
  }

  // ── QR CARE TAGS ─────────────────────────────────────────────────────
  renderAdminQr() {
    return `
    <section style="padding: 0 var(--pg) 80px">
      <div class="qr-screen-only" style="display: flex; flex-direction: column; gap: 18px; max-width: 640px; padding-bottom: 30px">
        <p style="margin: 0; font-size: 15px; line-height: 1.85; color: var(--color-neutral-800)">מדבקה עגולה עם קוד שמוביל לאתר — להדבקה על העציצים. אפשר להדפיס אותה מכאן או להוריד כתמונה (עם רקע שקוף מסביב לעיגול) ולשלוח לבית דפוס.</p>
        <div style="display: flex; gap: 12px; flex-wrap: wrap">
          <button class="btn btn-primary" data-act="qrDownload">הורדה כתמונה</button>
          <button class="btn btn-secondary" data-act="qrPrint">הדפסה</button>
        </div>
      </div>
      <div id="qr-print-sheet">
        <div class="site-qr">
          <span class="site-qr-brand">גאיה</span>
          <span class="site-qr-code" data-site-qr="1" role="img" aria-label="קוד QR לכתובת gayaplants.com"></span>
        </div>
      </div>
    </section>`;
  }
  renderProductEditorPanel() {
    const s = this.state;
    const open = s.admForm;
    const nf = s.nf;
    const editingProd = s.editId ? this.catalog().find((x) => x.id === s.editId) : null;
    const uploadTargetId = s.editId || s.nfNewId;
    const imgs = s.nfImages;
    const sel = imgs[s.nfImgSel] || null;
    const uploading = s.nfImgStatus === 'uploading';
    const prog = s.nfImgProgress || { done: 0, total: 0 };
    const standRows = Array.isArray(s.nfStands) ? s.nfStands : [];
    const maxBad = String(nf.priceMax || '').trim() !== '' && this.nfPriceMax(nf) === undefined;
    return `
    <div data-act="admCloseNew" aria-hidden="true" style="position: fixed; inset: 0; background: rgba(24,30,24,0.34); z-index: 64; transition: opacity 0.28s ease; opacity: ${open ? 1 : 0}; pointer-events: ${open ? 'auto' : 'none'}"></div>
    <aside role="dialog" aria-label="עריכת מוצר" style="position: fixed; inset-block: 0; inset-inline-start: 0; z-index: 66; width: min(440px, 92vw); background: var(--color-neutral-100); border-inline-end: 1px solid var(--color-divider); box-shadow: var(--shadow-lg); display: flex; flex-direction: column; transition: transform 0.32s cubic-bezier(0.22,0.61,0.36,1), visibility 0s linear ${open ? '0s' : '0.32s'}; transform: ${open ? 'translateX(0)' : 'translateX(105%)'}; visibility: ${open ? 'visible' : 'hidden'}">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 21px 26px; border-bottom: 1px solid var(--color-divider)">
        <h2 style="font-size: 22px; font-weight: 400">${s.editId ? 'עריכת מוצר' : 'הוספת מוצר'}</h2>
        <button class="btn btn-secondary btn-icon" data-act="admCloseNew" aria-label="סגירת הטופס">${ICON.close}</button>
      </div>
      <div style="flex: 1; overflow-y: auto; padding: 22px 26px; display: flex; flex-direction: column; gap: 20px">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 18px">
          <div class="field" style="grid-column: 1 / -1"><label for="a-name">שם המוצר</label><input class="input" id="a-name" data-nf-field="name" value="${esc(nf.name)}" placeholder="קוקודמה ..."></div>
          <div class="field"><label for="a-price">מחיר בשקלים</label><input class="input" id="a-price" data-nf-field="price" type="number" value="${esc(nf.price)}" placeholder="250"></div>
          <div class="field"><label for="a-price-max">מחיר עד (לטווח)</label><input class="input" id="a-price-max" data-nf-field="priceMax" type="number" min="0" value="${esc(nf.priceMax || '')}" placeholder="ריק = מחיר קבוע" aria-describedby="a-price-max-hint">
            <span id="a-price-max-hint" style="font-size: 12px; line-height: 1.6; color: ${maxBad ? 'var(--color-accent-700)' : 'var(--color-neutral-600)'}">${maxBad ? 'לא גבוה מהמחיר — יישמר כמחיר קבוע.' : 'אופציונלי: ממולא → יוצג טווח, והמחיר הסופי נקבע בתיאום.'}</span></div>
          <div class="field"><label for="a-stock">יחידות במלאי</label><input class="input" id="a-stock" data-nf-field="stock" type="number" value="${esc(nf.stock)}" placeholder="6"></div>
          <div class="field"><label for="a-cat">קטגוריה</label>
            <div class="seg" id="a-cat">
              ${CATS.map((c) => `<button class="seg-opt" data-act="nfSetCat" data-id="${c.id}" aria-pressed="${nf.cat === c.id}" style="background: ${nf.cat === c.id ? 'var(--color-accent-100)' : 'transparent'}; color: ${nf.cat === c.id ? 'var(--color-accent-800)' : 'var(--color-text)'}">${c.one}</button>`).join('')}
            </div>
          </div>
          ${nf.cat === 'boutique' ? `<div class="field"><label for="a-sizecat">קטגוריית גודל (בינוני / גדול)</label>
            <select class="input" id="a-sizecat" data-nf-field="sizeCat">
              <option value=""${sizeInfo(nf.sizeCat) ? '' : ' selected'}>לא מסווג</option>
              ${BOUTIQUE_SIZES.map((x) => `<option value="${x.id}"${nf.sizeCat === x.id ? ' selected' : ''}>${x.one}</option>`).join('')}
            </select>
          </div>` : ''}
          <div class="field"><label for="a-size">גודל</label><input class="input" id="a-size" data-nf-field="size" value="${esc(nf.size)}" placeholder="בינונית"></div>
          <div class="field"><label for="a-light">אור</label><input class="input" id="a-light" data-nf-field="light" value="${esc(nf.light)}" placeholder="אור עקיף בהיר"></div>
          <div class="field"><label for="a-water">השקיה</label><input class="input" id="a-water" data-nf-field="water" value="${esc(nf.water)}" placeholder="טבילה אחת לשבוע"></div>
          <div class="field" style="grid-column: 1 / -1"><label for="a-desc">תיאור</label><textarea class="input" id="a-desc" data-nf-field="desc" placeholder="שתי שורות על הצמח ועל הטיפול בו">${esc(nf.desc)}</textarea></div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 14px; padding-top: 4px">
          <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap">
            <span style="font-size: 12px; color: color-mix(in srgb, var(--color-text) 70%, transparent)">תמונות</span>
            <span style="font-size: 12px; color: var(--color-neutral-600); font-variant-numeric: tabular-nums">${imgs.length ? `${imgs.length} ${imgs.length === 1 ? 'תמונה' : 'תמונות'} · הראשונה היא זו שמוצגת בקטלוג` : 'עדיין אין תמונות'}</span>
          </div>
          ${sel ? `
          <div style="display: grid; grid-template-columns: 132px 1fr; gap: 18px; align-items: start">
            <div class="plate" data-img-frame="1" style="position: relative; width: 132px; aspect-ratio: 4/5; overflow: hidden; background: var(--color-neutral-200); ${this.fitOf(sel) !== 'contain' ? 'cursor: grab; touch-action: none' : ''}">
              <img src="${esc(sel.url)}" alt="" draggable="false" style="width: 100%; height: 100%; ${this.imgTagStyle(sel)}; display: block; user-select: none; -webkit-user-drag: none">
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px">
              <span style="font-size: 12px; color: color-mix(in srgb, var(--color-text) 70%, transparent)">${imgs.length > 1 ? `תמונה ${s.nfImgSel + 1} — איך היא יושבת במסגרת` : 'איך התמונה יושבת במסגרת'}</span>
              <div class="seg" style="align-self: flex-start">
                <button class="seg-opt" data-act="nfFitCover" aria-pressed="${this.fitOf(sel) !== 'contain'}" style="background: ${this.fitOf(sel) !== 'contain' ? 'var(--color-accent-100)' : 'transparent'}; color: ${this.fitOf(sel) !== 'contain' ? 'var(--color-accent-800)' : 'var(--color-text)'}">ממלאת את המסגרת</button>
                <button class="seg-opt" data-act="nfFitContain" aria-pressed="${this.fitOf(sel) === 'contain'}" style="background: ${this.fitOf(sel) === 'contain' ? 'var(--color-accent-100)' : 'transparent'}; color: ${this.fitOf(sel) === 'contain' ? 'var(--color-accent-800)' : 'var(--color-text)'}">התמונה כולה</button>
              </div>
              ${this.fitOf(sel) === 'contain'
                ? `<p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">התמונה תוצג במלואה, בלי חיתוך. השוליים שנשארים יתמלאו ברקע.</p>`
                : `<p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">גוררים את התמונה בתצוגה המקדימה כדי לבחור איזה חלק שלה יישאר בתוך המסגרת. <button class="btn btn-ghost" data-act="nfPosCenter" style="border: 0; padding: 0; font-size: 12.5px; text-decoration: underline">מרכוז</button></p>`}
              <div style="display: flex; gap: 14px; flex-wrap: wrap; padding-top: 2px">
                ${s.nfImgSel > 0 ? `<button class="btn btn-ghost" data-act="nfImgMain" data-id="${s.nfImgSel}" style="border: 0; padding: 0; font-size: 13px">הצגה ראשונה בקטלוג</button>` : ''}
                <button class="btn btn-ghost" data-act="nfImgRemove" data-id="${s.nfImgSel}" style="border: 0; padding: 0; font-size: 13px; color: #b3261e">הסרת התמונה</button>
              </div>
            </div>
          </div>` : ''}
          ${uploadTargetId ? `
          <div class="nf-thumbs">
            ${imgs.map((im, i) => `<button class="nf-thumb${i === s.nfImgSel ? ' is-on' : ''}" data-act="nfImgPick" data-id="${i}" aria-label="תמונה ${i + 1}${i === 0 ? ' (ראשית)' : ''}" aria-pressed="${i === s.nfImgSel}" style="background-image: url('${esc(im.url)}'); ${this.imgBgStyle(im)}">${i === 0 ? '<span class="nf-thumb-main">ראשית</span>' : ''}</button>`).join('')}
            <label class="nf-thumb nf-thumb-add" for="a-img-file" style="${uploading ? 'opacity: 0.5; pointer-events: none' : ''}" aria-label="הוספת תמונות">${ICON.plus15}<span>${imgs.length ? 'עוד' : 'הוספה'}</span></label>
            <input type="file" id="a-img-file" accept="image/*,.heic,.heif" multiple data-nf-img-file="1" style="display: none">
          </div>
          ${uploading ? `<p style="margin: 0; font-size: 13px; color: var(--color-neutral-700)" role="status">מעלה תמונה ${Math.min(prog.done + 1, prog.total)} מתוך ${prog.total}…${prog.converting ? ' ממיר תמונת HEIC, זה יכול לקחת עד דקה.' : ''}</p>` : ''}
          ${s.nfImgStatus === 'done' ? `<p style="margin: 0; font-size: 13px; color: var(--color-accent-700)" role="status">${s.editId ? 'התמונות נוספו — הן יופיעו באתר אחרי לחיצה על "שמירת שינויים".' : 'התמונות נוספו ויישמרו עם המוצר.'}</p>` : ''}
          ${s.nfImgStatus === 'error' ? `<p style="margin: 0; font-size: 13px; color: #b3261e" role="alert">${esc(s.nfImgError)}</p>` : ''}
          <p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">אפשר לבחור כמה תמונות בבת אחת. JPG, PNG, WEBP או תמונת אייפון (HEIC) — כל תמונה מוקטנת אוטומטית לפני ההעלאה.</p>
          ` : ''}
          ${editingProd && (editingProd.model || editingProd.embed) ? `
          <div style="display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px solid var(--color-divider)">
            <p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-700)">במוצר הזה מוצג מודל תלת־ממדי במקום התמונה. אחרי הסרתו תוצג התמונה שהעליתם.</p>
            <button class="btn btn-secondary" data-act="nfDropModel" style="align-self: flex-start">הסרת המודל התלת־ממדי</button>
          </div>` : ''}
        </div>
        <div style="display: flex; flex-direction: column; gap: 10px; padding-top: 16px; border-top: 1px solid var(--color-divider)">
          <span style="font-size: 12px; color: color-mix(in srgb, var(--color-text) 70%, transparent)">גודלי סטנד למוצר הזה</span>
          ${standRows.length ? `
          <div style="display: flex; flex-direction: column; gap: 8px">
            <div class="nf-stand-row" style="font-size: 12px; color: var(--color-neutral-600)"><span>הגודל</span><span>מחיר הסטנד (₪)</span><span></span></div>
            ${standRows.map((x, i) => `
            <div class="nf-stand-row">
              <input class="input" id="nf-stand-label-${i}" data-nf-stand-label="${i}" value="${esc(x.label)}" placeholder="למשל 40 ס״מ" aria-label="שם הגודל ${i + 1}">
              <input class="input" id="nf-stand-price-${i}" data-nf-stand-price="${i}" type="number" min="0" step="1" value="${this.standPrice(x)}" aria-label="מחיר הסטנד ${esc(x.label)}" style="font-variant-numeric: tabular-nums">
              <span class="nf-stand-tools">
                <button class="btn btn-secondary btn-icon" data-act="nfStandUp" data-id="${i}" aria-label="להזיז את ${esc(x.label)} למעלה" ${i === 0 ? 'disabled' : ''}><span style="display: block; transform: rotate(90deg)">${ICON.crumb}</span></button>
                <button class="btn btn-secondary btn-icon" data-act="nfStandDown" data-id="${i}" aria-label="להזיז את ${esc(x.label)} למטה" ${i === standRows.length - 1 ? 'disabled' : ''}><span style="display: block; transform: rotate(-90deg)">${ICON.crumb}</span></button>
                <button class="btn btn-secondary btn-icon" data-act="nfStandDel" data-id="${i}" aria-label="להסיר את ${esc(x.label)}">${ICON.close}</button>
              </span>
            </div>`).join('')}
          </div>` : `<p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">עדיין אין גדלים לצמח הזה — בלי גדלים הוא נמכר בלי בחירת סטנד.</p>`}
          <button class="btn btn-secondary" data-act="nfStandAdd" style="align-self: flex-start; gap: 8px">${ICON.plus15}<span>הוספת גודל</span></button>
          <p style="margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--color-neutral-600)">מחיר הסטנד מתווסף למחיר הצמח (0 = בלי תוספת). הסדר כאן הוא הסדר שהלקוח רואה. נשמר בלחיצה על "שמירת שינויים".</p>
        </div>
      </div>
      <div style="border-top: 1px solid var(--color-divider); padding: 20px 26px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; background: var(--color-bg)">
        <button class="btn btn-primary" data-act="nfSave">${s.editId ? 'שמירת שינויים' : 'הוספה לקטלוג'}</button>
        <button class="btn btn-secondary" data-act="admCloseNew">ביטול</button>
        ${s.editId ? `<button class="btn btn-ghost" data-act="nfDelete" style="border: 0; margin-inline-start: auto">הסרה מהקטלוג</button>` : ''}
      </div>
    </aside>`;
  }

  // ── slide-over: order detail ────────────────────────────────────────
  renderOrderPanel() {
    const s = this.state;
    const sel = s.orders.find((o) => o.ref === s.ordOpenRef);
    const open = !!sel;
    const state = sel ? ORD_STATE[this.ordStateOf(sel.ref)] : null;
    const lines = sel ? sel.items.map((it) => ({ name: it.name, qty: it.qty, lineLabel: this.fmtRange(it.price * it.qty, this.ordItemMax(it) * it.qty) })) : [];
    const extra = sel ? this.ordRangeExtra(sel) : 0;
    return `
    <div data-act="ordClose" aria-hidden="true" style="position: fixed; inset: 0; background: rgba(24,30,24,0.34); z-index: 64; transition: opacity 0.28s ease; opacity: ${open ? 1 : 0}; pointer-events: ${open ? 'auto' : 'none'}"></div>
    <aside role="dialog" aria-label="פרטי הזמנה" style="position: fixed; inset-block: 0; inset-inline-start: 0; z-index: 66; width: min(420px, 92vw); background: var(--color-neutral-100); border-inline-end: 1px solid var(--color-divider); box-shadow: var(--shadow-lg); display: flex; flex-direction: column; transition: transform 0.32s cubic-bezier(0.22,0.61,0.36,1), visibility 0s linear ${open ? '0s' : '0.32s'}; transform: ${open ? 'translateX(0)' : 'translateX(105%)'}; visibility: ${open ? 'visible' : 'hidden'}">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 21px 26px; border-bottom: 1px solid var(--color-divider)">
        <h2 style="font-size: 22px; font-weight: 400">הזמנה ${sel ? sel.ref : ''}</h2>
        <button class="btn btn-secondary btn-icon" data-act="ordClose" aria-label="סגירת הפרטים">${ICON.close}</button>
      </div>
      <div style="flex: 1; overflow-y: auto; padding: 22px 26px; display: flex; flex-direction: column; gap: 20px">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
          ${state ? `<span class="tag ${state.tag}">${state.label}</span>` : ''}
          <span style="font-size: 13px; color: var(--color-neutral-600); font-variant-numeric: tabular-nums">${sel ? sel.date : ''}</span>
        </div>
        <table class="table" style="width: 100%"><tbody>
          <tr><td style="color: var(--color-neutral-600); width: 38%">לקוח</td><td>${sel ? esc(sel.customer) : ''}</td></tr>
          <tr><td style="color: var(--color-neutral-600)">טלפון</td><td style="font-variant-numeric: tabular-nums">${sel ? esc(sel.phone) : ''}</td></tr>
          <tr><td style="color: var(--color-neutral-600)">אספקה</td><td>${sel ? sel.method : ''}</td></tr>
          <tr><td style="color: var(--color-neutral-600)">כתובת</td><td>${sel ? esc(sel.address) : ''}</td></tr>
          <tr><td style="color: var(--color-neutral-600)">תשלום</td><td>${sel ? sel.pay : ''}</td></tr>
        </tbody></table>
        <div style="display: flex; flex-direction: column; gap: 12px">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.28em; color: var(--color-neutral-600)">פריטים</span>
          ${lines.map((l) => `
          <div style="display: flex; justify-content: space-between; gap: 14px; font-size: 14px; line-height: 1.6; padding-bottom: 10px; border-bottom: 1px solid var(--color-divider)">
            <span>${esc(l.name)} <span style="color: var(--color-neutral-600)">× ${l.qty}</span></span>
            <span style="font-variant-numeric: tabular-nums; white-space: nowrap">${l.lineLabel}</span>
          </div>`).join('')}
          ${sel ? `
          <div style="display: flex; justify-content: space-between; font-size: 14px; color: var(--color-neutral-700); padding-top: 4px"><span>${extra > 0 ? 'ביניים משוער' : 'ביניים'}</span><span style="font-variant-numeric: tabular-nums; white-space: nowrap">${this.fmtRange(this.ordSubtotalOf(sel), this.ordSubtotalOf(sel) + extra)}</span></div>
          <div style="display: flex; justify-content: space-between; font-size: 14px; color: var(--color-neutral-700)"><span>${sel.method}</span><span style="font-variant-numeric: tabular-nums">${this.ordShipOf(sel) === 0 ? 'חינם' : this.fmt(this.ordShipOf(sel))}</span></div>
          <div style="display: flex; justify-content: space-between; align-items: baseline; padding-top: 6px; border-top: 1px solid var(--color-divider)">
            <span style="font-size: 15px">${extra > 0 ? 'סה״כ משוער' : 'סה״כ'}</span>
            <span style="font-family: var(--font-heading); font-size: 24px; font-variant-numeric: tabular-nums; white-space: nowrap">${this.fmtRange(this.ordTotalOf(sel), this.ordTotalOf(sel) + extra)}</span>
          </div>
          ${extra > 0 ? `<p style="margin: 0; font-size: 12px; line-height: 1.7; color: var(--color-accent-700)">ההזמנה כוללת מוצרים בטווח מחיר — המחיר הסופי נקבע בתיאום עם הלקוח.</p>` : ''}` : ''}
        </div>
        ${sel && sel.note ? `
        <div style="display: flex; flex-direction: column; gap: 8px">
          <span style="font-family: var(--font-heading); font-size: 11px; letter-spacing: 0.28em; color: var(--color-neutral-600)">הערה</span>
          <p style="margin: 0; font-size: 14px; line-height: 1.8; color: var(--color-neutral-800)">${esc(sel.note)}</p>
        </div>` : ''}
      </div>
      <div style="border-top: 1px solid var(--color-divider); padding: 20px 26px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; background: var(--color-bg)">
        ${state && state.next ? `<button class="btn btn-primary" data-act="ordAdvance">${state.nextLabel}</button>` : ''}
        <button class="btn btn-secondary" data-act="ordClose">סגירה</button>
      </div>
    </aside>`;
  }
}

new App(document.getElementById('root'));
