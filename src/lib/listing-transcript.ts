import { cleanText, isListingPrice, LIMITS } from "./validate";

const currencies = "rupees?|rs\\.?|inr|रुपये|रुपए|रुपयांना|ರೂಪಾಯಿ(?:ಗಳು)?|ரூபாய்|రూపాయ(?:ి|లు)";
const priceWords = "price(?: per piece)?|cost per piece|कीमत|क़ीमत|किंमत|ಬೆಲೆ|விலை|ధర";
const stockWords =
  "stock(?: quantity)?|quantity available|available quantity|स्टॉक|साठा|ದಾಸ್ತಾನು|இருப்பு|స్టాక్";
const units = "pieces?|items?|units?|नग|पीस|ವಸ್ತುಗಳು|பொருட்கள்|వస్తువులు";
const available = "in stock|available(?: for sale)?|उपलब्ध|ಲಭ್ಯ|உள்ளன|అందుబాటులో";
const number = "(?<![0-9.,+−–—-])([0-9]+)(?![0-9]|[.,][0-9]|\\s*(?:[-–—/]|to\\s+[0-9]))";
const separator = "\\s*(?:[:=]|is\\b)?\\s*";

const englishDigits = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const tens = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const groups: Record<string, number> = { thousand: 1000, lakh: 100_000 };
const components = [...englishDigits, ...tens, "hundred", ...Object.keys(groups)].join("|");
const englishAmount = new RegExp(
  `\\b(?:${components})(?:[ -]+(?:and +)?(?:${components}))*\\b`,
  "giu",
);

function normalizeNumbers(text: string) {
  return text
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/[௦-௯]/g, (digit) => String(digit.charCodeAt(0) - 0xbe6))
    .replace(/[౦-౯]/g, (digit) => String(digit.charCodeAt(0) - 0xc66))
    .replace(/[೦-೯]/g, (digit) => String(digit.charCodeAt(0) - 0xce6))
    .replace(/\b(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,2}(?:,[0-9]{2})+,[0-9]{3})\b/g, (group) =>
      group.replaceAll(",", ""),
    )
    .replace(englishAmount, (phrase) => {
      let total = 0;
      let group = 0;
      for (const word of phrase.toLowerCase().split(/[ -]+/)) {
        const digit = englishDigits.indexOf(word);
        const ten = tens.indexOf(word);
        if (digit >= 0) group += digit;
        else if (ten >= 0) group += (ten + 2) * 10;
        else if (word === "hundred") group = (group || 1) * 100;
        else if (groups[word]) {
          total += (group || 1) * groups[word];
          group = 0;
        }
      }
      return String(total + group);
    });
}

function uniqueAmount(text: string, patterns: string[], maxDigits: number) {
  const amounts = new Set<number>();
  for (const pattern of patterns) {
    for (const match of text.matchAll(new RegExp(pattern, "giu"))) {
      if (match[1]?.length && match[1].length <= maxDigits) amounts.add(Number(match[1]));
    }
  }
  return amounts.size === 1 ? ([...amounts][0] ?? null) : null;
}

/** Prepare an editable draft locally from the artisan's words when AI is unavailable. */
export function listingFromTranscript(transcript: string) {
  const spoken = transcript.trim();
  const phrases = spoken.split(/[\n;।]|(?<=[.!?])\s+|,(?![0-9])/u);
  const namedProduct = spoken.match(
    /(?:^|[\n;,.।])\s*(?:product name|title|name|उत्पाद का नाम|उत्पादनाचे नाव|ಉತ್ಪನ್ನದ ಹೆಸರು|பொருளின் பெயர்|ఉత్పత్తి పేరు)\s*(?::|=|\bis\b)\s*([^\n;,.!?।]+)/iu,
  )?.[1];
  const firstDetail = phrases.find(
    (part) =>
      /\p{L}/u.test(part) && !new RegExp(`^\\s*(?:${priceWords}|${stockWords})`, "iu").test(part),
  );
  const title = cleanText(
    (namedProduct ?? firstDetail ?? "").replace(
      /^\s*(?:this is|it is|i made|i make|i sell)\s+(?:(?:a|an|the)\s+)?/iu,
      "",
    ),
    LIMITS.title,
  )
    .trim()
    .replace(/[.!?।]+$/, "");
  const material = spoken
    .match(
      /(?:\bmade (?:of|from|with)|\bmaterial\s*(?:is\b|[:=])|सामग्री\s*[:=]|ವಸ್ತು\s*[:=]|மூலப்பொருள்\s*[:=]|పదార్థం\s*[:=])\s*([^\n;,.!?।]+)/iu,
    )?.[1]
    ?.split(/\s+(?:priced at|for ₹|with [0-9]+ in stock)\b/iu, 1)[0];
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
  const price = uniqueAmount(
    retailPhrases,
    [
      `(?:${priceWords})${separator}(?:₹\\s*|(?:${currencies})\\s*)?${number}`,
      `₹\\s*${number}`,
      `${number}\\s*(?:${currencies})`,
    ],
    LIMITS.price,
  );
  const stockCount = uniqueAmount(
    numeric,
    [
      `(?:${stockWords})${separator}${number}`,
      `${number}\\s*(?:(?:${units})\\s+)?(?:${available})`,
      `\\b(?:i|we) have\\s+${number}\\s*(?:${units})`,
    ],
    LIMITS.quantity,
  );
  return {
    title,
    description: cleanText(spoken, LIMITS.description).trim(),
    material: cleanText(material ?? "", LIMITS.shortText).trim(),
    price: price !== null && isListingPrice(String(price)) ? String(price) : "",
    stockCount,
  };
}
