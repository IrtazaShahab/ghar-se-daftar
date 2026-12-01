import { foodImages } from "./food-images";

/**
 * NOT the live menu. The live menu (names, items, prices, availability) is in
 * the database and edited in Admin → Menu; see src/lib/menu/queries.ts.
 *
 * This file only provides:
 * - the starting menu that `npm run seed` creates (ids match the seeded rows);
 * - photos, alt text and tags for the website cards, matched by dish name
 *   (src/lib/menu/presentation.ts).
 */
export type MenuOption = {
  /** Matches the MenuOption row id in the database (see prisma/seed.ts). */
  id: string;
  name: string;
  items: string;
  tags: string[];
  imageSrc?: string;
  /** Describes the photo for screen readers. */
  imageAlt?: string;
  price?: number;
};

export type DayMenu = {
  day: string;
  optionA: MenuOption;
  optionB: MenuOption;
  isAddon?: boolean;
};

export const weeklyMenu: DayMenu[] = [
  {
    day: "Monday",
    optionA: { id: "menu-monday-a", name: "Chicken Achari", items: "2 Roti + Salad", tags: ["Rich", "Classic"], imageSrc: foodImages.chickenAchari, imageAlt: "Chicken achari in a tangy, spiced gravy served in a white bowl with roti and salad", price: 350 },
    optionB: { id: "menu-monday-b", name: "Daal Chawal", items: "Kachumber Salad", tags: ["Light", "Comfort"], imageSrc: foodImages.daalChawal, imageAlt: "Yellow tarka daal topped with ginger and dried red chilli beside a plate of white rice", price: 350 }
  },
  {
    day: "Tuesday",
    optionA: { id: "menu-tuesday-a", name: "Daal Mash", items: "2 Roti + Mint Raita", tags: ["Protein", "Homestyle"], imageSrc: foodImages.daalMash, imageAlt: "Thick homestyle lentils in a steel karahi garnished with fresh coriander", price: 350 },
    optionB: { id: "menu-tuesday-b", name: "Kabab Pulao", items: "Mint Raita + Salad", tags: ["Office Favorite", "Rice"], imageSrc: foodImages.kebabPulao, imageAlt: "Pulao rice topped with grilled kebabs and green chillies", price: 350 }
  },
  {
    day: "Wednesday",
    optionA: { id: "menu-wednesday-a", name: "Seasonal Sabzi", items: "2 Roti + Salad", tags: ["Vegetarian", "Balanced"], imageSrc: foodImages.seasonalSabzi, imageAlt: "Homestyle mixed vegetable sabzi with cauliflower, potato and peas on a white plate", price: 350 },
    optionB: { id: "menu-wednesday-b", name: "Haleem", items: "Naan/Roti + Salad", tags: ["Hearty", "Traditional"], imageSrc: foodImages.haleem, imageAlt: "Haleem in a dark bowl garnished with fried onions, ginger, green chilli and coriander", price: 350 }
  },
  {
    day: "Thursday",
    optionA: { id: "menu-thursday-a", name: "Kadhi Chawal", items: "Fresh Salad", tags: ["Comfort", "Rice"], imageSrc: foodImages.kariChawal, imageAlt: "Yellow kadhi with pakoras served beside white rice", price: 350 },
    optionB: { id: "menu-thursday-b", name: "Aloo Keema", items: "2 Roti + Salad", tags: ["Classic", "Filling"], imageSrc: foodImages.alooKeema, imageAlt: "Minced meat cooked with potato cubes and green chillies, with naan", price: 350 }
  },
  {
    day: "Friday",
    optionA: { id: "menu-friday-a", name: "Chicken Biryani", items: "Mint Raita + Salad", tags: ["Friday Special", "Popular"], imageSrc: foodImages.biryani, imageAlt: "Layered chicken biryani with saffron rice, mint and raita", price: 350 },
    optionB: { id: "menu-friday-b", name: "Chicken Pulao", items: "Raita + Salad", tags: ["Mild", "Team Friendly"], imageSrc: foodImages.chickenBiryani, imageAlt: "Whole-spice chicken pulao in a copper dish with raita and salad", price: 350 }
  },
  {
    day: "Saturday",
    optionA: { id: "menu-saturday-a", name: "Chicken Karahi", items: "2 Roti + Salad", tags: ["Premium", "Add-on"], imageSrc: foodImages.chickenKarahi, imageAlt: "Tomato chicken karahi with ginger and green chillies, with naan", price: 350 },
    optionB: { id: "menu-saturday-b", name: "Chana Pulao", items: "Raita + Salad", tags: ["Budget", "Add-on"], imageSrc: foodImages.chanaPulao, imageAlt: "Chana pulao: rice cooked with chickpeas and coriander", price: 350 },
    isAddon: true
  }
];

export const plans = [
  {
    name: "Single Meal",
    price: 350,
    cadence: "per meal",
    description: "Try one homemade office lunch before subscribing.",
    features: ["One lunch", "Office delivery", "WhatsApp confirmation"]
  },
  {
    name: "Weekly Office Plan",
    price: 1750,
    cadence: "5 working days",
    description: "Best for regular office lunch without daily decision fatigue.",
    features: ["Monday to Friday", "Two daily options", "Pause support", "Priority delivery"],
    highlighted: true
  },
  {
    name: "Monthly Subscription",
    price: 6500,
    cadence: "per month",
    description: "Best value for professionals who want daily ghar ka khana.",
    features: ["Approx. 20 lunches", "Weekly menu selection", "Order history", "Support included"]
  }
];
