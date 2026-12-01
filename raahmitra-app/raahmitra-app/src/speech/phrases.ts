import type { Lang, Verbosity } from '../state/settings';

// NOTE: Kannada, Hindi and Marathi lines should be reviewed by a native speaker before user trials.
export type Phrases = {
  stop: string;
  obstacle: (m: string) => string;
  drop: string;
  clear: string;
  connected: (b: number) => string;
  linked: string;
  disconnected: string;
  battery: (b: number) => string;
  lowBattery: string;
  fall: (s: number) => string;
  sosIn: (s: number) => string;
  sosSent: string;
  sosCancel: string;
  noContacts: string;
  listening: string;
  thinking: string;
  noAI: string;
  aiError: string;
  offline: string;
  modes: Record<Verbosity, string>;
  camOff: string;
  repeatNone: string;
  metres: (cm: number) => string;
};

const fmtM = (cm: number) => {
  const m = Math.max(0.5, Math.round(cm / 50) / 2);
  return Number.isInteger(m) ? String(m) : m.toFixed(1);
};

const en: Phrases = {
  stop: 'Stop. Obstacle very close.',
  obstacle: (m) => `Obstacle ahead, ${m} metres.`,
  drop: 'Careful. Step down or drop ahead.',
  clear: 'Path clear.',
  connected: (b) => `Stick connected. Battery ${b} percent.`,
  linked: 'Stick connected.',
  disconnected: 'Stick disconnected. It will keep vibrating on its own.',
  battery: (b) => `Battery ${b} percent.`,
  lowBattery: 'Stick battery is low.',
  fall: (s) => `Fall detected. Sending SOS in ${s} seconds. Press any button to cancel.`,
  sosIn: (s) => `Sending SOS in ${s} seconds. Press any button to cancel.`,
  sosSent: 'SOS message ready. Contacting your emergency contacts.',
  sosCancel: 'SOS cancelled.',
  noContacts: 'No emergency contacts saved. Add them in settings.',
  listening: 'Listening.',
  thinking: 'One moment.',
  noAI: 'AI is not set up. Add the key in settings.',
  aiError: 'Sorry, I could not get an answer.',
  offline: 'No internet. Stick warnings still work.',
  modes: { quiet: 'Quiet mode. Only danger warnings.', guide: 'Guide mode.', narrate: 'Narrate mode. I will describe the surroundings.' },
  camOff: 'Camera is off.',
  repeatNone: 'Nothing to repeat.',
  metres: fmtM,
};

const hi: Phrases = {
  stop: 'रुकिए। बाधा बहुत पास है।',
  obstacle: (m) => `आगे बाधा है, ${m} मीटर।`,
  drop: 'सावधान। आगे सीढ़ी या गड्ढा है।',
  clear: 'रास्ता साफ़ है।',
  connected: (b) => `छड़ी जुड़ गई। बैटरी ${b} प्रतिशत।`,
  linked: 'छड़ी जुड़ गई।',
  disconnected: 'छड़ी का कनेक्शन टूट गया। छड़ी खुद कंपन करती रहेगी।',
  battery: (b) => `बैटरी ${b} प्रतिशत।`,
  lowBattery: 'छड़ी की बैटरी कम है।',
  fall: (s) => `गिरने का पता चला। ${s} सेकंड में SOS भेजा जाएगा। रद्द करने के लिए कोई भी बटन दबाएँ।`,
  sosIn: (s) => `${s} सेकंड में SOS भेजा जाएगा। रद्द करने के लिए कोई भी बटन दबाएँ।`,
  sosSent: 'SOS संदेश तैयार है। आपके आपातकालीन संपर्कों को बताया जा रहा है।',
  sosCancel: 'SOS रद्द किया गया।',
  noContacts: 'कोई आपातकालीन संपर्क नहीं है। सेटिंग्स में जोड़ें।',
  listening: 'सुन रहा हूँ।',
  thinking: 'एक पल।',
  noAI: 'AI सेट नहीं है। सेटिंग्स में key जोड़ें।',
  aiError: 'माफ़ कीजिए, जवाब नहीं मिल सका।',
  offline: 'इंटरनेट नहीं है। छड़ी की चेतावनियाँ काम करती रहेंगी।',
  modes: { quiet: 'शांत मोड। केवल खतरे की चेतावनी।', guide: 'गाइड मोड।', narrate: 'वर्णन मोड। मैं आसपास का वर्णन करूँगा।' },
  camOff: 'कैमरा बंद है।',
  repeatNone: 'दोहराने के लिए कुछ नहीं है।',
  metres: fmtM,
};

