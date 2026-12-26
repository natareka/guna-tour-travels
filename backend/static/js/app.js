(() => {
  const state = {
    bootstrap: null,
    selectedCategory: 'all',
    selectedMethod: 'netbanking',
    selectedBankCode: 'HDFC',
    selectedUpiApp: 'phonepe',
    selectedPackageId: null,
    quote: {
      days: 1,
      billable_km: 300,
      base_amount: '0.00',
      discount_amount: '0.00',
      gst_amount: '0.00',
      total_amount: '0.00',
    },
  };

  const $ = (id) => document.getElementById(id);
  const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const esc = (str) => {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  };

  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  function luhnCheck(num) {
    const digits = num.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let dbl = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = parseInt(digits[i], 10);
      if (dbl) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  function detectCardNetwork(num) {
    const d = num.replace(/\D/g, '');
    if (d.startsWith('4')) return 'VISA';
    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(d)) return 'MASTERCARD';
    if (/^(60|65|81|82|508)/.test(d)) return 'RUPAY';
    if (/^(34|37)/.test(d)) return 'AMEX';
    return 'CARD';
  }

  async function init() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const fmt = (d) => d.toISOString().split('T')[0];
    $('pickupDate').value = fmt(today);
    $('returnDate').value = fmt(tomorrow);
    if ($('aiPickupDate')) $('aiPickupDate').value = fmt(today);

    const res = await fetch('/api/bootstrap/');
    state.bootstrap = await res.json();
    updateAiProviderBadge();

    if (window.GunaI18n && state.bootstrap.seasonal_campaigns) {
      window.GunaI18n.setCampaigns(
        state.bootstrap.seasonal_campaigns,
        state.bootstrap.travels_info?.current_month
      );
    }

    prefillLoggedInUser();
    populateStates();
    populateVehiclesSelect();
    renderOffers();
    renderFleet();
    renderPackages();
    renderBanks();
    renderUpiApps();
    renderReviews();
    loadNotificationsFeed();
    bindEvents();
    await refreshQuote();
    validateAll(false);
  }

  function prefillLoggedInUser() {
    const user = state.bootstrap?.current_user;
    if (!user) return;
    if (user.full_name) $('customerName').value = user.full_name;
    if (user.email) $('customerEmail').value = user.email;
    const phone10 = (user.phone || '').replace(/\D/g, '').slice(-10);
    const wa10 = (user.whatsapp_number || '').replace(/\D/g, '').slice(-10);
    if (phone10) $('customerPhone').value = phone10;
    if (wa10) $('customerWhatsapp').value = wa10;
    else if (phone10) $('customerWhatsapp').value = phone10;
    if (user.gst_number) $('gstNumber').value = user.gst_number;

    const navLink = $('navMyBookingsLink');
    if (navLink) navLink.textContent = `👤 ${user.full_name.split(' ')[0]} • My Bookings`;
    const banner = $('customerAuthBanner');
    if (banner) banner.textContent = `✓ Signed in as ${user.full_name} • View My Bookings →`;
  }

  function populateStates() {
    const states = state.bootstrap.indian_states;
    const pSel = $('pickupState');
    const dSel = $('dropState');
    pSel.innerHTML = states.map((s) => `<option value="${s}" ${s === 'Tamil Nadu' ? 'selected' : ''}>${s}</option>`).join('');
    dSel.innerHTML = states.map((s) => `<option value="${s}" ${s === 'Tamil Nadu' ? 'selected' : ''}>${s}</option>`).join('');
  }

  function populateVehiclesSelect() {
    const sel = $('vehicleSelect');
    sel.innerHTML = state.bootstrap.vehicles
      .map((v) => `<option value="${v.id}">${v.name} (${v.seats} Seats • ₹${v.rate_per_km}/km)</option>`)
      .join('');
  }

  function renderOffers() {
    const grid = $('offersGrid');
    grid.innerHTML = state.bootstrap.bulk_offers
      .map(
        (o) => `
      <div class="offer-card">
        <div>
          <span class="offer-badge">${o.badge_text}</span>
          <h3 style="margin-top:10px;">${o.title}</h3>
          <p style="margin-top:6px;">${o.description}</p>
        </div>
        <div>
          <div class="offer-meta">
            <span>Code: <strong>${o.promo_code}</strong></span>
            <span>Min ${o.min_vehicles} vehicle(s) • ${o.min_days}+ day(s)</span>
          </div>
          <button type="button" class="btn btn-white" style="width:100%; margin-top:10px;" data-apply-offer="${o.promo_code}" data-min-veh="${o.min_vehicles}" data-min-pax="${o.min_passengers}">
            Apply ${o.promo_code} (${o.discount_percent}% OFF)
          </button>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('[data-apply-offer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        $('promoCode').value = btn.dataset.applyOffer;
        const minVeh = parseInt(btn.dataset.minVeh || '1', 10);
        const minPax = parseInt(btn.dataset.minPax || '1', 10);
        if (parseInt($('vehicleCount').value || '1', 10) < minVeh) $('vehicleCount').value = minVeh;
        if (parseInt($('passengers').value || '1', 10) < minPax) $('passengers').value = minPax;
        if (minVeh >= 2) $('tripType').value = 'bulk';
        await refreshQuote();
        validateAll(false);
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function renderFleet() {
    const grid = $('fleetGrid');
    const list = state.bootstrap.vehicles.filter(
      (v) => state.selectedCategory === 'all' || v.category === state.selectedCategory
    );
    grid.innerHTML = list
      .map(
        (v) => `
      <div class="vehicle-card">
        <img class="vehicle-photo" src="${v.image_url || '/static/images/hero-banner.jpg'}" alt="${v.name}" />
        <div class="vehicle-body">
          <div class="vehicle-top">
            <div>
              <small style="color:var(--navy-700);font-weight:800;">${v.category_display.toUpperCase()}</small>
              <h3>${v.name}</h3>
            </div>
            <span class="seat-pill">${v.seats} Seater</span>
          </div>
          <div class="price-row">
            <div><small>Per KM</small><div><strong>₹${v.rate_per_km}</strong></div></div>
            <div><small>Day Base</small><div><strong>₹${v.base_day_rate}</strong></div></div>
            <div><small>Bata/Day</small><div><strong>₹${v.driver_allowance}</strong></div></div>
          </div>
          <div class="feature-tags">
            <span>${v.ac_type}</span>
            ${v.features_list.map((f) => `<span>✓ ${f}</span>`).join('')}
          </div>
          <button type="button" class="btn btn-navy" data-pick-vehicle="${v.id}">Book ${v.name.split(' ')[0]} →</button>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('[data-pick-vehicle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        $('vehicleSelect').value = btn.dataset.pickVehicle;
        await refreshQuote();
        validateAll(false);
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function renderPackages() {
    const grid = $('packagesGrid');
    grid.innerHTML = state.bootstrap.tour_packages
      .map(
        (p) => `
      <div class="package-card">
        <div>
          <div class="pkg-states">${p.states_covered}</div>
          <h3 style="margin:6px 0;">${p.title}</h3>
          <p class="muted-text" style="margin:0;">${p.highlights}</p>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span><strong>${p.duration_days} Days</strong> • ${p.best_for}</span>
            <strong style="color:var(--navy-800);font-size:1.1rem;">From ${money(p.starting_price)}</strong>
          </div>
          <button type="button" class="btn btn-navy" style="width:100%;" data-pkg-id="${p.id}" data-pkg-days="${p.duration_days}" data-pkg-states="${p.states_covered}">
            Select This Package
          </button>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('[data-pkg-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.selectedPackageId = parseInt(btn.dataset.pkgId, 10);
        $('tripType').value = 'package';
        const days = parseInt(btn.dataset.pkgDays || '4', 10);
        const start = new Date($('pickupDate').value || new Date());
        const end = new Date(start);
        end.setDate(start.getDate() + Math.max(0, days - 1));
        $('returnDate').value = end.toISOString().split('T')[0];
        $('estimatedKm').value = days * 300;
        await refreshQuote();
        validateAll(false);
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function renderBanks(filterText = '') {
    const grid = $('bankGrid');
    const q = filterText.trim().toLowerCase();
    const banks = state.bootstrap.indian_banks.filter(
      (b) => !q || b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
    );
    grid.innerHTML = banks
      .map(
        (b) => `
      <button type="button" class="bank-chip ${b.code === state.selectedBankCode ? 'active' : ''}" data-bank-code="${b.code}">
        <strong>${b.name}</strong>
        <span>IFSC: ${b.ifsc_prefix}...</span>
      </button>`
      )
      .join('');

    grid.querySelectorAll('[data-bank-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedBankCode = btn.dataset.bankCode;
        renderBanks($('bankSearch').value);
        updateBankPanel();
        validateAll(true);
      });
    });
    updateBankPanel();
  }

  function getSelectedBank() {
    return state.bootstrap.indian_banks.find((b) => b.code === state.selectedBankCode) || state.bootstrap.indian_banks[0];
  }

  function updateBankPanel() {
    const bank = getSelectedBank();
    if (!bank) return;
    $('selectedBankBadge').textContent = bank.code;
    $('selectedBankName').textContent = `${bank.name} NetBanking`;
    $('selectedBankIfscPrefix').textContent = `IFSC Prefix: ${bank.ifsc_prefix}...`;
    $('lblBankCustomerId').textContent = `${bank.id_label} *`;
    $('bankCustomerId').placeholder = bank.id_placeholder;
    const [minA, maxA] = bank.account_digits;
    $('lblAccountNumber').textContent = `${bank.name} Account Number (${minA === maxA ? minA : `${minA}-${maxA}`} digits) *`;
    $('ifscCode').placeholder = `e.g. ${bank.ifsc_prefix}000123`;
    $('lblBankPassword').textContent = `${bank.auth_label} *`;
  }

  function renderUpiApps() {
    const grid = $('upiAppGrid');
    grid.innerHTML = state.bootstrap.upi_apps
      .map(
        (u) => `
      <button type="button" class="upi-chip ${u.code === state.selectedUpiApp ? 'active' : ''}" data-upi-code="${u.code}">
        ${u.name}
      </button>`
      )
      .join('');
    grid.querySelectorAll('[data-upi-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedUpiApp = btn.dataset.upiCode;
        renderUpiApps();
        const appObj = state.bootstrap.upi_apps.find((u) => u.code === state.selectedUpiApp);
        $('selectedUpiName').textContent = appObj ? appObj.name : 'UPI';
        validateAll(false);
      });
    });
  }

  async function refreshQuote() {
    const payload = {
      vehicle_id: $('vehicleSelect').value,
      pickup_date: $('pickupDate').value,
      return_date: $('returnDate').value,
      estimated_km: $('estimatedKm').value || 300,
      vehicle_count: $('vehicleCount').value || 1,
      passengers: $('passengers').value || 4,
      promo_code: $('promoCode').value.trim(),
    };
    const res = await fetch('/api/quote/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const q = await res.json();
    state.quote = q;

    const veh = state.bootstrap.vehicles.find((v) => String(v.id) === String(payload.vehicle_id));
    $('summaryVehicleName').textContent = veh ? `${veh.name} × ${payload.vehicle_count}` : 'Selected Vehicle';
    $('sumDays').textContent = `${q.days} Day(s)`;
    $('sumKm').textContent = `${q.billable_km} km`;
    $('sumBase').textContent = money(q.base_amount);
    $('sumDiscount').textContent = `- ${money(q.discount_amount)}`;
    $('sumGst').textContent = money(q.gst_amount);
    $('sumTotal').textContent = money(q.total_amount);
    $('upiPayAmount').textContent = money(q.total_amount);
    $('codAmountText').textContent = money(q.total_amount);
    $('promoStatus').textContent = q.offer_message || '';
  }

  function setFieldErr(key, msg, inputEl, forceAll = false) {
    const el = document.querySelector(`[data-err="${key}"]`);
    const shouldShow = !msg || forceAll || !inputEl || inputEl.dataset.touched === '1';
    if (el) el.textContent = shouldShow ? (msg || '') : '';
    if (inputEl) {
      inputEl.classList.toggle('invalid', Boolean(msg && shouldShow));
      inputEl.classList.toggle('valid', !msg && inputEl.value.trim().length > 0);
    }
  }

  function validateAll(showInlineErrors = true, forceAll = false) {
    const errs = {};

    const cName = $('customerName').value.trim();
    const cPhone = $('customerPhone').value.replace(/\D/g, '');
    const cWhatsapp = $('customerWhatsapp').value.replace(/\D/g, '');
    const cEmail = $('customerEmail').value.trim();
    const kycType = $('kycIdType').value.trim();
    const kycNum = $('kycIdNumber').value.trim().toUpperCase();
    const gstNum = $('gstNumber').value.trim().toUpperCase();
    const pCity = $('pickupCity').value.trim();
    const pAddr = $('pickupAddress').value.trim();
    const dCity = $('dropCity').value.trim();
    const pDate = $('pickupDate').value;
    const rDate = $('returnDate').value;

    if (cName.length < 2) errs.customer_name = 'Enter full customer name.';
    if (!/^[6-9]\d{9}$/.test(cPhone)) errs.customer_phone = 'Enter 10-digit Indian mobile number.';
    if (!/^[6-9]\d{9}$/.test(cWhatsapp)) errs.customer_whatsapp = 'Enter 10-digit WhatsApp mobile number.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cEmail)) errs.customer_email = 'Enter valid email address.';
    if (kycType === 'Aadhaar') {
      const aDigits = kycNum.replace(/\D/g, '');
      if (!/^\d{12}$/.test(aDigits)) errs.kyc_id_number = 'Enter valid 12-digit Aadhaar number.';
    } else if (kycType === 'PAN') {
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(kycNum)) errs.kyc_id_number = 'Enter valid 10-char PAN (e.g. ABCDE1234F).';
    } else if (kycNum) {
      errs.kyc_id_type = 'Select Aadhaar or PAN document type.';
    }
    if (gstNum && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNum)) {
      errs.gst_number = 'Enter valid 15-character GSTIN (e.g. 33AABCU9603R1ZM).';
    }
    if (pCity.length < 2) errs.pickup_city = 'Enter pickup city.';
    if (pAddr.length < 6) errs.pickup_address = 'Enter full pickup address & landmark.';
    if (dCity.length < 2) errs.drop_city = 'Enter destination city.';
    if (!pDate) errs.pickup_date = 'Select pickup date.';
    if (!rDate || (pDate && rDate < pDate)) errs.return_date = 'Return date must be on/after pickup date.';

    if (showInlineErrors) {
      setFieldErr('customer_name', errs.customer_name, $('customerName'), forceAll);
      setFieldErr('customer_phone', errs.customer_phone, $('customerPhone'), forceAll);
      setFieldErr('customer_whatsapp', errs.customer_whatsapp, $('customerWhatsapp'), forceAll);
      setFieldErr('customer_email', errs.customer_email, $('customerEmail'), forceAll);
      setFieldErr('kyc_id_type', errs.kyc_id_type, $('kycIdType'), forceAll);
      setFieldErr('kyc_id_number', errs.kyc_id_number, $('kycIdNumber'), forceAll);
      setFieldErr('gst_number', errs.gst_number, $('gstNumber'), forceAll);
      setFieldErr('pickup_city', errs.pickup_city, $('pickupCity'), forceAll);
      setFieldErr('pickup_address', errs.pickup_address, $('pickupAddress'), forceAll);
      setFieldErr('drop_city', errs.drop_city, $('dropCity'), forceAll);
      setFieldErr('pickup_date', errs.pickup_date, $('pickupDate'), forceAll);
      setFieldErr('return_date', errs.return_date, $('returnDate'), forceAll);
    }

    // Payment-screen strict validation
    if (state.selectedMethod === 'netbanking') {
      const bank = getSelectedBank();
      const cid = $('bankCustomerId').value.trim();
      const holder = $('accountHolderName').value.trim();
      const acc = $('accountNumber').value.replace(/\s+/g, '');
      const ifsc = $('ifscCode').value.trim().toUpperCase();
      const pwd = $('bankPassword').value.trim();
      const mob = $('bankMobile').value.replace(/\D/g, '');

      const cidRegex = new RegExp(bank.id_regex);
      if (!cidRegex.test(cid)) errs.bank_customer_id = bank.id_hint;
      if (holder.length < 3 || !/^[A-Za-z.\s]+$/.test(holder)) errs.account_holder_name = 'Enter valid account holder name.';
      const [minA, maxA] = bank.account_digits;
      if (!/^\d+$/.test(acc) || acc.length < minA || acc.length > maxA) {
        errs.account_number = `${bank.name} account must be ${minA === maxA ? minA : `${minA}-${maxA}`} digits.`;
      }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc) || !ifsc.startsWith(bank.ifsc_prefix)) {
        errs.ifsc_code = `IFSC must be 11 chars starting with ${bank.ifsc_prefix}.`;
      }
      if (pwd.length < 6) errs.bank_password = `${bank.auth_label} must be at least 6 characters.`;
      if (!/^[6-9]\d{9}$/.test(mob)) errs.bank_mobile = 'Enter valid 10-digit bank-registered mobile.';

      if (showInlineErrors) {
        setFieldErr('bank_customer_id', errs.bank_customer_id, $('bankCustomerId'), forceAll);
        setFieldErr('account_holder_name', errs.account_holder_name, $('accountHolderName'), forceAll);
        setFieldErr('account_number', errs.account_number, $('accountNumber'), forceAll);
        setFieldErr('ifsc_code', errs.ifsc_code, $('ifscCode'), forceAll);
        setFieldErr('bank_password', errs.bank_password, $('bankPassword'), forceAll);
        setFieldErr('bank_mobile', errs.bank_mobile, $('bankMobile'), forceAll);
      }
    } else if (state.selectedMethod === 'upi') {
      const phone = $('upiPhone').value.replace(/\D/g, '');
      const upiId = $('upiId').value.trim().toLowerCase();
      if (!/^[6-9]\d{9}$/.test(phone)) errs.upi_phone = 'Enter 10-digit PhonePe / GPay mobile number.';
      if (!/^[a-z0-9.\-_]{3,}@[a-z]{2,}$/.test(upiId)) errs.upi_id = 'Enter valid UPI ID (e.g. 9876543210@ybl).';

      if (showInlineErrors) {
        setFieldErr('upi_phone', errs.upi_phone, $('upiPhone'), forceAll);
        setFieldErr('upi_id', errs.upi_id, $('upiId'), forceAll);
      }
    } else if (state.selectedMethod === 'card') {
      const cNum = $('cardNumber').value.replace(/\D/g, '');
      const cHolder = $('cardHolder').value.trim();
      const cExp = $('cardExpiry').value.trim();
      const cCvv = $('cardCvv').value.replace(/\D/g, '');
      const net = detectCardNetwork(cNum);
      if (!luhnCheck(cNum)) errs.card_number = 'Enter valid 13-19 digit Visa/Mastercard/RuPay/Amex number.';
      if (cHolder.length < 3 || !/^[A-Za-z.\s]+$/.test(cHolder)) errs.card_holder = 'Enter cardholder name.';
      const expM = cExp.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
      if (!expM) {
        errs.card_expiry = 'Use MM/YY format.';
      } else {
        const now = new Date();
        const yy = 2000 + parseInt(expM[2], 10);
        const mm = parseInt(expM[1], 10);
        if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) {
          errs.card_expiry = 'Card is expired.';
        }
      }
      const reqCvv = net === 'AMEX' ? 4 : 3;
      if (cCvv.length !== reqCvv) errs.card_cvv = `Enter ${reqCvv}-digit CVV.`;

      if (showInlineErrors) {
        setFieldErr('card_number', errs.card_number, $('cardNumber'), forceAll);
        setFieldErr('card_holder', errs.card_holder, $('cardHolder'), forceAll);
        setFieldErr('card_expiry', errs.card_expiry, $('cardExpiry'), forceAll);
        setFieldErr('card_cvv', errs.card_cvv, $('cardCvv'), forceAll);
      }
    } else if (state.selectedMethod === 'cod') {
      const addr = $('codAddress').value.trim();
      const idNum = $('codIdNumber').value.trim();
      const altP = $('codAltPhone').value.replace(/\D/g, '');
      const conf = $('codConfirmed').checked;
      if (addr.length < 10) errs.cod_address = 'Enter COD verified pickup address & landmark (min 10 chars).';
      if (idNum.length < 4) errs.cod_id_number = 'Enter Govt ID number / last 4 digits.';
      if (!/^[6-9]\d{9}$/.test(altP)) errs.cod_alt_phone = 'Enter 10-digit alternate mobile.';
      if (!conf) errs.cod_confirmed = 'Tick confirmation to pay cash at pickup.';

      if (showInlineErrors) {
        setFieldErr('cod_address', errs.cod_address, $('codAddress'), forceAll);
        setFieldErr('cod_id_number', errs.cod_id_number, $('codIdNumber'), forceAll);
        setFieldErr('cod_alt_phone', errs.cod_alt_phone, $('codAltPhone'), forceAll);
        setFieldErr('cod_confirmed', errs.cod_confirmed, $('codConfirmed'), forceAll);
      }
    }

    const isReady = Object.keys(errs).length === 0;
    const btn = $('submitBookingBtn');
    const gate = $('gateStatusText');
    btn.disabled = !isReady;
    gate.classList.toggle('ready', isReady);

    if (state.selectedMethod === 'cod') {
      btn.textContent = `Confirm COD Booking (${money(state.quote.total_amount)}) →`;
    } else if (state.selectedMethod === 'upi') {
      const appObj = state.bootstrap.upi_apps.find((u) => u.code === state.selectedUpiApp);
      btn.textContent = `Pay ${money(state.quote.total_amount)} via ${appObj ? appObj.name : 'UPI'} (Razorpay) →`;
    } else if (state.selectedMethod === 'netbanking') {
      btn.textContent = `Proceed to Razorpay (${getSelectedBank().name}) →`;
    } else {
      btn.textContent = `Pay ${money(state.quote.total_amount)} via Razorpay Card →`;
    }

    gate.textContent = isReady
      ? '✓ All details validated! Ready for Razorpay / COD processing.'
      : `Complete ${Object.keys(errs).length} required field(s) accurately to unlock submission.`;

    return { isReady, errs };
  }

  function buildPaymentDetailsPayload() {
    if (state.selectedMethod === 'netbanking') {
      return {
        bank_code: state.selectedBankCode,
        bank_customer_id: $('bankCustomerId').value.trim(),
        account_holder_name: $('accountHolderName').value.trim(),
        account_number: $('accountNumber').value.replace(/\s+/g, ''),
        ifsc_code: $('ifscCode').value.trim().toUpperCase(),
        bank_password: $('bankPassword').value.trim(),
        bank_mobile: $('bankMobile').value.replace(/\D/g, ''),
      };
    }
    if (state.selectedMethod === 'upi') {
      return {
        upi_app: state.selectedUpiApp,
        upi_phone: $('upiPhone').value.replace(/\D/g, ''),
        upi_id: $('upiId').value.trim().toLowerCase(),
      };
    }
    if (state.selectedMethod === 'card') {
      return {
        card_number: $('cardNumber').value.replace(/\D/g, ''),
        card_holder: $('cardHolder').value.trim(),
        card_expiry: $('cardExpiry').value.trim(),
        card_cvv: $('cardCvv').value.replace(/\D/g, ''),
      };
    }
    return {
      cod_address: $('codAddress').value.trim(),
      cod_id_type: $('codIdType').value,
      cod_id_number: $('codIdNumber').value.trim(),
      cod_alt_phone: $('codAltPhone').value.replace(/\D/g, ''),
      cod_confirmed: $('codConfirmed').checked,
    };
  }

  async function submitBooking(e) {
    e.preventDefault();
    const check = validateAll(true, true);
    if (!check.isReady) return;

    const btn = $('submitBookingBtn');
    btn.disabled = true;
    btn.textContent = 'Processing Booking...';

    const payload = {
      trip_type: $('tripType').value,
      vehicle_id: parseInt($('vehicleSelect').value, 10),
      tour_package_id: state.selectedPackageId,
      pickup_state: $('pickupState').value,
      pickup_city: $('pickupCity').value.trim(),
      pickup_address: $('pickupAddress').value.trim(),
      drop_state: $('dropState').value,
      drop_city: $('dropCity').value.trim(),
      pickup_date: $('pickupDate').value,
      return_date: $('returnDate').value,
      vehicle_count: parseInt($('vehicleCount').value || '1', 10),
      passengers: parseInt($('passengers').value || '4', 10),
      estimated_km: parseInt($('estimatedKm').value || '300', 10),
      promo_code: $('promoCode').value.trim(),
      customer_name: $('customerName').value.trim(),
      customer_phone: $('customerPhone').value.replace(/\D/g, ''),
      customer_whatsapp: $('customerWhatsapp').value.replace(/\D/g, ''),
      customer_email: $('customerEmail').value.trim(),
      kyc_id_type: $('kycIdType').value.trim(),
      kyc_id_number: $('kycIdNumber').value.trim().toUpperCase(),
      gst_number: $('gstNumber').value.trim().toUpperCase(),
      special_requests: $('specialRequests').value.trim(),
      payment_method: state.selectedMethod,
      payment_details: buildPaymentDetailsPayload(),
    };

    try {
      const res = await fetch('/api/bookings/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken'),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        alert('Validation error: ' + JSON.stringify(data.errors || data));
        validateAll(true);
        return;
      }

      loadNotificationsFeed();

      if (payload.payment_method === 'cod') {
        showReceiptModal(data.booking);
      } else {
        openRazorpayCheckout(data.booking, data.razorpay_order);
      }
    } catch (err) {
      alert('Network error submitting booking: ' + err.message);
    } finally {
      validateAll(false);
    }
  }

  function openRazorpayCheckout(booking, order) {
    if (order.mode === 'live' && typeof window.Razorpay !== 'undefined') {
      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'Guna Tour & Travels',
        description: `Booking ${booking.booking_ref}`,
        order_id: order.order_id,
        prefill: {
          name: booking.customer_name,
          email: booking.customer_email,
          contact: booking.customer_phone,
          method: booking.payment_method,
        },
        theme: { color: '#081733' },
        handler: async function (response) {
          await verifyRazorpayOrder(booking.booking_ref, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            mode: 'live',
          });
        },
      });
      rzp.on('payment.failed', function (resp) {
        const reason = resp?.error?.description || resp?.error?.reason || 'Payment blocked or declined by Razorpay.';
        alert(`Razorpay Notice: ${reason}\n\nTip: If using Brave Browser, turn OFF Brave Shields for 127.0.0.1 (or use Chrome/Edge), and verify your .env uses rzp_test_ keys for test cards.`);
      });
      rzp.open();
      return;
    }

    // Interactive Razorpay Sandbox Checkout Screen (Bank / UPI PhonePe-GPay OK / Card 3DS)
    const meta = booking.payment_meta || {};
    let detailHtml = '';
    let actionLabel = `OK — Complete Razorpay Payment (${money(booking.total_amount)})`;

    if (booking.payment_method === 'netbanking') {
      detailHtml = `
        <p><strong>Bank:</strong> ${meta.bank_name} (${meta.bank_code})</p>
        <p><strong>Account Holder:</strong> ${meta.account_holder} • <strong>A/C:</strong> ${meta.masked_account}</p>
        <p><strong>IFSC:</strong> ${meta.ifsc}</p>
        <div class="field" style="margin-top:12px;">
          <label for="rzpBankOtp">Enter Bank 6-Digit OTP to Authorize Debit *</label>
          <input type="text" id="rzpBankOtp" maxlength="6" placeholder="6-digit OTP (Test: 482910)" value="482910" />
          <small class="err-msg" id="rzpOtpErr"></small>
        </div>`;
      actionLabel = `Authorize ${meta.bank_name} & Pay ${money(booking.total_amount)}`;
    } else if (booking.payment_method === 'upi') {
      detailHtml = `
        <p><strong>UPI App:</strong> ${meta.upi_app}</p>
        <p><strong>Mobile:</strong> ${meta.upi_phone} • <strong>UPI ID:</strong> ${meta.upi_id}</p>
        <div style="background:#eef2f7;border:1px solid var(--navy-800);padding:12px;border-radius:10px;margin-top:10px;">
          📲 Payment request of <strong>${money(booking.total_amount)}</strong> sent to <strong>${meta.upi_id}</strong>.
          Click <strong>OK</strong> below after approving on ${meta.upi_app} to finalize via Razorpay.
        </div>`;
      actionLabel = `OK — Confirm & Pay ${money(booking.total_amount)} via Razorpay`;
    } else {
      detailHtml = `
        <p><strong>Card Network:</strong> ${meta.card_network} ending in •••• ${meta.card_last4}</p>
        <div class="field" style="margin-top:12px;">
          <label for="rzpCardOtp">Enter 3DS Card OTP *</label>
          <input type="text" id="rzpCardOtp" maxlength="6" placeholder="6-digit OTP (Test: 739201)" value="739201" />
          <small class="err-msg" id="rzpOtpErr"></small>
        </div>`;
      actionLabel = `Verify OTP & Pay ${money(booking.total_amount)}`;
    }

    $('rzpModalTitle').textContent = `Pay ${money(booking.total_amount)} • ${booking.booking_ref}`;
    $('rzpModalBody').innerHTML = `
      <div class="rzp-summary-box">
        <div><strong>Razorpay Order ID:</strong> <code>${order.order_id}</code></div>
        <div><strong>Route:</strong> ${booking.pickup_city} → ${booking.drop_city}</div>
        <div><strong>Amount Payable:</strong> <strong style="color:var(--navy-800);">${money(booking.total_amount)}</strong></div>
        <hr style="border:none;border-top:1px solid var(--border);margin:10px 0;" />
        ${detailHtml}
      </div>
      <button type="button" id="confirmSandboxRzpBtn" class="btn btn-navy" style="width:100%;">${actionLabel}</button>
    `;
    $('razorpayModal').classList.add('open');

    $('confirmSandboxRzpBtn').addEventListener('click', async () => {
      const otpEl = $('rzpBankOtp') || $('rzpCardOtp');
      if (otpEl) {
        const otpVal = otpEl.value.replace(/\D/g, '');
        if (!/^\d{6}$/.test(otpVal)) {
          const errEl = $('rzpOtpErr');
          if (errEl) errEl.textContent = 'Please enter a valid 6-digit OTP to authorize payment.';
          return;
        }
      }
      const confirmBtn = $('confirmSandboxRzpBtn');
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Verifying with Razorpay...';
      await verifyRazorpayOrder(booking.booking_ref, {
        razorpay_order_id: order.order_id,
        razorpay_payment_id: order.sandbox_payment_id,
        razorpay_signature: order.sandbox_signature,
        mode: 'sandbox',
      });
    });
  }

  async function verifyRazorpayOrder(bookingRef, payload) {
    const res = await fetch('/api/payments/verify/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken'),
      },
      body: JSON.stringify({ booking_ref: bookingRef, ...payload }),
    });
    const data = await res.json();
    $('razorpayModal').classList.remove('open');
    if (!res.ok) {
      alert(data.error || 'Payment verification failed.');
      return;
    }
    loadNotificationsFeed();
    showReceiptModal(data.booking);
  }

  async function resetBookingForm() {
    const form = $('bookingForm');
    if (!form) return;
    form.reset();

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const fmt = (d) => d.toISOString().split('T')[0];
    $('pickupDate').value = fmt(today);
    $('returnDate').value = fmt(tomorrow);
    $('pickupCity').value = '';
    $('dropCity').value = '';
    $('vehicleCount').value = '1';
    $('passengers').value = '4';
    $('estimatedKm').value = '450';
    state.selectedPackageId = null;

    form.querySelectorAll('input, select').forEach((el) => {
      delete el.dataset.touched;
      el.classList.remove('valid', 'invalid');
    });
    document.querySelectorAll('.err-msg').forEach((el) => {
      el.textContent = '';
    });

    $('cardNumberPreview').textContent = '•••• •••• •••• ••••';
    $('cardHolderPreview').textContent = 'YOUR NAME';
    $('cardExpiryPreview').textContent = 'MM/YY';
    $('cardNetworkBadge').textContent = 'CARD';
    $('lblKycIdNumber').textContent = 'Aadhaar / PAN Number';
    $('kycIdNumber').placeholder = 'Select Aadhaar or PAN first';

    prefillLoggedInUser();
    await refreshQuote();
    validateAll(false);
  }

  function showReceiptModal(booking) {
    resetBookingForm();
    $('receiptTitle').textContent = `Booking ${booking.booking_ref} Confirmed`;
    const notifRows = (booking.notifications || [])
      .map(
        (n) => `<li><strong>${n.channel.toUpperCase()}</strong> (${n.trigger_event}) → ${n.recipient} [${n.status}]</li>`
      )
      .join('');

    $('receiptBody').innerHTML = `
      <div class="rzp-summary-box">
        <p><strong>Status:</strong> ${booking.payment_status_display}</p>
        <p><strong>Customer:</strong> ${booking.customer_name} (${booking.customer_phone})</p>
        <p><strong>WhatsApp:</strong> ${booking.customer_whatsapp || booking.customer_phone}</p>
        ${booking.kyc_id_type ? `<p><strong>KYC Proof:</strong> ${booking.kyc_id_type} (${booking.kyc_id_number})</p>` : ''}
        ${booking.gst_number ? `<p><strong>GSTIN:</strong> ${booking.gst_number}</p>` : ''}
        <p><strong>Route:</strong> ${booking.pickup_city}, ${booking.pickup_state} → ${booking.drop_city}, ${booking.drop_state}</p>
        <p><strong>Vehicle:</strong> ${booking.vehicle_name} × ${booking.vehicle_count}</p>
        <p><strong>Total Amount:</strong> <strong>${money(booking.total_amount)}</strong></p>
        ${booking.razorpay_payment_id ? `<p><strong>Razorpay Payment ID:</strong> <code>${booking.razorpay_payment_id}</code></p>` : ''}
      </div>
      <div>
        <strong>Travels Email &amp; SMS Dispatch Log:</strong>
        <ul style="font-size:0.84rem;padding-left:18px;margin-top:6px;">${notifRows}</ul>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;">
        <a href="/my-bookings/" class="btn btn-navy" style="text-align:center;">View My Bookings →</a>
        <button type="button" class="btn btn-black" onclick="document.getElementById('receiptModal').classList.remove('open')">Done</button>
      </div>
    `;
    $('receiptModal').classList.add('open');
  }

  function renderReviews() {
    const list = $('reviewsList');
    list.innerHTML = state.bootstrap.reviews
      .map(
        (r) => `
      <div class="review-card">
        <div class="review-head">
          <div>
            <strong>${r.customer_name}</strong> • <span class="muted-text">${r.city}</span>
            ${r.route_taken ? `<div style="font-size:0.78rem;color:var(--navy-700);font-weight:700;">Route: ${r.route_taken}</div>` : ''}
          </div>
          <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        </div>
        <h4 style="margin:4px 0;color:var(--navy-950);">${r.title}</h4>
        <p style="margin:0;font-size:0.9rem;">${r.comment}</p>
        ${r.video_url ? `<video class="review-video" controls preload="metadata" src="${r.video_url}"></video>` : ''}
      </div>`
      )
      .join('');
  }

  async function loadNotificationsFeed() {
    const res = await fetch('/api/notifications/');
    if (!res.ok) return;
    const logs = await res.json();
    const box = $('notifFeedList');
    if (!logs.length) return;
    box.innerHTML = logs
      .slice(0, 8)
      .map(
        (l) => `
      <div class="notif-item">
        <strong>${l.channel.toUpperCase()} • ${l.trigger_event.replace('_', ' ')}</strong>
        <div>${l.booking_ref} → ${l.recipient}</div>
        <small style="color:var(--success);">${l.status}</small>
      </div>`
      )
      .join('');
  }

  function bindEvents() {
    $('mobileMenuBtn').addEventListener('click', () => {
      $('navLinks').classList.toggle('open');
    });

    $('fleetFilter').querySelectorAll('.filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('fleetFilter').querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        state.selectedCategory = btn.dataset.cat;
        renderFleet();
      });
    });

    $('paymentTabs').querySelectorAll('.pay-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        $('paymentTabs').querySelectorAll('.pay-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.selectedMethod = tab.dataset.method;
        document.querySelectorAll('.payment-screen').forEach((s) => s.classList.remove('active'));
        $(`screen-${state.selectedMethod}`).classList.add('active');
        if (state.selectedMethod === 'cod' && !$('codAddress').value.trim() && $('pickupAddress').value.trim().length >= 10) {
          $('codAddress').value = $('pickupAddress').value.trim();
        }
        validateAll(false);
      });
    });

    $('bankSearch').addEventListener('input', (e) => renderBanks(e.target.value));

    $('sameCodAddrBtn')?.addEventListener('click', () => {
      const pAddr = $('pickupAddress').value.trim();
      if (pAddr.length < 10) {
        alert('Enter your full pickup address (min 10 characters) in Step 1 first.');
        return;
      }
      $('codAddress').value = pAddr;
      $('codAddress').dataset.touched = '1';
      validateAll(true, false);
    });

    $('sameWhatsappBtn').addEventListener('click', () => {
      const mobile = $('customerPhone').value.replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(mobile)) {
        alert('Enter a valid 10-digit Mobile Number first.');
        return;
      }
      $('customerWhatsapp').value = mobile;
      $('customerWhatsapp').dataset.touched = '1';
      validateAll(true, false);
    });

    $('kycIdType').addEventListener('change', (e) => {
      const val = e.target.value;
      const inp = $('kycIdNumber');
      if (val === 'Aadhaar') {
        $('lblKycIdNumber').textContent = '12-Digit Aadhaar Number *';
        inp.placeholder = 'e.g. 123456789012';
        inp.maxLength = 12;
      } else if (val === 'PAN') {
        $('lblKycIdNumber').textContent = '10-Char PAN Number *';
        inp.placeholder = 'e.g. ABCDE1234F';
        inp.maxLength = 10;
      } else {
        $('lblKycIdNumber').textContent = 'Aadhaar / PAN Number';
        inp.placeholder = 'Select Aadhaar or PAN first';
        inp.maxLength = 16;
      }
      validateAll(true, false);
    });

    $('autoFillUpiBtn').addEventListener('click', () => {
      const phone = $('upiPhone').value.replace(/\D/g, '') || $('customerPhone').value.replace(/\D/g, '');
      const appObj = state.bootstrap.upi_apps.find((u) => u.code === state.selectedUpiApp);
      if (/^[6-9]\d{9}$/.test(phone) && appObj) {
        $('upiPhone').value = phone;
        $('upiId').value = `${phone}${appObj.default_suffix}`;
        validateAll(true);
      } else {
        alert('Enter a valid 10-digit mobile number first.');
      }
    });

    // Live Card Preview formatting
    $('cardNumber').addEventListener('input', (e) => {
      const raw = e.target.value.replace(/\D/g, '').slice(0, 19);
      e.target.value = raw.replace(/(.{4})/g, '$1 ').trim();
      $('cardNumberPreview').textContent = e.target.value || '•••• •••• •••• ••••';
      $('cardNetworkBadge').textContent = detectCardNetwork(raw);
      validateAll(true);
    });
    $('cardHolder').addEventListener('input', (e) => {
      $('cardHolderPreview').textContent = (e.target.value || 'YOUR NAME').toUpperCase();
      validateAll(true);
    });
    $('cardExpiry').addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 4);
      if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
      e.target.value = v;
      $('cardExpiryPreview').textContent = v || 'MM/YY';
      validateAll(true);
    });

    ['vehicleSelect', 'pickupDate', 'returnDate', 'estimatedKm', 'vehicleCount', 'passengers'].forEach((id) => {
      $(id).addEventListener('change', async () => {
        await refreshQuote();
        validateAll(false);
      });
    });
    $('applyPromoBtn').addEventListener('click', async () => {
      await refreshQuote();
      validateAll(false);
    });

    document.addEventListener('guna:applyseason', async (e) => {
      const detail = e.detail || {};
      if (detail.promo_code) $('promoCode').value = detail.promo_code;
      if (detail.trip_type) $('tripType').value = detail.trip_type;
      const code = (detail.promo_code || '').toUpperCase();
      if (code === 'GUNABULK20') {
        if (parseInt($('vehicleCount').value || '1', 10) < 2) $('vehicleCount').value = '2';
        if (parseInt($('passengers').value || '1', 10) < 6) $('passengers').value = '6';
      } else if (code === 'YATRA18') {
        if (parseInt($('passengers').value || '1', 10) < 6) $('passengers').value = '8';
      } else if (code === 'SCHOOL15') {
        if (parseInt($('passengers').value || '1', 10) < 10) $('passengers').value = '20';
      }
      await refreshQuote();
      validateAll(false);
      $('booking')?.scrollIntoView({ behavior: 'smooth' });
    });

    // Validate on typing across booking & payment inputs (only show inline errors on touched fields)
    $('bookingForm').querySelectorAll('input, select').forEach((el) => {
      el.addEventListener('input', () => {
        el.dataset.touched = '1';
        validateAll(true, false);
      });
      el.addEventListener('change', () => {
        el.dataset.touched = '1';
        validateAll(true, false);
      });
      el.addEventListener('blur', () => {
        el.dataset.touched = '1';
        validateAll(true, false);
      });
    });

    $('bookingForm').addEventListener('submit', submitBooking);
    $('refreshNotifBtn').addEventListener('click', loadNotificationsFeed);
    $('closeRzpModal').addEventListener('click', () => $('razorpayModal').classList.remove('open'));
    $('closeReceiptModal').addEventListener('click', () => $('receiptModal').classList.remove('open'));

    $('revVideo').addEventListener('change', (e) => {
      const file = e.target.files[0];
      const preview = $('revVideoPreview');
      if (file) {
        preview.src = URL.createObjectURL(file);
        preview.style.display = 'block';
      } else {
        preview.style.display = 'none';
      }
    });

    $('reviewForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData($('reviewForm'));
      $('revStatus').textContent = 'Uploading review...';
      const res = await fetch('/api/reviews/', {
        method: 'POST',
        headers: { 'X-CSRFToken': getCookie('csrftoken') },
        body: formData,
      });
      if (res.ok) {
        const newRev = await res.json();
        state.bootstrap.reviews.unshift(newRev);
        renderReviews();
        $('reviewForm').reset();
        $('revVideoPreview').style.display = 'none';
        $('revStatus').textContent = '✓ Thank you! Your review & video are now live.';
      } else {
        const err = await res.json();
        $('revStatus').textContent = 'Error: ' + JSON.stringify(err.errors || err);
      }
    });

    $('showQrGuideBtn').addEventListener('click', () => {
      $('receiptTitle').textContent = 'Run Guna Tour & Travels React Native App';
      $('receiptBody').innerHTML = `
        <div class="rzp-summary-box">
          <p><strong>1. Open terminal inside the <code>mobile/</code> folder</strong></p>
          <p><code>npm install</code></p>
          <p><strong>2. Set your backend API URL in <code>mobile/src/config.js</code></strong></p>
          <p><strong>3. Launch with Expo Go on Android/iOS:</strong></p>
          <p><code>npx expo start</code></p>
          <p><strong>4. Build standalone Android APK:</strong></p>
          <p><code>npx eas build -p android --profile preview</code></p>
        </div>
        <button type="button" class="btn btn-navy" style="width:100%;" onclick="document.getElementById('receiptModal').classList.remove('open')">Got It</button>
      `;
      $('receiptModal').classList.add('open');
    });

    bindAiAssistant();
  }

  function updateAiProviderBadge() {
    const badge = $('aiProviderBadge');
    if (!badge) return;
    const integ = state.bootstrap?.integrations || {};
    if (integ.ai_assistant_configured) {
      badge.classList.add('live');
      badge.textContent = `Live LLM: ${(integ.ai_provider || 'AI').toUpperCase()}`;
    } else {
      badge.classList.remove('live');
      badge.textContent = 'Smart Fleet Planner (Ready)';
    }
  }

  function bindAiAssistant() {
    const form = $('aiAssistantForm');
    if (!form) return;

    document.querySelectorAll('[data-ai-sample]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('aiTripPrompt').value = btn.dataset.aiSample || '';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const prompt = ($('aiTripPrompt')?.value || '').trim();
      const errEl = $('aiErrorMsg');
      const btn = $('aiGenerateBtn');
      const resultPanel = $('aiResultPanel');
      errEl.textContent = '';

      if (prompt.length < 6) {
        errEl.textContent = 'Please describe your trip (origin, destination, people, days).';
        return;
      }

      const prevText = btn.textContent;
      btn.disabled = true;
      btn.textContent = '⏳ Planning your itinerary & vehicle...';

      try {
        const lang = localStorage.getItem('guna_lang') || 'en';
        const res = await fetch('/api/ai-trip-assistant/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken'),
          },
          body: JSON.stringify({
            prompt,
            language: lang,
            pickup_date: $('aiPickupDate')?.value || $('pickupDate')?.value || '',
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || 'Unable to generate itinerary right now.';
          return;
        }
        renderAiPlan(data, resultPanel);
      } catch (err) {
        errEl.textContent = 'Network error while reaching AI Trip Assistant.';
      } finally {
        btn.disabled = false;
        btn.textContent = prevText;
      }
    });
  }

  function renderOptionCard(opt, isBulkAlt) {
    if (!opt) return '';
    return `
      <div class="ai-fleet-box ${isBulkAlt ? 'bulk-alt' : ''}">
        <div>
          <span class="offer-badge" style="background:${isBulkAlt ? '#075985' : '#0f172a'};color:#fff;">
            ${esc(opt.label)}
          </span>
          <h4>${esc(opt.vehicle_count)}x ${esc(opt.vehicle_name)}</h4>
          <small style="color:var(--muted);">${esc(opt.total_seats)} total seats (${esc(opt.seats_each)}/vehicle)</small>
          ${
            opt.promo_code
              ? `<div style="margin-top:6px;"><span class="ai-provider-pill live">Promo: ${esc(opt.promo_code)} (${esc(opt.discount_percent)}% OFF)</span></div>`
              : ''
          }
          <div style="margin-top:8px;">
            <div class="ai-price-line"><span>Base Fleet &amp; Driver</span><span>${money(opt.base_amount)}</span></div>
            <div class="ai-price-line" style="color:#166534;"><span>Promo Savings</span><span>- ${money(opt.discount_amount)}</span></div>
            <div class="ai-price-line"><span>GST (5%)</span><span>${money(opt.gst_amount)}</span></div>
            <div class="ai-price-line total"><span>Estimated Total</span><span>${money(opt.total_amount)}</span></div>
          </div>
        </div>
        <button type="button" class="btn btn-navy" style="width:100%;" data-apply-ai-opt="${isBulkAlt ? 'bulk' : 'primary'}">
          Apply ${esc(opt.promo_code || 'Plan')} &amp; Book →
        </button>
      </div>
    `;
  }

  function renderAiPlan(plan, host) {
    if (!host) return;
    const t = plan.trip || {};
    const engineTag = plan.llm_used
      ? `✨ Live LLM (${String(plan.provider || '').toUpperCase()} • ${plan.model})`
      : '⚡ Smart Fleet Planner (Live DB Grounded)';

    const itineraryHtml = (plan.itinerary || [])
      .map(
        (d) => `
        <div class="ai-day-item">
          <div class="ai-day-head">
            <strong>Day ${esc(d.day)}: ${esc(d.title)}</strong>
            <span class="ai-day-km">~${esc(d.approx_km)} km</span>
          </div>
          <div class="ai-day-route">${esc(d.route)}</div>
          <p class="ai-day-highlights">${esc(d.highlights)}</p>
        </div>`
      )
      .join('');

    const tipsHtml = (plan.travel_tips || []).map((tip) => `<li>${esc(tip)}</li>`).join('');

    host.innerHTML = `
      <div class="ai-summary-banner">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:1.02rem;">${esc(t.pickup_city)} → ${esc(t.drop_city)}</strong>
          <span class="ai-provider-pill ${plan.llm_used ? 'live' : ''}">${esc(engineTag)}</span>
        </div>
        <p style="margin:8px 0 0;font-size:0.88rem;color:#e2e8f0;">${esc(plan.summary)}</p>
        <div class="ai-summary-meta">
          <span>👥 ${esc(t.passengers)} Passengers</span>
          <span>🗓️ ${esc(t.days)} Days (${esc(t.pickup_date)} → ${esc(t.return_date)})</span>
          <span>🛣️ ~${esc(t.estimated_km)} km Round Trip</span>
        </div>
      </div>

      <p style="font-size:0.84rem;color:var(--navy-950);margin:0 0 10px;">
        <strong>Vehicle &amp; Discount Insight:</strong> ${esc(plan.vehicle_reasoning)} ${esc(plan.discount_reasoning)}
      </p>

      <div class="ai-fleet-cards">
        ${renderOptionCard(plan.primary_option, false)}
        ${renderOptionCard(plan.bulk_alternative, true)}
      </div>

      <h4 style="color:var(--navy-950);margin:8px 0;">Day-by-Day Route Itinerary</h4>
      <div class="ai-itinerary-list">${itineraryHtml}</div>

      ${
        tipsHtml
          ? `<div class="ai-tips-box"><strong>Chauffeur &amp; Route Tips:</strong><ul>${tipsHtml}</ul></div>`
          : ''
      }
    `;

    host.querySelectorAll('[data-apply-ai-opt]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const chosen = btn.dataset.applyAiOpt === 'bulk' ? plan.bulk_alternative : plan.primary_option;
        if (!chosen) return;
        $('tripType').value = chosen.trip_type || 'outstation';
        $('vehicleSelect').value = String(chosen.vehicle_id);
        $('pickupState').value = t.pickup_state;
        $('pickupCity').value = t.pickup_city;
        $('dropState').value = t.drop_state;
        $('dropCity').value = t.drop_city;
        $('pickupDate').value = t.pickup_date;
        $('returnDate').value = t.return_date;
        $('vehicleCount').value = String(chosen.vehicle_count);
        $('passengers').value = String(t.passengers);
        $('estimatedKm').value = String(t.estimated_km);
        $('promoCode').value = chosen.promo_code || '';
        $('specialRequests').value = `AI Planned Itinerary: ${t.pickup_city} to ${t.drop_city} (${t.days} days, ${t.passengers} pax)`;
        await refreshQuote();
        validateAll(false);
        document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
