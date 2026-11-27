import type { RiskLevel } from "./engine";

export type Language = "en" | "hi" | "mr" | "kn" | "ta";

export interface ReferralInstructions {
  instruction: string;
  spoken: string;
  timeline: string;
}

export const REFERRAL_INSTRUCTIONS: Record<RiskLevel, Record<Language, ReferralInstructions>> = {
  Normal: {
    en: {
      instruction: "Continue routine antenatal care. Schedule next visit in 4 weeks.",
      spoken: "Readings are normal. Please continue taking iron tablets and attend next check-up.",
      timeline: "Next visit: 4 weeks",
    },
    hi: {
      instruction: "नियमित प्रसव पूर्व देखभाल जारी रखें। अगली विज़िट 4 हफ्ते में।",
      spoken: "रीडिंग सामान्य है। कृपया आयरन की गोलियाँ लेती रहें और अगली जाँच में आएं।",
      timeline: "अगली विज़िट: 4 हफ्ते",
    },
    mr: {
      instruction: "नियमित प्रसूतीपूर्व काळजी सुरू ठेवा. पुढील भेट ४ आठवड्यांनी.",
      spoken: "वाचन सामान्य आहे. कृपया लोह गोळ्या घेत राहा आणि पुढील तपासणीला या.",
      timeline: "पुढील भेट: ४ आठवडे",
    },
    kn: {
      instruction: "ನಿಯಮಿತ ಪ್ರಸವಪೂರ್ವ ಆರೈಕೆ ಮುಂದುವರಿಸಿ. ಮುಂದಿನ ಭೇಟಿ 4 ವಾರಗಳಲ್ಲಿ.",
      spoken: "ರೀಡಿಂಗ್ ಸಾಮಾನ್ಯ. ದಯವಿಟ್ಟು ಕಬ್ಬಿಣದ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಿ ಮತ್ತು ಮುಂದಿನ ತಪಾಸಣೆಗೆ ಬನ್ನಿ.",
      timeline: "ಮುಂದಿನ ಭೇಟಿ: 4 ವಾರ",
    },
    ta: {
      instruction: "வழக்கமான மகப்பேறுக்கு முந்தைய பராமரிப்பை தொடரவும். அடுத்த வருகை 4 வாரங்களில்.",
      spoken: "அளவீடுகள் இயல்பானவை. தயவுசெய்து இரும்பு மாத்திரைகள் எடுத்துக்கொள்ளுங்கள் மற்றும் அடுத்த பரிசோதனைக்கு வாருங்கள்.",
      timeline: "அடுத்த வருகை: 4 வாரங்கள்",
    },
  },
  Refer: {
    en: {
      instruction: "Blood pressure or haemoglobin reading is flagged. Please refer to ANM or PHC within 24 hours.",
      spoken: "Some readings need attention. Please visit the health centre today or tomorrow. I am informing your nurse.",
      timeline: "Refer within: 24 hours",
    },
    hi: {
      instruction: "ब्लड प्रेशर या हीमोग्लोबिन रीडिंग संकेतक है। 24 घंटे में ANM या PHC में रेफर करें।",
      spoken: "कुछ रीडिंग पर ध्यान देना ज़रूरी है। आज या कल स्वास्थ्य केंद्र जाएं। मैं आपकी नर्स को सूचित कर रही हूँ।",
      timeline: "रेफर करें: 24 घंटे में",
    },
    mr: {
      instruction: "रक्तदाब किंवा हिमोग्लोबिन वाचन संकेतक आहे. २४ तासांत ANM किंवा PHC कडे रेफर करा.",
      spoken: "काही वाचनांकडे लक्ष देणे गरजेचे आहे. आज किंवा उद्या आरोग्य केंद्रात जा. मी तुमच्या नर्सला सांगत आहे.",
      timeline: "रेफर करा: २४ तासांत",
    },
    kn: {
      instruction: "ರಕ್ತದೊತ್ತಡ ಅಥವಾ ಹಿಮೋಗ್ಲೋಬಿನ್ ರೀಡಿಂಗ್ ಸಂಕೇತ. 24 ಗಂಟೆಗಳಲ್ಲಿ ANM ಅಥವಾ PHC ಗೆ ರೆಫರ್ ಮಾಡಿ.",
      spoken: "ಕೆಲವು ರೀಡಿಂಗ್‌ಗಳು ಗಮನ ಬೇಡುತ್ತವೆ. ಇಂದು ಅಥವಾ ನಾಳೆ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಹೋಗಿ. ನಾನು ನಿಮ್ಮ ನರ್ಸ್‌ಗೆ ತಿಳಿಸುತ್ತಿದ್ದೇನೆ.",
      timeline: "ರೆಫರ್: 24 ಗಂಟೆ",
    },
    ta: {
      instruction: "இரத்த அழுத்தம் அல்லது ஹீமோகுளோபின் அளவீடு குறிகாட்டி. 24 மணி நேரத்தில் ANM அல்லது PHC-இடம் பரிந்துரைக்கவும்.",
      spoken: "சில அளவீடுகளுக்கு கவனம் தேவை. இன்று அல்லது நாளை சுகாதார மையத்திற்கு செல்லுங்கள். நான் உங்கள் செவிலியரிடம் தெரிவிக்கிறேன்.",
      timeline: "பரிந்துரைக்கவும்: 24 மணி நேரம்",
    },
  },
  Urgent: {
    en: {
      instruction: "Critical readings detected. Refer IMMEDIATELY to PHC or higher facility. Alert ANM now. Do not wait.",
      spoken: "This is urgent. Please go to the hospital RIGHT NOW. I am informing the nurse immediately.",
      timeline: "Refer: IMMEDIATELY",
    },
    hi: {
      instruction: "गंभीर रीडिंग मिली। तुरंत PHC या बड़े अस्पताल जाएं। अभी ANM को बताएं। देर न करें।",
      spoken: "यह बहुत ज़रूरी है। अभी अस्पताल जाएं। मैं नर्स को तुरंत सूचित कर रही हूँ।",
      timeline: "तुरंत रेफर करें",
    },
    mr: {
      instruction: "गंभीर वाचन आढळले. ताबडतोब PHC किंवा मोठ्या रुग्णालयात जा. ANM ला आत्ताच सांगा. उशीर करू नका.",
      spoken: "हे अत्यंत महत्त्वाचे आहे. आत्ताच रुग्णालयात जा. मी नर्सला लगेच सांगत आहे.",
      timeline: "ताबडतोब रेफर करा",
    },
    kn: {
      instruction: "ಗಂಭೀರ ರೀಡಿಂಗ್ ಪತ್ತೆ. ತಕ್ಷಣ PHC ಅಥವಾ ದೊಡ್ಡ ಆಸ್ಪತ್ರೆಗೆ ಹೋಗಿ. ANM ಗೆ ಈಗಲೇ ತಿಳಿಸಿ. ತಡ ಮಾಡಬೇಡಿ.",
      spoken: "ಇದು ಅತ್ಯಂತ ತುರ್ತು. ಈಗಲೇ ಆಸ್ಪತ್ರೆಗೆ ಹೋಗಿ. ನಾನು ನರ್ಸ್‌ಗೆ ತಕ್ಷಣ ತಿಳಿಸುತ್ತಿದ್ದೇನೆ.",
      timeline: "ತಕ್ಷಣ ರೆಫರ್ ಮಾಡಿ",
    },
    ta: {
      instruction: "தீவிர அளவீடுகள் கண்டறியப்பட்டன. உடனடியாக PHC அல்லது பெரிய மருத்துவமனைக்கு செல்லுங்கள். இப்போதே ANM-ஐ தெரியப்படுத்துங்கள். தாமதிக்கவேண்டாம்.",
      spoken: "இது மிகவும் அவசரம். இப்போதே மருத்துவமனைக்கு செல்லுங்கள். நான் செவிலியரிடம் உடனடியாக தெரிவிக்கிறேன்.",
      timeline: "உடனடியாக பரிந்துரைக்கவும்",
    },
  },
};
