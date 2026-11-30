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

function spokenNumberPattern(
  groups: readonly (readonly [number, string])[],
  multipliers: string[],
) {
  const values = new Map(
    groups.flatMap(([value, spellings]) =>
      spellings.split(" ").map((word) => [word, value] as const),
    ),
  );
  const words = [...values.keys(), ...multipliers].sort((a, b) => b.length - a.length).join("|");
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{M}])(?:${words})(?:[ \\t]+(?:${words}))*(?![\\p{L}\\p{M}])`,
    "gu",
  );
  return { values, pattern };
}

const devanagari = spokenNumberPattern(
  [
    [0, "शून्य"],
    [1, "एक"],
    [2, "दो दोन"],
    [3, "तीन"],
    [4, "चार"],
    [5, "पाँच पांच पाच"],
    [6, "छह छः सहा"],
    [7, "सात"],
    [8, "आठ"],
    [9, "नौ नऊ"],
    [10, "दस दहा"],
    [11, "ग्यारह अकरा"],
    [12, "बारह बारा"],
    [13, "तेरह तेरा"],
    [14, "चौदह चौदा"],
    [15, "पंद्रह पंधरा"],
    [16, "सोलह सोळा"],
    [17, "सत्रह सतरा"],
    [18, "अठारह अठरा"],
    [19, "उन्नीस एकोणीस"],
    [20, "बीस वीस"],
    [21, "इक्कीस एकवीस"],
    [25, "पच्चीस पंचवीस"],
    [30, "तीस"],
    [35, "पैंतीस पस्तीस"],
    [40, "चालीस चाळीस"],
    [45, "पैंतालीस पंचेचाळीस"],
    [50, "पचास पन्नास"],
    [55, "पचपन पंचावन्न"],
    [60, "साठ"],
    [65, "पैंसठ पासष्ट"],
    [70, "सत्तर"],
    [75, "पचहत्तर पंच्याहत्तर"],
    [80, "अस्सी ऐंशी"],
    [85, "पचासी पंच्याऐंशी"],
    [90, "नब्बे नव्वद"],
    [95, "पंचानवे पंच्याण्णव"],
    [100, "शंभर"],
    [200, "दोनशे"],
    [300, "तीनशे"],
    [400, "चारशे"],
    [500, "पाचशे"],
    [600, "सहाशे"],
    [700, "सातशे"],
    [800, "आठशे"],
    [900, "नऊशे"],
  ],
  ["सौ", "हजार", "हज़ार", "लाख"],
);

const kannada = spokenNumberPattern(
  [
    [0, "ಸೊನ್ನೆ ಶೂನ್ಯ"],
    [1, "ಒಂದು"],
    [2, "ಎರಡು"],
    [3, "ಮೂರು"],
    [4, "ನಾಲ್ಕು"],
    [5, "ಐದು"],
    [6, "ಆರು"],
    [7, "ಏಳು"],
    [8, "ಎಂಟು"],
    [9, "ಒಂಬತ್ತು ಒಂಭತ್ತು"],
    [10, "ಹತ್ತು"],
    [11, "ಹನ್ನೊಂದು"],
    [12, "ಹನ್ನೆರಡು"],
    [13, "ಹದಿಮೂರು"],
    [14, "ಹದಿನಾಲ್ಕು"],
    [15, "ಹದಿನೈದು"],
    [16, "ಹದಿನಾರು"],
    [17, "ಹದಿನೇಳು"],
    [18, "ಹದಿನೆಂಟು"],
    [19, "ಹತ್ತೊಂಬತ್ತು"],
    [20, "ಇಪ್ಪತ್ತು ಇಪ್ಪತ್ತ"],
    [30, "ಮೂವತ್ತು ಮೂವತ್ತ"],
    [40, "ನಲವತ್ತು ನಲವತ್ತ"],
    [50, "ಐವತ್ತು ಐವತ್ತ"],
    [60, "ಅರವತ್ತು ಅರವತ್ತ"],
    [70, "ಎಪ್ಪತ್ತು ಎಪ್ಪತ್ತ"],
    [80, "ಎಂಬತ್ತು ಎಂಬತ್ತ"],
    [90, "ತೊಂಬತ್ತು ತೊಂಬತ್ತ"],
    [200, "ಇನ್ನೂರು ಇನ್ನೂರ ಇನ್ನೂರೂ"],
    [300, "ಮುನ್ನೂರು ಮುನ್ನೂರ"],
    [400, "ನಾನೂರು ನಾನೂರ"],
    [500, "ಐನೂರು ಐನೂರ"],
    [600, "ಆರುನೂರು ಆರುನೂರ"],
    [700, "ಏಳುನೂರು ಏಳುನೂರ"],
    [800, "ಎಂಟುನೂರು ಎಂಟುನೂರ"],
    [900, "ಒಂಬೈನೂರು ಒಂಬೈನೂರ"],
  ],
  ["ನೂರು", "ಸಾವಿರ", "ಸಾವಿರದ", "ಲಕ್ಷ"],
);

const telugu = spokenNumberPattern(
  [
    [0, "సున్నా శూన్యం"],
    [1, "ఒక ఒకటి"],
    [2, "రెండు"],
    [3, "మూడు"],
    [4, "నాలుగు"],
    [5, "ఐదు అయిదు"],
    [6, "ఆరు"],
    [7, "ఏడు"],
    [8, "ఎనిమిది"],
    [9, "తొమ్మిది"],
    [10, "పది"],
    [11, "పదకొండు"],
    [12, "పన్నెండు"],
    [13, "పదమూడు"],
    [14, "పద్నాలుగు"],
    [15, "పదిహేను"],
    [16, "పదహారు"],
    [17, "పదిహేడు"],
    [18, "పద్దెనిమిది"],
    [19, "పంతొమ్మిది"],
    [20, "ఇరవై"],
    [30, "ముప్పై"],
    [40, "నలభై"],
    [50, "యాభై యాభయ్"],
    [60, "అరవై"],
    [70, "డెబ్బై"],
    [80, "ఎనభై"],
    [90, "తొంభై"],
    [200, "రెండొందలు రెండువందలు"],
    [300, "మూడొందలు మూడువందలు"],
    [500, "ఐదొందలు ఐదువందలు"],
    [800, "ఎనిమిదొందలు ఎనిమిదివందలు"],
    [1000, "వెయ్యి"],
  ],
  ["వంద", "వందలు", "వందల", "వేలు", "వేల", "లక్ష"],
);

const scales = new Map([
  ["सौ", 100],
  ["हजार", 1000],
  ["हज़ार", 1000],
  ["लाख", 100_000],
  ["ನೂರು", 100],
  ["ಸಾವಿರ", 1000],
  ["ಸಾವಿರದ", 1000],
  ["ಲಕ್ಷ", 100_000],
  ["వంద", 100],
  ["వందలు", 100],
  ["వందల", 100],
  ["వేలు", 1000],
  ["వేల", 1000],
  ["లక్ష", 100_000],
]);

function normalizeRegionalWords(text: string) {
  for (const { values, pattern } of [devanagari, kannada, telugu]) {
    text = text.replace(pattern, (phrase) => {
      let total = 0;
      let group = 0;
      for (const word of phrase.split(/\s+/)) {
        const scale = scales.get(word);
        if (scale === 100) group = (group || 1) * scale;
        else if (scale) {
          total += (group || 1) * scale;
          group = 0;
        } else group += values.get(word) ?? 0;
      }
      return String(total + group);
    });
  }
  return text;
}

export function normalizeNumbers(text: string) {
  return normalizeRegionalWords(text)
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
