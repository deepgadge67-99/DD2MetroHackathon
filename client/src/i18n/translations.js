export const TRANSLATIONS = {
  en: {
    brand: 'Dadi-Dada Drop',
    tagline: 'Park Far. Care More.',
    taglineFull: "Park Far. Care More. We'll Bring Them Safely.",
    nav: {
      home: 'Home',
      howItWorks: 'How It Works',
      about: 'About',
      support: 'Support',
      login: 'Sign In',
      register: 'Get Started',
      dashboard: 'Dashboard',
      logout: 'Sign Out',
    },
    hero: {
      badge: 'Verified Human-Assisted Mobility',
      title: 'Safe, Gentle Escorts From Legal Parking to Busy Markets',
      subtitle:
        'No more risky roadside drop-offs. Park comfortably at an approved lot while a trained, verified Dadi-Dada Drop Captain accompanies your loved one safely to the entrance and back.',
      ctaBook: 'Book an Escort',
      ctaHow: 'See How It Works',
      ctaCaptain: 'Become a Captain',
    },
    disclaimer:
      'Non-medical mobility assistance only. Medical care and medical transportation are handled separately by qualified providers.',
    common: {
      loading: 'Loading...',
      save: 'Save Changes',
      cancel: 'Cancel',
      submit: 'Submit',
      back: 'Back',
      next: 'Next',
      confirm: 'Confirm',
      verified: 'Verified',
      pending: 'Pending',
      sos: 'Emergency SOS',
      skipToContent: 'Skip to main content',
    },
  },
  hi: {
    brand: 'दादी-दादा ड्रॉप',
    tagline: 'दूर पार्क करें। ज़्यादा ख्याल रखें।',
    taglineFull: 'दूर पार्क करें। ज़्यादा ख्याल रखें। हम उन्हें सुरक्षित पहुँचाएंगे।',
    nav: {
      home: 'होम',
      howItWorks: 'कैसे काम करता है',
      about: 'हमारे बारे में',
      support: 'सहायता',
      login: 'लॉग इन',
      register: 'शुरू करें',
      dashboard: 'डैशबोर्ड',
      logout: 'लॉग आउट',
    },
    hero: {
      badge: 'सत्यापित मानवीय सहायता सेवा',
      title: 'वैध पार्किंग से भीड़-भाड़ वाले बाज़ार तक सुरक्षित साथ',
      subtitle:
        'सड़क किनारे असुरक्षित ड्रॉप-ऑफ़ से बचें। स्वीकृत पार्किंग में गाड़ी खड़ी करें — हमारे प्रशिक्षित और सत्यापित कैप्टन आपके अपनों को सुरक्षित दरवाज़े तक पहुँचाएँगे और वापस लाएँगे।',
      ctaBook: 'एस्कॉर्ट बुक करें',
      ctaHow: 'तरीका जानें',
      ctaCaptain: 'कैप्टन बनें',
    },
    disclaimer:
      'यह केवल गैर-चिकित्सीय गतिशीलता सहायता सेवा है। चिकित्सकीय देखभाल के लिए योग्य चिकित्सा सेवा का उपयोग करें।',
    common: {
      loading: 'लोड हो रहा है...',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      submit: 'जमा करें',
      back: 'पीछे',
      next: 'आगे',
      confirm: 'पुष्टि करें',
      verified: 'सत्यापित',
      pending: 'लंबित',
      sos: 'आपातकालीन SOS',
      skipToContent: 'मुख्य सामग्री पर जाएँ',
    },
  },
  mr: {
    brand: 'दादी-दादा ड्रॉप',
    tagline: 'दूर पार्क करा. जास्त काळजी घ्या.',
    taglineFull: 'दूर पार्क करा. जास्त काळजी घ्या. आम्ही त्यांना सुरक्षित पोहोचवू.',
    nav: {
      home: 'मुख्यपृष्ठ',
      howItWorks: 'कसे कार्य करते',
      about: 'आमच्याबद्दल',
      support: 'मदत',
      login: 'लॉग इन',
      register: 'सुरुवात करा',
      dashboard: 'डॅशबोर्ड',
      logout: 'बाहेर पडा',
    },
    hero: {
      badge: 'सत्यापित मानवी सहाय्य सेवा',
      title: 'कायदेशीर पार्किंगपासून गर्दीच्या ठिकाणापर्यंत सुरक्षित सोबत',
      subtitle:
        'रस्त्यावर धोकादायक थांबे नकोत. मंजूर पार्किंगमध्ये वाहन पार्क करा — आमचे प्रशिक्षित आणि सत्यापित कॅप्टन आपल्या प्रियजनांना सुरक्षितपणे ने-आण करतील.',
      ctaBook: 'एस्कॉर्ट बुक करा',
      ctaHow: 'कार्यपद्धती पहा',
      ctaCaptain: 'कॅप्टन बना',
    },
    disclaimer:
      'ही केवळ वैद्यकीय नसलेली प्रवास व चालण्याच्या सहाय्याची सेवा आहे. वैद्यकीय उपचारांसाठी योग्य वैद्यकीय सेवेशी संपर्क साधा.',
    common: {
      loading: 'लोड होत आहे...',
      save: 'जतन करा',
      cancel: 'रद्द करा',
      submit: 'सबमिट करा',
      back: 'मागे',
      next: 'पुढे',
      confirm: 'खात्री करा',
      verified: 'सत्यापित',
      pending: 'प्रलंबित',
      sos: 'आपत्कालीन SOS',
      skipToContent: 'मुख्य मजकुरावर जा',
    },
  },
};

export function getTranslation(lang, path, fallback = '') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const parts = path.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) {
      cur = cur[p];
    } else {
      return fallback || path;
    }
  }
  return cur;
}
