export interface LabTestCase {
  id: string;
  language: "hi" | "mr" | "kn" | "ta";
  category: "standard" | "correction" | "missing_field" | "number_words" | "mixed_script" | "noisy_symptoms";
  phrase: string;
  expected: {
    name?: string | null;
    village?: string | null;
    gestation_months?: number | null;
    bp_systolic?: number | null;
    bp_diastolic?: number | null;
    hemoglobin?: number | null;
    symptoms?: string[];
  };
  notes: string;
}

export const LAB_TEST_CASES: LabTestCase[] = [
  // ==========================================
  // MARATHI (10 cases)
  // ==========================================
  {
    id: "mr-01",
    language: "mr",
    category: "standard",
    phrase: "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135 बाय 88, हिमोग्लोबिन 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2, symptoms: [] },
    notes: "Core Refer patient Sunita in Marathi",
  },
  {
    id: "mr-02",
    language: "mr",
    category: "noisy_symptoms",
    phrase: "अनिता पवार, रामपूर, आठवा महिना, बीपी 152 बाय 104, तीव्र डोकेदुखी आहे",
    expected: { name: "Anita Pawar", village: "Rampur", gestation_months: 8, bp_systolic: 152, bp_diastolic: 104, symptoms: ["severe_headache"] },
    notes: "Core Urgent patient Anita with danger symptom headache",
  },
  {
    id: "mr-03",
    language: "mr",
    category: "correction",
    phrase: "सुनिता, रामपूर, बीपी 120 नाही 135 बाय 88, हिमोग्लोबिन 8.2",
    expected: { village: "Rampur", bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Mid-sentence correction of BP",
  },
  {
    id: "mr-04",
    language: "mr",
    category: "number_words",
    phrase: "सुनिता शिंदे, सातवा महिना, एकशे पस्तीस अठ्ठ्याऐंशी, आठ दशांश दोन",
    expected: { gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Spoken Marathi number words (एकशे पस्तीस = 135)",
  },
  {
    id: "mr-05",
    language: "mr",
    category: "missing_field",
    phrase: "कविता कांबळे, पाचवा महिना, बीपी 118 बाय 76",
    expected: { name: "Kavita Kamble", gestation_months: 5, bp_systolic: 118, bp_diastolic: 76, hemoglobin: null },
    notes: "Missing hemoglobin field",
  },
  {
    id: "mr-06",
    language: "mr",
    category: "noisy_symptoms",
    phrase: "पूजा जाधव, सहावा महिना, बीपी 120 बाय 78, हिमोग्लोबिन 6.4, खूप थकवा आणि चक्कर",
    expected: { name: "Pooja Jadhav", gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4, symptoms: ["fatigue"] },
    notes: "Critical Hb 6.4 with fatigue symptom",
  },
  {
    id: "mr-07",
    language: "mr",
    category: "correction",
    phrase: "रुग्ण आठवा महिना नाही सातवा महिना, बीपी 140 बाय 90",
    expected: { gestation_months: 7, bp_systolic: 140, bp_diastolic: 90 },
    notes: "Gestation correction: 8 nahi 7",
  },
  {
    id: "mr-08",
    language: "mr",
    category: "mixed_script",
    phrase: "Sunita Shinde, Rampur, 7 months pregnant, BP 135/88, Hb 8.2 g/dL",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Latin script with standard units",
  },
  {
    id: "mr-09",
    language: "mr",
    category: "noisy_symptoms",
    phrase: "सुनिता, रामपूर, बीपी 160 बाय 110, रक्तस्राव सुरू झाला आहे",
    expected: { village: "Rampur", bp_systolic: 160, bp_diastolic: 110, symptoms: ["bleeding"] },
    notes: "Urgent danger symptom bleeding",
  },
  {
    id: "mr-10",
    language: "mr",
    category: "number_words",
    phrase: "पूजा, सहा महिने, बीपी एकशे वीस बाय अठ्ठ्याहत्तर, सहा दशांश चार",
    expected: { gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4 },
    notes: "All Marathi number words",
  },

  // ==========================================
  // HINDI (10 cases)
  // ==========================================
  {
    id: "hi-01",
    language: "hi",
    category: "standard",
    phrase: "सुनीता शिंदे, रामपुर, सात महीने गर्भवती, ब्लड प्रेशर 135 बटा 88, हीमोग्लोबिन 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Standard Hindi maternal checkup dictation",
  },
  {
    id: "hi-02",
    language: "hi",
    category: "noisy_symptoms",
    phrase: "अनीता पवार, रामपुर, आठवां महीना, बीपी 152/104, बहुत तेज सिरदर्द और धुंधला दिख रहा है",
    expected: { name: "Anita Pawar", village: "Rampur", gestation_months: 8, bp_systolic: 152, bp_diastolic: 104, symptoms: ["severe_headache", "blurred_vision"] },
    notes: "Severe headache + blurred vision in Hindi",
  },
  {
    id: "hi-03",
    language: "hi",
    category: "correction",
    phrase: "सुनीता, रामपुर, बीपी 120 नहीं 135 by 88, हीमोग्लोबिन 8.2",
    expected: { village: "Rampur", bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Hindi mid-sentence correction 'nahi 135'",
  },
  {
    id: "hi-04",
    language: "hi",
    category: "number_words",
    phrase: "सुनीता, सातवां महीना, एक सौ पैंतीस अठासी, आठ दशमलव दो",
    expected: { gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Hindi number words (एक सौ पैंतीस = 135)",
  },
  {
    id: "hi-05",
    language: "hi",
    category: "missing_field",
    phrase: "कविता कांबले, पांचवां महीना, बीपी 118 बटा 76",
    expected: { name: "Kavita Kamble", gestation_months: 5, bp_systolic: 118, bp_diastolic: 76, hemoglobin: null },
    notes: "Missing hemoglobin in Hindi",
  },
  {
    id: "hi-06",
    language: "hi",
    category: "noisy_symptoms",
    phrase: "पूजा जाधव, छठा महीना, बीपी 120/78, हीमोग्लोबिन 6.4, बहुत कमजोरी है",
    expected: { name: "Pooja Jadhav", gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4, symptoms: ["fatigue"] },
    notes: "Critical Hb with weakness/fatigue",
  },
  {
    id: "hi-07",
    language: "hi",
    category: "correction",
    phrase: "आठ महीने नहीं सात महीने, बीपी 140 बटा 90",
    expected: { gestation_months: 7, bp_systolic: 140, bp_diastolic: 90 },
    notes: "Gestation correction: 8 nahi 7 in Hindi",
  },
  {
    id: "hi-08",
    language: "hi",
    category: "mixed_script",
    phrase: "Sunita, Rampur village, 7th month, BP 135 by 88, Hb 8.2",
    expected: { village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "English-Hindi code-mixed phrasing",
  },
  {
    id: "hi-09",
    language: "hi",
    category: "noisy_symptoms",
    phrase: "सुनीता, बीपी 150/100, बच्चे की हलचल कम महसूस हो रही है",
    expected: { bp_systolic: 150, bp_diastolic: 100, symptoms: ["reduced_fetal_movement"] },
    notes: "Reduced fetal movement symptom in Hindi",
  },
  {
    id: "hi-10",
    language: "hi",
    category: "number_words",
    phrase: "पूजा, छह महीने, बीपी एक सौ बीस अठहत्तर, छह दशमलव चार",
    expected: { gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4 },
    notes: "Full Hindi cardinal numbers",
  },

  // ==========================================
  // KANNADA (10 cases)
  // ==========================================
  {
    id: "kn-01",
    language: "kn",
    category: "standard",
    phrase: "ಸುನಿತಾ ಶಿಂಡೆ, ರಾಂಪುರ, ಏಳು ತಿಂಗಳು ಗರ್ಭಿಣಿ, ರಕ್ತದೊತ್ತಡ 135/88, ಹಿಮೋಗ್ಲೋಬಿನ್ 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Standard Kannada checkup transcription",
  },
  {
    id: "kn-02",
    language: "kn",
    category: "noisy_symptoms",
    phrase: "ಅನಿತಾ ಪವಾರ್, ರಾಂಪುರ, ಎಂಟನೇ ತಿಂಗಳು, ಬಿಪಿ 152/104, ತೀವ್ರ ತಲೆನೋವು ಇದೆ",
    expected: { name: "Anita Pawar", village: "Rampur", gestation_months: 8, bp_systolic: 152, bp_diastolic: 104, symptoms: ["severe_headache"] },
    notes: "Anita Urgent in Kannada with headache",
  },
  {
    id: "kn-03",
    language: "kn",
    category: "correction",
    phrase: "ಸುನಿತಾ, ರಾಂಪುರ, ಬಿಪಿ 120 ಇಲ್ಲ 135/88, ಹಿಮೋಗ್ಲೋಬಿನ್ 8.2",
    expected: { village: "Rampur", bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Mid-correction 'illa 135/88' in Kannada",
  },
  {
    id: "kn-04",
    language: "kn",
    category: "number_words",
    phrase: "ಸುನಿತಾ, ಏಳನೇ ತಿಂಗಳು, ನೂರ ಮೂವತ್ತೈದು ಎಂಬತ್ತೆಂಟು, ಎಂಟು ದಶಮಾಂಶ ಎರಡು",
    expected: { gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Kannada number words (ನೂರ ಮೂವತ್ತೈದು = 135)",
  },
  {
    id: "kn-05",
    language: "kn",
    category: "missing_field",
    phrase: "ಕವಿತಾ ಕಾಂಬ್ಳೆ, ಐದನೇ ತಿಂಗಳು, ಬಿಪಿ 118/76",
    expected: { name: "Kavita Kamble", gestation_months: 5, bp_systolic: 118, bp_diastolic: 76, hemoglobin: null },
    notes: "Missing hemoglobin in Kannada",
  },
  {
    id: "kn-06",
    language: "kn",
    category: "noisy_symptoms",
    phrase: "ಪೂಜಾ ಜಾಧವ್, ಆರನೇ ತಿಂಗಳು, ಬಿಪಿ 120/78, ಹಿಮೋಗ್ಲೋಬಿನ್ 6.4, ತೀವ್ರ ಆಯಾಸ",
    expected: { name: "Pooja Jadhav", gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4, symptoms: ["fatigue"] },
    notes: "Critical Hb with fatigue in Kannada",
  },
  {
    id: "kn-07",
    language: "kn",
    category: "correction",
    phrase: "ಎಂಟು ತಿಂಗಳು ಅಲ್ಲ ಏಳು ತಿಂಗಳು, ಬಿಪಿ 140/90",
    expected: { gestation_months: 7, bp_systolic: 140, bp_diastolic: 90 },
    notes: "Gestation correction in Kannada",
  },
  {
    id: "kn-08",
    language: "kn",
    category: "mixed_script",
    phrase: "Sunita Shinde, Rampur, 7 tingalu, BP 135/88, Hb 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Code-mixed Kannada-English",
  },
  {
    id: "kn-09",
    language: "kn",
    category: "noisy_symptoms",
    phrase: "ಸುನಿತಾ, ಬಿಪಿ 160/110, ರಕ್ತಸ್ರಾವ ಆಗುತ್ತಿದೆ",
    expected: { bp_systolic: 160, bp_diastolic: 110, symptoms: ["bleeding"] },
    notes: "Urgent symptom bleeding in Kannada",
  },
  {
    id: "kn-10",
    language: "kn",
    category: "number_words",
    phrase: "ಪೂಜಾ, ಆರು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಇಪ್ಪತ್ತು ಎಪ್ಪತ್ತೆಂಟು, ಆರು ದಶಮಾಂಶ ನಾಲ್ಕು",
    expected: { gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4 },
    notes: "Kannada spoken digits",
  },

  // ==========================================
  // TAMIL (10 cases)
  // ==========================================
  {
    id: "ta-01",
    language: "ta",
    category: "standard",
    phrase: "சுனிதா ஷிண்டே, ராம்பூர், ஏழு மாதம் கர்ப்பிணி, இரத்த அழுத்தம் 135/88, ஹீமோகுளோபின் 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Standard Tamil maternal dictation",
  },
  {
    id: "ta-02",
    language: "ta",
    category: "noisy_symptoms",
    phrase: "அனிதா பவார், ராம்பூர், எட்டாவது மாதம், பிபி 152/104, கடுமையான தலைவலி",
    expected: { name: "Anita Pawar", village: "Rampur", gestation_months: 8, bp_systolic: 152, bp_diastolic: 104, symptoms: ["severe_headache"] },
    notes: "Anita Urgent in Tamil with headache",
  },
  {
    id: "ta-03",
    language: "ta",
    category: "correction",
    phrase: "சுனிதா, ராம்பூர், பிபி 120 இல்லை 135/88, ஹீமோகுளோபின் 8.2",
    expected: { village: "Rampur", bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Tamil mid-correction 'illai 135/88'",
  },
  {
    id: "ta-04",
    language: "ta",
    category: "number_words",
    phrase: "சுனிதா, ஏழாவது மாதம், நூற்று முப்பத்தைந்து எண்பத்தெட்டு, எட்டு பாயிண்ட் இரண்டு",
    expected: { gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Tamil number words (நூற்று முப்பத்தைந்து = 135)",
  },
  {
    id: "ta-05",
    language: "ta",
    category: "missing_field",
    phrase: "கவிதா காம்பிளே, ஐந்தாவது மாதம், பிபி 118/76",
    expected: { name: "Kavita Kamble", gestation_months: 5, bp_systolic: 118, bp_diastolic: 76, hemoglobin: null },
    notes: "Missing hemoglobin in Tamil",
  },
  {
    id: "ta-06",
    language: "ta",
    category: "noisy_symptoms",
    phrase: "பூஜா ஜாதவ், ஆறாவது மாதம், பிபி 120/78, ஹீமோகுளோபின் 6.4, அதிக சோர்வு",
    expected: { name: "Pooja Jadhav", gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4, symptoms: ["fatigue"] },
    notes: "Critical Hb with fatigue in Tamil",
  },
  {
    id: "ta-07",
    language: "ta",
    category: "correction",
    phrase: "எட்டு மாதம் இல்லை ஏழு மாதம், பிபி 140/90",
    expected: { gestation_months: 7, bp_systolic: 140, bp_diastolic: 90 },
    notes: "Gestation correction in Tamil",
  },
  {
    id: "ta-08",
    language: "ta",
    category: "mixed_script",
    phrase: "Sunita Shinde, Rampur, 7 maatham, BP 135/88, Hb 8.2",
    expected: { name: "Sunita Shinde", village: "Rampur", gestation_months: 7, bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2 },
    notes: "Tamil-English code-mixed phrase",
  },
  {
    id: "ta-09",
    language: "ta",
    category: "noisy_symptoms",
    phrase: "சுனிதா, பிபி 160/110, இரத்தப்போக்கு உள்ளது",
    expected: { bp_systolic: 160, bp_diastolic: 110, symptoms: ["bleeding"] },
    notes: "Urgent symptom bleeding in Tamil",
  },
  {
    id: "ta-10",
    language: "ta",
    category: "number_words",
    phrase: "பூஜா, ஆறு மாதம், பிபி நூற்று இருபது எழுபத்தெட்டு, ஆறு பாயிண்ட் நான்கு",
    expected: { gestation_months: 6, bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4 },
    notes: "Full Tamil spoken numbers",
  },
];
