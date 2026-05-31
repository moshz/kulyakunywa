import { useState } from "react";
import { toast } from "sonner";
import { DrinkCategory } from "@/types/bar";

interface ImportableProduct {
  name: string;
  category: DrinkCategory;
  price: number;
  description: string;
  image: string;
  abv?: number;
  available: boolean;
  popular: boolean;
}

export function useProductImport() {
  const [isImporting, setIsImporting] = useState(false);

  const importProducts = async (
    products: ImportableProduct[],
    addDrink: (product: Omit<any, "id">) => void | Promise<void>
  ) => {
    setIsImporting(true);
    
    try {
      let successCount = 0;
      let errorCount = 0;
      
      for (const product of products) {
        try {
          // Handle both sync and async addDrink functions
          const result = addDrink(product);
          if (result instanceof Promise) {
            await result;
          }
          successCount++;
        } catch (error) {
          console.error(`Failed to import ${product.name}:`, error);
          errorCount++;
        }
      }
      
      if (successCount > 0) {
        toast.success(`Successfully imported ${successCount} products!`);
      }
      
      if (errorCount > 0) {
        toast.error(`Failed to import ${errorCount} products`);
      }
      
      return { successCount, errorCount };
    } catch (error) {
      toast.error("Failed to import products");
      throw error;
    } finally {
      setIsImporting(false);
    }
  };

  return {
    importProducts,
    isImporting,
  };
}