import { normalizeNumbers } from "./listing-spoken-numbers";
import { cleanText, isListingPrice, LIMITS } from "./validate";

const currencies = "rupees?|rs\\.?|inr|रुपये|रुपए|रुपयांना|ರೂಪಾಯಿ(?:ಗಳು)?|ரூபாய்|రూపాయ(?:ి|లు)";
const priceWords =
  "(?:selling )?price(?: per piece)?|priced at|sell for|कीमत|क़ीमत|किंमत|ಬೆಲೆ|விலை|ధర";
const materialCost =
  "materials? costs?|raw materials? costs?|सामग्री की लागत|साहित्य खर्च|ವಸ್ತು ವೆಚ್ಚ|மூலப்பொருள் செலவு|பொருள் செலவு|పదార్థ ఖర్చు";
const labourCost =
  "labou?r(?: costs?)?|मज़दूरी|मजदूरी|मजुरी|ಕಾರ್ಮಿಕ ವೆಚ್ಚ|கூலி(?: செலவு)?|உழைப்புச் செலவு|కూలి(?: ఖర్చు)?";
const otherCost =
  "(?:packaging|packing)(?: costs?)?|other costs?|पैकिंग खर्च|पॅकिंग खर्च|ಪ್ಯಾಕಿಂಗ್ ವೆಚ್ಚ|பொதி(?:ப்பு)? செலவு|பேக்கிங் செலவு|ప్యాకింగ్ ఖర్చు";
const privateCost = `(?:${materialCost}|${labourCost}|${otherCost})\\s*(?:costs?\\b|[:=]|is\\b|₹|[0-9०-९௦-௯౦-౯೦-೯])|\\b(?:production cost|costs? me|cost of making)\\b|தயாரிப்பு செலவு`;
const stockWords =
  "stock(?: quantity)?|quantity available|available quantity|स्टॉक|साठा|ದಾಸ್ತಾನು|இருப்பு|స్టాక్";
const units = "pieces?|items?|units?|नग|पीस|ವಸ್ತುಗಳು|பொருட்கள்|వస్తువులు";
const available = "in stock|available(?: for sale)?|उपलब्ध|ಲಭ್ಯ|உள்ளன|అందుబాటులో";
const number = "(?<![0-9.,+−–—-])([0-9]+)(?![0-9]|[.,][0-9]|\\s*(?:[-–—/]|to\\s+[0-9]))";
const separator = "\\s*(?:[:=]|is\\b)?\\s*";
const amountEnd = `(?=\\s*(?:[।.!?,;]|$|${currencies}|${stockWords}|${materialCost}|${labourCost}|${otherCost}))`;
const quantityEnd = `(?=\\s*(?:[।.!?,;]|$|${units}|${available}|${priceWords}|${materialCost}))`;

function uniqueAmount(text: string, patterns: string[], maxDigits: number) {
  const amounts = new Set<number>();
  for (const pattern of patterns) {
    for (const match of text.matchAll(new RegExp(pattern, "giu"))) {
      if (match[1]?.length && match[1].length <= maxDigits) amounts.add(Number(match[1]));
    }
  }
  return amounts.size === 1 ? ([...amounts][0] ?? null) : null;
}

const costAmount = (text: string, label: string) => {
  const amount = uniqueAmount(
    text,
    [`(?:${label})${separator}(?:₹\\s*)?${number}${amountEnd}`],
    LIMITS.price,
  );
  return amount === null ? "" : String(amount);
};

