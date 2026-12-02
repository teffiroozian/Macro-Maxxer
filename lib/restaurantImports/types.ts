import type { RestaurantIndexEntry } from "../../types/restaurant";
import type { RestaurantMenu } from "../../types/menu";
import type { IdRegistry } from "../../scripts/pipeline/ids";

// One atomic catalog file carries identity, menu and stable IDs together.
export type ImportedRestaurant = {
  entry: RestaurantIndexEntry;
  menu: RestaurantMenu;
  registry: IdRegistry;
  reviewSha256: string;
  knownGaps: Array<{ name: string; reasons: string[]; level?: 1 | 2 | 3 }>;
  levels?: Partial<Record<1 | 2 | 3, { reviewSha256: string; covered: string[] }>>;
  sampledLocation: { label: string; locationUrl: string };
};
export type ImportedCatalog = { version: 1; restaurants: ImportedRestaurant[] };
