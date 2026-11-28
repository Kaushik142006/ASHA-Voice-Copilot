import {
  emptyInput,
  type Locale,
  type Patient,
  type VisitInput,
} from "./types";
export const patients: Patient[] = [
  {
    id: "e0000000-0000-0000-0000-000000000001",
    name: "Sunita Shinde",
    native: { mr: "सुनीता शिंदे", hi: "सुनीता शिंदे" },
    village: "Rampur",
    household: "Ramesh Shinde",
    age: 24,
    gestation: 7,
    consent: true,
  },
  {
    id: "e0000000-0000-0000-0000-000000000004",
    name: "Pooja Jadhav",
    native: { hi: "पूजा जाधव" },
    village: "Wadgaon",
    household: "Amit Jadhav",
    age: 26,
    gestation: 6,
    consent: true,
  },
  {
    id: "e0000000-0000-0000-0000-000000000009",
    name: "Geetha Rao",
    native: { kn: "ಗೀತಾ ರಾವ್" },
    village: "Shirur",
    household: "Suresh Rao",
    age: 29,
    gestation: 8,
    consent: true,
  },
  {
    id: "e0000000-0000-0000-0000-000000000010",
    name: "Kavitha Kumar",
    native: { ta: "கவிதா குமார்" },
    village: "Nimgaon",
    household: "Ravi Kumar",
    age: 23,
    gestation: 5,
    consent: true,
  },
  {
    id: "e0000000-0000-0000-0000-000000000002",
    name: "Anita Pawar",
    native: { mr: "अनिता पवार", hi: "अनिता पवार" },
    village: "Rampur",
    household: "Ganesh Pawar",
    age: 28,
    gestation: 4,
    consent: true,
  },
];
export const scenarios: {
  id: string;
  patient: string;
  locale: Locale;
  text: string;
  input: VisitInput;
  worker: string;
}[] = [
  {
    id: "marathi",
    patient: "e0000000-0000-0000-0000-000000000001",
    locale: "mr",
    text: "सातवा महिना, BP 135 बाय 88, हिमोग्लोबिन 8.2, पाय सुजले आहेत.",
    input: {
      ...emptyInput("e0000000-0000-0000-0000-000000000001"),
      gestation: 7,
      systolic: 135,
      diastolic: 88,
      hb: 8.2,
      symptoms: { feet_swelling: "present" },
    },
    worker: "Rupali Patil",
  },
  {
    id: "hindi",
    patient: "e0000000-0000-0000-0000-000000000004",
    locale: "hi",
    text: "छठा महीना, BP 118 बाय 76, हीमोग्लोबिन 11.5.",
    input: {
      ...emptyInput("e0000000-0000-0000-0000-000000000004"),
      gestation: 6,
      systolic: 118,
      diastolic: 76,
      hb: 11.5,
    },
    worker: "Meena Yadav",
  },
  {
    id: "kannada",
    patient: "e0000000-0000-0000-0000-000000000009",
    locale: "kn",
    text: "ಎಂಟನೇ ತಿಂಗಳು, BP 120 ಬೈ 80, ಹಿಮೋಗ್ಲೋಬಿನ್ 6.2.",
    input: {
      ...emptyInput("e0000000-0000-0000-0000-000000000009"),
      gestation: 8,
      systolic: 120,
      diastolic: 80,
      hb: 6.2,
    },
    worker: "Lakshmi Rao",
  },
  {
    id: "tamil",
    patient: "e0000000-0000-0000-0000-000000000010",
    locale: "ta",
    text: "ஐந்தாவது மாதம், BP 150 பை 96, ஹீமோகுளோபின் 11.2, ரத்தப்போக்கு இல்லை.",
    input: {
      ...emptyInput("e0000000-0000-0000-0000-000000000010"),
      gestation: 5,
      systolic: 150,
      diastolic: 96,
      hb: 11.2,
      symptoms: { bleeding: "absent" },
    },
    worker: "Selvi Kumar",
  },
];
