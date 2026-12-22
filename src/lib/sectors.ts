// Which sector a holding belongs to, using the NSE's sector names so a portfolio can be compared with the Nifty 50.
// Common large companies are listed here; anything else is looked up by /api/market/health when the page opens.

/** Nifty 50 weights from the NSE factsheet (https://archives.nseindia.com/content/indices/ind_nifty50.pdf). Update both tables and the date together. */
export const NIFTY_AS_OF = "2026-11-30";
export const NIFTY_SECTORS: Record<string, number> = {
  "Financial Services": 39.18, "Oil, Gas and Fuels": 9.15, "Information Technology": 7.91, "Automobiles": 6.41, "Consumer Goods (FMCG)": 5.44,
  "Telecom": 5.4, "Healthcare": 4.52, "Construction": 4.07, "Metals and Mining": 4.05, "Consumer Services": 3.2, "Consumer Durables": 2.56,
  "Power": 2.37, "Construction Materials": 2.27, "Services": 2.26, "Capital Goods": 1.22,
};
/** The factsheet lists only the ten largest companies. */
export const NIFTY_TOP: Record<string, number> = {
  HDFCBANK: 11.09, ICICIBANK: 9.99, RELIANCE: 7.65, BHARTIARTL: 5.4, LT: 4.07, SBIN: 3.98, INFY: 3.46, AXISBANK: 3.31, KOTAKBANK: 3.12, "M&M": 2.59,
};

/** Holdings that aren't shares of one company get their own line instead of a sector. */
export const GOLD = "Gold and silver", BONDS = "Bonds", CASHLIKE = "Cash-like funds", TRUSTS = "REITs and InvITs", FUNDS = "Other index funds", UNKNOWN = "Not classified";
export type AssetKind = "stock" | "nifty" | "fund" | "gold" | "bond" | "cash" | "trust";

const list = (sector: string, syms: string) => syms.split(" ").map((s) => [s, sector] as const);
const SECTOR: Record<string, string> = Object.fromEntries([
  ...list("Financial Services", "HDFCBANK ICICIBANK SBIN AXISBANK KOTAKBANK INDUSINDBK BANKBARODA PNB CANBK UNIONBANK BAJFINANCE BAJAJFINSV BAJAJHLDNG BAJAJHFL SHRIRAMFIN CHOLAFIN MUTHOOTFIN JIOFIN PFC RECLTD IRFC LICI SBILIFE HDFCLIFE ICICIGI ICICIPRULI HDFCAMC BSE CDSL CAMS"),
  ...list("Information Technology", "TCS INFY HCLTECH WIPRO TECHM LTIM PERSISTENT COFORGE MPHASIS"),
  ...list("Oil, Gas and Fuels", "RELIANCE ONGC IOC BPCL HINDPETRO GAIL COALINDIA OIL PETRONET ATGL"),
  ...list("Automobiles", "MARUTI M&M TMPV TMCV BAJAJ-AUTO EICHERMOT HEROMOTOCO TVSMOTOR BOSCHLTD MOTHERSON HYUNDAI"),
  ...list("Consumer Goods (FMCG)", "HINDUNILVR ITC NESTLEIND BRITANNIA TATACONSUM DABUR GODREJCP MARICO COLPAL VBL UNITDSPR"),
  ...list("Healthcare", "SUNPHARMA CIPLA DRREDDY DIVISLAB APOLLOHOSP MAXHEALTH LUPIN AUROPHARMA TORNTPHARM ZYDUSLIFE"),
  ...list("Metals and Mining", "TATASTEEL JSWSTEEL HINDALCO VEDL NMDC JINDALSTEL SAIL HINDZINC ADANIENT"),
  ...list("Power", "NTPC POWERGRID TATAPOWER ADANIPOWER ADANIGREEN ADANIENSOL NHPC JSWENERGY TORNTPOWER"),
  ...list("Capital Goods", "BEL HAL SIEMENS ABB POLYCAB HAVELLS CGPOWER BHEL CUMMINSIND MAZDOCK BDL SOLARINDS"),
  ...list("Consumer Durables", "TITAN ASIANPAINT DIXON VOLTAS BERGEPAINT BLUESTARCO KALYANKJIL"),
  ...list("Consumer Services", "ETERNAL TRENT DMART INDHOTEL SWIGGY NAUKRI IRCTC NYKAA"),
  ...list("Construction Materials", "ULTRACEMCO GRASIM AMBUJACEM SHREECEM ACC DALBHARAT"),
  ...list("Services", "ADANIPORTS INDIGO CONCOR GMRAIRPORT"), ...list("Construction", "LT RVNL NBCC"), ...list("Telecom", "BHARTIARTL IDEA INDUSTOWER"),
  ...list("Chemicals", "PIDILITIND SRF UPL PIIND"), ...list("Realty", "DLF LODHA GODREJPROP OBEROIRLTY"), ...list("Media", "ZEEL SUNTV PVRINOX"),
]);

