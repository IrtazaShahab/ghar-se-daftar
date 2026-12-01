"use client";

import { useState, useCallback, memo } from "react";
import { FoodCard } from "@/components/ui/food-card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { SlidingTabsList, SlidingTabsTrigger } from "@/components/ui/sliding-tabs";
import type { PublicMenuDay, PublicMenuOption } from "@/lib/menu/public-menu";
import type { DishPresentation } from "@/lib/menu/presentation";
import { useCart } from "@/store/cart";
import { useCartDrawer } from "@/components/providers/root-providers";

/** A database menu day with each dish's photo and tags (see components/marketing/weekly-menu.tsx). */
export type MenuDayView = Omit<PublicMenuDay, "options"> & { options: Array<PublicMenuOption & DishPresentation> };

function MenuDayTabsComponent({ days }: { days: MenuDayView[] }) {
  const [selectedDay, setSelectedDay] = useState("0");
  const { dispatch } = useCart();
  const { openCart } = useCartDrawer();

  const handleAddToCart = useCallback((day: MenuDayView, option: MenuDayView["options"][number]) => {
    // Only the id and quantity are trusted at checkout; the price here is for display.
    dispatch({
      type: "ADD_ITEM",
      payload: {
        menuOptionId: option.id,
        day: day.dayName,
        name: option.name,
        items: option.items,
        price: option.price,
        quantity: 1,
        imageSrc: option.imageSrc,
      },
    });
    // Open cart drawer after adding item
    openCart();
  }, [dispatch, openCart]);

  return (
    <Tabs value={selectedDay} onValueChange={setSelectedDay} className="w-full gap-0">
      {/* Day selector: one pill glides between days (see SlidingTabsList). */}
      <div className="menu-tabs-scroll mb-8 overflow-x-auto pb-1 md:mb-10">
        <SlidingTabsList
          value={selectedDay}
          aria-label="Choose a menu day"
          className="min-w-max gap-1 rounded-[28px] border border-border/80 bg-white/55 p-1.5 shadow-[0_12px_30px_rgba(42,37,27,0.06)] backdrop-blur-sm md:w-full md:min-w-0 md:justify-between md:gap-2"
        >
          {days.map((day, index) => (
            <SlidingTabsTrigger key={day.id} value={String(index)}>
              <span>{day.dayName}</span>
              {day.isAddon ? (
                <span className="ml-1.5 rounded-full bg-current/10 px-1.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.08em] opacity-75 md:text-[10px]">
                  Add-on
                </span>
              ) : null}
            </SlidingTabsTrigger>
          ))}
        </SlidingTabsList>
      </div>

      {/* Food options: cards fade/slide in when the day changes (.menu-panel-enter). */}
      {days.map((day, index) => (
        <TabsContent key={day.id} value={String(index)} className="menu-panel-enter grid gap-5 md:grid-cols-2">
          {day.options.length === 0 ? (
            <p className="glass-card rounded-[26px] p-6 text-center text-muted md:col-span-2">No dishes are listed for {day.dayName} yet.</p>
          ) : null}
          {day.options.map((option) => (
            <FoodCard
              key={option.id}
              name={option.name}
              items={option.items}
              description={option.description}
              tags={option.tags}
              price={option.price}
              imageSrc={option.imageSrc}
              imageAlt={option.imageAlt}
              unavailable={!option.isAvailable}
              onSelect={option.isAvailable ? () => handleAddToCart(day, option) : undefined}
              selectLabel="Add to Cart"
            />
          ))}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export const MenuDayTabs = memo(MenuDayTabsComponent);
