import { weeklyMenu } from "@/data/menu";

/**
 * Photos and tags for the website menu cards. The database has no image
 * column, so they are matched by dish NAME (not row id): renaming a dish in
 * Admin → Menu to something without a photo shows the neutral placeholder
 * instead of the old dish's photo. Names, prices, items and availability
 * always come from the database.
 */

export type DishPresentation = { imageSrc?: string; imageAlt?: string; tags: string[] };

function normalize(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Common alternative spellings of the same dish. */
const ALIASES: Record<string, string> = {
  "kebab pulao": "kabab pulao",
  "dal chawal": "daal chawal",
  "dal mash": "daal mash",
  "daal maash": "daal mash",
  "kari chawal": "kadhi chawal",
  "kadi chawal": "kadhi chawal",
  "chana pulav": "chana pulao",
  "chicken pulav": "chicken pulao"
};

const BY_NAME = new Map<string, DishPresentation>(
  weeklyMenu
    .flatMap((day) => [day.optionA, day.optionB])
    .map((option) => [normalize(option.name), { imageSrc: option.imageSrc, imageAlt: option.imageAlt, tags: option.tags }])
);

export function dishPresentation(name: string, isAddonDay = false): DishPresentation {
  const key = normalize(name);
  return BY_NAME.get(ALIASES[key] ?? key) ?? { tags: isAddonDay ? ["Add-on"] : [] };
}