/** Prepare an editable draft locally from the artisan's words when AI is unavailable. */
export function listingFromTranscript(transcript: string) {
  const spoken = transcript.trim();
  const privateCostsPattern = new RegExp(privateCost, "iu");
  const phrases = spoken.split(/[\n;।]|(?<=[.!?])\s+|,(?![0-9])/u);
  const namedProduct = spoken.match(
    /(?:^|[\n;,.।])\s*(?:product name|title|name|उत्पाद का नाम|उत्पादनाचे नाव|ಉತ್ಪನ್ನದ ಹೆಸರು|பொருளின் பெயர்|ఉత్పత్తి పేరు)\s*(?::|=|\bis\b)\s*([^\n;,.!?।]+)/iu,
  )?.[1];
  const firstDetail = phrases.find(
    (part) =>
      /\p{L}/u.test(part) &&
      !new RegExp(`^\\s*(?:${priceWords}|${stockWords}|${privateCost})`, "iu").test(part),
  );
  const title = cleanText(
    (namedProduct ?? firstDetail ?? "")
      .split(privateCostsPattern, 1)[0]
      ?.replace(/^\s*(?:this is|it is|i made|i make|i sell)\s+(?:(?:a|an|the)\s+)?/iu, "") ?? "",
    LIMITS.title,
  )
    .trim()
    .replace(/[.!?।]+$/, "");
  const material = spoken
    .match(
      /(?:\bmade (?:of|from|with)|\bmaterial\s*(?:is\b|[:=])|(?:सामग्री|साहित्य|ವಸ್ತು|மூலப்பொருள்|పదార్థం)\s*[:=])\s*([^\n;,.!?।]+)/iu,
    )?.[1]
    ?.split(/\s+(?:priced at|for ₹|with [0-9]+ in stock)\b/iu, 1)[0]
    ?.split(privateCostsPattern, 1)[0];
  const numeric = normalizeNumbers(spoken).replace(
    /[0-9]+\s*(?:[-–—]|\bto\b|\bor\b|से|முதல்)\s*[0-9]+/giu,
    "[range]",
  );
  const retailPhrases = numeric
    .split(/[\n;।]|(?<=[.!?])\s+|,(?![0-9])/u)
    .filter(
      (part) =>
        !/\b(?:order total|total (?:price|cost|of)|shipping|delivery fee|discount|deposit|half|point)\b/iu.test(
          part,
        ),
    )
    .join("\n");
  const statedPrice = uniqueAmount(
    retailPhrases,
    [`(?:${priceWords})${separator}(?:₹\\s*|(?:${currencies})\\s*)?${number}${amountEnd}`],
    LIMITS.price,
  );
  const price = new RegExp(priceWords, "iu").test(retailPhrases)
    ? statedPrice
    : uniqueAmount(
        retailPhrases
          .split("\n")
          .filter((part) => !privateCostsPattern.test(part))
          .join("\n"),
        [`₹\\s*${number}`, `${number}\\s*(?:${currencies})`],
        LIMITS.price,
      );
  const stockCount = uniqueAmount(
    numeric,
    [
      `(?:${stockWords})${separator}${number}${quantityEnd}`,
      `${number}\\s*(?:(?:${units})\\s+)?(?:${available})`,
      `\\b(?:i|we) have\\s+${number}\\s*(?:${units})`,
    ],
    LIMITS.quantity,
  );
  const makingTime =
    "(?:production time|making time|time to make|takes?|बनाने में|बनने में|तयार करायला|बनवायला|ತಯಾರಿಸಲು|ಮಾಡಲು|தயாரிக்க|செய்ய|తయారు చేయడానికి|చేయడానికి)";
  const timeUnit =
    "(days?|hours?|weeks?|दिन|घंटे|दिवस|तास|ದಿನ(?:ಗಳು)?|ಗಂಟೆ(?:ಗಳು)?|நாள்|நாட்கள்|மணி நேரம்|రోజులు|రోజు|గంటలు)";
  const times = new Set<string>();
  for (const part of numeric.split(/[\n;।]|(?<=[.!?])\s+|,(?![0-9])/u)) {
    if (
      /\b(?:ship|shipping|deliver|delivery|dispatch)\b|डिलीवरी|वितरण|पाठव|ವಿತರಣೆ|கொண்டு சேர்க்க|விநியோகம்|அனுப்ப|డెలివరీ|పంప/iu.test(
        part,
      )
    )
      continue;
    const time = part.match(new RegExp(`${makingTime}${separator}${number}\\s*${timeUnit}`, "iu"));
    if (time?.[1] && time[2]) times.add(`${time[1]} ${time[2]}`);
  }
  const category = spoken.match(
    /(?:^|[\n;,.।])\s*(?:category|श्रेणी|ವರ್ಗ|வகை|వర్గం)\s*(?::|=|\bis\b)\s*([^\n;,.!?।]+)/iu,
  )?.[1];
  const craft = spoken.match(
    /(?:^|[\n;,.।])\s*(?:craft(?: type)?|शिल्प|ಕರಕುಶಲ|கைவினை|హస్తకళ)\s*(?::|=|\bis\b)\s*([^\n;,.!?।]+)/iu,
  )?.[1];
  return {
    title,
    description: cleanText(
      privateCostsPattern.test(numeric)
        ? phrases
            .filter((part) => !privateCostsPattern.test(normalizeNumbers(part)))
            .join(" ")
            .trim() || title
        : spoken,
      LIMITS.description,
    ).trim(),
    material: cleanText(material ?? "", LIMITS.shortText).trim(),
    category: cleanText(category ?? "", LIMITS.shortText).trim(),
    craft: cleanText(craft ?? "", LIMITS.craft).trim(),
    price: price !== null && isListingPrice(String(price)) ? String(price) : "",
    stockCount,
    costs: {
      material: costAmount(numeric, materialCost),
      labour: costAmount(numeric, labourCost),
      other: costAmount(numeric, otherCost),
      days: times.size === 1 ? ([...times][0] ?? "") : "",
    },
  };
}
