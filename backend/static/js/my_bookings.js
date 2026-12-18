(() => {
  const $ = (id) => document.getElementById(id);
  const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  async function init() {
    $('mobileMenuBtn')?.addEventListener('click', () => {
      $('navLinks')?.classList.toggle('open');
    });

    $('tabLoginBtn').addEventListener('click', () => {
      $('tabLoginBtn').classList.add('active');
      $('tabRegisterBtn').classList.remove('active');
      $('loginForm').style.display = 'block';
      $('registerForm').style.display = 'none';
    });

    $('tabRegisterBtn').addEventListener('click', () => {
      $('tabRegisterBtn').classList.add('active');
      $('tabLoginBtn').classList.remove('active');
      $('registerForm').style.display = 'block';
      $('loginForm').style.display = 'none';
    });

    $('loginForm').addEventListener('submit', handleLogin);
    $('registerForm').addEventListener('submit', handleRegister);
    $('lookupForm').addEventListener('submit', handleLookup);
    $('logoutBtn').addEventListener('click', handleLogout);
    $('closeRzpModal').addEventListener('click', () => $('razorpayModal').classList.remove('open'));

    await loadMyBookings();
  }

  async function loadMyBookings() {
    const res = await fetch('/api/my-bookings/');
    if (!res.ok) {
      $('guestPortalView').style.display = 'grid';
      $('loggedInPortalView').style.display = 'none';
      return;
    }
    const data = await res.json();
    $('guestPortalView').style.display = 'none';
    $('loggedInPortalView').style.display = 'block';

    const u = data.user || {};
    $('profileName').textContent = u.full_name || 'Customer';
    $('profileMeta').textContent =
      `📱 ${u.phone || ''}  •  💬 WhatsApp: ${u.whatsapp_number || u.phone || ''}  •  📧 ${u.email || ''}` +
      (u.gst_number ? `  •  🏢 GSTIN: ${u.gst_number}` : '');

    renderBookingsList(data.bookings || []);
  }

  function renderBookingCardHtml(b, allowPayBtn = true) {
    const badgeColor =
      b.payment_status === 'paid' || b.payment_status === 'cod_confirmed'
        ? '#15803d'
        : b.payment_status === 'failed'
        ? '#b91c1c'
        : '#1e4eb0';

    return `
      <div class="booking-card" style="border-left:5px solid ${badgeColor};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:1.05rem;color:var(--navy-950);">${b.booking_ref}</strong>
          <span style="background:${badgeColor};color:#fff;padding:4px 10px;border-radius:999px;font-size:0.75rem;font-weight:800;">
            ${b.payment_status_display}
          </span>
        </div>
        <div style="font-size:0.9rem;color:var(--ink);line-height:1.6;">
          <div><strong>Route:</strong> ${b.pickup_city}, ${b.pickup_state} → ${b.drop_city}, ${b.drop_state}</div>
          <div><strong>Dates:</strong> ${b.pickup_date} to ${b.return_date}</div>
          <div><strong>Vehicle:</strong> ${b.vehicle_name} × ${b.vehicle_count} (${b.passengers} Pax)</div>
          <div><strong>WhatsApp:</strong> ${b.customer_whatsapp || b.customer_phone}</div>
          ${b.kyc_id_type ? `<div><strong>KYC Proof:</strong> ${b.kyc_id_type} (${b.kyc_id_number})</div>` : ''}
          ${b.gst_number ? `<div><strong>GSTIN:</strong> ${b.gst_number}</div>` : ''}
          <div><strong>Payment Method:</strong> ${b.payment_method_display}</div>
          <div><strong>Total Amount:</strong> <strong style="color:var(--navy-800);">${money(b.total_amount)}</strong></div>
          ${b.razorpay_payment_id ? `<div><strong>Razorpay ID:</strong> <code>${b.razorpay_payment_id}</code></div>` : ''}
        </div>
        ${
          allowPayBtn && (b.payment_status === 'pending' || b.payment_status === 'failed') && b.payment_method !== 'cod'
            ? `<button type="button" class="btn btn-navy" style="width:100%;margin-top:12px;" data-retry-ref="${b.booking_ref}">Complete Razorpay Payment →</button>`
            : ''
        }
      </div>
    `;
  }

  function renderBookingsList(bookings) {
    const list = $('myBookingsList');
    if (!bookings.length) {
      list.innerHTML = `
        <div class="booking-card" style="grid-column:1/-1;text-align:center;">
          <h3>No Bookings Yet</h3>
          <p class="muted-text">Book your first All-India trip and it will appear right here with live Razorpay receipts.</p>
          <a href="/#booking" class="btn btn-navy">Book Your First Ride →</a>
        </div>
      `;
      return;
    }
    list.innerHTML = bookings.map((b) => renderBookingCardHtml(b, true)).join('');
    list.querySelectorAll('[data-retry-ref]').forEach((btn) => {
      btn.addEventListener('click', () => retryPayment(btn.dataset.retryRef));
    });
  }

  async function handleLogin(e) {
    e.preventDefault();
    $('loginErr').textContent = '';
    const res = await fetch('/api/auth/login/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken'),
      },
      body: JSON.stringify({
        identifier: $('loginIdentifier').value.trim(),
        password: $('loginPassword').value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      $('loginErr').textContent = data.error || 'Login failed.';
      return;
    }
    await loadMyBookings();
  }

  async function handleRegister(e) {
    e.preventDefault();
    $('regErr').textContent = '';
    const res = await fetch('/api/auth/register/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken'),
      },
      body: JSON.stringify({
        full_name: $('regName').value.trim(),
        phone: $('regPhone').value.replace(/\D/g, ''),
        whatsapp_number: $('regWhatsapp').value.replace(/\D/g, ''),
        email: $('regEmail').value.trim(),
        default_city: $('regCity').value.trim(),
        gst_number: $('regGst').value.trim().toUpperCase(),
        password: $('regPassword').value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      $('regErr').textContent = data.errors ? Object.values(data.errors).join(' | ') : (data.error || 'Registration failed.');
      return;
    }
    await loadMyBookings();
  }

  async function handleLogout() {
    await fetch('/api/auth/logout/', {
      method: 'POST',
      headers: { 'X-CSRFToken': getCookie('csrftoken') },
    });
    await loadMyBookings();
  }

  async function handleLookup(e) {
    e.preventDefault();
    $('lookupErr').textContent = '';
    $('lookupResult').innerHTML = '';
    const res = await fetch('/api/bookings/lookup/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken'),
      },
      body: JSON.stringify({
        booking_ref: $('lookupRef').value.trim().toUpperCase(),
        customer_phone: $('lookupPhone').value.replace(/\D/g, ''),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      $('lookupErr').textContent = data.error || 'Booking not found.';
      return;
    }
    $('lookupResult').innerHTML = renderBookingCardHtml(data.booking, Boolean(data.razorpay_order));
    const retryBtn = $('lookupResult').querySelector('[data-retry-ref]');
    if (retryBtn && data.razorpay_order) {
      retryBtn.addEventListener('click', () => openRazorpayModal(data.booking, data.razorpay_order));
    }
  }

  async function retryPayment(bookingRef) {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingRef)}/retry-payment/`, {
      method: 'POST',
      headers: { 'X-CSRFToken': getCookie('csrftoken') },
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Could not initiate payment.');
      return;
    }
    openRazorpayModal(data.booking, data.razorpay_order);
  }

  function openRazorpayModal(booking, order) {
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
        },
        theme: { color: '#081733' },
        handler: async function (response) {
          await verifyPayment(booking.booking_ref, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            mode: 'live',
          });
        },
      });
      rzp.open();
      return;
    }

    $('rzpModalTitle').textContent = `Pay ${money(booking.total_amount)} • ${booking.booking_ref}`;
    $('rzpModalBody').innerHTML = `
      <div class="rzp-summary-box">
        <div><strong>Order ID:</strong> <code>${order.order_id}</code></div>
        <div><strong>Amount:</strong> ${money(booking.total_amount)}</div>
        <div class="field" style="margin-top:10px;">
          <label for="portalOtp">Enter 6-Digit OTP (Test: 482910)</label>
          <input type="text" id="portalOtp" maxlength="6" value="482910" />
        </div>
      </div>
      <button type="button" id="portalConfirmPayBtn" class="btn btn-navy" style="width:100%;">
        OK — Complete Razorpay Payment (${money(booking.total_amount)})
      </button>
    `;
    $('razorpayModal').classList.add('open');
    $('portalConfirmPayBtn').addEventListener('click', async () => {
      const otp = ($('portalOtp').value || '').replace(/\D/g, '');
      if (!/^\d{6}$/.test(otp)) {
        alert('Enter a valid 6-digit OTP.');
        return;
      }
      await verifyPayment(booking.booking_ref, {
        razorpay_order_id: order.order_id,
        razorpay_payment_id: order.sandbox_payment_id,
        razorpay_signature: order.sandbox_signature,
        mode: 'sandbox',
      });
    });
  }

  async function verifyPayment(bookingRef, payload) {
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
    alert(`Payment Confirmed! ${data.booking.booking_ref} is now PAID.`);
    await loadMyBookings();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
