import { ComplaintCategory, ComplaintStatus, Language } from '../types';

export interface LanguagePack {
  code: Language;
  nativeLabel: string;
  englishLabel: string;
  speechLang: string;
  nav: {
    report: string;
    myComplaints: string;
    help: string;
    authority: string;
  };
  home: {
    title: string;
    subtitle: string;
    tapToSpeak: string;
    listening: string;
    thinking: string;
    speaking: string;
    tapToStop: string;
    welcomeSpeech: string;
    recognizedLabel: string;
    editPlaceholder: string;
    sendText: string;
    typeInstead: string;
    useVoice: string;
    conversationTitle: string;
    draftTitle: string;
    emptyConversation: string;
    confirmHeading: string;
    confirmButton: string;
    editButton: string;
    cancelButton: string;
    startNew: string;
    registeredTitle: string;
    complaintIdLabel: string;
    trackNow: string;
    samplePromptLabel: string;
    samples: string[];
    replayAudio: string;
    muteVoice: string;
    unmuteVoice: string;
    liveModeLabel: string;
    standardModeLabel: string;
    liveConnected: string;
    liveConnecting: string;
    liveTapToEnd: string;
    liveTapToStart: string;
    useGpsLocation: string;
    detectingLocation: string;
    locationDetected: string;
    liveMapTitle: string;
    liveMapSubtitle: string;
    tapMapToPickHint: string;
    allStatusesLabel: string;
    deleteMistake: string;
    confirmDeletePrompt: string;
    confirmDeleteButton: string;
    keepComplaintButton: string;
    deletedSuccess: (id: string) => string;
    findNearbyWaterOffice: string;
    loadingNearbyOffices: string;
    nearbyOfficesTitle: string;
    fields: {
      category: string;
      location: string;
      duration: string;
      details: string;
      notProvided: string;
    };
  };
  complaints: {
    title: string;
    subtitle: string;
    voiceCheckLabel: string;
    voiceListening: string;
    inputPlaceholder: string;
    checkButton: string;
    recentTitle: string;
    noRecent: string;
    notFound: string;
    spokenNotFound: (id: string) => string;
    spokenStatus: (id: string, statusLabel: string, location: string) => string;
    heardLabel: string;
    similarCommunityNote: (count: number) => string;
    filedOn: string;
    lastUpdated: string;
    speakExampleHint: string;
    deleteButton: string;
    confirmDeleteInline: string;
    deletedNotice: (id: string) => string;
    nearbyOfficesButton: string;
  };
  help: {
    title: string;
    subtitle: string;
    listenExample: string;
    steps: Array<{
      number: string;
      title: string;
      body: string;
      example?: string;
    }>;
    troubleshootTitle: string;
    tips: Array<{
      title: string;
      body: string;
    }>;
  };
  categories: Record<ComplaintCategory, string>;
  statuses: Record<ComplaintStatus, string>;
  errors: {
    micDenied: string;
    noSpeech: string;
    unsupportedBrowser: string;
    networkError: string;
    genericAiError: string;
    incompleteComplaint: string;
    gpsDenied: string;
  };
  successSpeech: (id: string) => string;
  cancelledSpeech: string;
}

