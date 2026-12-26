(() => {
  const DEFAULT_CAMPAIGNS = [
    {
      slug: 'devotional',
      months: [11, 12, 1],
      image: '/static/images/season-devotional.jpg',
      promo_code: 'YATRA18',
      trip_type: 'package',
      badge_en: '🙏 NOV – JAN DEVOTIONAL SEASON',
      badge_ta: '🙏 கார்த்திகை – தை ஆன்மீக யாத்திரை காலம்',
      title_en: 'Sabarimala Ayyappan, Om Sakthi & All-India Temple Yatra',
      title_ta: 'சபரிமலை ஐயப்பன், ஓம் சக்தி & ஆன்மீக கோவில் யாத்திரை சிறப்பு',
      subtitle_en: 'Special AC Tempo Travellers & Buses for Ayyappan Temple, Melmaruvathur Om Sakthi, Palani, Tiruchendur & Rameswaram.',
      subtitle_ta: 'சபரிமலை ஐயப்பன், மேல்மருவத்தூர் ஓம் சக்தி, பழனி, திருச்செந்தூர் & ராமேஸ்வரம் ஆன்மீக பயணங்களுக்கு AC டெம்போ & பஸ்கள்.',
      offer_en: '18% OFF Temple Yatra • Code: YATRA18',
      offer_ta: 'கோவில் யாத்திரைக்கு 18% தள்ளுபடி • கோட்: YATRA18',
    },
    {
      slug: 'marriage',
      months: [2, 3, 8, 9],
      image: '/static/images/season-marriage.jpg',
      promo_code: 'GUNABULK20',
      trip_type: 'bulk',
      badge_en: '💍 FEB–MAR & AUG–SEP MARRIAGE SEASON',
      badge_ta: '💍 முகூர்த்த & திருமண வாகன சிறப்பு காலம்',
      title_en: 'Grand Wedding Fleet & Family Muhurtham Bulk Bookings',
      title_ta: 'திருமண & முகூர்த்த குடும்ப வாகன சிறப்பு தொகுப்பு',
      subtitle_en: 'Luxury white Innova Crystas, Tempo Travellers & 50-Seater Volvo Buses for wedding convoys & receptions.',
      subtitle_ta: 'திருமண விருந்தினர் அழைப்பு & குடும்ப விழாக்களுக்கு வெள்ளை இன்னோவா, டெம்போ & வால்வோ பஸ்கள்.',
      offer_en: 'FLAT 20% OFF Marriage Fleet (2+ Vehicles) • Code: GUNABULK20',
      offer_ta: 'திருமண வாகன குழுவிற்கு 20% தள்ளுபடி • கோட்: GUNABULK20',
    },
    {
      slug: 'school',
      months: [6, 10],
      image: '/static/images/season-school.jpg',
      promo_code: 'SCHOOL15',
      trip_type: 'bulk',
      badge_en: '🎓 SCHOOL & COLLEGE HOLIDAY TRIPS',
      badge_ta: '🎓 பள்ளி & கல்லூரி விடுமுறை சுற்றுலா காலம்',
      title_en: 'School Excursion, College IV & Study Tour Bus Packages',
      title_ta: 'பள்ளி & கல்லூரி விடுமுறை சுற்றுலா சிறப்பு பேருந்துகள்',
      subtitle_en: 'GPS-tracked 35–50 Seater AC coaches with experienced hill chauffeurs for Ooty, Mysuru, Kodaikanal & Wonderla.',
      subtitle_ta: 'ஊட்டி, மைசூர், கொடைக்கானல் & ஒன்டர்லா பள்ளி/கல்லூரி IV பயணங்களுக்கு GPS பாதுகாப்பான AC பஸ்கள்.',
      offer_en: '15% OFF School & College Trips • Code: SCHOOL15',
      offer_ta: 'பள்ளி/கல்லூரி சுற்றுலாவிற்கு 15% தள்ளுபடி • கோட்: SCHOOL15',
    },
    {
      slug: 'summer',
      months: [4, 5, 7],
      image: '/static/images/season-summer.jpg',
      promo_code: 'SUMMER12',
      trip_type: 'outstation',
      badge_en: '☀️ APR – MAY – JUL SUMMER TOUR SEASON',
      badge_ta: '☀️ கோடை விடுமுறை மலைவாசஸ்தல சுற்றுலா காலம்',
      title_en: 'Summer Vacation Hill Escapes — Ooty, Munnar, Coorg & Shimla',
      title_ta: 'கோடை விடுமுறை ஊட்டி, கொடைக்கானல் & மூணாறு குடும்ப சுற்றுலா',
      subtitle_en: 'Beat the summer heat with dual-AC SUVs & family coaches to Kodaikanal, Valparai, Wayanad & Kashmir.',
      subtitle_ta: 'கொடைக்கானல், வால்பாறை, வயநாடு & வட இந்திய மலைவாசஸ்தலங்களுக்கு சக்திவாய்ந்த AC குடும்ப வாகனங்கள்.',
      offer_en: '12% OFF Summer Family Tours • Code: SUMMER12',
      offer_ta: 'கோடை குடும்ப சுற்றுலாவிற்கு 12% தள்ளுபடி • கோட்: SUMMER12',
    },
  ];

  const DICT = {
    en: {
      ribbon_permit: '🇮🇳 Tamil Nadu • Kerala • Karnataka • All Over India Permit Fleet',
      ribbon_offer: '✦ Bulk Offer: Use GUNABULK20 for Flat 20% OFF',
      nav_ai: '✨ AI Trip Planner',
      nav_book: 'Book Now',
      nav_fleet: 'Our Fleet',
      nav_offers: 'Bulk Offers',
      nav_packages: 'Tour Packages',
      nav_reviews: 'Video Reviews',
      nav_my_bookings: '👤 My Bookings',
      nav_download: '📱 Download App',
      nav_back_home: '← Back to Home & Book Vehicle',
      brand_sub: 'TRAVEL WITH TRUST • ALL OVER INDIA',
      hero_tagline: 'Travel in Comfort, Arrive with Happiness',
      hero_title_sub: 'TOURS & TRAVELS',
      pillar_strip: 'SAFE  |  COMFORTABLE  |  RELIABLE',
      resp_pill: '★  YOUR JOURNEY, OUR RESPONSIBILITY  ★',
      fp_1: 'SPACIOUS & COMFORTABLE SEATING',
      fp_2: 'POWERFUL DUAL-ZONE AC',
      fp_3: 'SAFE & RELIABLE JOURNEY',
      fp_4: 'EXPERIENCED HIGHWAY DRIVERS',
      fp_5: 'PERFECT FOR ALL YOUR TRAVEL NEEDS',
      btn_book_vehicle: 'Book Your Vehicle Now →',
      btn_bulk_offers: 'Bulk Offers (Up to 20% OFF)',
      btn_download_app: '⬇ Download Mobile App',
      memorable_script: 'We Make Every Journey\nMemorable!',
      our_services: 'OUR SERVICES',
      srv_packages: 'TOUR PACKAGES',
      srv_pilgrimage: 'PILGRIMAGE TOURS',
      srv_oneday: 'ONE DAY TRIPS',
      srv_family: 'FAMILY & GROUP TRAVEL',
      srv_airport: 'AIRPORT TRANSFERS',
      srv_corporate: 'CORPORATE TRAVEL',
      poster_footer_quote: 'Travel Together, Memories Forever',
      season_eyebrow: 'THIS MONTH FEATURED SEASON',
      season_apply_btn: 'Apply Seasonal Offer & Book →',
      offers_eyebrow: 'EXCLUSIVE DISCOUNTS',
      offers_title: 'Bulk Booking & Festive Tour Offers',
      offers_desc: 'Planning a temple yatra, wedding convoy, school trip, or summer holiday? Click any offer to apply it to your booking.',
      fleet_eyebrow: 'ALL-INDIA PERMIT FLEET',
      fleet_title: 'Choose Your Royal Ride',
      fleet_desc: 'Sanitized, GPS-tracked vehicles with uniformed Pan-India highway chauffeurs.',
      cat_all: 'All Vehicles',
      cat_sedan: 'Sedans',
      cat_suv: 'SUV / Crysta',
      cat_tempo: 'Tempo Traveller',
      cat_bus: 'Volvo Coach',
      cat_luxury: 'Executive VIP',
      ai_eyebrow: '✨ IN-APP AI TRIP & FLEET PLANNER (LLM)',
      ai_title: 'AI Trip Itinerary Assistant',
      ai_desc: 'Describe your trip in plain English or Tamil — our AI matches the right vehicle (Tempo Traveller / Innova), unlocks bulk discounts like GUNABULK20, calculates real fare estimates, and builds a day-by-day route.',
      ai_prompt_lbl: 'Tell us your route, passenger count & trip duration *',
      ai_btn_plan: '✨ Plan My Trip with AI',
      book_eyebrow: 'INSTANT RESERVATION & SECURE CHECKOUT',
      book_title: 'Book Your Trip & Complete Payment',
      book_desc: 'Strict bank, UPI, card, and COD validation ensures error-free Razorpay processing and instant Travels Email + SMS alerts.',
      step1_title: 'Route & Trip Details (All India)',
      step2_title: 'Customer Contact, WhatsApp & KYC / GST Details',
      step3_title: 'Select Payment Method (Validated Razorpay & COD)',
      lbl_trip_type: 'Trip Type *',
      lbl_vehicle: 'Select Vehicle *',
      lbl_pickup_state: 'Pickup State *',
      lbl_pickup_city: 'Pickup City *',
      lbl_pickup_addr: 'Full Pickup Address & Landmark *',
      lbl_drop_state: 'Destination State *',
      lbl_drop_city: 'Destination City *',
      lbl_pickup_date: 'Pickup Date *',
      lbl_return_date: 'Return Date *',
      lbl_vehicles: 'Vehicles',
      lbl_passengers: 'Passengers',
      lbl_est_km: 'Estimated Total Distance (km)',
      lbl_promo: 'Bulk / Promo Code',
      lbl_name: 'Full Name *',
      lbl_email: 'Email Address *',
      lbl_phone: 'Mobile Number (+91) *',
      lbl_wa: 'WhatsApp Number (+91) *',
      lbl_kyc_type: 'Aadhaar / PAN KYC (Optional)',
      lbl_kyc_num: 'Aadhaar / PAN Number',
      lbl_gst: 'Company GSTIN (Optional Invoice)',
      lbl_req: 'Special Requests (Optional)',
      pay_nb: 'Net Banking',
      pay_nb_sub: 'HDFC, ICICI, SBI & 14+ Banks',
      pay_upi: 'UPI Pay',
      pay_upi_sub: 'PhonePe, GPay, Paytm',
      pay_card: 'Credit / Debit Card',
      pay_card_sub: 'Visa, Mastercard, RuPay',
      pay_cod: 'Cash on Delivery',
      pay_cod_sub: 'Pay Driver at Pickup',
      summary_header: 'LIVE FARE ESTIMATE',
      sum_days_lbl: 'Duration',
      sum_km_lbl: 'Billable Distance',
      sum_base_lbl: 'Base Fleet & Driver',
      sum_disc_lbl: 'Bulk / Promo Savings',
      sum_gst_lbl: 'GST (5%)',
      sum_total_lbl: 'Total Payable',
      pkg_eyebrow: 'CURATED INDIA CIRCUITS',
      pkg_title: 'Popular All-India Tour Packages',
      pkg_desc: 'Click any signature package to pre-fill your booking itinerary.',
      rev_eyebrow: 'VERIFIED TRAVELER STORIES',
      rev_title: 'Customer Reviews & Journey Videos',
      rev_desc: 'Watch real customer journey videos and share your own experience by uploading a video or written review.',
      app_eyebrow: 'GUNA MOBILE APP (REACT NATIVE)',
      app_title: 'Download the Guna Tour & Travels App',
      app_desc: 'Book All-India trips on the go, unlock exclusive seasonal & bulk discounts, upload travel review videos, and pay via Razorpay NetBanking, PhonePe, GPay, Card, or COD.',
      app_dl_btn: '⬇ Download Android App (.apk — Phones)',
      app_guide_btn: '📱 How to Run Mobile App',
      portal_eyebrow: 'CUSTOMER ACCOUNT & BOOKING TRACKER',
      portal_title: 'Customer Login & My Bookings',
      portal_desc: 'Sign in with your Email or 10-digit Mobile to view all your trips, GST/KYC details, and complete pending Razorpay payments.',
      portal_tab_login: 'Customer Login',
      portal_tab_reg: 'Create Account',
      portal_track_title: 'Quick Track Booking (Guest)',
    },
    ta: {
      ribbon_permit: '🇮🇳 தமிழ்நாடு • கேரளா • கர்நாடகா • இந்தியா முழுவதும் பர்மிட் வாகனங்கள்',
      ribbon_offer: '✦ சிறப்பு சலுகை: GUNABULK20 கோட் பயன்படுத்தி 20% தள்ளுபடி பெறுங்கள்',
      nav_ai: '✨ AI பயணத் திட்டம்',
      nav_book: 'புக்கிங் செய்ய',
      nav_fleet: 'வாகனங்கள்',
      nav_offers: 'சலுகைகள்',
      nav_packages: 'சுற்றுலா தொகுப்புகள்',
      nav_reviews: 'வீடியோ கருத்து',
      nav_my_bookings: '👤 என் புக்கிங்கள்',
      nav_download: '📱 ஆப் பதிவிறக்கம்',
      nav_back_home: '← முகப்பு & வாகன புக்கிங்',
      brand_sub: 'நம்பிக்கையுடன் பயணம் • இந்தியா முழுவதும்',
      hero_tagline: 'சௌகரியமாகப் பயணியுங்கள், மகிழ்ச்சியுடன் செல்லுங்கள்',
      hero_title_sub: 'டூர்ஸ் & டிராவல்ஸ்',
      pillar_strip: 'பாதுகாப்பு  |  வசதி  |  நம்பகத்தன்மை',
      resp_pill: '★  உங்கள் பயணம், எங்கள் பொறுப்பு  ★',
      fp_1: 'விசாலமான & சொகுசான இருக்கைகள்',
      fp_2: 'சக்திவாய்ந்த டூயல்-சோன் AC வசதி',
      fp_3: 'பாதுகாப்பான & நம்பகமான பயணம்',
      fp_4: 'அனுபவம் வாய்ந்த நெடுஞ்சாலை ஓட்டுநர்கள்',
      fp_5: 'அனைத்து சுற்றுலா & விழா பயணங்களுக்கும் ஏற்றது',
      btn_book_vehicle: 'உங்கள் வாகனத்தை புக் செய்யுங்கள் →',
      btn_bulk_offers: 'மொத்த புக்கிங் சலுகை (20% வரை தள்ளுபடி)',
      btn_download_app: '⬇ மொபைல் ஆப் பதிவிறக்கம்',
      memorable_script: 'ஒவ்வொரு பயணத்தையும்\nமறக்க முடியாததாக்குவோம்!',
      our_services: 'எங்கள் சேவைகள்',
      srv_packages: 'சுற்றுலா தொகுப்புகள்',
      srv_pilgrimage: 'ஆன்மீக கோவில் பயணங்கள்',
      srv_oneday: 'ஒரு நாள் சுற்றுலா',
      srv_family: 'குடும்ப & குழு பயணம்',
      srv_airport: 'விமான நிலைய சேவை',
      srv_corporate: 'கார்ப்பரேட் பயணம்',
      poster_footer_quote: 'ஒன்றாகப் பயணிப்போம், இனிமையான நினைவுகள் எப்போதும்',
      season_eyebrow: 'இந்த மாத சிறப்பு சீசன் சலுகை',
      season_apply_btn: 'சலுகையைப் பயன்படுத்தி புக் செய் →',
      offers_eyebrow: 'சிறப்புத் தள்ளுபடிகள்',
      offers_title: 'மொத்த புக்கிங் & பண்டிகை கால சலுகைகள்',
      offers_desc: 'கோவில் யாத்திரை, திருமண வாகனம், பள்ளி சுற்றுலா அல்லது கோடை பயணமா? சலுகையை கிளிக் செய்து புக் செய்யுங்கள்.',
      fleet_eyebrow: 'இந்தியா முழுவதும் பர்மிட் வாகனங்கள்',
      fleet_title: 'உங்கள் விருப்ப வாகனத்தைத் தேர்ந்தெடுக்கவும்',
      fleet_desc: 'GPS பாதுகாப்பு, சுத்தமான AC வசதி மற்றும் சீருடை அணிந்த அனுபவ ஓட்டுநர்கள்.',
      cat_all: 'அனைத்து வாகனங்கள்',
      cat_sedan: 'செடான் கார்',
      cat_suv: 'இன்னோவா / SUV',
      cat_tempo: 'டெம்போ டிராவலர்',
      cat_bus: 'வால்வோ AC பஸ்',
      cat_luxury: 'VIP சொகுசு கார்',
      ai_eyebrow: '✨ AI சுற்றுலா & வாகன ஆலோசகர் (LLM)',
      ai_title: 'AI பயணத் திட்ட உதவியாளர்',
      ai_desc: 'உங்கள் பயணத்தை தமிழ் அல்லது ஆங்கிலத்தில் எழுதுங்கள் — சரியான வாகனம் (Tempo Traveller / Innova), GUNABULK20 தள்ளுபடி, கட்டண மதிப்பீடு மற்றும் நாள் வாரியான பயணத் திட்டத்தை AI உடனே உருவாக்கும்.',
      ai_prompt_lbl: 'உங்கள் வழித்தடம், பயணிகள் எண்ணிக்கை & நாட்கள் *',
      ai_btn_plan: '✨ AI மூலம் பயணத்தைத் திட்டமிடு',
      book_eyebrow: 'உடனடி முன்பதிவு & பாதுகாப்பான கட்டணம்',
      book_title: 'பயண விவரம் & கட்டணத்தை நிறைவு செய்க',
      book_desc: 'வங்கி, UPI, கார்டு மற்றும் COD சரிபார்ப்புடன் Razorpay கட்டணம் & உடனடி Email + SMS தகவல்.',
      step1_title: 'பயண வழித்தடம் & வாகன விவரம் (இந்தியா முழுவதும்)',
      step2_title: 'வாடிக்கையாளர் தொடர்பு, WhatsApp & KYC / GST விவரம்',
      step3_title: 'கட்டண முறையைத் தேர்ந்தெடுக்கவும் (Razorpay & COD)',
      lbl_trip_type: 'பயண வகை *',
      lbl_vehicle: 'வாகனம் தேர்வு *',
      lbl_pickup_state: 'புறப்படும் மாநிலம் *',
      lbl_pickup_city: 'புறப்படும் நகரம் *',
      lbl_pickup_addr: 'முழு முகவரி & அடையாளம் *',
      lbl_drop_state: 'செல்லும் மாநிலம் *',
      lbl_drop_city: 'செல்லும் நகரம் *',
      lbl_pickup_date: 'புறப்படும் தேதி *',
      lbl_return_date: 'திரும்பும் தேதி *',
      lbl_vehicles: 'வாகன எண்ணிக்கை',
      lbl_passengers: 'பயணிகள் எண்ணிக்கை',
      lbl_est_km: 'மொத்த தூரம் (கி.மீ)',
      lbl_promo: 'சலுகை / ப்ரோமோ கோட்',
      lbl_name: 'முழுப் பெயர் *',
      lbl_email: 'மின்னஞ்சல் (Email) *',
      lbl_phone: 'மொபைல் எண் (+91) *',
      lbl_wa: 'வாட்ஸ்அப் எண் (+91) *',
      lbl_kyc_type: 'ஆதார் / பான் KYC (விருப்பத்தேர்வு)',
      lbl_kyc_num: 'ஆதார் / பான் எண்',
      lbl_gst: 'நிறுவன GSTIN (விருப்பத்தேர்வு)',
      lbl_req: 'சிறப்புத் தேவைகள் (விருப்பத்தேர்வு)',
      pay_nb: 'நெட் பேங்கிங்',
      pay_nb_sub: 'HDFC, ICICI, SBI & 14+ வங்கிகள்',
      pay_upi: 'UPI கட்டணம்',
      pay_upi_sub: 'PhonePe, GPay, Paytm',
      pay_card: 'கிரெடிட் / டெபிட் கார்டு',
      pay_card_sub: 'Visa, Mastercard, RuPay',
      pay_cod: 'நேரடி பணம் (COD)',
      pay_cod_sub: 'பயணத்தின் போது செலுத்த',
      summary_header: 'நேரலை கட்டண மதிப்பீடு',
      sum_days_lbl: 'நாட்கள்',
      sum_km_lbl: 'கட்டண தூரம்',
      sum_base_lbl: 'வாகன & ஓட்டுநர் கட்டணம்',
      sum_disc_lbl: 'மொத்த / ப்ரோமோ தள்ளுபடி',
      sum_gst_lbl: 'GST (5%)',
      sum_total_lbl: 'மொத்த கட்டணம்',
      pkg_eyebrow: 'சிறப்பு இந்திய சுற்றுலா தொகுப்புகள்',
      pkg_title: 'பிரபல அகில இந்திய சுற்றுலா தொகுப்புகள்',
      pkg_desc: 'எந்தத் தொகுப்பையும் கிளிக் செய்து புக்கிங் விவரத்தை உடனே நிரப்பலாம்.',
      rev_eyebrow: 'வாடிக்கையாளர் அனுபவங்கள்',
      rev_title: 'வாடிக்கையாளர் கருத்துகள் & பயண வீடியோக்கள்',
      rev_desc: 'உண்மையான வாடிக்கையாளர் வீடியோக்களைப் பாருங்கள் மற்றும் உங்கள் பயணக் கருத்தையும் பதிவேற்றுங்கள்.',
      app_eyebrow: 'குணா மொபைல் ஆப் (REACT NATIVE)',
      app_title: 'Guna Tour & Travels மொபைல் ஆப் பதிவிறக்கம்',
      app_desc: 'சீசன் சிறப்பு சலுகைகள், ஆன்மீக & குடும்ப சுற்றுலா புக்கிங், வீடியோ கருத்து மற்றும் Razorpay கட்டணம் அனைத்தும் உங்கள் கைபேசியில்.',
      app_dl_btn: '⬇ Android ஆப் பதிவிறக்கம் (.apk — மொபைல்)',
      app_guide_btn: '📱 ஆப் பயன்படுத்தும் முறை',
      portal_eyebrow: 'வாடிக்கையாளர் கணக்கு & புக்கிங் நிலை',
      portal_title: 'வாடிக்கையாளர் உள்நுழைவு & என் புக்கிங்கள்',
      portal_desc: 'உங்கள் Email அல்லது மொபைல் எண் மூலம் உள்நுழைந்து முன்பதிவுகள் & நிலுவை Razorpay கட்டணத்தை நிறைவு செய்க.',
      portal_tab_login: 'உள்நுழைவு (Login)',
      portal_tab_reg: 'புதிய கணக்கு (Register)',
      portal_track_title: 'விரைவு புக்கிங் நிலை அறிய (Guest)',
    },
  };

  let currentLang = localStorage.getItem('guna_lang') || 'en';
  let campaigns = DEFAULT_CAMPAIGNS.slice();
  let activeIndex = 0;
  let timerId = null;

  function sortCampaignsByMonth(list, serverMonth) {
    const m = serverMonth || (new Date().getMonth() + 1);
    return list
      .map((item) => ({ ...item, is_current_month: (item.months || []).includes(m) }))
      .sort((a, b) => (a.is_current_month === b.is_current_month ? 0 : a.is_current_month ? -1 : 1));
  }

  function applyTranslations() {
    const dict = DICT[currentLang] || DICT.en;
    document.documentElement.lang = currentLang === 'ta' ? 'ta' : 'en';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) {
        if (dict[key].includes('\n')) {
          el.innerHTML = dict[key]
            .split('\n')
            .map((line, idx) => (idx === 1 ? `<span>${line}</span>` : line))
            .join('<br/>');
        } else {
          el.textContent = dict[key];
        }
      }
    });

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang-btn') === currentLang);
    });

    renderSeasonalSlides();
    document.dispatchEvent(new CustomEvent('guna:langchange', { detail: { lang: currentLang } }));
  }

  function setLanguage(lang) {
    currentLang = lang === 'ta' ? 'ta' : 'en';
    localStorage.setItem('guna_lang', currentLang);
    applyTranslations();
  }

  function renderSeasonalSlides() {
    const bgHost = document.getElementById('heroCarouselBg');
    const cardHost = document.getElementById('seasonalSpotlight');
    if (!bgHost || !cardHost || !campaigns.length) return;

    const dict = DICT[currentLang] || DICT.en;
    const isTa = currentLang === 'ta';

    // Update or create full-bleed animated background slides cleanly without flickering
    if (bgHost.querySelectorAll('.hero-bg-slide').length !== campaigns.length) {
      bgHost.innerHTML =
        campaigns
          .map(
            (c, i) => `
          <div class="hero-bg-slide ${i === activeIndex ? 'active' : ''}" data-slide-idx="${i}">
            <img src="${c.image}" alt="${c.title_en}" />
          </div>`
          )
          .join('') + '<div class="hero-overlay"></div>';
    } else {
      Array.from(bgHost.querySelectorAll('.hero-bg-slide')).forEach((el, i) => {
        el.classList.toggle('active', i === activeIndex);
      });
    }

    const active = campaigns[activeIndex] || campaigns[0];
    const badge = isTa ? active.badge_ta : active.badge_en;
    const title = isTa ? active.title_ta : active.title_en;
    const subtitle = isTa ? active.subtitle_ta : active.subtitle_en;
    const offer = isTa ? active.offer_ta : active.offer_en;

    cardHost.innerHTML = `
      <div class="seasonal-offer-bar">✨ ${offer}</div>
      <div class="seasonal-card-body">
        <div class="seasonal-card-top">
          <span class="eyebrow-sm">${badge} • ${dict.season_eyebrow}</span>
          <div class="carousel-nav-btns">
            <button type="button" class="car-arrow" id="carPrevBtn" aria-label="Previous season">‹</button>
            <button type="button" class="car-arrow" id="carNextBtn" aria-label="Next season">›</button>
          </div>
        </div>
        <h4>${title}</h4>
        <p>${subtitle}</p>
        <div class="seasonal-actions-row">
          <button type="button" class="btn seasonal-claim-btn btn-sm" id="claimSeasonBtn">
            ${dict.season_apply_btn}
          </button>
        </div>
        <div class="seasonal-dots">
          ${campaigns
            .map(
              (c, idx) => `
            <button type="button" class="season-dot ${idx === activeIndex ? 'active' : ''}" data-dot="${idx}">
              ${c.slug === 'devotional' ? '🙏' : c.slug === 'marriage' ? '💍' : c.slug === 'school' ? '🎓' : '☀️'}
            </button>`
            )
            .join('')}
        </div>
      </div>
    `;

    document.getElementById('carPrevBtn')?.addEventListener('click', () => {
      activeIndex = (activeIndex - 1 + campaigns.length) % campaigns.length;
      renderSeasonalSlides();
    });
    document.getElementById('carNextBtn')?.addEventListener('click', () => {
      activeIndex = (activeIndex + 1) % campaigns.length;
      renderSeasonalSlides();
    });
    cardHost.querySelectorAll('[data-dot]').forEach((dot) => {
      dot.addEventListener('click', () => {
        activeIndex = parseInt(dot.getAttribute('data-dot'), 10) || 0;
        renderSeasonalSlides();
      });
    });
    document.getElementById('claimSeasonBtn')?.addEventListener('click', () => {
      document.dispatchEvent(
        new CustomEvent('guna:applyseason', {
          detail: { promo_code: active.promo_code, trip_type: active.trip_type },
        })
      );
    });
  }

  function startCarouselAuto() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      activeIndex = (activeIndex + 1) % campaigns.length;
      renderSeasonalSlides();
    }, 6000);
  }

  function init() {
    campaigns = sortCampaignsByMonth(DEFAULT_CAMPAIGNS);
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => setLanguage(btn.getAttribute('data-lang-btn')));
    });

    const hero = document.getElementById('top');
    if (hero) {
      hero.addEventListener('mouseenter', () => timerId && clearInterval(timerId));
      hero.addEventListener('mouseleave', startCarouselAuto);
      startCarouselAuto();
    }
    applyTranslations();
  }

  window.GunaI18n = {
    getLang: () => currentLang,
    t: (key) => (DICT[currentLang] && DICT[currentLang][key]) || DICT.en[key] || key,
    setLanguage,
    setCampaigns: (list, month) => {
      if (Array.isArray(list) && list.length) {
        campaigns = sortCampaignsByMonth(list, month);
        activeIndex = 0;
        renderSeasonalSlides();
      }
    },
  };

  document.addEventListener('DOMContentLoaded', init);
})();
