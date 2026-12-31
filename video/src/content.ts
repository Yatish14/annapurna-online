// Everything the promo says, in one place. The wording follows the website's own landing page
// (components/LandingMarkup.tsx), so the video and the page never disagree.

export const PHONE = "99498 10683";
export const EMAIL = "mclaponline@gmail.com";
export const SITE = "annapurna-online.vercel.app";
export const SHOP = "Annapurna Graphics & Internet";
export const ADDRESS = "1st floor, Annapurna Lodge";

// The New Year greeting that opens the promo. After the season, set show to false and render again
// (npm run render): the promo then starts with the shop's name, as before.
export const NEW_YEAR = { show: true, year: "2027" };

export const TE = {
  newYear: "నూతన సంవత్సర శుభాకాంక్షలు",
  name: "అన్నపూర్ణ ఆన్‌లైన్ సర్వీసెస్",
  tagline: "మీ అవసరాలన్నింటికీ ఒకే చోట…",
  services: "ఆధార్, పాన్, సర్టిఫికెట్లు, బిల్లు చెల్లింపులు — అన్నీ ఒకే చోట.",
  cash: "నగదు ఉపసంహరణ",
  travel: "అన్నపూర్ణ టూర్స్ & ట్రావెల్స్",
  why: "వేగవంతమైన సేవలు… మీ సౌలభ్యం కోసం…",
  website: "మా వెబ్‌సైట్‌లో అన్నీ ఒకే చోట",
  contact: "మమ్మల్ని సంప్రదించండి",
};

// icon: a name from icons.ts (the website's icon set)
export const SERVICES: { icon: string; label: string }[] = [
  { icon: "bank", label: "Bank & Online Services" },
  { icon: "print", label: "Xerox & Printing" },
  { icon: "aadhaar", label: "Aadhaar Services" },
  { icon: "vote", label: "Voter ID" },
  { icon: "pan", label: "PAN Card" },
  { icon: "cert", label: "Birth & Death Certificates" },
  { icon: "file", label: "Income & Caste Certificates" },
  { icon: "zap", label: "Electricity Bills" },
  { icon: "mobile", label: "Mobile Recharge" },
  { icon: "passport", label: "Passport" },
  { icon: "licence", label: "Driving Licence" },
  { icon: "shield", label: "Insurance" },
  { icon: "finger", label: "AEPS Banking" },
  { icon: "stamp", label: "e-Stamp" },
  { icon: "card", label: "Credit Card Bills" },
];

export const CASH = [
  {
    icon: "handcoins",
    tag: "No card needed",
    title: "Aadhaar Cash Withdrawal",
    text: "Withdraw from your bank account with just your Aadhaar and fingerprint.",
  },
  {
    icon: "card",
    tag: "Instant cash",
    title: "Credit Card Cash Withdrawal",
    text: "Need cash urgently? Withdraw against your credit card at our counter.",
  },
];

// The four ways to travel, each with its own drawing (vehicles.tsx), then the rest as small labels
export const TRAVEL: { drawing: "plane" | "train" | "bus" | "car"; label: string; text: string }[] = [
  { drawing: "plane", label: "Flight Tickets", text: "Domestic flights" },
  { drawing: "train", label: "Train Tickets", text: "Reserved train bookings" },
  { drawing: "bus", label: "Bus Tickets", text: "Buses across routes" },
  { drawing: "car", label: "Car & Travel Booking", text: "Cars for trips and tours" },
];

export const TRAVEL_MORE: { icon: string; label: string }[] = [
  { icon: "busfront", label: "APSRTC Buses" },
  { icon: "tag", label: "FASTag" },
  { icon: "shieldcar", label: "Vehicle Insurance" },
];

export const WHY = [
  { icon: "layers", title: "One-stop counter", text: "Documents, payments, banking and travel at one desk." },
  { icon: "clock", title: "Fast turnaround", text: "Most payments and bookings are done while you wait." },
  { icon: "shield", title: "Safe & secure", text: "Your documents and details are handled with care." },
  { icon: "heart", title: "Friendly guidance", text: "Every step explained in Telugu or English." },
];

export const WEBSITE = [
  { icon: "layers", text: "See every service we offer" },
  { icon: "phone", text: "Call or WhatsApp us in one tap" },
  { icon: "print", text: "Send documents to print from your phone" },
];