const mr: Phrases = {
  stop: 'थांबा. अडथळा खूप जवळ आहे.',
  obstacle: (m) => `पुढे अडथळा आहे, ${m} मीटर.`,
  drop: 'सावध. पुढे पायरी किंवा खड्डा आहे.',
  clear: 'रस्ता मोकळा आहे.',
  connected: (b) => `काठी जोडली गेली. बॅटरी ${b} टक्के.`,
  linked: 'काठी जोडली गेली.',
  disconnected: 'काठीचे कनेक्शन तुटले. काठी स्वतः कंपन करत राहील.',
  battery: (b) => `बॅटरी ${b} टक्के.`,
  lowBattery: 'काठीची बॅटरी कमी आहे.',
  fall: (s) => `पडल्याचे आढळले. ${s} सेकंदात SOS पाठवले जाईल. रद्द करण्यासाठी कोणतेही बटण दाबा.`,
  sosIn: (s) => `${s} सेकंदात SOS पाठवले जाईल. रद्द करण्यासाठी कोणतेही बटण दाबा.`,
  sosSent: 'SOS संदेश तयार आहे. तुमच्या आपत्कालीन संपर्कांना कळवले जात आहे.',
  sosCancel: 'SOS रद्द केले.',
  noContacts: 'आपत्कालीन संपर्क नाहीत. सेटिंग्जमध्ये जोडा.',
  listening: 'ऐकत आहे.',
  thinking: 'एक क्षण.',
  noAI: 'AI सेट केलेले नाही. सेटिंग्जमध्ये key जोडा.',
  aiError: 'माफ करा, उत्तर मिळाले नाही.',
  offline: 'इंटरनेट नाही. काठीच्या सूचना चालू राहतील.',
  modes: { quiet: 'शांत मोड. फक्त धोक्याच्या सूचना.', guide: 'मार्गदर्शक मोड.', narrate: 'वर्णन मोड. मी आजूबाजूचे वर्णन करेन.' },
  camOff: 'कॅमेरा बंद आहे.',
  repeatNone: 'पुन्हा सांगण्यासारखे काही नाही.',
  metres: fmtM,
};

const kn: Phrases = {
  stop: 'ನಿಲ್ಲಿ. ಅಡಚಣೆ ತುಂಬಾ ಹತ್ತಿರದಲ್ಲಿದೆ.',
  obstacle: (m) => `ಮುಂದೆ ಅಡಚಣೆ ಇದೆ, ${m} ಮೀಟರ್.`,
  drop: 'ಎಚ್ಚರಿಕೆ. ಮುಂದೆ ಮೆಟ್ಟಿಲು ಅಥವಾ ಹಳ್ಳ ಇದೆ.',
  clear: 'ದಾರಿ ಸ್ಪಷ್ಟವಾಗಿದೆ.',
  connected: (b) => `ಕೋಲು ಸಂಪರ್ಕಗೊಂಡಿದೆ. ಬ್ಯಾಟರಿ ${b} ಶೇಕಡಾ.`,
  linked: 'ಕೋಲು ಸಂಪರ್ಕಗೊಂಡಿದೆ.',
  disconnected: 'ಕೋಲಿನ ಸಂಪರ್ಕ ಕಡಿದುಹೋಯಿತು. ಕೋಲು ತಾನೇ ಕಂಪಿಸುತ್ತಲೇ ಇರುತ್ತದೆ.',
  battery: (b) => `ಬ್ಯಾಟರಿ ${b} ಶೇಕಡಾ.`,
  lowBattery: 'ಕೋಲಿನ ಬ್ಯಾಟರಿ ಕಡಿಮೆ ಇದೆ.',
  fall: (s) => `ಬಿದ್ದಿರುವುದು ಪತ್ತೆಯಾಗಿದೆ. ${s} ಸೆಕೆಂಡುಗಳಲ್ಲಿ SOS ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ರದ್ದುಮಾಡಲು ಯಾವುದೇ ಬಟನ್ ಒತ್ತಿ.`,
  sosIn: (s) => `${s} ಸೆಕೆಂಡುಗಳಲ್ಲಿ SOS ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ರದ್ದುಮಾಡಲು ಯಾವುದೇ ಬಟನ್ ಒತ್ತಿ.`,
  sosSent: 'SOS ಸಂದೇಶ ಸಿದ್ಧವಾಗಿದೆ. ನಿಮ್ಮ ತುರ್ತು ಸಂಪರ್ಕಗಳಿಗೆ ತಿಳಿಸಲಾಗುತ್ತಿದೆ.',
  sosCancel: 'SOS ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
  noContacts: 'ತುರ್ತು ಸಂಪರ್ಕಗಳಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಸೇರಿಸಿ.',
  listening: 'ಕೇಳುತ್ತಿದ್ದೇನೆ.',
  thinking: 'ಒಂದು ಕ್ಷಣ.',
  noAI: 'AI ಹೊಂದಿಸಲಾಗಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ key ಸೇರಿಸಿ.',
  aiError: 'ಕ್ಷಮಿಸಿ, ಉತ್ತರ ಸಿಗಲಿಲ್ಲ.',
  offline: 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ಕೋಲಿನ ಎಚ್ಚರಿಕೆಗಳು ಕೆಲಸ ಮಾಡುತ್ತವೆ.',
  modes: { quiet: 'ಶಾಂತ ಮೋಡ್. ಅಪಾಯದ ಎಚ್ಚರಿಕೆಗಳು ಮಾತ್ರ.', guide: 'ಮಾರ್ಗದರ್ಶಿ ಮೋಡ್.', narrate: 'ವಿವರಣೆ ಮೋಡ್. ನಾನು ಸುತ್ತಮುತ್ತಲನ್ನು ವಿವರಿಸುತ್ತೇನೆ.' },
  camOff: 'ಕ್ಯಾಮೆರಾ ಆಫ್ ಆಗಿದೆ.',
  repeatNone: 'ಪುನರಾವರ್ತಿಸಲು ಏನೂ ಇಲ್ಲ.',
  metres: fmtM,
};

const TABLE: Record<Lang, Phrases> = { 'en-IN': en, 'hi-IN': hi, 'mr-IN': mr, 'kn-IN': kn };
export const phrasesFor = (l: Lang): Phrases => TABLE[l] ?? en;

export const LANG_NAME: Record<Lang, string> = { 'en-IN': 'English', 'hi-IN': 'Hindi', 'kn-IN': 'Kannada', 'mr-IN': 'Marathi' };
