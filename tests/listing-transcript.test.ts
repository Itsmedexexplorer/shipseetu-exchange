import { expect, test } from "bun:test";
import { listingFromTranscript } from "../src/lib/listing-transcript";

test("keeps the artisan's description and extracts explicitly spoken listing fields", () => {
  const words =
    "Product name: Blue clay cup. I fired it in Mangaluru. Material: terracotta. Price is eight hundred and fifty rupees. I have twelve pieces.";
  expect(listingFromTranscript(words)).toEqual({
    title: "Blue clay cup",
    description: words,
    material: "terracotta",
    price: "850",
    stockCount: 12,
  });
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
