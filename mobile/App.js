import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import { API_BASE_URL } from './src/config';
import { MOBILE_TRANSLATIONS, SEASONAL_SLIDES, getMonthOrderedSlides } from './src/i18n';
import { COLORS } from './src/theme';
import { detectCardNetwork, validateMobilePayment } from './src/validation';

function ReviewVideoPlayer({ uri }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      style={{ width: '100%', height: 180, marginTop: 10, borderRadius: 10, backgroundColor: '#000' }}
    />
  );
}

const LOCAL_IMAGES = {
  hero: require('./assets/images/hero-banner.jpg'),
  sedan: require('./assets/images/vehicle-sedan.jpg'),
  suv: require('./assets/images/hero-banner.jpg'),
  tempo: require('./assets/images/vehicle-tempo.jpg'),
  bus: require('./assets/images/vehicle-volvo.jpg'),
  luxury: require('./assets/images/vehicle-sedan.jpg'),
  muruganLogo: require('./assets/images/murugan-vel-logo.jpg'),
  seasonDevotional: require('./assets/images/season-devotional.jpg'),
  seasonMarriage: require('./assets/images/season-marriage.jpg'),
  seasonSchool: require('./assets/images/season-school.jpg'),
  seasonSummer: require('./assets/images/season-summer.jpg'),
};

