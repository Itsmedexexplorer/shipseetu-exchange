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
const tamilAmounts: Record<string, number> = {
  பூஜ்ஜியம்: 0,
  ஒன்று: 1,
  ஒரு: 1,
  இரண்டு: 2,
  மூன்று: 3,
  நான்கு: 4,
  ஐந்து: 5,
  ஆறு: 6,
  ஏழு: 7,
  எட்டு: 8,
  ஒன்பது: 9,
  பத்து: 10,
  பதினொன்று: 11,
  பன்னிரண்டு: 12,
  பதினைந்து: 15,
  இருபது: 20,
  இருபத்து: 20,
  முப்பது: 30,
  முப்பத்து: 30,
  நாற்பது: 40,
  ஐம்பது: 50,
  அறுபது: 60,
  எழுபது: 70,
  எண்பது: 80,
  தொண்ணூறு: 90,
  நூறு: 100,
  நூற்று: 100,
  இருநூறு: 200,
  இருநூற்று: 200,
  முந்நூறு: 300,
  முந்நூற்று: 300,
  நானூறு: 400,
  நானூற்று: 400,
  ஐந்நூறு: 500,
  ஐந்நூற்று: 500,
  அறுநூறு: 600,
  அறுநூற்று: 600,
  எழுநூறு: 700,
  எழுநூற்று: 700,
  எண்ணூறு: 800,
  எண்ணூற்று: 800,
  தொள்ளாயிரம்: 900,
  தொள்ளாயிரத்து: 900,
  ஆயிரம்: 1000,
  ஆயிரத்து: 1000,
  இரண்டாயிரம்: 2000,
  மூவாயிரம்: 3000,
};
const tamilTokens = Object.keys(tamilAmounts).join("|");
const tamilAmount = new RegExp(
  `(?<![\\p{L}\\p{M}])(?:${tamilTokens})(?:[ \\t]+(?:${tamilTokens}))*(?![\\p{L}\\p{M}])`,
  "gu",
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
    .replace(tamilAmount, (phrase) => {
      let total = 0;
      let group = 0;
      for (const word of phrase.split(/\s+/)) {
        if (word === "ஆயிரம்" || word === "ஆயிரத்து") {
          total += (group || 1) * 1000;
          group = 0;
        } else group += tamilAmounts[word] ?? 0;
      }
      return String(total + group);
    })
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

const costAmount = (text: string, label: string) => {
  const amount = uniqueAmount(text, [`(?:${label})${separator}(?:₹\\s*)?${number}`], LIMITS.price);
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
      /(?:\bmade (?:of|from|with)|\bmaterial\s*(?:is\b|[:=])|सामग्री\s*[:=]|ವಸ್ತು\s*[:=]|மூலப்பொருள்\s*[:=]|పదార్థం\s*[:=])\s*([^\n;,.!?।]+)/iu,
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
    [`(?:${priceWords})${separator}(?:₹\\s*|(?:${currencies})\\s*)?${number}`],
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
      `(?:${stockWords})${separator}${number}`,
      `${number}\\s*(?:(?:${units})\\s+)?(?:${available})`,
      `\\b(?:i|we) have\\s+${number}\\s*(?:${units})`,
    ],
    LIMITS.quantity,
  );
  const makingTime =
    "(?:production time|making time|time to make|takes?|बनाने में|तयार करायला|ತಯಾರಿಸಲು|தயாரிக்க|செய்ய|తయారు చేయడానికి)";
  const timeUnit =
    "(days?|hours?|weeks?|दिन|दिवस|ದಿನಗಳು?|ಗಂಟೆಗಳು?|நாள்|நாட்கள்|மணி நேரம்|రోజులు|గంటలు)";
  const times = new Set<string>();
  for (const part of numeric.split(/[\n;।]|(?<=[.!?])\s+|,(?![0-9])/u)) {
    if (/\b(?:ship|shipping|deliver|delivery|dispatch)\b|விநியோகம்|அனுப்ப/iu.test(part)) continue;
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
