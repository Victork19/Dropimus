// Country currency truth shared by every execution, scholarship
// database and bundle included (Victor, 30 Dec 2026: scholarship
// pricing follows the same currency-by-country rule as the other
// executions). Nigeria is charged in NGN. Everywhere else is charged
// the USD anchor through Bachs; the local currency figure is an
// indicative display conversion only and the bank converts the USD
// charge. Bachs checkout currencies used here are NGN and USD, the
// same two the sprint checkout already charges.
// country: [currency, symbol, units per USD, locale, round to nearest]
// Rates table checked Dec 2026, rounded. Indicative display only.
export const CURRENCIES = {
  US:["USD","$",1,"en-US",0.01], NG:["NGN","₦",1500,"en-NG",100], GH:["GHS","GH₵",12.5,"en-GH",10],
  KE:["KES","KSh ",129,"en-KE",10], ZA:["ZAR","R ",17.5,"en-ZA",10], EG:["EGP","E£ ",48,"en-EG",10],
  MA:["MAD","MAD ",9.9,"en-MA",5], TZ:["TZS","TSh ",2500,"en-TZ",500], UG:["UGX","USh ",3650,"en-UG",500],
  GB:["GBP","£",0.79,"en-GB",0.5], IE:["EUR","€",0.92,"en-IE",0.5], DE:["EUR","€",0.92,"de-DE",0.5],
  FR:["EUR","€",0.92,"fr-FR",0.5], ES:["EUR","€",0.92,"es-ES",0.5], IT:["EUR","€",0.92,"it-IT",0.5],
  NL:["EUR","€",0.92,"nl-NL",0.5], BE:["EUR","€",0.92,"nl-BE",0.5], AT:["EUR","€",0.92,"de-AT",0.5],
  PT:["EUR","€",0.92,"pt-PT",0.5], FI:["EUR","€",0.92,"fi-FI",0.5], GR:["EUR","€",0.92,"el-GR",0.5],
  CH:["CHF","CHF ",0.88,"de-CH",0.5], SE:["SEK","kr ",10.4,"sv-SE",5], NO:["NOK","kr ",10.8,"nb-NO",5],
  DK:["DKK","kr ",6.85,"da-DK",5], PL:["PLN","zł ",3.95,"pl-PL",1], CZ:["CZK","Kč ",23,"cs-CZ",10],
  HU:["HUF","Ft ",365,"hu-HU",100], RO:["RON","lei ",4.6,"ro-RO",1], TR:["TRY","₺",42,"tr-TR",10],
  UA:["UAH","₴",42,"uk-UA",10], RU:["RUB","₽",82,"ru-RU",50],
  IN:["INR","₹",89,"en-IN",10], PK:["PKR","Rs ",280,"en-PK",50], BD:["BDT","৳",122,"bn-BD",10],
  LK:["LKR","Rs ",300,"en-LK",100], NP:["NPR","Rs ",133,"ne-NP",50],
  PH:["PHP","₱",59,"en-PH",10], ID:["IDR","Rp ",16500,"id-ID",1000], VN:["VND","₫",26000,"vi-VN",1000],
  TH:["THB","฿",33,"th-TH",10], MY:["MYR","RM ",4.2,"en-MY",1], SG:["SGD","S$",1.29,"en-SG",0.5],
  JP:["JPY","¥",155,"ja-JP",10], KR:["KRW","₩",1380,"ko-KR",100], CN:["CNY","¥",7.2,"zh-CN",1],
  HK:["HKD","HK$",7.8,"en-HK",1], TW:["TWD","NT$",31,"zh-TW",10],
  AU:["AUD","A$",1.52,"en-AU",0.5], NZ:["NZD","NZ$",1.68,"en-NZ",0.5], CA:["CAD","C$",1.4,"en-CA",0.5],
  MX:["MXN","Mex$",18.5,"es-MX",5], BR:["BRL","R$",5.4,"pt-BR",1], CO:["COP","COL$",4100,"es-CO",1000],
  CL:["CLP","CLP$",950,"es-CL",100], PE:["PEN","S/ ",3.4,"es-PE",1],
  AE:["AED","AED ",3.67,"en-AE",1], SA:["SAR","SAR ",3.75,"en-SA",1], QA:["QAR","QAR ",3.64,"en-QA",1],
  IL:["ILS","₪",3.3,"he-IL",1],
};

export function countryFromRequest(request) {
  const cfCountry = request?.cf && typeof request.cf.country === "string" ? request.cf.country.toUpperCase() : "";
  const headerCountry = (request?.headers?.get?.("cf-ipcountry") || "").toUpperCase();
  const country = CURRENCIES[cfCountry] ? cfCountry : CURRENCIES[headerCountry] ? headerCountry : "US";
  return { country, detectedCountry: cfCountry || headerCountry || null };
}

export const ngnDisplay = (ngn) => "₦" + Number(ngn).toLocaleString("en-NG");
export const usdDisplay = (usd) => "$" + Number(usd).toFixed(2);

// One price, two anchors: NGN minor for Nigeria, USD minor elsewhere.
// Returns the exact Bachs charge plus the display figure for the
// buyer's country. Display outside NG/USD is indicative only.
export function priceForCountry(country, { ngnMinor, usdMinor }) {
  const code = CURRENCIES[country] ? country : "US";
  const [currency, symbol, rate, locale, roundTo] = CURRENCIES[code];
  const isNg = code === "NG";
  const chargeCurrency = isNg ? "NGN" : "USD";
  const amountMinor = isNg ? Number(ngnMinor) : Number(usdMinor);
  const chargeDisplay = isNg ? ngnDisplay(amountMinor / 100) : usdDisplay(amountMinor / 100);
  let display = chargeDisplay;
  if (!isNg && currency !== "USD") {
    const local = Math.round(((amountMinor / 100) * rate) / roundTo) * roundTo;
    const decimals = roundTo < 1 ? 2 : 0;
    try {
      display = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(local);
    } catch { display = symbol + local.toLocaleString("en-US"); }
  }
  return {
    country: code, currency: chargeCurrency, chargeCurrency, amountMinor,
    display, localDisplay: display, chargeDisplay,
    displayCurrency: currency, indicative: !isNg && currency !== "USD",
    ngnDisplay: ngnDisplay(Number(ngnMinor) / 100), usdDisplay: usdDisplay(Number(usdMinor) / 100),
    ngnMinor: Number(ngnMinor), usdMinor: Number(usdMinor),
    note: isNg ? "Charged in NGN."
      : currency === "USD" ? "Charged in USD."
      : `Shown in ${currency} at an indicative rate. Checkout charges ${chargeDisplay} USD; your bank converts and may add fees.`,
  };
}

export function pricingContext(request) {
  const { country, detectedCountry } = countryFromRequest(request);
  const [currency, symbol, , locale] = CURRENCIES[country];
  const isNg = country === "NG";
  return {
    country, detectedCountry, currency, symbol, locale, isNg,
    chargeCurrency: isNg ? "NGN" : "USD", displayCurrency: currency,
    indicative: !isNg && currency !== "USD",
  };
}