const NIFTY_FUNDS = new Set("NIFTYBEES SETFNIF50 NIFTYIETF HDFCNIFTY UTINIFTETF NIFTY1 NIFTYETF IVZINNIFTY QNIFTY AXISNIFTY BSLNIFTY LICNETFN50 NIFTY50ADD".split(" "));
const FUND_SECTOR: [RegExp, string][] = [
  [/^(PSUBNKBEES|SETFNIFBK|NIFTYBANK|HDFCBANKETF)|^(PSU|PVT|PVTB|AXIS|MO|UTI)?BA?NK(BEES|ETF|IETF|NIFTY|ADD|CASE)|^(FIN|BFSI)(IETF|ETF)?$/, "Financial Services"],
  [/^(AXIS)?(IT|TECH)(BEES|ETF|IETF|CASE|ADD)?$/, "Information Technology"],
  [/^(AXISHCETF|(PHARMA|HEALTH|HEALTHCARE)(BEES|ETF|IETF|CASE|ADD)?$)/, "Healthcare"],
  [/^AUTO(BEES|ETF|IETF)$/, "Automobiles"], [/^(METAL|METALI)E?(ETF)?$/, "Metals and Mining"], [/^(FMCG)(BEES|ETF|IETF)$/, "Consumer Goods (FMCG)"],
];
const PRECIOUS = /^(GOLD|SILVER)(BEES|ETF|IETF|CASE|SHARE|ADD|1)?$|^(HDFC|SETF|AXIS|TATA|BSL|MO|UNION|LICMF|IVZIN|BB|Q)?GOLD(ETF|HALF|SHARE)?$|^(HDFC|TATA?|AXIS|ESILVER|SBI)?SILV(ER)?(ETF)?$|^SGB/;
const PRECIOUS_NOT = new Set(["SKYGOLD"]);

/** Exchange series suffixes (SYM-BE, SYM-SM) don't change what a company does. */
export const baseSym = (s: string) => s.replace(/-(BE|BZ|EQ|SM|ST)$/, "");

export function assetOf(sym: string, lotKind?: string, looksLikeFund = false): { kind: AssetKind; sector: string | null } {
  const s = baseSym(sym);
  if (PRECIOUS.test(s) && !PRECIOUS_NOT.has(s)) return { kind: "gold", sector: GOLD };
  if (lotKind === "Bond" || /-(N\d|Y\d|GS|GB|SG)$/.test(s)) return { kind: "bond", sector: BONDS };
  if (/-(RR|IV)$/.test(s)) return { kind: "trust", sector: TRUSTS };
  if (NIFTY_FUNDS.has(s)) return { kind: "nifty", sector: null };
  if (SECTOR[s]) return { kind: "stock", sector: SECTOR[s] };
  if (/^(LIQUID|CASHIETF|LICNETFGSC)/.test(s)) return { kind: "cash", sector: CASHLIKE };
  if (/^(GILT|GSEC|LTGILT|EBBETF|BBETF|BBNPP|SETF10GILT)/.test(s)) return { kind: "bond", sector: BONDS };
  for (const [re, sector] of FUND_SECTOR) if (re.test(s)) return { kind: "fund", sector };
  if (looksLikeFund || /(BEES|ETF|IETF)$/.test(s)) return { kind: "fund", sector: FUNDS };
  return { kind: "stock", sector: null };
}

