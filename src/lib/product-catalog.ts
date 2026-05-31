import { DrinkCategory } from "@/types/bar";
import ugandanCatalog from "@/assets/ugandan_products_catalog.json";

export interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  image: string;
  description: string;
  variants: Array<{
    id: string;
    size: string;
    unit: string;
    suggested_price: number;
  }>;
  tags: string[];
  is_alcoholic: boolean;
}

export interface ImportableProduct {
  name: string;
  category: DrinkCategory;
  price: number;
  description: string;
  image: string;
  abv?: number;
  available: boolean;
  popular: boolean;
}

// Mapping from catalog categories to app categories
export const CATEGORY_MAPPING: Record<string, DrinkCategory> = {
  beers: "Beer",
  spirits: "Spirits", 
  wines: "Wine",
  cocktails: "Cocktails",
  soft_drinks: "Soft Drinks",
  water: "Soft Drinks",
  juices: "Soft Drinks", 
  hot_drinks: "Soft Drinks",
  main_meals: "Snacks",
  meat_protein: "Snacks",
  fast_food: "Snacks",
  snacks: "Snacks",
  local_delicacies: "Snacks",
  breakfast: "Snacks",
};

// Emoji mapping for different product types
export const PRODUCT_EMOJI_MAPPING: Record<string, string> = {
  // Beers
  beers: "🍺",
  // Spirits
  spirits: "🥃",
  // Wines  
  wines: "🍷",
  // Cocktails
  cocktails: "🍹",
  // Soft drinks
  soft_drinks: "🥤",
  water: "💧",
  juices: "🧃",
  hot_drinks: "☕",
  // Food
  main_meals: "🍽️",
  meat_protein: "🍖",
  fast_food: "🍔",
  snacks: "🥜",
  local_delicacies: "🍲",
  breakfast: "🍳",
};

/**
 * Get all products from the catalog
 */
export function getCatalogProducts(): CatalogProduct[] {
  return ugandanCatalog.products as CatalogProduct[];
}

/**
 * Get all categories from the catalog
 */
export function getCatalogCategories() {
  return ugandanCatalog.categories.map(cat => ({
    id: cat.id,
    name: cat.name,
    icon: cat.icon,
    display_order: cat.display_order,
    productCount: ugandanCatalog.products.filter(p => p.category === cat.id).length
  }));
}

/**
 * Get popular/recommended products for quick setup
 */
export function getRecommendedProducts(): CatalogProduct[] {
  const products = getCatalogProducts();
  
  // Get popular products from each major category
  const recommendations: CatalogProduct[] = [];
  
  // Popular beers
  recommendations.push(
    ...products.filter(p => 
      p.category === "beers" && 
      (p.tags.includes("popular") || p.tags.includes("bestseller") || p.tags.includes("local"))
    ).slice(0, 3)
  );
  
  // Popular spirits
  recommendations.push(
    ...products.filter(p => 
      p.category === "spirits" && 
      (p.tags.includes("popular") || p.tags.includes("local"))
    ).slice(0, 2)
  );
  
  // Essential soft drinks
  recommendations.push(
    ...products.filter(p => 
      p.category === "soft_drinks" && 
      (p.tags.includes("popular") || p.name.includes("Coca-Cola") || p.name.includes("Fanta"))
    ).slice(0, 3)
  );
  
  // Water
  recommendations.push(
    ...products.filter(p => p.category === "water").slice(0, 1)
  );
  
  // Popular juices
  recommendations.push(
    ...products.filter(p => 
      p.category === "juices" && 
      (p.tags.includes("popular") || p.tags.includes("local"))
    ).slice(0, 2)
  );
  
  return recommendations;
}

/**
 * Convert catalog products to importable format
 */
export function convertToImportableProducts(
  catalogProducts: CatalogProduct[],
  selectedVariants: Map<string, string> = new Map(),
  customPrices: Map<string, number> = new Map()
): ImportableProduct[] {
  return catalogProducts.map(product => {
    // Get selected variant or default to first one
    const variantId = selectedVariants.get(product.id);
    const selectedVariant = variantId 
      ? product.variants.find(v => v.id === variantId)
      : product.variants[0];
    
    if (!selectedVariant) {
      throw new Error(`No variant found for product ${product.name}`);
    }
    
    // Use custom price if set, otherwise use suggested price
    const price = customPrices.get(product.id) || selectedVariant.suggested_price;
    
    // Determine ABV for alcoholic products
    let abv: number | undefined;
    if (product.is_alcoholic) {
      // Set default ABV based on category
      switch (product.category) {
        case "beers":
          abv = 5;
          break;
        case "spirits":
          abv = 40;
          break;
        case "wines":
          abv = 12;
          break;
        case "cocktails":
          abv = 15;
          break;
        default:
          abv = 5;
      }
    }
    
    return {
      name: `${product.name} (${selectedVariant.size})`,
      category: CATEGORY_MAPPING[product.category] || "Snacks",
      price,
      description: product.description,
      image: PRODUCT_EMOJI_MAPPING[product.category] || "🍽️",
      abv,
      available: true,
      popular: product.tags.includes("popular") || product.tags.includes("bestseller"),
    };
  });
}

/**
 * Get starter pack - essential products for a new bar
 */
export function getStarterPack(): CatalogProduct[] {
  const products = getCatalogProducts();
  
  const essentials = [
    // Must-have beers
    "beer_001", // Nile Special
    "beer_002", // Bell Lager
    
    // Essential spirits
    "spirit_001", // Uganda Waragi
    
    // Basic soft drinks
    "soft_001", // Coca-Cola
    "soft_002", // Fanta Orange
    "soft_004", // Sprite
    
    // Water
    "water_001", // Rwenzori Water
    
    // Popular juice
    "juice_002", // Passion Fruit Juice
    
    // Hot drink
    "hot_001", // African Tea
  ];
  
  return products.filter(p => essentials.includes(p.id));
}

/**
 * Search products by name, description, or tags
 */
export function searchProducts(query: string): CatalogProduct[] {
  if (!query.trim()) return getCatalogProducts();
  
  const products = getCatalogProducts();
  const searchTerm = query.toLowerCase();
  
  return products.filter(product =>
    product.name.toLowerCase().includes(searchTerm) ||
    product.description.toLowerCase().includes(searchTerm) ||
    product.tags.some(tag => tag.toLowerCase().includes(searchTerm))
  );
}

/**
 * Get products by category
 */
export function getProductsByCategory(categoryId: string): CatalogProduct[] {
  const products = getCatalogProducts();
  return products.filter(p => p.category === categoryId);
}