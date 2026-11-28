// The vendor glossary: the shops, food places, fuel stations, bills, gateways and banks people
// pay day to day, by how they show up in a payment text, card statement or receipt email. It
// gives a payment its logo (assets/brands/<slug>.png) and, for places with one obvious use, a
// category. Subscription services live in data/brands.ts, because those also become plans;
// nothing here is ever a plan on its own. Pure; tested in node.

import { BANKS } from './banks.ts';

export type Vendor = {
  /** The artwork in assets/brands. Several vendors can share one (Bolt rides and Bolt Food). */
  slug: string;
  /** How the vendor calls itself. */
  name: string;
  /** The spending category a payment here files under, when it has one obvious use. */
  category?: string;
  /** Matched against the normalised merchant ("KFC ACCRA MALL") or a name ("Melcom Spintex"), upper-cased. */
  match: RegExp;
};

// Order matters: the specific name goes before the general one ("UBER EATS" before "UBER").
export const VENDORS: Vendor[] = [
  // Shops and marketplaces. Online stores sell everything, so they get no category.
  { slug: 'temu', name: 'Temu', match: /\bTEMU\b|\bWHALECO\b/ },
  { slug: 'aliexpress', name: 'AliExpress', match: /\bALI ?EXPRESS\b|\bALIBABA\b/ },
  { slug: 'amazon', name: 'Amazon', match: /\bAMAZON\b|\bAMZN\b/ },
  { slug: 'jumia', name: 'Jumia', category: 'eating-out', match: /\bJUMIA FOOD\b/ },
  { slug: 'jumia', name: 'Jumia', match: /\bJUMIA\b/ },
  { slug: 'jiji', name: 'Jiji', match: /\bJIJI\b/ },
  { slug: 'melcom', name: 'Melcom', category: 'groceries', match: /\bMELCOM\b/ },
  { slug: 'shoprite', name: 'Shoprite', category: 'groceries', match: /\bSHOPRITE\b|\bCHECKERS\b/ },
  { slug: 'golly', name: 'Golly Express', match: /\bGOLLY\b/ },
  { slug: 'apple', name: 'Apple', match: /^APPLE\b/ },
  { slug: 'steam', name: 'Steam', category: 'games', match: /^STEAM( ?POWERED| GAMES)?\b|\bSTEAMPOWERED\b/ },
  { slug: 'airbnb', name: 'Airbnb', match: /\bAIRBNB\b/ },
  { slug: 'booking', name: 'Booking.com', match: /^BOOKING( COM)?\b(?! ?FEE)/ },

  // Food.
  { slug: 'ubereats', name: 'Uber Eats', category: 'eating-out', match: /\bUBER ?EATS\b/ },
  { slug: 'bolt', name: 'Bolt Food', category: 'eating-out', match: /\bBOLT ?FOOD\b/ },
  { slug: 'glovo', name: 'Glovo', category: 'eating-out', match: /\bGLOVO\b/ },
  { slug: 'kfc', name: 'KFC', category: 'eating-out', match: /\bKFC\b|KENTUCKY FRIED/ },
  { slug: 'pizzahut', name: 'Pizza Hut', category: 'eating-out', match: /\bPIZZA ?HUT\b/ },
  { slug: 'dominos', name: "Domino's", category: 'eating-out', match: /\bDOMINO ?S\b/ },
  { slug: 'mcdonalds', name: "McDonald's", category: 'eating-out', match: /\bMC ?DONALD ?S?\b/ },
  { slug: 'burgerking', name: 'Burger King', category: 'eating-out', match: /\bBURGER ?KING\b/ },
  { slug: 'starbucks', name: 'Starbucks', category: 'eating-out', match: /\bSTARBUCKS\b/ },

  // Games: stores, top-up shops and the games people buy diamonds, UC or V-Bucks in. A top-up
  // repeats, but it's spending: the Games category keeps it out of plans.
  { slug: 'topuplive', name: 'TOPUP Live', category: 'games', match: /\bTOP ?UP ?LIVE\b/ },
  { slug: 'carry1st', name: 'Carry1st', category: 'games', match: /\bCARRY ?(1ST|FIRST)\b/ },
  { slug: 'g2a', name: 'G2A', category: 'games', match: /\bG2A\b/ },
  { slug: 'eneba', name: 'Eneba', category: 'games', match: /\bENEBA\b/ },
  { slug: 'epicgames', name: 'Epic Games', category: 'games', match: /\bEPIC ?GAMES\b/ },
  { slug: 'fortnite', name: 'Fortnite', category: 'games', match: /\bFORTNITE\b|\bV ?BUCKS\b/ },
  { slug: 'roblox', name: 'Roblox', category: 'games', match: /\bROBLOX\b|\bROBUX\b/ },
  { slug: 'pubgmobile', name: 'PUBG Mobile', category: 'games', match: /\bPUBG\b/ },
  { slug: 'codm', name: 'Call of Duty', category: 'games', match: /\bCALL OF DUTY\b|\bACTIVISION\b|\bCOD POINTS\b/ },
  { slug: 'eafc', name: 'EA SPORTS FC', category: 'games', match: /\bEA SPORTS\b|\bEA FC\b|\bELECTRONIC ARTS\b|\bFC POINTS\b/ },
  { slug: 'efootball', name: 'eFootball', category: 'games', match: /\bEFOOTBALL\b|\bKONAMI\b/ },
  { slug: 'dls', name: 'Dream League Soccer', category: 'games', match: /\bDREAM LEAGUE\b|\bFIRST TOUCH GAMES\b/ },
  { slug: 'mlbb', name: 'Mobile Legends', category: 'games', match: /\bMOBILE LEGENDS\b|\bMOONTON\b|\bMLBB\b/ },
  { slug: 'nintendo', name: 'Nintendo', category: 'games', match: /\bNINTENDO\b/ },
  { slug: 'clashofclans', name: 'Clash of Clans', category: 'games', match: /\bCLASH OF CLANS\b|\bCLASH ROYALE\b|\bSUPERCELL\b/ },

  // Rides and fuel.
  { slug: 'uber', name: 'Uber', category: 'transport', match: /^UBER\b(?! ONE)/ },
  { slug: 'bolt', name: 'Bolt', category: 'transport', match: /^BOLT\b(?! PLUS)/ },
  { slug: 'yango', name: 'Yango', category: 'transport', match: /\bYANGO\b/ },
  { slug: 'shell', name: 'Shell', category: 'transport', match: /\bSHELL\b/ },
  { slug: 'totalenergies', name: 'TotalEnergies', category: 'transport', match: /\bTOTAL ?ENERGIES\b|^TOTAL\b/ },
  { slug: 'goil', name: 'GOIL', category: 'transport', match: /\bGOIL\b/ },

  // Airtime, data and bills. A wallet's own name ("TELECEL CASH") goes before its network's.
  { slug: 'mtnmomo', name: 'MTN MoMo', match: /^MTN ?(MOMO|MOBILE MONEY)\b/ },
  { slug: 'mtn', name: 'MTN', category: 'data', match: /^MTN\b/ },
  { slug: 'telecelcash', name: 'Telecel Cash', match: /^(TELECEL|VODAFONE) ?CASH\b|^T ?CASH\b/ },
  // Telecel's Fixed Broadband bills as "FBB" ("Payment for GHS299.00 to FBB Installation").
  { slug: 'telecel', name: 'Telecel Broadband', category: 'data', match: /\bFBB\b|\bFIXED BROADBAND\b/ },
  { slug: 'telecel', name: 'Telecel', category: 'data', match: /^(TELECEL|VODAFONE)\b/ },
  { slug: 'atmoney', name: 'AT Money', match: /^(AT|AIRTELTIGO) ?MONEY\b/ },
  { slug: 'at', name: 'AT', category: 'data', match: /^(AT|AIRTELTIGO)$|^AIRTELTIGO\b|^AT (DATA|BUNDLE|AIRTIME|BROADBAND)\b/ },
  { slug: 'ecg', name: 'ECG', category: 'bills', match: /\bECG\b|ELECTRICITY COMPANY/ },
  { slug: 'gwcl', name: 'Ghana Water', category: 'bills', match: /\bGWCL\b|\bGHANA WATER\b|^WATER COMPANY\b/ },
  { slug: 'nhis', name: 'NHIS', category: 'health', match: /\bNHIS\b|NATIONAL HEALTH INSURANCE/ },

  // Gateways and wallets: their name says nothing about what was bought, so no category.
  { slug: 'paystack', name: 'Paystack', match: /\bPAYSTACK\b/ },
  { slug: 'flutterwave', name: 'Flutterwave', match: /\bFLUTTERWAVE\b|^FLW\b/ },
  { slug: 'hubtel', name: 'Hubtel', match: /\bHUBTEL\b/ },
  { slug: 'expresspay', name: 'expressPay', match: /\bEXPRESS ?PAY\b/ },
  { slug: 'ghanapay', name: 'GhanaPay', match: /\bGHANAPAY\b/ },
  { slug: 'gmoney', name: 'G-Money', match: /\bG ?MONEY\b/ },
  { slug: 'paypal', name: 'PayPal', match: /^PAYPAL\b/ },
  { slug: 'chipper', name: 'Chipper Cash', match: /\bCHIPPER\b/ },
  { slug: 'taptapsend', name: 'Taptap Send', match: /\bTAPTAP ?SEND\b/ },

  // Banks, when a payment names one (money sent to an account there, a bank's own charge).
  { slug: 'gcb', name: 'GCB Bank', match: /^GCB\b/ },
  { slug: 'ecobank', name: 'Ecobank', match: /\bECOBANK\b/ },
  { slug: 'stanbic', name: 'Stanbic Bank', match: /\bSTANBIC\b/ },
  { slug: 'absa', name: 'Absa', match: /\bABSA\b/ },
  { slug: 'fidelity', name: 'Fidelity Bank', match: /\bFIDELITY BANK\b/ },
  { slug: 'calbank', name: 'CalBank', match: /\bCAL ?BANK\b/ },
  { slug: 'access', name: 'Access Bank', match: /\bACCESS BANK\b/ },
  { slug: 'zenith', name: 'Zenith Bank', match: /\bZENITH BANK\b/ },
  { slug: 'uba', name: 'UBA', match: /^UBA\b|UNITED BANK FOR AFRICA/ },
  { slug: 'gtbank', name: 'GTBank', match: /\bGT ?BANK\b|GUARANTY TRUST|\bGTCO\b/ },
  { slug: 'socgen', name: 'Societe Generale', match: /\bSOCIETE GENERALE\b|^SG BANK\b/ },
  { slug: 'stanchart', name: 'Standard Chartered', match: /\bSTANDARD CHARTERED\b|^STANCHART\b|^SCB\b/ },
  { slug: 'republic', name: 'Republic Bank', match: /\bREPUBLIC BANK\b/ },
  { slug: 'prudential', name: 'Prudential Bank', match: /\bPRUDENTIAL BANK\b/ },
  { slug: 'omnibsic', name: 'OmniBSIC', match: /\bOMNI ?BSIC\b/ },
  { slug: 'firstatlantic', name: 'First Atlantic Bank', match: /\bFIRST ATLANTIC\b/ },
  { slug: 'firstbank', name: 'First Bank', match: /\bFIRST ?BANK\b|^FBN\b/ },
  { slug: 'cbg', name: 'CBG', match: /^CBG\b|CONSOLIDATED BANK/ },
  { slug: 'umb', name: 'UMB', match: /^UMB\b|UNIVERSAL MERCHANT BANK/ },
  { slug: 'arb', name: 'ARB Apex Bank', match: /\bARB APEX\b/ },
  { slug: 'boa', name: 'Bank of Africa', match: /\bBANK OF AFRICA\b/ },
  { slug: 'fnb', name: 'FNB', match: /^FNB\b|FIRST NATIONAL BANK/ },
  // Standard Bank (South Africa) is the same group and logo as Stanbic.
  { slug: 'stanbic', name: 'Standard Bank', match: /\bSTANDARD BANK\b/ },

  // Banks and wallets the app reads texts from elsewhere (their logos were already here).
  { slug: 'mpesa', name: 'M-PESA', match: /\bM ?PESA\b/ },
  { slug: 'airtelmoney', name: 'Airtel Money', match: /\bAIRTEL ?MONEY\b/ },
  { slug: 'orangemoney', name: 'Orange Money', match: /\bORANGE ?MONEY\b|\bOM PAY\b/ },
  { slug: 'moovmoney', name: 'Moov Money', match: /\bMOOV ?MONEY\b|\bFLOOZ\b/ },
  { slug: 'tigopesa', name: 'Mixx by Yas', match: /\bTIGO ?PESA\b|\bMIXX\b/ },
  { slug: 'unionbank', name: 'Union Bank', match: /\bUNION BANK\b(?! OF INDIA)/ },
  { slug: 'hdfc', name: 'HDFC Bank', match: /\bHDFC\b/ },
  { slug: 'icici', name: 'ICICI Bank', match: /\bICICI\b/ },
  { slug: 'sbi', name: 'SBI', match: /\bSBI\b|STATE BANK OF INDIA/ },
  { slug: 'axis', name: 'Axis Bank', match: /\bAXIS BANK\b/ },
  { slug: 'kotak', name: 'Kotak', match: /\bKOTAK\b/ },
  { slug: 'bob', name: 'Bank of Baroda', match: /\bBANK OF BARODA\b|\bBOBCARD\b/ },
  { slug: 'pnb', name: 'PNB', match: /\bPNB\b|PUNJAB NATIONAL BANK/ },
  { slug: 'canara', name: 'Canara Bank', match: /\bCANARA BANK\b/ },
  { slug: 'idfc', name: 'IDFC FIRST', match: /\bIDFC\b/ },
  { slug: 'yesbank', name: 'YES BANK', match: /\bYES ?BANK\b/ },
  { slug: 'indusind', name: 'IndusInd', match: /\bINDUSIND\b/ },
  { slug: 'paytm', name: 'Paytm', match: /\bPAYTM\b/ },
  { slug: 'phonepe', name: 'PhonePe', match: /\bPHONE ?PE\b/ },
];

/**
 * The vendor a merchant or name belongs to, or undefined when it isn't one we know. This table
 * first, then the banks and wallets by country (banks.ts).
 */
export function vendorFor(name?: string): Vendor | undefined {
  if (!name) return undefined;
  const key = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!key) return undefined;
  return VENDORS.find((v) => v.match.test(key)) ?? BANKS.find((v) => v.match.test(key));
}