/** Turns Yahoo's sector and industry into the NSE's sector names. */
export function fromIndustry(sector?: string | null, industry?: string | null): string | null {
  const i = industry || "", has = (re: RegExp) => re.test(i);
  switch (sector) {
    case "Financial Services": return "Financial Services";
    case "Healthcare": return "Healthcare";
    case "Energy": return "Oil, Gas and Fuels";
    case "Real Estate": return has(/REIT/) ? TRUSTS : "Realty";
    case "Technology": return has(/Consumer Electronics|Electronic Components/) ? "Consumer Durables" : has(/Semiconductor|Hardware|Instruments|Solar|Communication Equipment/) ? "Capital Goods" : "Information Technology";
    case "Communication Services": return has(/Telecom/) ? "Telecom" : has(/Internet/) ? "Consumer Services" : "Media";
    case "Utilities": return has(/Gas/) ? "Oil, Gas and Fuels" : has(/Water/) ? "Utilities" : "Power";
    case "Basic Materials": return has(/Steel|Alumin|Copper|Metal|Mining|Gold|Silver/) ? "Metals and Mining" : has(/Building Materials/) ? "Construction Materials" : has(/Paper|Lumber/) ? "Forest Materials" : "Chemicals";
    case "Consumer Defensive": return has(/Stores|Food Distribution|Education/) ? "Consumer Services" : "Consumer Goods (FMCG)";
    case "Consumer Cyclical": return has(/^Auto (?!.*Dealer)|Recreational Vehicles/) ? "Automobiles" : has(/Luxury|Furnishings|Footwear/) ? "Consumer Durables" : has(/Textile|Apparel Manufacturing/) ? "Textiles" : has(/Packaging/) ? "Capital Goods" : has(/Residential Construction/) ? "Realty" : "Consumer Services";
    case "Industrials": return has(/Engineering & Construction/) ? "Construction" : has(/Air(lines|ports)|Marine|Railroads|Trucking|Logistics|Freight|Infrastructure|Services|Consulting|Rental|Distribution/) ? "Services" : has(/Conglomerates/) ? "Diversified" : has(/Building Products/) ? "Consumer Durables" : "Capital Goods";
    default: return null;
  }
}

/** Business groups whose shares tend to move together on group news. Listed companies only, large groups only. */
export const GROUPS: Record<string, string[]> = {
  Tata: "TCS TATASTEEL TMPV TMCV TATAPOWER TATACONSUM TITAN TRENT VOLTAS INDHOTEL TATACHEM TATACOMM TATAELXSI TATATECH TATAINVEST TATACAP RALLIS NELCO".split(" "),
  Adani: "ADANIENT ADANIPORTS ADANIPOWER ADANIGREEN ADANIENSOL ATGL AMBUJACEM ACC NDTV AWL".split(" "),
  Reliance: "RELIANCE JIOFIN NETWORK18".split(" "),
  Bajaj: "BAJFINANCE BAJAJFINSV BAJAJ-AUTO BAJAJHLDNG BAJAJHFL MAHSCOOTER".split(" "),
  HDFC: "HDFCBANK HDFCLIFE HDFCAMC HDBFS".split(" "),
  ICICI: "ICICIBANK ICICIGI ICICIPRULI ICICIAMC".split(" "),
  SBI: "SBIN SBILIFE SBICARD".split(" "),
  "Aditya Birla": "GRASIM ULTRACEMCO HINDALCO ABCAPITAL ABFRL ABLBL IDEA".split(" "),
  Mahindra: "M&M TECHM M&MFIN MAHLIFE MAHLOG MHRIL".split(" "),
  JSW: "JSWSTEEL JSWENERGY JSWINFRA JSWCEMENT".split(" "),
  Vedanta: "VEDL HINDZINC".split(" "),
};
