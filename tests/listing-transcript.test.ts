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
