import vasePhoto from "@/assets/vase-after.jpg";
import type { Inquiry, Product, Profile } from "@/lib/shilp-store";

export const sampleListingId = "preview-example-vase";

export function guestWorkspaceSample(profile: Profile) {
  const now = Date.now();
  const listing: Product = {
    id: sampleListingId,
    title: "Hand-thrown clay vase",
    description: "A hand-thrown terracotta vase with carved floral patterns.",
    image: vasePhoto,
    price: "600",
    stockCount: 8,
    status: "published",
    category: "Pottery",
    material: "Terracotta",
    craft: "Pottery",
    keywords: ["clay", "vase"],
    createdAt: now,
    seller: {
      ...profile,
      name: profile.name || "Demo artisan",
      location: profile.location || "Mysuru",
    },
  };
  const inquiry: Inquiry = {
    id: "preview-example-inquiry",
    buyer: "Asha (sample buyer)",
    buyerAvatar: "",
    buyerLocation: "Bengaluru",
    contact: "",
    productId: listing.id,
    productTitle: listing.title,
    productImage: listing.image,
    productPrice: listing.price,
    sellerName: listing.seller.name,
    quantity: "12",
    message: "Could you make 12 vases by Friday? My offer is ₹350 per piece.",
    date: new Date(now).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    status: "negotiating",
    offerPrice: "350",
    agreedPrice: "",
    offers: [{ by: "buyer", price: "350", note: "Needed by Friday.", at: now }],
    kind: "single",
    orgName: "",
    deadline: "Friday",
    deliverTo: "",
  };
  return { listing, inquiry };
}
