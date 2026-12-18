export function luhnCheck(num) {
  const digits = (num || '').replace(/\D/g, '');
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

export function detectCardNetwork(num) {
  const d = (num || '').replace(/\D/g, '');
  if (d.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(d)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(d)) return 'RuPay';
  if (/^(34|37)/.test(d)) return 'Amex';
  return 'Card';
}

export function validateMobilePayment(method, details, selectedBank) {
  const errors = {};

  if (method === 'netbanking') {
    if (!selectedBank) {
      errors.bank = 'Select an Indian bank.';
      return errors;
    }
    const cidRegex = new RegExp(selectedBank.id_regex);
    if (!cidRegex.test((details.bank_customer_id || '').trim())) {
      errors.bank_customer_id = selectedBank.id_hint;
    }
    const acc = (details.account_number || '').replace(/\s+/g, '');
    const [minA, maxA] = selectedBank.account_digits;
    if (!/^\d+$/.test(acc) || acc.length < minA || acc.length > maxA) {
      errors.account_number = `${selectedBank.name} account must be ${minA}-${maxA} digits.`;
    }
    const holder = (details.account_holder_name || '').trim();
    if (holder.length < 3 || !/^[A-Za-z.\s]+$/.test(holder)) {
      errors.account_holder_name = 'Enter valid account holder name.';
    }
    const ifsc = (details.ifsc_code || '').trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc) || !ifsc.startsWith(selectedBank.ifsc_prefix)) {
      errors.ifsc_code = `IFSC must start with ${selectedBank.ifsc_prefix}.`;
    }
    if ((details.bank_password || '').trim().length < 6) {
      errors.bank_password = `${selectedBank.auth_label} min 6 chars.`;
    }
    if (!/^[6-9]\d{9}$/.test((details.bank_mobile || '').replace(/\D/g, ''))) {
      errors.bank_mobile = 'Enter 10-digit registered mobile.';
    }
  } else if (method === 'upi') {
    if (!/^[6-9]\d{9}$/.test((details.upi_phone || '').replace(/\D/g, ''))) {
      errors.upi_phone = 'Enter 10-digit PhonePe/GPay mobile number.';
    }
    if (!/^[a-z0-9.\-_]{3,}@[a-z]{2,}$/.test((details.upi_id || '').trim().toLowerCase())) {
      errors.upi_id = 'Enter valid UPI ID (e.g. 9876543210@ybl).';
    }
  } else if (method === 'card') {
    const rawNum = (details.card_number || '').replace(/\D/g, '');
    const network = detectCardNetwork(rawNum);
    if (!luhnCheck(rawNum)) {
      errors.card_number = 'Invalid card number.';
    }
    const cHolder = (details.card_holder || '').trim();
    if (cHolder.length < 3 || !/^[A-Za-z.\s]+$/.test(cHolder)) {
      errors.card_holder = 'Enter valid cardholder name.';
    }
    const expStr = (details.card_expiry || '').trim();
    const expMatch = expStr.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!expMatch) {
      errors.card_expiry = 'Expiry must be MM/YY.';
    } else {
      const now = new Date();
      const expMonth = parseInt(expMatch[1], 10);
      const expYear = 2000 + parseInt(expMatch[2], 10);
      if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
        errors.card_expiry = 'Card is expired. Use a valid card.';
      }
    }
    const reqCvv = network === 'Amex' ? 4 : 3;
    const cvv = (details.card_cvv || '').replace(/\D/g, '');
    if (cvv.length !== reqCvv) {
      errors.card_cvv = `Enter ${reqCvv}-digit CVV for ${network}.`;
    }
  } else if (method === 'cod') {
    if ((details.cod_address || '').trim().length < 10) {
      errors.cod_address = 'Enter COD verified pickup door no. & landmark (min 10 chars).';
    }
    if ((details.cod_id_number || '').trim().length < 4) {
      errors.cod_id_number = 'Enter Govt ID number.';
    }
    if (!/^[6-9]\d{9}$/.test((details.cod_alt_phone || '').replace(/\D/g, ''))) {
      errors.cod_alt_phone = 'Enter 10-digit alternate mobile.';
    }
    if (!details.cod_confirmed) {
      errors.cod_confirmed = 'Confirm Cash on Delivery terms.';
    }
  }

  return errors;
}
