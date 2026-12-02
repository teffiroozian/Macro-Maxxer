"use client";
import { useEffect, useState } from "react";
import { getAllRestaurants, getRestaurantData } from "@/lib/restaurants";
import { loadSearchIndex, type SearchIndexEntry } from "@/lib/search/searchIndex";
import type { MenuItem } from "@/types/menu";
import type { RestaurantData, RestaurantIndexEntry } from "@/types/restaurant";
import { IDS } from "./ids";

export type Fixtures = {
  cfa: RestaurantData; mcd: RestaurantData; sbux: RestaurantData;
  index: SearchIndexEntry[]; restaurants: RestaurantIndexEntry[];
  item: (key: keyof typeof IDS) => MenuItem;
  noData: MenuItem;
};

export async function loadFixtures(): Promise<Fixtures> {
  const [cfa, mcd, sbux, index] = await Promise.all([getRestaurantData("chickfila"), getRestaurantData("mcdonalds"), getRestaurantData("starbucks"), loadSearchIndex()]);
  if (!cfa || !mcd || !sbux) throw new Error("Showcase sample restaurants are missing");
  const all = [...cfa.items, ...mcd.items, ...sbux.items];
  const item = (key: keyof typeof IDS) => {
    const found = all.find((i) => i.id === IDS[key]);
    if (!found) throw new Error(`Showcase sample item ${key} is missing`);
    return found;
  };
  const noData = { ...item("sandwich"), id: "showcase-no-data", name: "Item with missing nutrition and no photo", image: "", variants: undefined, nutrition: { calories: 420, protein: 28 } } as unknown as MenuItem;
  return { cfa, mcd, sbux, index, restaurants: getAllRestaurants(), item, noData };
}

export function useFixtures() {
  const [state, setState] = useState<{ data?: Fixtures; error?: string }>({});
  useEffect(() => { loadFixtures().then((data) => setState({ data }), (e: Error) => setState({ error: e.message })); }, []);
  return state;
}