export default function App() {
  const [lang, setLang] = useState('en');
  const [seasonIdx, setSeasonIdx] = useState(0);
  const [activeTab, setActiveTab] = useState('book');
  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState(null);
  const [serverError, setServerError] = useState('');

  const blingAnim = useRef(new Animated.Value(0)).current;
  const heroZoomAnim = useRef(new Animated.Value(0)).current;
  const tr = MOBILE_TRANSLATIONS[lang] || MOBILE_TRANSLATIONS.en;

  const seasonalSlides = useMemo(() => {
    const serverSlides = bootstrap?.seasonal_campaigns;
    if (Array.isArray(serverSlides) && serverSlides.length) {
      const slugToKey = {
        devotional: 'seasonDevotional',
        marriage: 'seasonMarriage',
        school: 'seasonSchool',
        summer: 'seasonSummer',
      };
      return getMonthOrderedSlides(
        serverSlides.map((s) => ({ ...s, imageKey: slugToKey[s.slug] || 'seasonDevotional' })),
        bootstrap?.travels_info?.current_month
      );
    }
    return getMonthOrderedSlides(SEASONAL_SLIDES);
  }, [bootstrap]);

  useEffect(() => {
    const blingLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(blingAnim, { toValue: 1, duration: 1100, useNativeDriver: false }),
        Animated.timing(blingAnim, { toValue: 0, duration: 1100, useNativeDriver: false }),
      ])
    );
    const zoomLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(heroZoomAnim, { toValue: 1, duration: 4800, useNativeDriver: true }),
        Animated.timing(heroZoomAnim, { toValue: 0, duration: 4800, useNativeDriver: true }),
      ])
    );
    blingLoop.start();
    zoomLoop.start();
    return () => {
      blingLoop.stop();
      zoomLoop.stop();
    };
  }, [blingAnim, heroZoomAnim]);

  useEffect(() => {
    const id = setInterval(() => {
      setSeasonIdx((prev) => (prev + 1) % seasonalSlides.length);
    }, 5500);
    return () => clearInterval(id);
  }, [seasonalSlides.length]);

  const blingBorderColor = blingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#facc15', '#ffffff'],
  });
  const gunaGoldNavyColor = blingAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#ffe57f', '#1e4eb0', '#facc15'],
  });
  const gunaSubNavyGoldColor = blingAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#60a5fa', '#facc15', '#fde047'],
  });
  const sparkleGoldOpacity = blingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });
  const sparkleWhiteOpacity = blingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.35],
  });
  const heroScale = heroZoomAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });

  // Booking State
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [tripType, setTripType] = useState('outstation');
  const [pickupState, setPickupState] = useState('Tamil Nadu');
  const [pickupCity, setPickupCity] = useState('Chennai');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropState, setDropState] = useState('Karnataka');
  const [dropCity, setDropCity] = useState('Bengaluru');
  const [pickupDate, setPickupDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnDate, setReturnDate] = useState(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [vehicleCount, setVehicleCount] = useState('1');
  const [passengers, setPassengers] = useState('4');
  const [estimatedKm, setEstimatedKm] = useState('350');
  const [promoCode, setPromoCode] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [quote, setQuote] = useState({ total_amount: '0.00', discount_amount: '0.00', offer_message: '' });

  // Customer Contact, WhatsApp & KYC/GST
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [kycIdType, setKycIdType] = useState('');
  const [kycIdNumber, setKycIdNumber] = useState('');
  const [showGstInput, setShowGstInput] = useState(false);
  const [gstNumber, setGstNumber] = useState('');

  // Customer Login & My Bookings State
  const [authToken, setAuthToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [authMode, setAuthMode] = useState('login');
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regWa, setRegWa] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regGst, setRegGst] = useState('');
  const [regPass, setRegPass] = useState('');
  const [lookupRef, setLookupRef] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  // Payment Screen State
  const [paymentMethod, setPaymentMethod] = useState('netbanking');
  const [selectedBankCode, setSelectedBankCode] = useState('HDFC');
  const [bankSearch, setBankSearch] = useState('');
  const [selectedUpiApp, setSelectedUpiApp] = useState('phonepe');

  // Payment Fields
  const [bankCustomerId, setBankCustomerId] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankPassword, setBankPassword] = useState('');
  const [bankMobile, setBankMobile] = useState('');

  const [upiPhone, setUpiPhone] = useState('');
  const [upiId, setUpiId] = useState('');

  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const [codAddress, setCodAddress] = useState('');
  const [codIdType, setCodIdType] = useState('Aadhaar Last 4');
  const [codIdNumber, setCodIdNumber] = useState('');
  const [codAltPhone, setCodAltPhone] = useState('');
  const [codConfirmed, setCodConfirmed] = useState(false);

  // Razorpay & Receipt Modals
  const [rzpPending, setRzpPending] = useState(null);
  const [rzpOtp, setRzpOtp] = useState('482910');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Review Upload State
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revRoute, setRevRoute] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revVideo, setRevVideo] = useState(null);

  useEffect(() => {
    fetchBootstrap();
  }, []);

  async function fetchBootstrap() {
    setServerError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/bootstrap/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setBootstrap(data);
      if (data.vehicles?.length) {
        setSelectedVehicleId(data.vehicles[0].id);
      }
    } catch (e) {
      setServerError(`Cannot connect to Django API at ${API_BASE_URL} (${e.message}).`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!selectedVehicleId) return;
    fetchQuote();
  }, [selectedVehicleId, pickupDate, returnDate, vehicleCount, passengers, estimatedKm, promoCode]);

  async function fetchQuote() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/quote/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicle_id: selectedVehicleId,
          pickup_date: pickupDate,
          return_date: returnDate,
          estimated_km: parseInt(estimatedKm || '300', 10),
          vehicle_count: parseInt(vehicleCount || '1', 10),
          passengers: parseInt(passengers || '4', 10),
          promo_code: promoCode.trim(),
        }),
      });
      if (res.ok) {
        setQuote(await res.json());
      }
    } catch (_) {}
  }

  const selectedBank = useMemo(() => {
    if (!bootstrap?.indian_banks) return null;
    return bootstrap.indian_banks.find((b) => b.code === selectedBankCode) || bootstrap.indian_banks[0];
  }, [bootstrap, selectedBankCode]);

  const filteredBanks = useMemo(() => {
    const list = bootstrap?.indian_banks || [];
    const q = bankSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q));
  }, [bootstrap, bankSearch]);

  const selectedUpiObj = useMemo(() => {
    const list = bootstrap?.upi_apps || [];
    return list.find((u) => u.code === selectedUpiApp) || list[0] || { code: 'phonepe', name: 'PhonePe', default_suffix: '@ybl' };
  }, [bootstrap, selectedUpiApp]);

  const paymentDetails = useMemo(() => {
    if (paymentMethod === 'netbanking') {
      return {
        bank_code: selectedBankCode,
        bank_customer_id: bankCustomerId,
        account_holder_name: accountHolderName,
        account_number: accountNumber,
        ifsc_code: ifscCode.toUpperCase(),
        bank_password: bankPassword,
        bank_mobile: bankMobile,
      };
    }
    if (paymentMethod === 'upi') {
      return { upi_app: selectedUpiApp, upi_phone: upiPhone, upi_id: upiId.toLowerCase() };
    }
    if (paymentMethod === 'card') {
      return { card_number: cardNumber, card_holder: cardHolder, card_expiry: cardExpiry, card_cvv: cardCvv };
    }
    return {
      cod_address: codAddress,
      cod_id_type: codIdType,
      cod_id_number: codIdNumber,
      cod_alt_phone: codAltPhone,
      cod_confirmed: codConfirmed,
    };
  }, [
    paymentMethod, selectedBankCode, bankCustomerId, accountHolderName, accountNumber, ifscCode,
    bankPassword, bankMobile, selectedUpiApp, upiPhone, upiId, cardNumber, cardHolder, cardExpiry,
    cardCvv, codAddress, codIdType, codIdNumber, codAltPhone, codConfirmed,
  ]);

  const paymentErrors = useMemo(
    () => validateMobilePayment(paymentMethod, paymentDetails, selectedBank),
    [paymentMethod, paymentDetails, selectedBank]
  );

  const contactValidationError = useMemo(() => {
    if (customerName.trim().length < 2) return 'Enter customer full name.';
    if (!/^[6-9]\d{9}$/.test(customerPhone.replace(/\D/g, ''))) return 'Enter 10-digit Indian mobile number.';
    if (!/^[6-9]\d{9}$/.test(customerWhatsapp.replace(/\D/g, ''))) return 'Enter 10-digit WhatsApp number (or tap Same).';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail.trim())) return 'Enter valid email address.';
    if (kycIdType === 'Aadhaar' && !/^\d{12}$/.test(kycIdNumber.replace(/\D/g, ''))) {
      return 'Enter 12-digit Aadhaar number.';
    }
    if (kycIdType === 'PAN' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(kycIdNumber.trim().toUpperCase())) {
      return 'Enter 10-char PAN (e.g. ABCDE1234F).';
    }
    if (showGstInput && gstNumber.trim() && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNumber.trim().toUpperCase())) {
      return 'Enter valid 15-character GSTIN (e.g. 33AABCU9603R1ZM).';
    }
    if (pickupState.trim().length < 2 || pickupCity.trim().length < 2) return 'Enter pickup state and city.';
    if (pickupAddress.trim().length < 6) return 'Enter full pickup address & landmark.';
    if (dropState.trim().length < 2 || dropCity.trim().length < 2) return 'Enter destination state and city.';
    return '';
  }, [
    customerName, customerPhone, customerWhatsapp, customerEmail,
    kycIdType, kycIdNumber, gstNumber, pickupState, pickupCity, pickupAddress, dropState, dropCity,
  ]);

  const isFormValid = !contactValidationError && Object.keys(paymentErrors).length === 0;

  function applyUserProfile(u) {
    if (!u) return;
    setCurrentUser(u);
    if (u.full_name) setCustomerName(u.full_name);
    if (u.email) setCustomerEmail(u.email);
    const p10 = (u.phone || '').replace(/\D/g, '').slice(-10);
    const w10 = (u.whatsapp_number || '').replace(/\D/g, '').slice(-10);
    if (p10) setCustomerPhone(p10);
    if (w10) setCustomerWhatsapp(w10);
    else if (p10) setCustomerWhatsapp(p10);
    if (u.gst_number) {
      setShowGstInput(true);
      setGstNumber(u.gst_number);
    }
  }

  function resetBookingForm() {
    setTripType('outstation');
    setPickupAddress('');
    setPickupDate(new Date().toISOString().split('T')[0]);
    setReturnDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
    setVehicleCount('1');
    setPassengers('4');
    setEstimatedKm('350');
    setPromoCode('');
    setSpecialRequests('');
    setKycIdType('');
    setKycIdNumber('');
    setShowGstInput(false);
    setGstNumber('');

    if (currentUser) {
      applyUserProfile(currentUser);
    } else {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerWhatsapp('');
      setCustomerEmail('');
    }

    // Clear all payment inputs
    setBankCustomerId('');
    setAccountHolderName('');
    setAccountNumber('');
    setIfscCode('');
    setBankPassword('');
    setBankMobile('');
    setUpiPhone('');
    setUpiId('');
    setCardNumber('');
    setCardHolder('');
    setCardExpiry('');
    setCardCvv('');
    setCodAddress('');
    setCodIdNumber('');
    setCodAltPhone('');
    setCodConfirmed(false);
  }

  async function fetchMyBookings(tokenOverride = null) {
    const tok = tokenOverride || authToken;
    if (!tok) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/my-bookings/`, {
        headers: { Authorization: `Token ${tok}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyBookings(data.bookings || []);
        if (data.user) applyUserProfile(data.user);
      }
    } catch (_) {}
  }

  async function handleMobileLogin() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginId.trim(), password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Login Failed', data.error || 'Check email/phone and password.');
        return;
      }
      setAuthToken(data.token);
      applyUserProfile(data.user);
      await fetchMyBookings(data.token);
      Alert.alert('Welcome Back!', `Signed in as ${data.user.full_name}`);
    } catch (e) {
      Alert.alert('Network Error', e.message);
    }
  }

  async function handleMobileRegister() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: regName.trim(),
          phone: regPhone.replace(/\D/g, ''),
          whatsapp_number: regWa.replace(/\D/g, ''),
          email: regEmail.trim(),
          gst_number: regGst.trim().toUpperCase(),
          password: regPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.errors ? Object.values(data.errors).join('\n') : (data.error || 'Registration failed.');
        Alert.alert('Registration Error', errMsg);
        return;
      }
      setAuthToken(data.token);
      applyUserProfile(data.user);
      await fetchMyBookings(data.token);
      Alert.alert('Account Created!', 'Your profile & bookings are ready.');
    } catch (e) {
      Alert.alert('Network Error', e.message);
    }
  }

  async function handleGuestLookup() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/bookings/lookup/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_ref: lookupRef.trim().toUpperCase(),
          customer_phone: lookupPhone.replace(/\D/g, ''),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Not Found', data.error || 'No booking found.');
        return;
      }
      setLookupResult(data);
    } catch (e) {
      Alert.alert('Network Error', e.message);
    }
  }

  async function handleRetryMobilePayment(bookingRef) {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/bookings/${encodeURIComponent(bookingRef)}/retry-payment/`, {
        method: 'POST',
        headers: { Authorization: `Token ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Error', data.error || 'Could not start payment.');
        return;
      }
      setRzpOtp(data.booking.payment_method === 'card' ? '739201' : '482910');
      setRzpPending({ booking: data.booking, order: data.razorpay_order });
    } catch (e) {
      Alert.alert('Network Error', e.message);
    }
  }

  function handleAutoFillUpi() {
    const phone = (upiPhone || customerPhone).replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(phone)) {
      Alert.alert('Enter Mobile First', 'Please enter a valid 10-digit PhonePe / GPay mobile number.');
      return;
    }
    setUpiPhone(phone);
    setUpiId(`${phone}${selectedUpiObj.default_suffix || '@ybl'}`);
  }

  function handleCardExpiryChange(val) {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  }

  async function handleSubmitBooking() {
    if (!isFormValid) {
      const firstErr = contactValidationError || Object.values(paymentErrors)[0] || 'Please fill all required fields properly.';
      Alert.alert('Validation Required', firstErr);
      return;
    }

    setSubmitting(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Token ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/api/bookings/`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          trip_type: tripType,
          vehicle_id: selectedVehicleId,
          pickup_state: pickupState,
          pickup_city: pickupCity,
          pickup_address: pickupAddress,
          drop_state: dropState,
          drop_city: dropCity,
          pickup_date: pickupDate,
          return_date: returnDate,
          vehicle_count: parseInt(vehicleCount || '1', 10),
          passengers: parseInt(passengers || '4', 10),
          estimated_km: parseInt(estimatedKm || '300', 10),
          promo_code: promoCode.trim(),
          customer_name: customerName.trim(),
          customer_phone: customerPhone.replace(/\D/g, ''),
          customer_whatsapp: customerWhatsapp.replace(/\D/g, ''),
          customer_email: customerEmail.trim(),
          kyc_id_type: kycIdType,
          kyc_id_number: kycIdNumber.trim().toUpperCase(),
          gst_number: showGstInput ? gstNumber.trim().toUpperCase() : '',
          special_requests: specialRequests.trim(),
          payment_method: paymentMethod,
          payment_details: paymentDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Booking Validation Error', JSON.stringify(data.errors || data));
        return;
      }

      if (authToken) fetchMyBookings();

      if (paymentMethod === 'cod') {
        setConfirmedBooking(data.booking);
        resetBookingForm();
      } else {
        setRzpOtp(paymentMethod === 'card' ? '739201' : '482910');
        setRzpPending({ booking: data.booking, order: data.razorpay_order });
      }
    } catch (e) {
      Alert.alert('Network Error', e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRazorpay() {
    if (!rzpPending) return;
    if (rzpPending.booking.payment_method !== 'upi' && !/^\d{6}$/.test(rzpOtp.replace(/\D/g, ''))) {
      Alert.alert('OTP Required', 'Please enter a valid 6-digit OTP to authorize Razorpay payment.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/verify/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_ref: rzpPending.booking.booking_ref,
          razorpay_order_id: rzpPending.order.order_id,
          razorpay_payment_id: rzpPending.order.sandbox_payment_id,
          razorpay_signature: rzpPending.order.sandbox_signature,
          mode: rzpPending.order.mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Verification Failed', data.error || 'Payment could not be verified.');
        return;
      }
      setRzpPending(null);
      setConfirmedBooking(data.booking);
      resetBookingForm();
      if (authToken) fetchMyBookings();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function pickReviewVideo() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow media library access to upload a video review.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.length) {
      setRevVideo(result.assets[0]);
    }
  }

  async function submitReview() {
    if (!revName.trim() || !revCity.trim() || !revTitle.trim() || !revComment.trim()) {
      Alert.alert('Missing Info', 'Please fill Name, City, Title, and Experience.');
      return;
    }
    const form = new FormData();
    form.append('customer_name', revName.trim());
    form.append('city', revCity.trim());
    form.append('route_taken', revRoute.trim());
    form.append('rating', String(revRating));
    form.append('title', revTitle.trim());
    form.append('comment', revComment.trim());
    if (revVideo) {
      form.append('video', {
        uri: revVideo.uri,
        name: revVideo.fileName || 'review.mp4',
        type: revVideo.mimeType || 'video/mp4',
      });
    }

    const res = await fetch(`${API_BASE_URL}/api/reviews/`, { method: 'POST', body: form });
    if (res.ok) {
      Alert.alert('Thank You!', 'Your review & video are now live!');
      setRevName(''); setRevCity(''); setRevRoute(''); setRevTitle(''); setRevComment(''); setRevVideo(null);
      fetchBootstrap();
    } else {
      Alert.alert('Upload Failed', 'Could not post review.');
    }
  }

  function getVehicleImageSource(v) {
    return LOCAL_IMAGES[v.category] || LOCAL_IMAGES.hero;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <ActivityIndicator size="large" color={COLORS.white} />
        <Text style={{ color: COLORS.white, marginTop: 12, fontWeight: '700' }}>
          Loading Guna Tour & Travels...
        </Text>
      </SafeAreaView>
    );
  }

  const activeSeason = seasonalSlides[seasonIdx % seasonalSlides.length] || seasonalSlides[0];
  const isTa = lang === 'ta';

  function handleApplySeasonOffer(slide) {
    if (!slide) return;
    if (slide.promo_code) setPromoCode(slide.promo_code);
    if (slide.trip_type) setTripType(slide.trip_type);
    const code = (slide.promo_code || '').toUpperCase();
    if (code === 'GUNABULK20') {
      if (parseInt(vehicleCount || '1', 10) < 2) setVehicleCount('2');
      if (parseInt(passengers || '1', 10) < 6) setPassengers('6');
    } else if (code === 'YATRA18') {
      if (parseInt(passengers || '1', 10) < 6) setPassengers('8');
    } else if (code === 'SCHOOL15') {
      if (parseInt(passengers || '1', 10) < 10) setPassengers('20');
    }
    Alert.alert(
      isTa ? 'சலுகை சேர்க்கப்பட்டது!' : 'Seasonal Offer Applied!',
      `${slide.promo_code} (${isTa ? slide.offer_ta : slide.offer_en})`
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <Animated.View style={[styles.muruganLogoWrap, { borderColor: blingBorderColor }]}>
              <Image source={LOCAL_IMAGES.muruganLogo} style={styles.muruganLogoImg} resizeMode="cover" />
              <Animated.Text style={[styles.blingStar, styles.blingStarTop, { opacity: sparkleGoldOpacity }]}>✦</Animated.Text>
              <Animated.Text style={[styles.blingStar, styles.blingStarBottom, { opacity: sparkleWhiteOpacity }]}>✦</Animated.Text>
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brandTitle}>GUNA TOURS &amp; TRAVELS</Text>
              <Text style={styles.brandSub}>{tr.brandSub}</Text>
            </View>
          </View>
          <View style={styles.langTogglePill}>
            <TouchableOpacity
              style={[styles.langPillBtn, lang === 'en' && styles.langPillBtnActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langPillTxt, lang === 'en' && styles.langPillTxtActive]}>EN</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langPillBtn, lang === 'ta' && styles.langPillBtnActive]}
              onPress={() => setLang('ta')}
            >
              <Text style={[styles.langPillTxt, lang === 'ta' && styles.langPillTxtActive]}>தமிழ்</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.tabBar}>
        {[
          { key: 'book', label: tr.tabBook },
          { key: 'offers', label: tr.tabOffers },
          { key: 'reviews', label: tr.tabReviews },
          { key: 'bookings', label: currentUser ? tr.tabMyTrips : tr.tabLogin },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.topTab, activeTab === t.key && styles.topTabActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <Text style={[styles.topTabText, activeTab === t.key && styles.topTabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {!!serverError && (
          <View style={[styles.card, { borderColor: COLORS.danger, borderWidth: 1.5, backgroundColor: '#fef2f2' }]}>
            <Text style={{ color: COLORS.danger, fontWeight: '800', marginBottom: 4 }}>⚠ Backend Server Not Reachable</Text>
            <Text style={{ color: COLORS.ink, fontSize: 12, marginBottom: 8 }}>
              {serverError}{'\n'}Run Django with: python manage.py runserver 0.0.0.0:8000 (and allow Python in Windows Firewall).
            </Text>
            <TouchableOpacity style={styles.navyBtn} onPress={fetchBootstrap}>
              <Text style={styles.navyBtnText}>↻ Retry Connection</Text>
            </TouchableOpacity>
          </View>
        )}
        {activeTab === 'book' && (
          <View>
            {/* Seasonal Month-Aware Animated Carousel Card */}
            {activeSeason && (
              <View style={styles.seasonCard}>
                <View style={styles.seasonMediaWrap}>
                  <Animated.Image
                    source={LOCAL_IMAGES[activeSeason.imageKey] || LOCAL_IMAGES.seasonDevotional}
                    style={[styles.seasonImage, { transform: [{ scale: heroScale }] }]}
                    resizeMode="cover"
                  />
                  <View style={styles.seasonBadgeFloat}>
                    <Text style={styles.seasonBadgeFloatTxt}>
                      {isTa ? activeSeason.badge_ta : activeSeason.badge_en}
                    </Text>
                  </View>
                  <View style={styles.seasonOfferSticker}>
                    <Text style={styles.seasonOfferStickerTxt}>
                      ✨ {isTa ? activeSeason.offer_ta : activeSeason.offer_en}
                    </Text>
                  </View>
                </View>
                <View style={styles.seasonBody}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text style={styles.seasonEyebrow}>{tr.seasonTitle}</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        style={styles.seasonArrowBtn}
                        onPress={() => setSeasonIdx((prev) => (prev - 1 + seasonalSlides.length) % seasonalSlides.length)}
                      >
                        <Text style={styles.seasonArrowTxt}>‹</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.seasonArrowBtn}
                        onPress={() => setSeasonIdx((prev) => (prev + 1) % seasonalSlides.length)}
                      >
                        <Text style={styles.seasonArrowTxt}>›</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={styles.seasonTitleText}>
                    {isTa ? activeSeason.title_ta : activeSeason.title_en}
                  </Text>
                  <Text style={styles.seasonSubText}>
                    {isTa ? activeSeason.subtitle_ta : activeSeason.subtitle_en}
                  </Text>
                  <TouchableOpacity
                    style={styles.seasonApplyBtn}
                    onPress={() => handleApplySeasonOffer(activeSeason)}
                  >
                    <Text style={styles.seasonApplyBtnTxt}>{tr.applySeasonBtn}</Text>
                  </TouchableOpacity>
                  <View style={styles.seasonDotsRow}>
                    {seasonalSlides.map((s, idx) => (
                      <TouchableOpacity
                        key={s.slug}
                        style={[styles.seasonDotBtn, idx === (seasonIdx % seasonalSlides.length) && styles.seasonDotBtnActive]}
                        onPress={() => setSeasonIdx(idx)}
                      >
                        <Text style={{ fontSize: 12 }}>
                          {s.slug === 'devotional' ? '🙏' : s.slug === 'marriage' ? '💍' : s.slug === 'school' ? '🎓' : '☀️'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* Reference-Poster Style Hero Card (Navy Blue, Black & White) */}
            <View style={styles.heroCard}>
              <View style={styles.posterTopBar}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.posterItalic}>{tr.heroItalic}</Text>
                  <Animated.Text
                    style={[
                      styles.posterBrandBig,
                      {
                        color: gunaGoldNavyColor,
                        textShadowColor: 'rgba(250, 204, 21, 0.9)',
                        textShadowOffset: { width: 0, height: 0 },
                        textShadowRadius: 12,
                      },
                    ]}
                  >
                    GUNA
                  </Animated.Text>
                  <Animated.Text
                    style={[
                      styles.posterBrandSub,
                      {
                        color: gunaSubNavyGoldColor,
                        textShadowColor: 'rgba(30, 78, 176, 0.95)',
                        textShadowOffset: { width: 0, height: 0 },
                        textShadowRadius: 8,
                      },
                    ]}
                  >
                    TOURS &amp; TRAVELS • ★ ★ ★
                  </Animated.Text>
                </View>
                <View style={styles.shieldBox}>
                  <Text style={styles.shieldStars}>★ ★ ★</Text>
                  <Text style={styles.shieldTitle}>TRAVEL</Text>
                  <Text style={styles.shieldSub}>WITH TRUST</Text>
                  <Text style={styles.shieldTiny}>SINCE DAY ONE</Text>
                </View>
              </View>

              <Image source={LOCAL_IMAGES[activeSeason?.imageKey] || LOCAL_IMAGES.hero} style={styles.heroImage} resizeMode="cover" />

              <View style={styles.heroOverlayBox}>
                <View style={styles.respBanner}>
                  <Text style={styles.respBannerText}>{tr.heroResp}</Text>
                </View>
                <Text style={styles.memorableText}>{tr.heroMemorable}</Text>

                <View style={styles.posterSplitRow}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.posterBullet}>🛋️ Spacious &amp; Comfortable Seating</Text>
                    <Text style={styles.posterBullet}>❄️ Powerful Dual-Zone AC</Text>
                    <Text style={styles.posterBullet}>🛡️ Safe &amp; Reliable Journey</Text>
                    <Text style={styles.posterBullet}>🧑‍✈️ Experienced Drivers</Text>
                    <Text style={styles.posterBullet}>🧳 All Travel Needs</Text>
                  </View>
                  <View style={styles.contactPlaque}>
                    <Text style={styles.plaqueTop}>GUNA TRAVELS</Text>
                    <Text style={styles.plaquePhone}>{bootstrap?.travels_info?.phone || '+919597800784'}</Text>
                    <Text style={styles.plaqueSubText}>COMFORT ON EVERY MILE</Text>
                    <Text style={styles.plaqueCoverage}>📍 TN • KL • KA • ALL INDIA</Text>
                  </View>
                </View>
              </View>

              <View style={styles.servicesWhiteBar}>
                <Text style={styles.ourServicesHeader}>{tr.ourServices}</Text>
                <View style={styles.serviceMiniGrid}>
                  <Text style={styles.serviceMiniItem}>⛰️ Tour Packages</Text>
                  <Text style={styles.serviceMiniItem}>🛕 Pilgrimage</Text>
                  <Text style={styles.serviceMiniItem}>🗓️ One Day Trips</Text>
                  <Text style={styles.serviceMiniItem}>👨‍👩‍👧‍👦 Family &amp; Group</Text>
                  <Text style={styles.serviceMiniItem}>✈️ Airport</Text>
                  <Text style={styles.serviceMiniItem}>🏢 Corporate</Text>
                </View>
              </View>
              <View style={styles.posterFooterStrip}>
                <Text style={styles.posterFooterText}>{tr.footerQuote}</Text>
              </View>
            </View>

            {/* Vehicle Picker with Real Sample Vehicle Photos */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{tr.selectVehicleTitle}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                {(bootstrap?.vehicles || []).map((v) => {
                  const active = selectedVehicleId === v.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.chipCard, active && styles.chipCardActive]}
                      onPress={() => setSelectedVehicleId(v.id)}
                    >
                      <Image source={getVehicleImageSource(v)} style={styles.chipPhoto} resizeMode="cover" />
                      <View style={{ padding: 10 }}>
                        <Text style={[styles.chipTitle, active && { color: COLORS.white }]} numberOfLines={2}>
                          {v.name}
                        </Text>
                        <Text style={{ color: active ? COLORS.accentBlue : COLORS.muted, fontSize: 12, marginTop: 3 }}>
                          {v.seats} Seats • ₹{v.rate_per_km}/km
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>Trip Type</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {[
                  { id: 'outstation', label: 'Outstation' },
                  { id: 'bulk', label: 'Bulk / Wedding' },
                  { id: 'package', label: 'Tour Package' },
                  { id: 'local', label: 'One-Day Local' },
                  { id: 'airport', label: 'Airport' },
                ].map((tt) => (
                  <TouchableOpacity
                    key={tt.id}
                    style={[styles.bankPill, tripType === tt.id && styles.bankPillActive]}
                    onPress={() => setTripType(tt.id)}
                  >
                    <Text style={{ color: tripType === tt.id ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                      {tt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}>Pickup State & City</Text>
              <View style={styles.row2}>
                <TextInput style={[styles.input, { flex: 1 }]} value={pickupState} onChangeText={setPickupState} placeholder="Pickup State" />
                <TextInput style={[styles.input, { flex: 1 }]} value={pickupCity} onChangeText={setPickupCity} placeholder="Pickup City" />
              </View>
              <TextInput style={styles.input} value={pickupAddress} onChangeText={setPickupAddress} placeholder="Full Pickup Address & Landmark *" />

              <Text style={styles.label}>Destination State & City</Text>
              <View style={styles.row2}>
                <TextInput style={[styles.input, { flex: 1 }]} value={dropState} onChangeText={setDropState} placeholder="Drop State" />
                <TextInput style={[styles.input, { flex: 1 }]} value={dropCity} onChangeText={setDropCity} placeholder="Drop City" />
              </View>

              <View style={styles.row2}>
                <TextInput style={[styles.input, { flex: 1 }]} value={pickupDate} onChangeText={setPickupDate} placeholder="YYYY-MM-DD" />
                <TextInput style={[styles.input, { flex: 1 }]} value={returnDate} onChangeText={setReturnDate} placeholder="Return YYYY-MM-DD" />
              </View>
              <View style={styles.row2}>
                <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" value={vehicleCount} onChangeText={setVehicleCount} placeholder="Vehicles" />
                <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" value={passengers} onChangeText={setPassengers} placeholder="Passengers" />
                <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" value={estimatedKm} onChangeText={setEstimatedKm} placeholder="Est. KM" />
              </View>
              <View style={styles.row2}>
                <TextInput style={[styles.input, { flex: 1 }]} value={promoCode} onChangeText={setPromoCode} placeholder="Promo Code (e.g. GUNABULK20)" autoCapitalize="characters" />
                <TextInput style={[styles.input, { flex: 1 }]} value={specialRequests} onChangeText={setSpecialRequests} placeholder="Special Requests (Optional)" />
              </View>

              <View style={styles.quoteBanner}>
                <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 16 }}>
                  Total Payable: ₹{quote.total_amount}
                </Text>
                {!!quote.offer_message && (
                  <Text style={{ color: '#86efac', fontSize: 12, marginTop: 2 }}>{quote.offer_message}</Text>
                )}
              </View>
            </View>

            {/* Customer Contact, WhatsApp & KYC/GST */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>2. Traveler Contact, WhatsApp &amp; KYC / GST</Text>
              <TextInput style={styles.input} value={customerName} onChangeText={setCustomerName} placeholder="Full Name *" />
              <TextInput style={styles.input} value={customerPhone} onChangeText={setCustomerPhone} keyboardType="phone-pad" maxLength={10} placeholder="10-Digit Mobile Number *" />
              <View style={styles.row2}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 8 }]}
                  value={customerWhatsapp}
                  onChangeText={setCustomerWhatsapp}
                  keyboardType="phone-pad"
                  maxLength={10}
                  placeholder="10-Digit WhatsApp Number *"
                />
                <TouchableOpacity
                  style={[styles.bankPill, styles.bankPillActive, { justifyContent: 'center', marginBottom: 8 }]}
                  onPress={() => setCustomerWhatsapp(customerPhone.replace(/\D/g, ''))}
                >
                  <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 12 }}>Same</Text>
                </TouchableOpacity>
              </View>
              <TextInput style={styles.input} value={customerEmail} onChangeText={setCustomerEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email Address *" />

              <Text style={styles.label}>Aadhaar / PAN KYC (Optional)</Text>
              <View style={styles.row2}>
                {[
                  { id: '', label: 'None' },
                  { id: 'Aadhaar', label: 'Aadhaar (12d)' },
                  { id: 'PAN', label: 'PAN (10c)' },
                ].map((k) => (
                  <TouchableOpacity
                    key={k.id || 'none'}
                    style={[styles.bankPill, kycIdType === k.id && styles.bankPillActive]}
                    onPress={() => setKycIdType(k.id)}
                  >
                    <Text style={{ color: kycIdType === k.id ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                      {k.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!!kycIdType && (
                <TextInput
                  style={styles.input}
                  value={kycIdNumber}
                  onChangeText={setKycIdNumber}
                  autoCapitalize="characters"
                  maxLength={kycIdType === 'Aadhaar' ? 12 : 10}
                  keyboardType={kycIdType === 'Aadhaar' ? 'numeric' : 'default'}
                  placeholder={kycIdType === 'Aadhaar' ? '12-Digit Aadhaar Number *' : '10-Char PAN (e.g. ABCDE1234F) *'}
                />
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 6 }}>
                <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }]}>Need Company GST Invoice? (Optional)</Text>
                <Switch
                  value={showGstInput}
                  onValueChange={(val) => {
                    setShowGstInput(val);
                    if (!val) setGstNumber('');
                  }}
                  trackColor={{ true: COLORS.navy800 }}
                />
              </View>
              {showGstInput && (
                <TextInput
                  style={styles.input}
                  value={gstNumber}
                  onChangeText={setGstNumber}
                  autoCapitalize="characters"
                  maxLength={15}
                  placeholder="15-char Company GSTIN (e.g. 33AABCU9603R1ZM)"
                />
              )}
              {!!contactValidationError && (
                <Text style={styles.errBanner}>⚠ {contactValidationError}</Text>
              )}
            </View>

            {/* Payment Screens */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>3. Razorpay / COD Payment Screen</Text>
              <View style={styles.row2}>
                {[
                  { id: 'netbanking', label: '🏦 NetBank' },
                  { id: 'upi', label: '📲 UPI' },
                  { id: 'card', label: '💳 Card' },
                  { id: 'cod', label: '💵 COD' },
                ].map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.payModeBtn, paymentMethod === m.id && styles.payModeBtnActive]}
                    onPress={() => {
                      setPaymentMethod(m.id);
                      if (m.id === 'cod' && !codAddress.trim() && pickupAddress.trim().length >= 10) {
                        setCodAddress(pickupAddress.trim());
                      }
                    }}
                  >
                    <Text style={{ color: paymentMethod === m.id ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {paymentMethod === 'netbanking' && selectedBank && (
                <View style={styles.subPanel}>
                  <Text style={styles.label}>Search & Select Indian Bank:</Text>
                  <TextInput
                    style={styles.input}
                    value={bankSearch}
                    onChangeText={setBankSearch}
                    placeholder="Search bank (HDFC, ICICI, SBI, Axis, Canara...)"
                  />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                    {filteredBanks.map((b) => (
                      <TouchableOpacity
                        key={b.code}
                        style={[styles.bankPill, selectedBankCode === b.code && styles.bankPillActive]}
                        onPress={() => setSelectedBankCode(b.code)}
                      >
                        <Text style={{ color: selectedBankCode === b.code ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                          {b.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <Text style={styles.bankBanner}>
                    {selectedBank.name} • IFSC Prefix: {selectedBank.ifsc_prefix}...
                  </Text>
                  <TextInput style={styles.input} value={bankCustomerId} onChangeText={setBankCustomerId} placeholder={selectedBank.id_label} />
                  <TextInput style={styles.input} value={accountHolderName} onChangeText={setAccountHolderName} placeholder="Account Holder Name" />
                  <TextInput style={styles.input} value={accountNumber} onChangeText={setAccountNumber} keyboardType="numeric" placeholder={`Account No. (${selectedBank.account_digits.join('-')} digits)`} />
                  <TextInput style={styles.input} value={ifscCode} onChangeText={setIfscCode} autoCapitalize="characters" maxLength={11} placeholder={`IFSC (e.g. ${selectedBank.ifsc_prefix}000123)`} />
                  <TextInput style={styles.input} value={bankPassword} onChangeText={setBankPassword} secureTextEntry placeholder={selectedBank.auth_label} />
                  <TextInput style={styles.input} value={bankMobile} onChangeText={setBankMobile} keyboardType="phone-pad" maxLength={10} placeholder="Registered 10-Digit Mobile" />
                </View>
              )}

              {paymentMethod === 'upi' && (
                <View style={styles.subPanel}>
                  <Text style={styles.label}>Select UPI App:</Text>
                  <View style={styles.row2}>
                    {(bootstrap?.upi_apps || []).map((u) => (
                      <TouchableOpacity
                        key={u.code}
                        style={[styles.bankPill, selectedUpiApp === u.code && styles.bankPillActive]}
                        onPress={() => setSelectedUpiApp(u.code)}
                      >
                        <Text style={{ color: selectedUpiApp === u.code ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                          {u.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={styles.bankBanner}>
                    Payable via {selectedUpiObj.name} (Razorpay UPI): ₹{quote.total_amount}
                  </Text>
                  <TextInput style={styles.input} value={upiPhone} onChangeText={setUpiPhone} keyboardType="phone-pad" maxLength={10} placeholder="PhonePe / GPay 10-Digit Mobile" />
                  <View style={styles.row2}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      value={upiId}
                      onChangeText={setUpiId}
                      autoCapitalize="none"
                      placeholder={`UPI ID (e.g. 9876543210${selectedUpiObj.default_suffix || '@ybl'})`}
                    />
                    <TouchableOpacity
                      style={[styles.bankPill, styles.bankPillActive, { justifyContent: 'center', marginBottom: 0 }]}
                      onPress={handleAutoFillUpi}
                    >
                      <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 12 }}>Auto-Fill</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {paymentMethod === 'card' && (
                <View style={styles.subPanel}>
                  <Text style={styles.bankBanner}>
                    Network: {detectCardNetwork(cardNumber)} • Payable: ₹{quote.total_amount}
                  </Text>
                  <TextInput style={styles.input} value={cardNumber} onChangeText={setCardNumber} keyboardType="numeric" maxLength={19} placeholder="Card Number (Visa / Mastercard / RuPay)" />
                  <TextInput style={styles.input} value={cardHolder} onChangeText={setCardHolder} placeholder="Cardholder Name" />
                  <View style={styles.row2}>
                    <TextInput style={[styles.input, { flex: 1 }]} value={cardExpiry} onChangeText={handleCardExpiryChange} keyboardType="numeric" maxLength={5} placeholder="MM/YY" />
                    <TextInput style={[styles.input, { flex: 1 }]} value={cardCvv} onChangeText={setCardCvv} secureTextEntry keyboardType="numeric" maxLength={4} placeholder="CVV" />
                  </View>
                </View>
              )}

              {paymentMethod === 'cod' && (
                <View style={styles.subPanel}>
                  <Text style={styles.label}>COD Verified Pickup Door No &amp; Landmark *</Text>
                  <View style={styles.row2}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 8 }]}
                      value={codAddress}
                      onChangeText={setCodAddress}
                      placeholder="Door No, Street & Landmark (min 10 chars) *"
                    />
                    <TouchableOpacity
                      style={[styles.bankPill, styles.bankPillActive, { justifyContent: 'center', marginBottom: 8 }]}
                      onPress={() => setCodAddress(pickupAddress.trim())}
                    >
                      <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 12 }}>Same</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.label}>Govt ID Proof Type *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                    {['Aadhaar Last 4', 'Driving License', 'Passport', 'Voter ID'].map((idT) => (
                      <TouchableOpacity
                        key={idT}
                        style={[styles.bankPill, codIdType === idT && styles.bankPillActive]}
                        onPress={() => setCodIdType(idT)}
                      >
                        <Text style={{ color: codIdType === idT ? COLORS.white : COLORS.navy950, fontWeight: '700', fontSize: 12 }}>
                          {idT}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TextInput style={styles.input} value={codIdNumber} onChangeText={setCodIdNumber} placeholder={`${codIdType} Number *`} />
                  <TextInput style={styles.input} value={codAltPhone} onChangeText={setCodAltPhone} keyboardType="phone-pad" maxLength={10} placeholder="Alternate 10-Digit Mobile *" />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                    <Switch value={codConfirmed} onValueChange={setCodConfirmed} trackColor={{ true: COLORS.navy800 }} />
                    <Text style={{ flex: 1, fontSize: 12, color: COLORS.ink }}>
                      I confirm to pay ₹{quote.total_amount} to the driver at pickup.
                    </Text>
                  </View>
                </View>
              )}

              {(!!contactValidationError || Object.keys(paymentErrors).length > 0) && (
                <Text style={styles.errBanner}>
                  ⚠ {contactValidationError || Object.values(paymentErrors)[0]}
                </Text>
              )}

              <TouchableOpacity
                style={[styles.navyBtn, (!isFormValid || submitting) && { opacity: 0.45 }]}
                disabled={!isFormValid || submitting}
                onPress={handleSubmitBooking}
              >
                <Text style={styles.navyBtnText}>
                  {submitting
                    ? 'Processing...'
                    : paymentMethod === 'cod'
                    ? `Confirm COD Booking (₹${quote.total_amount})`
                    : `Pay ₹${quote.total_amount} via Razorpay`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'offers' && (
          <View>
            <View style={styles.heroCard}>
              <Image source={LOCAL_IMAGES.bus} style={{ width: '100%', height: 150 }} resizeMode="cover" />
              <View style={{ padding: 14, backgroundColor: COLORS.black950 }}>
                <Text style={{ color: COLORS.white, fontWeight: '800', fontSize: 15 }}>
                  Bulk Wedding, Pilgrimage & Corporate Fleet Deals
                </Text>
                <Text style={{ color: COLORS.accentBlue, fontSize: 12, marginTop: 2 }}>
                  Tap any offer below to apply it instantly to your booking.
                </Text>
              </View>
            </View>

            {(bootstrap?.bulk_offers || []).map((o) => (
              <View key={o.id} style={[styles.card, { borderColor: COLORS.navy900, borderWidth: 1.5 }]}>
                <Text style={{ color: COLORS.navy700, fontWeight: '800', fontSize: 12 }}>{o.badge_text}</Text>
                <Text style={styles.cardTitle}>{o.title}</Text>
                <Text style={{ color: COLORS.muted, marginBottom: 10 }}>{o.description}</Text>
                <TouchableOpacity
                  style={styles.navyBtn}
                  onPress={() => {
                    setPromoCode(o.promo_code);
                    if (o.min_vehicles > 1) setVehicleCount(String(o.min_vehicles));
                    setActiveTab('book');
                  }}
                >
                  <Text style={styles.navyBtnText}>Apply {o.promo_code} ({o.discount_percent}% OFF)</Text>
                </TouchableOpacity>
              </View>
            ))}

            {(bootstrap?.tour_packages || []).map((p) => (
              <View key={p.id} style={styles.card}>
                <Text style={{ color: COLORS.navy700, fontWeight: '800', fontSize: 12 }}>{p.states_covered}</Text>
                <Text style={styles.cardTitle}>{p.title}</Text>
                <Text style={{ color: COLORS.muted, marginBottom: 6 }}>{p.highlights}</Text>
                <Text style={{ fontWeight: '800', color: COLORS.navy950 }}>
                  {p.duration_days} Days • Starting ₹{p.starting_price}
                </Text>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'reviews' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Post Review & Upload Video</Text>
              <TextInput style={styles.input} value={revName} onChangeText={setRevName} placeholder="Your Name *" />
              <TextInput style={styles.input} value={revCity} onChangeText={setRevCity} placeholder="City *" />
              <TextInput style={styles.input} value={revRoute} onChangeText={setRevRoute} placeholder="Route Taken (e.g. Chennai -> Ooty)" />
              <Text style={styles.label}>Rating: {'★'.repeat(revRating)}</Text>
              <View style={styles.row2}>
                {[5, 4, 3, 2, 1].map((star) => (
                  <TouchableOpacity
                    key={star}
                    style={[styles.bankPill, revRating === star && styles.bankPillActive]}
                    onPress={() => setRevRating(star)}
                  >
                    <Text style={{ color: revRating === star ? COLORS.white : COLORS.navy950, fontWeight: '800', fontSize: 12 }}>
                      {star} ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput style={styles.input} value={revTitle} onChangeText={setRevTitle} placeholder="Headline *" />
              <TextInput style={[styles.input, { height: 70 }]} multiline value={revComment} onChangeText={setRevComment} placeholder="Share your experience *" />
              <TouchableOpacity style={styles.outlineBtn} onPress={pickReviewVideo}>
                <Text style={{ color: COLORS.navy900, fontWeight: '700' }}>
                  {revVideo ? '✓ Video Selected (Tap to Change)' : '🎥 Pick Customer Review Video'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navyBtn} onPress={submitReview}>
                <Text style={styles.navyBtnText}>Upload Review & Video</Text>
              </TouchableOpacity>
            </View>

            {(bootstrap?.reviews || []).map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={{ fontWeight: '800', color: COLORS.navy950 }}>{r.customer_name} • {r.city}</Text>
                <Text style={{ color: COLORS.navy800, fontWeight: '800' }}>{'★'.repeat(r.rating)}</Text>
                <Text style={{ fontWeight: '700', marginTop: 4 }}>{r.title}</Text>
                <Text style={{ color: COLORS.muted, marginTop: 2 }}>{r.comment}</Text>
                {!!r.video_url && <ReviewVideoPlayer uri={r.video_url} />}
              </View>
            ))}
          </View>
        )}

        {activeTab === 'bookings' && (
          <View>
            {!authToken ? (
              <>
                <View style={styles.card}>
                  <View style={styles.row2}>
                    <TouchableOpacity
                      style={[styles.bankPill, authMode === 'login' && styles.bankPillActive, { flex: 1, alignItems: 'center' }]}
                      onPress={() => setAuthMode('login')}
                    >
                      <Text style={{ color: authMode === 'login' ? COLORS.white : COLORS.navy950, fontWeight: '800' }}>Customer Login</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.bankPill, authMode === 'register' && styles.bankPillActive, { flex: 1, alignItems: 'center' }]}
                      onPress={() => setAuthMode('register')}
                    >
                      <Text style={{ color: authMode === 'register' ? COLORS.white : COLORS.navy950, fontWeight: '800' }}>Create Account</Text>
                    </TouchableOpacity>
                  </View>

                  {authMode === 'login' ? (
                    <>
                      <TextInput style={styles.input} value={loginId} onChangeText={setLoginId} autoCapitalize="none" placeholder="Email or 10-Digit Mobile *" />
                      <TextInput style={styles.input} value={loginPass} onChangeText={setLoginPass} secureTextEntry placeholder="Password *" />
                      <TouchableOpacity style={styles.navyBtn} onPress={handleMobileLogin}>
                        <Text style={styles.navyBtnText}>Sign In to My Bookings →</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TextInput style={styles.input} value={regName} onChangeText={setRegName} placeholder="Full Name *" />
                      <TextInput style={styles.input} value={regPhone} onChangeText={setRegPhone} keyboardType="phone-pad" maxLength={10} placeholder="10-Digit Mobile *" />
                      <TextInput style={styles.input} value={regWa} onChangeText={setRegWa} keyboardType="phone-pad" maxLength={10} placeholder="WhatsApp Number (Optional)" />
                      <TextInput style={styles.input} value={regEmail} onChangeText={setRegEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email Address *" />
                      <TextInput style={styles.input} value={regGst} onChangeText={setRegGst} autoCapitalize="characters" maxLength={15} placeholder="Company GSTIN (Optional)" />
                      <TextInput style={styles.input} value={regPass} onChangeText={setRegPass} secureTextEntry placeholder="Password (min 6 chars) *" />
                      <TouchableOpacity style={styles.navyBtn} onPress={handleMobileRegister}>
                        <Text style={styles.navyBtnText}>Create Account →</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>🔍 Quick Track Booking (Guest)</Text>
                  <TextInput style={styles.input} value={lookupRef} onChangeText={setLookupRef} autoCapitalize="characters" placeholder="Booking Ref (e.g. GUNA-2612-XXXXXX)" />
                  <TextInput style={styles.input} value={lookupPhone} onChangeText={setLookupPhone} keyboardType="phone-pad" maxLength={10} placeholder="10-Digit Mobile Number" />
                  <TouchableOpacity style={styles.navyBtn} onPress={handleGuestLookup}>
                    <Text style={styles.navyBtnText}>Track Booking Status</Text>
                  </TouchableOpacity>
                  {lookupResult?.booking && (
                    <View style={[styles.subPanel, { marginTop: 12 }]}>
                      <Text style={{ fontWeight: '800' }}>{lookupResult.booking.booking_ref} • {lookupResult.booking.payment_status_display}</Text>
                      <Text>{lookupResult.booking.pickup_city} → {lookupResult.booking.drop_city} (₹{lookupResult.booking.total_amount})</Text>
                      {!!lookupResult.razorpay_order && (
                        <TouchableOpacity
                          style={styles.navyBtn}
                          onPress={() => {
                            setRzpOtp(lookupResult.booking.payment_method === 'card' ? '739201' : '482910');
                            setRzpPending({ booking: lookupResult.booking, order: lookupResult.razorpay_order });
                          }}
                        >
                          <Text style={styles.navyBtnText}>Complete Razorpay Payment →</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              </>
            ) : (
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>👤 {currentUser?.full_name}</Text>
                  <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                    📱 {currentUser?.phone} • 💬 WA: {currentUser?.whatsapp_number} • 📧 {currentUser?.email}
                  </Text>
                  {!!currentUser?.gst_number && (
                    <Text style={{ color: COLORS.navy800, fontWeight: '700', fontSize: 12, marginTop: 4 }}>
                      🏢 GSTIN: {currentUser.gst_number}
                    </Text>
                  )}
                  <TouchableOpacity
                    style={[styles.outlineBtn, { marginTop: 10 }]}
                    onPress={() => {
                      setAuthToken(null);
                      setCurrentUser(null);
                      setMyBookings([]);
                    }}
                  >
                    <Text style={{ color: COLORS.navy900, fontWeight: '700' }}>Sign Out</Text>
                  </TouchableOpacity>
                </View>

                {myBookings.map((b) => (
                  <View key={b.booking_ref} style={styles.card}>
                    <Text style={{ fontWeight: '800', color: COLORS.navy950 }}>
                      {b.booking_ref} • {b.payment_status_display}
                    </Text>
                    <Text style={{ marginTop: 4 }}>{b.pickup_city} → {b.drop_city} ({b.pickup_date})</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12 }}>{b.vehicle_name} × {b.vehicle_count}</Text>
                    <Text style={{ fontWeight: '800', color: COLORS.navy800, marginTop: 4 }}>Total: ₹{b.total_amount}</Text>
                    {!!b.kyc_id_type && <Text style={{ fontSize: 12 }}>KYC: {b.kyc_id_type} ({b.kyc_id_number})</Text>}
                    {!!b.gst_number && <Text style={{ fontSize: 12 }}>GSTIN: {b.gst_number}</Text>}
                    {(b.payment_status === 'pending' || b.payment_status === 'failed') && b.payment_method !== 'cod' && (
                      <TouchableOpacity style={styles.navyBtn} onPress={() => handleRetryMobilePayment(b.booking_ref)}>
                        <Text style={styles.navyBtnText}>Complete Razorpay Payment →</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Razorpay Confirm & OK Modal */}
      <Modal visible={Boolean(rzpPending)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Razorpay Secure Checkout</Text>
            {rzpPending && (
              <>
                <Text style={{ marginBottom: 4, fontWeight: '700' }}>Order ID: {rzpPending.order.order_id}</Text>
                <Text style={{ marginBottom: 8, fontWeight: '800', color: COLORS.navy800 }}>
                  Amount Payable: ₹{rzpPending.booking.total_amount}
                </Text>

                {rzpPending.booking.payment_method === 'netbanking' && (
                  <View style={styles.subPanel}>
                    <Text style={{ fontWeight: '700', marginBottom: 4 }}>
                      Bank: {rzpPending.booking.payment_meta?.bank_name} ({rzpPending.booking.payment_meta?.ifsc})
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 8 }}>
                      A/C: {rzpPending.booking.payment_meta?.masked_account}
                    </Text>
                    <Text style={styles.label}>Enter 6-Digit Bank OTP (Test: 482910)</Text>
                    <TextInput
                      style={styles.input}
                      value={rzpOtp}
                      onChangeText={setRzpOtp}
                      keyboardType="numeric"
                      maxLength={6}
                      placeholder="6-digit OTP"
                    />
                  </View>
                )}

                {rzpPending.booking.payment_method === 'upi' && (
                  <View style={styles.subPanel}>
                    <Text style={{ fontWeight: '700', marginBottom: 4 }}>
                      {rzpPending.booking.payment_meta?.upi_app} • {rzpPending.booking.payment_meta?.upi_phone}
                    </Text>
                    <Text style={{ color: COLORS.navy800, fontWeight: '700', marginBottom: 6 }}>
                      UPI ID: {rzpPending.booking.payment_meta?.upi_id}
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                      Approve the ₹{rzpPending.booking.total_amount} request on {rzpPending.booking.payment_meta?.upi_app} and tap OK below to finalize via Razorpay.
                    </Text>
                  </View>
                )}

                {rzpPending.booking.payment_method === 'card' && (
                  <View style={styles.subPanel}>
                    <Text style={{ fontWeight: '700', marginBottom: 8 }}>
                      {rzpPending.booking.payment_meta?.card_network} •••• {rzpPending.booking.payment_meta?.card_last4}
                    </Text>
                    <Text style={styles.label}>Enter 6-Digit 3DS OTP (Test: 739201)</Text>
                    <TextInput
                      style={styles.input}
                      value={rzpOtp}
                      onChangeText={setRzpOtp}
                      keyboardType="numeric"
                      maxLength={6}
                      placeholder="6-digit OTP"
                    />
                  </View>
                )}

                <TouchableOpacity style={styles.navyBtn} onPress={handleConfirmRazorpay} disabled={submitting}>
                  <Text style={styles.navyBtnText}>
                    {submitting
                      ? 'Verifying Razorpay...'
                      : `OK — Pay ₹${rzpPending.booking.total_amount} via Razorpay`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.outlineBtn, { marginTop: 8 }]} onPress={() => setRzpPending(null)}>
                  <Text style={{ color: COLORS.navy900, fontWeight: '700' }}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Confirmed Booking & Travels Notification Receipt Modal */}
      <Modal visible={Boolean(confirmedBooking)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.cardTitle, { color: COLORS.success }]}>✓ Booking Confirmed!</Text>
            {confirmedBooking && (
              <>
                <Text style={{ fontWeight: '800', marginBottom: 4 }}>Ref: {confirmedBooking.booking_ref}</Text>
                <Text style={{ marginBottom: 4 }}>Status: {confirmedBooking.payment_status_display}</Text>
                <Text style={{ marginBottom: 4 }}>
                  Route: {confirmedBooking.pickup_city} → {confirmedBooking.drop_city}
                </Text>
                <Text style={{ marginBottom: 4 }}>
                  Vehicle: {confirmedBooking.vehicle_name} × {confirmedBooking.vehicle_count}
                </Text>
                <Text style={{ fontWeight: '800', marginBottom: 8 }}>
                  Total Paid/Payable: ₹{confirmedBooking.total_amount}
                </Text>
                {!!confirmedBooking.razorpay_payment_id && (
                  <Text style={{ fontSize: 12, color: COLORS.navy800, marginBottom: 8 }}>
                    Razorpay Payment ID: {confirmedBooking.razorpay_payment_id}
                  </Text>
                )}
                <View style={styles.subPanel}>
                  <Text style={{ fontWeight: '800', fontSize: 12, marginBottom: 4 }}>
                    Travels Email & SMS Alerts Dispatched:
                  </Text>
                  {(confirmedBooking.notifications || []).map((n) => (
                    <Text key={n.id} style={{ fontSize: 11, color: COLORS.muted }}>
                      • {n.channel.toUpperCase()} ({n.trigger_event}) → {n.recipient} [{n.status}]
                    </Text>
                  ))}
                </View>
                <TouchableOpacity style={styles.navyBtn} onPress={() => setConfirmedBooking(null)}>
                  <Text style={styles.navyBtnText}>Done</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface50 },
  centerScreen: { flex: 1, backgroundColor: COLORS.navy950, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: COLORS.black950,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 28) + 10 : 14,
    paddingBottom: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.white,
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  muruganLogoWrap: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    padding: 2,
    backgroundColor: COLORS.navy950,
  },
  muruganLogoImg: { width: '100%', height: '100%', borderRadius: 20 },
  blingStar: { position: 'absolute', fontSize: 11, fontWeight: '800' },
  blingStarTop: { top: -5, right: -4, color: '#facc15' },
  blingStarBottom: { bottom: -5, left: -4, color: '#ffffff' },
  langTogglePill: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy950,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    padding: 2,
  },
  langPillBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  langPillBtnActive: { backgroundColor: COLORS.white },
  langPillTxt: { color: '#cbd5e1', fontSize: 11, fontWeight: '800' },
  langPillTxtActive: { color: COLORS.navy950 },
  brandTitle: { color: COLORS.white, fontSize: 15, fontWeight: '800', letterSpacing: 0.7 },
  brandSub: { color: COLORS.accentBlue, fontSize: 9, letterSpacing: 0.8, marginTop: 2, fontWeight: '700' },
  seasonCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: COLORS.navy800,
    backgroundColor: COLORS.navy950,
  },
  seasonMediaWrap: { position: 'relative', height: 158, overflow: 'hidden', backgroundColor: COLORS.black950 },
  seasonImage: { width: '100%', height: '100%' },
  seasonBadgeFloat: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(4, 11, 24, 0.9)',
    borderWidth: 1,
    borderColor: '#facc15',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  seasonBadgeFloatTxt: { color: '#facc15', fontSize: 10, fontWeight: '800' },
  seasonOfferSticker: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    backgroundColor: '#facc15',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  seasonOfferStickerTxt: { color: COLORS.navy950, fontSize: 11, fontWeight: '800' },
  seasonBody: { padding: 12 },
  seasonEyebrow: { color: COLORS.accentBlue, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  seasonArrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.navy900,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seasonArrowTxt: { color: COLORS.white, fontSize: 16, fontWeight: '800', lineHeight: 18 },
  seasonTitleText: { color: COLORS.white, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  seasonSubText: { color: '#cbd5e1', fontSize: 11, lineHeight: 16, marginBottom: 10 },
  seasonApplyBtn: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  seasonApplyBtnTxt: { color: COLORS.navy950, fontSize: 12, fontWeight: '800' },
  seasonDotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10 },
  seasonDotBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  seasonDotBtnActive: { backgroundColor: COLORS.white, borderColor: '#facc15' },
  tabBar: { flexDirection: 'row', backgroundColor: COLORS.navy900, padding: 6, gap: 6 },
  topTab: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  topTabActive: { backgroundColor: COLORS.white },
  topTabText: { color: '#cbd5e1', fontWeight: '700', fontSize: 12 },
  topTabTextActive: { color: COLORS.navy950 },
  scroll: { padding: 14, paddingBottom: 40 },
  heroCard: { borderRadius: 16, overflow: 'hidden', marginBottom: 14, borderWidth: 2, borderColor: COLORS.navy900, backgroundColor: COLORS.navy950 },
  posterTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, backgroundColor: COLORS.navy950 },
  posterItalic: { color: '#cbd5e1', fontSize: 11, fontStyle: 'italic' },
  posterBrandBig: { color: COLORS.white, fontSize: 24, fontWeight: '800', letterSpacing: 1, lineHeight: 26, marginTop: 2 },
  posterBrandSub: { color: COLORS.accentBlue, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  shieldBox: { backgroundColor: COLORS.black950, borderWidth: 1.5, borderColor: COLORS.white, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  shieldStars: { color: '#cbd5e1', fontSize: 8, letterSpacing: 2 },
  shieldTitle: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
  shieldSub: { color: COLORS.accentBlue, fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  shieldTiny: { color: '#cbd5e1', fontSize: 7, fontWeight: '700' },
  heroImage: { width: '100%', height: 170 },
  heroOverlayBox: { padding: 12, backgroundColor: COLORS.navy950 },
  respBanner: { backgroundColor: COLORS.white, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10, alignItems: 'center', marginBottom: 6 },
  respBannerText: { color: COLORS.navy950, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  memorableText: { color: COLORS.white, fontStyle: 'italic', fontWeight: '700', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  posterSplitRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  posterBullet: { color: COLORS.white, fontSize: 11, fontWeight: '600' },
  contactPlaque: { backgroundColor: COLORS.black950, borderWidth: 1.5, borderColor: COLORS.white, borderRadius: 12, padding: 10, alignItems: 'center', width: 155 },
  plaqueTop: { color: COLORS.white, fontWeight: '800', fontSize: 12, letterSpacing: 0.6 },
  plaquePhone: { backgroundColor: COLORS.white, color: COLORS.navy950, fontWeight: '800', fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginVertical: 5, overflow: 'hidden' },
  plaqueSubText: { color: COLORS.accentBlue, fontSize: 8, fontWeight: '800', textAlign: 'center' },
  plaqueCoverage: { color: '#e2e8f0', fontSize: 8, fontWeight: '700', marginTop: 3, textAlign: 'center' },
  servicesWhiteBar: { backgroundColor: COLORS.white, padding: 10, alignItems: 'center' },
  ourServicesHeader: { backgroundColor: COLORS.navy900, color: COLORS.white, fontSize: 10, fontWeight: '800', letterSpacing: 1.2, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, marginBottom: 8, overflow: 'hidden' },
  serviceMiniGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  serviceMiniItem: { backgroundColor: COLORS.surface100, borderWidth: 1, borderColor: COLORS.border, color: COLORS.navy950, fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  posterFooterStrip: { backgroundColor: COLORS.black950, paddingVertical: 7, paddingHorizontal: 10, alignItems: 'center' },
  posterFooterText: { color: COLORS.white, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.navy950, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.navy950, marginTop: 6, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 10, backgroundColor: COLORS.white, marginBottom: 8, fontSize: 14 },
  row2: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  chipCard: { borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, marginRight: 10, backgroundColor: COLORS.surface50, width: 178, overflow: 'hidden' },
  chipCardActive: { backgroundColor: COLORS.navy900, borderColor: COLORS.black950 },
  chipPhoto: { width: '100%', height: 95, backgroundColor: COLORS.black900 },
  chipTitle: { fontWeight: '700', color: COLORS.navy950, fontSize: 13 },
  quoteBanner: { backgroundColor: COLORS.black950, padding: 12, borderRadius: 12, marginTop: 4 },
  payModeBtn: { flex: 1, minWidth: 70, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', backgroundColor: COLORS.surface50 },
  payModeBtnActive: { backgroundColor: COLORS.navy900, borderColor: COLORS.black950 },
  subPanel: { backgroundColor: COLORS.surface50, padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.navy800, marginTop: 10 },
  bankPill: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, marginRight: 6, marginBottom: 6 },
  bankPillActive: { backgroundColor: COLORS.navy900, borderColor: COLORS.black950 },
  bankBanner: { backgroundColor: COLORS.black950, color: COLORS.white, padding: 8, borderRadius: 8, fontWeight: '700', fontSize: 12, marginBottom: 8 },
  errBanner: { color: COLORS.danger, fontWeight: '700', fontSize: 12, marginTop: 8 },
  navyBtn: { backgroundColor: COLORS.navy900, padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 12 },
  navyBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  outlineBtn: { borderWidth: 1.5, borderColor: COLORS.navy900, padding: 12, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(4, 11, 24, 0.72)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 20, borderWidth: 2, borderColor: COLORS.navy900 },
});