export const TRANSLATIONS: Record<Language, LanguagePack> = {
  en: {
    code: 'en',
    nativeLabel: 'English',
    englishLabel: 'English',
    speechLang: 'en-IN',
    nav: {
      report: 'Report',
      myComplaints: 'My Complaints',
      help: 'Help',
      authority: 'Authority',
    },
    home: {
      title: 'Speak your water problem',
      subtitle: 'Tap the microphone and speak naturally in your language. JalSuno understands English, Hindi, and Kannada.',
      tapToSpeak: 'Tap to speak',
      listening: 'Listening now...',
      thinking: 'Understanding your request...',
      speaking: 'Speaking response...',
      tapToStop: 'Tap to stop',
      welcomeSpeech: 'Namaste! Welcome to JalSuno. Please tell me your water problem and your area.',
      recognizedLabel: 'Recognized text (edit anytime)',
      editPlaceholder: 'Type or edit your water problem here...',
      sendText: 'Send',
      typeInstead: 'Type instead',
      useVoice: 'Use microphone',
      conversationTitle: 'Voice Assistant',
      draftTitle: 'Complaint Summary',
      emptyConversation:
        'Tap the blue microphone button to speak. Tell us the water problem and your street, village, or landmark.',
      confirmHeading: 'Confirm to register now',
      confirmButton: 'Yes, Register Complaint',
      editButton: 'Edit Details',
      cancelButton: 'Start Over',
      startNew: 'Report Another Issue',
      registeredTitle: 'Complaint Registered',
      complaintIdLabel: 'Your Complaint ID',
      trackNow: 'Track Complaint',
      samplePromptLabel: 'Try saying or tapping an example',
      samples: [
        'There has been no water supply in my street for three days near Mandya bus stand.',
        'Main pipeline is leaking near Jayanagar 4th block market since yesterday morning.',
        'Dirty muddy water is coming from taps in Indiranagar ward 12.',
      ],
      replayAudio: 'Read aloud',
      muteVoice: 'Mute voice',
      unmuteVoice: 'Unmute voice',
      liveModeLabel: 'Live Voice',
      standardModeLabel: 'Quick Tap',
      liveConnected: 'Listening now',
      liveConnecting: 'Connecting...',
      liveTapToEnd: 'Tap to stop',
      liveTapToStart: 'Tap to speak',
      useGpsLocation: 'Use My Location',
      detectingLocation: 'Finding your location...',
      locationDetected: 'Location captured',
      liveMapTitle: 'Live Water Complaints Map',
      liveMapSubtitle: 'Updates automatically in real time. Tap any pin to check status, or tap anywhere on the map to set your location.',
      tapMapToPickHint: 'Tip: Tap any spot on the map to fill your location automatically',
      allStatusesLabel: 'All',
      deleteMistake: 'Registered by mistake? Delete',
      confirmDeletePrompt: 'Delete this complaint permanently?',
      confirmDeleteButton: 'Yes, Delete',
      keepComplaintButton: 'Keep',
      deletedSuccess: (id) => `Complaint ${id} has been deleted.`,
      findNearbyWaterOffice: 'Nearby Water Offices (Google Maps)',
      loadingNearbyOffices: 'Finding nearby water offices...',
      nearbyOfficesTitle: 'Nearby Water Supply Offices & Help Centers',
      fields: {
        category: 'Problem Type',
        location: 'Location',
        duration: 'Duration',
        details: 'Details',
        notProvided: 'Waiting for your answer',
      },
    },
    complaints: {
      title: 'My Complaints',
      subtitle: 'Speak or enter your Complaint ID to hear the live status, view on map, or delete mistaken entries.',
      voiceCheckLabel: 'Speak Complaint ID',
      voiceListening: 'Listening for your Complaint ID...',
      inputPlaceholder: 'Enter ID (e.g. JS1001)',
      checkButton: 'Check Status',
      recentTitle: 'Your Recent Complaints',
      noRecent: 'Complaints you register on this device will appear here for quick access.',
      notFound: 'We could not find a complaint with that ID. Please check the number and try again.',
      spokenNotFound: (id) =>
        `I could not find complaint ${id}. Please check your complaint ID and try again.`,
      spokenStatus: (id, statusLabel, location) =>
        `Your complaint ${id} for ${location} is currently ${statusLabel}.`,
      heardLabel: 'Recognized speech',
      similarCommunityNote: (count) =>
        `${count} similar reports have been logged in this area, helping local authorities prioritize repairs.`,
      filedOn: 'Reported on',
      lastUpdated: 'Last updated',
      speakExampleHint: 'Example: Say "Check my complaint JS1001"',
      deleteButton: 'Delete Complaint',
      confirmDeleteInline: 'Confirm Delete',
      deletedNotice: (id) => `Complaint ${id} has been removed.`,
      nearbyOfficesButton: 'Find Nearby Water Offices',
    },
    help: {
      title: 'How to use JalSuno',
      subtitle: 'Simple voice steps to report any water issue, track live updates, or remove mistaken entries.',
      listenExample: 'Listen to example',
      steps: [
        {
          number: '01',
          title: 'Choose your language and tap the microphone',
          body: 'Select English, Hindi, or Kannada at the top, tap the blue microphone button, and speak your water problem naturally.',
          example: 'There has been no water supply in my street for three days.',
        },
        {
          number: '02',
          title: 'Share your location and confirm',
          body: 'Say your village, street, or tap "Use My Location". Confirm the summary by saying "Yes" or tapping Confirm to register within seconds.',
          example: 'Mandya, near the bus stand. Yes, register this complaint.',
        },
        {
          number: '03',
          title: 'Track live or delete if made by mistake',
          body: 'Open My Complaints anytime to speak your ID, hear real-time status updates, find nearby water offices, or delete a mistaken complaint.',
          example: 'Check my complaint JS1001.',
        },
      ],
      troubleshootTitle: 'If voice is not working',
      tips: [
        {
          title: 'Microphone permission',
          body: 'When your phone or browser asks to allow the microphone, tap Allow. You can always type using "Type instead".',
        },
        {
          title: 'Noisy surroundings',
          body: 'Hold the phone closer and speak slowly. If any word is misheard, edit it directly in the text box shown on screen.',
        },
        {
          title: 'Mixed languages work too',
          body: 'You can speak naturally using everyday words from Kannada, Hindi, and English together.',
        },
      ],
    },
    categories: {
      'No water supply': 'No water supply',
      'Pipeline leakage': 'Pipeline leakage',
      'Low water pressure': 'Low water pressure',
      'Dirty or contaminated water': 'Dirty or contaminated water',
      'Other water-related issues': 'Other water-related issues',
    },
    statuses: {
      Submitted: 'Submitted',
      'In Progress': 'In Progress',
      Resolved: 'Resolved',
    },
    errors: {
      micDenied:
        'Microphone access was blocked. Please allow microphone permission in your browser, or use the text box below.',
      noSpeech: 'I could not hear anything clearly. Please tap the microphone and speak again.',
      unsupportedBrowser:
        'Voice input is not supported in this browser. Please type your water problem below—everything else works the same.',
      networkError:
        'Could not connect right now. Please check your internet connection and try again.',
      genericAiError:
        'I had trouble processing that message. Please repeat your water problem or edit the text below.',
      incompleteComplaint:
        'Please share both the water problem and your location before registering.',
      gpsDenied:
        'Could not access GPS here. Please allow location permission, tap directly on the Live Map below, or speak your area.',
    },
    successSpeech: (id) =>
      `Your complaint has been registered successfully. Your complaint ID is ${id.split('').join(' ')}.`,
    cancelledSpeech: 'Okay, I have cancelled that draft. Tap the microphone whenever you want to report a water problem.',
  },

  hi: {
    code: 'hi',
    nativeLabel: 'हिन्दी',
    englishLabel: 'Hindi',
    speechLang: 'hi-IN',
    nav: {
      report: 'शिकायत दर्ज करें',
      myComplaints: 'मेरी शिकायतें',
      help: 'मदद',
      authority: 'अधिकारी पोर्टल',
    },
    home: {
      title: 'अपनी पानी की समस्या बोलकर बताएं',
      subtitle: 'माइक दबाएं और अपनी भाषा में बोलें। जलसुनो तुरंत आपकी बात सुनकर मदद करेगा।',
      tapToSpeak: 'बोलने के लिए दबाएं',
      listening: 'सुन रहे हैं...',
      thinking: 'आपकी बात समझ रहे हैं...',
      speaking: 'जवाब सुनाया जा रहा है...',
      tapToStop: 'रोकने के लिए दबाएं',
      welcomeSpeech: 'जलसुनो में आपका स्वागत है। कृपया अपनी पानी की समस्या और स्थान बताएं।',
      recognizedLabel: 'जो हमने सुना (ज़रूरत हो तो सुधारें)',
      editPlaceholder: 'यहाँ अपनी पानी की समस्या लिखें या सुधारें...',
      sendText: 'भेजें',
      typeInstead: 'लिखकर बताएं',
      useVoice: 'माइक का उपयोग करें',
      conversationTitle: 'वॉइस सहायक',
      draftTitle: 'शिकायत का सारांश',
      emptyConversation:
        'शुरू करने के लिए बड़ा नीला माइक बटन दबाएं। बताएं कि पानी की क्या समस्या है और किस जगह है।',
      confirmHeading: 'तुरंत दर्ज करने के लिए पुष्टि करें',
      confirmButton: 'हाँ, शिकायत दर्ज करें',
      editButton: 'जानकारी सुधारें',
      cancelButton: 'फिर से शुरू करें',
      startNew: 'नई शिकायत दर्ज करें',
      registeredTitle: 'शिकायत दर्ज हो गई',
      complaintIdLabel: 'आपकी शिकायत संख्या (ID)',
      trackNow: 'स्थिति देखें',
      samplePromptLabel: 'ऐसे बोलकर देखें या उदाहरण चुनें',
      samples: [
        'मेरी गली में तीन दिन से पानी नहीं आ रहा है, मंड्या बस स्टैंड के पास।',
        'वाराणसी लंका चौक के पास कल सुबह से पानी की पाइपलाइन फटी हुई है।',
        'जयपुर मालवीय नगर में नल से गंदा और बदबूदार पानी आ रहा है।',
      ],
      replayAudio: 'फिर से सुनें',
      muteVoice: 'आवाज़ बंद करें',
      unmuteVoice: 'आवाज़ चालू करें',
      liveModeLabel: 'लाइव आवाज़',
      standardModeLabel: 'सरल माइक',
      liveConnected: 'लाइव बातचीत चालू है — आराम से बोलें',
      liveConnecting: 'लाइव आवाज़ जुड़ रही है...',
      liveTapToEnd: 'बातचीत रोकें',
      liveTapToStart: 'लाइव शुरू करें',
      useGpsLocation: 'मेरा स्थान लें',
      detectingLocation: 'स्थान खोज रहे हैं...',
      locationDetected: 'स्थान मिल गया',
      liveMapTitle: 'लाइव जल शिकायत मानचित्र',
      liveMapSubtitle: 'सभी शिकायतें तुरंत अपडेट होती हैं। स्थिति देखने के लिए पिन दबाएं या स्थान चुनने के लिए मैप पर टैप करें।',
      tapMapToPickHint: 'सुझाव: अपना स्थान भरने के लिए मैप पर किसी भी जगह टैप करें',
      allStatusesLabel: 'सभी',
      deleteMistake: 'गलती से दर्ज हो गई? हटाएं',
      confirmDeletePrompt: 'क्या आप यह शिकायत हटाना चाहते हैं?',
      confirmDeleteButton: 'हाँ, हटाएं',
      keepComplaintButton: 'रखें',
      deletedSuccess: (id) => `शिकायत संख्या ${id} हटा दी गई है।`,
      findNearbyWaterOffice: 'नज़दीकी जल विभाग कार्यालय (Google Maps)',
      loadingNearbyOffices: 'नज़दीकी जल कार्यालय खोज रहे हैं...',
      nearbyOfficesTitle: 'नज़दीकी जल आपूर्ति कार्यालय और सहायता केंद्र',
      fields: {
        category: 'समस्या का प्रकार',
        location: 'स्थान / पता',
        duration: 'कितने समय से',
        details: 'विवरण',
        notProvided: 'अभी नहीं बताया गया',
      },
    },
    complaints: {
      title: 'मेरी शिकायतें',
      subtitle: 'अपनी शिकायत संख्या (ID) बोलें या लिखें, ताज़ा स्थिति सुनें या गलती से दर्ज शिकायत हटाएं।',
      voiceCheckLabel: 'शिकायत ID बोलें',
      voiceListening: 'आपकी शिकायत ID सुन रहे हैं...',
      inputPlaceholder: 'ID लिखें (जैसे JS1001)',
      checkButton: 'स्थिति जांचें',
      recentTitle: 'आपकी हाल की शिकायतें',
      noRecent: 'इस फोन पर दर्ज की गई आपकी शिकायतें यहाँ दिखाई देंगी।',
      notFound: 'इस ID की कोई शिकायत नहीं मिली। कृपया सही नंबर जांचकर दोबारा कोशिश करें।',
      spokenNotFound: (id) => `हमें शिकायत संख्या ${id} नहीं मिली। कृपया सही नंबर दोबारा बोलें।`,
      spokenStatus: (id, statusLabel, location) =>
        `${location} की आपकी शिकायत संख्या ${id} अभी ${statusLabel} स्थिति में है।`,
      heardLabel: 'पहचानी गई आवाज़',
      similarCommunityNote: (count) =>
        `इस इलाके से ${count} मिलती-जुलती शिकायतें दर्ज हैं, जिससे अधिकारी जल्दी कार्रवाई कर सकें।`,
      filedOn: 'दर्ज दिनांक',
      lastUpdated: 'अंतिम अपडेट',
      speakExampleHint: 'उदाहरण: बोलें "मेरी शिकायत JS1001 की स्थिति बताएं"',
      deleteButton: 'शिकायत हटाएं',
      confirmDeleteInline: 'हटाने की पुष्टि करें',
      deletedNotice: (id) => `शिकायत संख्या ${id} सफलतापूर्वक हटा दी गई है।`,
      nearbyOfficesButton: 'नज़दीकी जल कार्यालय देखें',
    },
    help: {
      title: 'जलसुनो का उपयोग कैसे करें',
      subtitle: 'सिर्फ़ बोलकर पानी की शिकायत दर्ज करने, स्थिति जांचने और ज़रूरत पड़ने पर हटाने के 3 कदम।',
      listenExample: 'उदाहरण सुनें',
      steps: [
        {
          number: '01',
          title: 'अपनी भाषा चुनें और माइक दबाएं',
          body: 'ऊपर हिन्दी, कन्नड़ या अंग्रेज़ी चुनें, नीला माइक बटन दबाएं और अपनी पानी की समस्या बोलें।',
          example: 'मेरी गली में तीन दिन से पानी की सप्लाई नहीं आ रही है।',
        },
        {
          number: '02',
          title: 'अपना स्थान बताएं और पुष्टि करें',
          body: 'अपना गांव/गली बोलें या "मेरा स्थान लें" दबाएं। सारांश सुनकर "हाँ" बोलें या पुष्टि बटन दबाएं।',
          example: 'मंड्या बस स्टैंड के पास। हाँ, यह शिकायत दर्ज कर दें।',
        },
        {
          number: '03',
          title: 'ताज़ा स्थिति सुनें या गलत शिकायत हटाएं',
          body: '"मेरी शिकायतें" में जाकर ID बोलें और तुरंत स्थिति सुनें। यदि गलती से दर्ज हो गई हो तो वहीं से हटा सकते हैं।',
          example: 'मेरी शिकायत JS1001 की स्थिति जांचें।',
        },
      ],
      troubleshootTitle: 'अगर आवाज़ काम न करे तो',
      tips: [
        {
          title: 'माइक की अनुमति दें',
          body: 'ब्राउज़र माइक की अनुमति मांगे तो Allow दबाएं। आप नीचे "लिखकर बताएं" विकल्प से भी शिकायत दर्ज कर सकते हैं।',
        },
        {
          title: 'आसपास शोर होने पर',
          body: 'फोन को पास रखकर साफ़ बोलें। यदि कोई शब्द गलत लिखा जाए तो बॉक्स में ठीक कर सकते हैं।',
        },
        {
          title: 'मिली-जुली भाषा भी चलती है',
          body: 'आप हिन्दी और अंग्रेज़ी के रोज़मर्रा के शब्दों को मिलाकर भी आराम से बोल सकते हैं।',
        },
      ],
    },
    categories: {
      'No water supply': 'पानी की सप्लाई बंद है',
      'Pipeline leakage': 'पाइपलाइन लीकेज / फूटी पाइप',
      'Low water pressure': 'पानी का कम दबाव',
      'Dirty or contaminated water': 'गंदा या दूषित पानी',
      'Other water-related issues': 'अन्य पानी की समस्या',
    },
    statuses: {
      Submitted: 'दर्ज की गई (Submitted)',
      'In Progress': 'कार्य प्रगति पर है (In Progress)',
      Resolved: 'हल हो गई (Resolved)',
    },
    errors: {
      micDenied:
        'माइक की अनुमति बंद है। कृपया ब्राउज़र में माइक अनुमति दें या नीचे लिखकर भेजें।',
      noSpeech: 'आवाज़ साफ़ सुनाई नहीं दी। कृपया माइक दबाकर दोबारा बोलें।',
      unsupportedBrowser:
        'इस ब्राउज़र में बोलकर लिखने की सुविधा उपलब्ध नहीं है। कृपया नीचे टाइप करके अपनी समस्या बताएं।',
      networkError: 'इंटरनेट कनेक्शन में समस्या है। कृपया थोड़ी देर बाद फिर कोशिश करें।',
      genericAiError:
        'आपका संदेश समझने में दिक्कत हुई। कृपया दोबारा बोलें या नीचे लिखकर भेजें।',
      incompleteComplaint: 'शिकायत दर्ज करने के लिए पानी की समस्या और स्थान दोनों बताना ज़रूरी है।',
      gpsDenied:
        'GPS स्थान नहीं मिल सका। कृपया लोकेशन अनुमति दें, नीचे लाइव मैप पर टैप करें या अपना पता बोलें।',
    },
    successSpeech: (id) =>
      `आपकी शिकायत सफलतापूर्वक दर्ज हो गई है। आपकी शिकायत संख्या है ${id.split('').join(' ')}।`,
    cancelledSpeech: 'ठीक है, यह शिकायत रद्द कर दी गई है। नई समस्या बताने के लिए माइक दबाएं।',
  },

  kn: {
    code: 'kn',
    nativeLabel: 'ಕನ್ನಡ',
    englishLabel: 'Kannada',
    speechLang: 'kn-IN',
    nav: {
      report: 'ದೂರು ನೀಡಿ',
      myComplaints: 'ನನ್ನ ದೂರುಗಳು',
      help: 'ಸಹಾಯ',
      authority: 'ಅಧಿಕಾರಿ ಪೋರ್ಟಲ್',
    },
    home: {
      title: 'ನಿಮ್ಮ ನೀರಿನ ಸಮಸ್ಯೆಯನ್ನು ಮಾತನಾಡಿ ತಿಳಿಸಿ',
      subtitle: 'ಮೈಕ್ ಒತ್ತಿ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ. ಜಲಸುನೋ ತಕ್ಷಣ ಕೇಳಿಸಿಕೊಂಡು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
      tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿರಿ',
      listening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ...',
      thinking: 'ನಿಮ್ಮ ಮಾತನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಿದೆ...',
      speaking: 'ಉತ್ತರ ಓದುತ್ತಿದೆ...',
      tapToStop: 'ನಿಲ್ಲಿಸಲು ಒತ್ತಿರಿ',
      welcomeSpeech: 'ಜಲಸುನೋಗೆ ಸ್ವಾಗತ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ನೀರಿನ ಸಮಸ್ಯೆ ಮತ್ತು ಸ್ಥಳವನ್ನು ತಿಳಿಸಿ.',
      recognizedLabel: 'ಕೇಳಿಸಿಕೊಂಡ ಪಠ್ಯ (ಬೇಕಿದ್ದರೆ ತಿದ್ದುಪಡಿ ಮಾಡಿ)',
      editPlaceholder: 'ನಿಮ್ಮ ನೀರಿನ ಸಮಸ್ಯೆಯನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ ಅಥವಾ ತಿದ್ದುಪಡಿ ಮಾಡಿ...',
      sendText: 'ಕಳುಹಿಸಿ',
      typeInstead: 'ಟೈಪ್ ಮಾಡಿ',
      useVoice: 'ಮೈಕ್ ಬಳಸಿ',
      conversationTitle: 'ಧ್ವನಿ ಸಹಾಯಕ',
      draftTitle: 'ದೂರಿನ ಸಾರಾಂಶ',
      emptyConversation:
        'ಪ್ರಾರಂಭಿಸಲು ದೊಡ್ಡ ನೀಲಿ ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ. ನೀರಿನ ಸಮಸ್ಯೆ ಏನು ಮತ್ತು ಎಲ್ಲಿ ಆಗುತ್ತಿದೆ ಎಂದು ತಿಳಿಸಿ.',
      confirmHeading: 'ತಕ್ಷಣ ದಾಖಲಿಸಲು ದೃಢೀಕರಿಸಿ',
      confirmButton: 'ಹೌದು, ದೂರು ದಾಖಲಿಸಿ',
      editButton: 'ವಿವರ ತಿದ್ದುಪಡಿ',
      cancelButton: 'ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ',
      startNew: 'ಮತ್ತೊಂದು ದೂರು ನೀಡಿ',
      registeredTitle: 'ದೂರು ದಾಖಲಾಗಿದೆ',
      complaintIdLabel: 'ನಿಮ್ಮ ದೂರಿನ ಸಂಖ್ಯೆ (ID)',
      trackNow: 'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ',
      samplePromptLabel: 'ಈ ರೀತಿ ಹೇಳಿ ಅಥವಾ ಉದಾಹರಣೆ ಒತ್ತಿ',
      samples: [
        'ಮಂಡ್ಯ ಬಸ್ ಸ್ಟ್ಯಾಂಡ್ ಹತ್ತಿರ ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ಮೂರು ದಿನದಿಂದ ನೀರು ಬರುತ್ತಿಲ್ಲ.',
        'ಮೈಸೂರು ವಿಜಯನಗರ ಮುಖ್ಯ ರಸ್ತೆಯಲ್ಲಿ ನಿನ್ನೆಯಿಂದ ಪೈಪ್‌ಲೈನ್ ಸೋರಿಕೆಯಾಗುತ್ತಿದೆ.',
        'ತುಮಕೂರು ಟೌನ್ ಹಾಲ್ ಹತ್ತಿರ ನಲ್ಲಿಯಲ್ಲಿ ಕೊಳಕು ನೀರು ಬರುತ್ತಿದೆ.',
      ],
      replayAudio: 'ಮತ್ತೆ ಕೇಳಿ',
      muteVoice: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
      unmuteVoice: 'ಧ್ವನಿ ಆನ್ ಮಾಡಿ',
      liveModeLabel: 'ಲೈವ್ ಧ್ವನಿ',
      standardModeLabel: 'ಸರಳ ಮೈಕ್',
      liveConnected: 'ಲೈವ್ ಧ್ವನಿ ಸಂಪರ್ಕದಲ್ಲಿದೆ — ಸಹಜವಾಗಿ ಮಾತನಾಡಿ',
      liveConnecting: 'ಲೈವ್ ಧ್ವನಿ ಸಂಪರ್ಕಿಸುತ್ತಿದೆ...',
      liveTapToEnd: 'ಲೈವ್ ನಿಲ್ಲಿಸಿ',
      liveTapToStart: 'ಲೈವ್ ಪ್ರಾರಂಭಿಸಿ',
      useGpsLocation: 'ನನ್ನ ಸ್ಥಳ ಬಳಸಿ',
      detectingLocation: 'ಸ್ಥಳ ಹುಡುಕುತ್ತಿದೆ...',
      locationDetected: 'ಸ್ಥಳ ಗುರುತಿಸಲಾಗಿದೆ',
      liveMapTitle: 'ಲೈವ್ ನೀರಿನ ದೂರುಗಳ ನಕ್ಷೆ',
      liveMapSubtitle: 'ದೂರುಗಳು ತಕ್ಷಣ ನವೀಕರಣಗೊಳ್ಳುತ್ತವೆ. ಸ್ಥಿತಿ ನೋಡಲು ಪಿನ್ ಒತ್ತಿ ಅಥವಾ ನಿಮ್ಮ ಸ್ಥಳ ಆಯ್ಕೆ ಮಾಡಲು ನಕ್ಷೆಯ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ.',
      tapMapToPickHint: 'ಸಲಹೆ: ನಿಮ್ಮ ಸ್ಥಳ ತುಂಬಲು ನಕ್ಷೆಯ ಯಾವುದೇ ಜಾಗವನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ',
      allStatusesLabel: 'ಎಲ್ಲಾ',
      deleteMistake: 'ತಪ್ಪಾಗಿ ದಾಖಲಾಗಿದೆಯೇ? ಅಳಿಸಿ',
      confirmDeletePrompt: 'ಈ ದೂರನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?',
      confirmDeleteButton: 'ಹೌದು, ಅಳಿಸಿ',
      keepComplaintButton: 'ಇರಲಿ',
      deletedSuccess: (id) => `ದೂರು ಸಂಖ್ಯೆ ${id} ಅನ್ನು ಅಳಿಸಲಾಗಿದೆ.`,
      findNearbyWaterOffice: 'ಹತ್ತಿರದ ನೀರಿನ ಕಚೇರಿಗಳು (Google Maps)',
      loadingNearbyOffices: 'ಹತ್ತಿರದ ನೀರಿನ ಕಚೇರಿಗಳನ್ನು ಹುಡುಕುತ್ತಿದೆ...',
      nearbyOfficesTitle: 'ಹತ್ತಿರದ ನೀರು ಪೂರೈಕೆ ಕಚೇರಿಗಳು ಮತ್ತು ಸಹಾಯ ಕೇಂದ್ರಗಳು',
      fields: {
        category: 'ಸಮಸ್ಯೆಯ ವಿಧ',
        location: 'ಸ್ಥಳ / ವಿಳಾಸ',
        duration: 'ಎಷ್ಟು ದಿನಗಳಿಂದ',
        details: 'ವಿವರ',
        notProvided: 'ಇನ್ನೂ ನೀಡಿಲ್ಲ',
      },
    },
    complaints: {
      title: 'ನನ್ನ ದೂರುಗಳು',
      subtitle: 'ನಿಮ್ಮ ದೂರಿನ ಸಂಖ್ಯೆ (ID) ಹೇಳಿ ಅಥವಾ ನಮೂದಿಸಿ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಕೇಳಿ, ಅಥವಾ ತಪ್ಪಾದ ದೂರನ್ನು ಅಳಿಸಿ.',
      voiceCheckLabel: 'ದೂರಿನ ID ಹೇಳಿ',
      voiceListening: 'ನಿಮ್ಮ ದೂರಿನ ಸಂಖ್ಯೆ ಕೇಳುತ್ತಿದೆ...',
      inputPlaceholder: 'ID ನಮೂದಿಸಿ (ಉದಾ: JS1001)',
      checkButton: 'ಸ್ಥಿತಿ ನೋಡಿ',
      recentTitle: 'ನಿಮ್ಮ ಇತ್ತೀಚಿನ ದೂರುಗಳು',
      noRecent: 'ಈ ಫೋನ್‌ನಲ್ಲಿ ನೀವು ನೀಡಿದ ದೂರುಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
      notFound: 'ಈ ID ಯಲ್ಲಿ ಯಾವುದೇ ದೂರು ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      spokenNotFound: (id) =>
        `ದೂರು ಸಂಖ್ಯೆ ${id} ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸರಿಯಾದ ಸಂಖ್ಯೆಯನ್ನು ಮತ್ತೆ ಹೇಳಿ.`,
      spokenStatus: (id, statusLabel, location) =>
        `${location} ಪ್ರದೇಶದ ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ ${id} ಈಗ ${statusLabel} ಹಂತದಲ್ಲಿದೆ.`,
      heardLabel: 'ಗುರುತಿಸಿದ ಮಾತು',
      similarCommunityNote: (count) =>
        `ಈ ಪ್ರದೇಶದಿಂದ ${count} ಒಂದೇ ರೀತಿಯ ದೂರುಗಳು ಬಂದಿವೆ; ಅಧಿಕಾರಿಗಳು ಇದನ್ನು ಆದ್ಯತೆಯ ಮೇಲೆ ಪರಿಶೀಲಿಸಬಹುದು.`,
      filedOn: 'ದಾಖಲಿಸಿದ ಸಮಯ',
      lastUpdated: 'ಕೊನೆಯ ನವೀಕರಣ',
      speakExampleHint: 'ಉದಾಹರಣೆ: "ನನ್ನ ದೂರು JS1001 ಪರಿಶೀಲಿಸಿ" ಎಂದು ಹೇಳಿ',
      deleteButton: 'ದೂರು ಅಳಿಸಿ',
      confirmDeleteInline: 'ಅಳಿಸಲು ದೃಢೀಕರಿಸಿ',
      deletedNotice: (id) => `ದೂರು ಸಂಖ್ಯೆ ${id} ಅನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`,
      nearbyOfficesButton: 'ಹತ್ತಿರದ ನೀರಿನ ಕಚೇರಿ ಹುಡುಕಿ',
    },
    help: {
      title: 'ಜಲಸುನೋ ಬಳಸುವುದು ಹೇಗೆ',
      subtitle: 'ಮಾತನಾಡುವ ಮೂಲಕ ನೀರಿನ ದೂರು ದಾಖಲಿಸಲು, ಸ್ಥಿತಿ ಕೇಳಲು ಮತ್ತು ತಪ್ಪಾದ ದೂರು ಅಳಿಸಲು 3 ಸುಲಭ ಹಂತಗಳು.',
      listenExample: 'ಉದಾಹರಣೆ ಕೇಳಿ',
      steps: [
        {
          number: '01',
          title: 'ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ ಮತ್ತು ಮೈಕ್ ಒತ್ತಿ',
          body: 'ಮೇಲೆ ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಆಯ್ಕೆ ಮಾಡಿ, ನೀಲಿ ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ನೀರಿನ ಸಮಸ್ಯೆಯನ್ನು ಮಾತನಾಡಿ.',
          example: 'ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ಮೂರು ದಿನದಿಂದ ನೀರು ಪೂರೈಕೆ ಇಲ್ಲ.',
        },
        {
          number: '02',
          title: 'ಸ್ಥಳ ತಿಳಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ',
          body: 'ನಿಮ್ಮ ಊರು/ಬೀದಿ ಹೇಳಿ ಅಥವಾ "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ" ಒತ್ತಿ. ಸಾರಾಂಶ ಕೇಳಿ "ಹೌದು" ಎಂದು ಹೇಳಿ ಕೆಲವೇ ಸೆಕೆಂಡುಗಳಲ್ಲಿ ದಾಖಲಿಸಿ.',
          example: 'ಮಂಡ್ಯ ಬಸ್ ಸ್ಟ್ಯಾಂಡ್ ಹತ್ತಿರ. ಹೌದು, ದೂರು ದಾಖಲಿಸಿ.',
        },
        {
          number: '03',
          title: 'ಲೈವ್ ಸ್ಥಿತಿ ಕೇಳಿ ಅಥವಾ ತಪ್ಪಾದ ದೂರು ಅಳಿಸಿ',
          body: '"ನನ್ನ ದೂರುಗಳು" ವಿಭಾಗದಲ್ಲಿ ID ಹೇಳಿ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಕೇಳಿ. ತಪ್ಪಾಗಿ ದಾಖಲಾಗಿದ್ದರೆ ಅಲ್ಲಿಂದಲೇ ಅಳಿಸಬಹುದು.',
          example: 'ನನ್ನ ದೂರು JS1001 ಸ್ಥಿತಿ ತಿಳಿಸಿ.',
        },
      ],
      troubleshootTitle: 'ಧ್ವನಿ ಕೆಲಸ ಮಾಡದಿದ್ದರೆ',
      tips: [
        {
          title: 'ಮೈಕ್ ಅನುಮತಿ ನೀಡಿ',
          body: 'ಬ್ರೌಸರ್ ಮೈಕ್ ಅನುಮತಿ ಕೇಳಿದಾಗ Allow ಒತ್ತಿ. ಬೇಕಿದ್ದರೆ "ಟೈಪ್ ಮಾಡಿ" ಆಯ್ಕೆಯ ಮೂಲಕ ಬರೆದು ಕಳುಹಿಸಬಹುದು.',
        },
        {
          title: 'ಸುತ್ತಮುತ್ತ ಶಬ್ದವಿದ್ದರೆ',
          body: 'ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿದು ನಿಧಾನವಾಗಿ ಮಾತನಾಡಿ. ಯಾವುದಾದರೂ ಪದ ತಪ್ಪಾಗಿ ಬಂದರೆ ಕೆಳಗಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ತಿದ್ದುಪಡಿ ಮಾಡಿ.',
        },
        {
          title: 'ಮಿಶ್ರ ಭಾಷೆಯೂ ಅರ್ಥವಾಗುತ್ತದೆ',
          body: 'ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಪದಗಳನ್ನು ಸೇರಿಸಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿದರೂ ಜಲಸುನೋ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತದೆ.',
        },
      ],
    },
    categories: {
      'No water supply': 'ನೀರು ಪೂರೈಕೆ ಇಲ್ಲ',
      'Pipeline leakage': 'ಪೈಪ್‌ಲೈನ್ ಸೋರಿಕೆ',
      'Low water pressure': 'ನೀರಿನ ಒತ್ತಡ ಕಡಿಮೆ',
      'Dirty or contaminated water': 'ಕೊಳಕು ಅಥವಾ ಕಲುಷಿತ ನೀರು',
      'Other water-related issues': 'ಇತರ ನೀರಿನ ಸಮಸ್ಯೆಗಳು',
    },
    statuses: {
      Submitted: 'ದಾಖಲಾಗಿದೆ (Submitted)',
      'In Progress': 'ಕೆಲಸ ಪ್ರಗತಿಯಲ್ಲಿದೆ (In Progress)',
      Resolved: 'ಪರಿಹಾರವಾಗಿದೆ (Resolved)',
    },
    errors: {
      micDenied:
        'ಮೈಕ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
      noSpeech: 'ಯಾವುದೇ ಮಾತು ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಮಾತನಾಡಿ.',
      unsupportedBrowser:
        'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ದೂರು ನೀಡಿ.',
      networkError: 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕದಲ್ಲಿ ತೊಂದರೆ ಇದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',
      genericAiError:
        'ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ತೊಂದರೆಯಾಯಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ ಅಥವಾ ಕೆಳಗೆ ತಿದ್ದುಪಡಿ ಮಾಡಿ.',
      incompleteComplaint: 'ದೂರು ದಾಖಲಿಸಲು ನೀರಿನ ಸಮಸ್ಯೆ ಮತ್ತು ಸ್ಥಳ ಎರಡೂ ಅಗತ್ಯ.',
      gpsDenied:
        'GPS ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಲೊಕೇಶನ್ ಅನುಮತಿ ನೀಡಿ, ಕೆಳಗಿನ ಲೈವ್ ನಕ್ಷೆಯ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ ಅಥವಾ ನಿಮ್ಮ ವಿಳಾಸ ಹೇಳಿ.',
    },
    successSpeech: (id) =>
      `ನಿಮ್ಮ ದೂರು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ. ನಿಮ್ಮ ದೂರಿನ ಸಂಖ್ಯೆ ${id.split('').join(' ')}.`,
    cancelledSpeech: 'ಸರಿ, ಈ ದೂರನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಹೊಸ ದೂರು ನೀಡಲು ಮೈಕ್ ಒತ್ತಿ.',
  },
};
