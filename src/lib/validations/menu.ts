import { z } from "zod";

/** Admin → Menu: one dish. Prices are whole PKR, the same unit checkout charges. */
export const menuOptionSchema = z.object({
  name: z.string().trim().min(2, "Enter the dish name.").max(80, "Keep the dish name under 80 characters."),
  items: z.string().trim().min(2, "Enter what comes with the dish, e.g. 2 Roti + Salad.").max(160, "Keep this under 160 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Keep the description under 500 characters.")
    .transform((value) => value || null),
  price: z.coerce
    .number({ invalid_type_error: "Enter the price in rupees." })
    .int("Use whole rupees.")
    .min(1, "Enter a price above zero.")
    .max(100_000, "That price looks too high."),
  isAvailable: z.boolean()
});

export type MenuOptionInput = z.infer<typeof menuOptionSchema>;

export function readMenuOptionForm(formData: FormData) {
  return menuOptionSchema.safeParse({
    name: formData.get("name") ?? "",
    items: formData.get("items") ?? "",
    description: formData.get("description") ?? "",
    price: formData.get("price") ?? "",
    isAvailable: formData.get("isAvailable") === "on"
  });
}
