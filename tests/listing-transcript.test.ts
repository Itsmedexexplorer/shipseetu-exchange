import { expect, test } from "bun:test";
import { listingFromTranscript } from "../src/lib/listing-transcript";

test("keeps the artisan's description and extracts explicitly spoken listing fields", () => {
  const words =
    "Product name: Blue clay cup. I fired it in Mangaluru. Material: terracotta. Price is eight hundred and fifty rupees. I have twelve pieces.";
  expect(listingFromTranscript(words)).toMatchObject({
    title: "Blue clay cup",
    description: words,
    material: "terracotta",
    price: "850",
    stockCount: 12,
  });
});

test("separates Tamil selling price, private production costs and making time", () => {
  const words =
    "மண் பானை. வகை: மட்பாண்டம். மூலப்பொருள்: களிமண். விலை: எண்ணூற்று ஐம்பது ரூபாய். இருப்பு: பன்னிரண்டு. மூலப்பொருள் செலவு இருநூறு ரூபாய். கூலி நூறு ரூபாய். பொதி செலவு ஐம்பது ரூபாய். செய்ய மூன்று நாட்கள் ஆகும்.";
  const draft = listingFromTranscript(words);
  expect(draft).toMatchObject({
    title: "மண் பானை",
    material: "களிமண்",
    category: "மட்பாண்டம்",
    price: "850",
    stockCount: 12,
    costs: { material: "200", labour: "100", other: "50", days: "3 நாட்கள்" },
  });
  expect(draft.description).not.toContain("கூலி");
  expect(draft.description).not.toContain("செலவு");
});

test("does not use a private cost as a selling price or delivery time as making time", () => {
  const draft = listingFromTranscript(
    "Clay cup. Material cost is 200 rupees. Delivery takes 3 days.",
  );
  expect(draft.price).toBe("");
  expect(draft.costs).toMatchObject({ material: "200", days: "" });
  expect(draft.description).not.toContain("200 rupees");
});

test("reads Tamil numerals while keeping the original Tamil words in the draft", () => {
  const words = "மண் பானை. மூலப்பொருள்: களிமண். விலை: ௮௫௦ ரூபாய். இருப்பு: ௦.";
  expect(listingFromTranscript(words)).toMatchObject({
    title: "மண் பானை",
    description: words,
    material: "களிமண்",
    price: "850",
    stockCount: 0,
  });
});

test("leaves prices and stock unspecified when a transcript gives a range, a total, or dimensions", () => {
  expect(
    listingFromTranscript(
      "A wooden box. Price is 500–700 rupees. 12 inches long. Order total is ₹4000.",
    ),
  ).toMatchObject({
    price: "",
    stockCount: null,
  });
});

const regionalDrafts = [
  {
    language: "Hindi",
    transcript:
      "मिट्टी का घड़ा। सामग्री: मिट्टी। कीमत आठ सौ पचास रुपये। स्टॉक बारह। सामग्री की लागत दो सौ रुपये। मज़दूरी सौ रुपये। पैकिंग खर्च पचास रुपये। बनाने में तीन दिन लगते हैं।",
    material: "मिट्टी",
    days: "3 दिन",
  },
  {
    language: "Marathi",
    transcript:
      "मातीचा घडा. साहित्य: माती. किंमत आठशे पन्नास रुपये. साठा बारा. साहित्य खर्च दोनशे रुपये. मजुरी शंभर रुपये. पॅकिंग खर्च पन्नास रुपये. तयार करायला तीन दिवस लागतात.",
    material: "माती",
    days: "3 दिवस",
  },
  {
    language: "Kannada",
    transcript:
      "ಮಣ್ಣಿನ ಮಡಕೆ. ವಸ್ತು: ಮಣ್ಣು. ಬೆಲೆ ಎಂಟುನೂರ ಐವತ್ತು ರೂಪಾಯಿ. ದಾಸ್ತಾನು ಹನ್ನೆರಡು. ವಸ್ತು ವೆಚ್ಚ ಇನ್ನೂರು ರೂಪಾಯಿ. ಕಾರ್ಮಿಕ ವೆಚ್ಚ ನೂರು ರೂಪಾಯಿ. ಪ್ಯಾಕಿಂಗ್ ವೆಚ್ಚ ಐವತ್ತು ರೂಪಾಯಿ. ತಯಾರಿಸಲು ಮೂರು ದಿನಗಳು ಬೇಕು.",
    material: "ಮಣ್ಣು",
    days: "3 ದಿನಗಳು",
  },
  {
    language: "Telugu",
    transcript:
      "మట్టి కుండ. పదార్థం: మట్టి. ధర ఎనిమిది వందల యాభై రూపాయలు. స్టాక్ పన్నెండు. పదార్థ ఖర్చు రెండు వందలు. కూలి వంద రూపాయలు. ప్యాకింగ్ ఖర్చు యాభై రూపాయలు. తయారు చేయడానికి మూడు రోజులు పడుతుంది.",
    material: "మట్టి",
    days: "3 రోజులు",
  },
] as const;

for (const { language, transcript, material, days } of regionalDrafts) {
  test(`extracts the draft fields from spoken ${language} amounts`, () => {
    expect(listingFromTranscript(transcript)).toMatchObject({
      material,
      price: "850",
      stockCount: 12,
      costs: { material: "200", labour: "100", other: "50", days },
    });
  });
}

test("does not save a partially recognized regional amount", () => {
  expect(listingFromTranscript("मिट्टी का घड़ा। कीमत आठ सौ छत्तीस रुपये।").price).toBe("");
});
