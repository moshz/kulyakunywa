import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Search, ShoppingCart, Check, Plus, AlertCircle, Info } from "lucide-react";
import { DrinkCategory } from "@/types/bar";
import { useTenant } from "@/context/TenantContext";
import { toast } from "sonner";
import ugandanCatalog from "@/assets/ugandan_products_catalog.json";

interface CatalogProduct {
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

interface SelectedProduct extends CatalogProduct {
  selectedVariant: CatalogProduct['variants'][0];
  customPrice?: number;
  enabled: boolean;
}

const CATEGORY_MAPPING: Record<string, DrinkCategory> = {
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

interface ProductCatalogImportProps {
  onImport: (products: Array<{
    name: string;
    category: DrinkCategory;
    price: number;
    description: string;
    image: string;
    abv?: number;
    available: boolean;
    popular: boolean;
  }>) => void;
  onSkip: () => void;
}

export default function ProductCatalogImport({ onImport, onSkip }: ProductCatalogImportProps) {
  const { currentTenant } = useTenant();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProducts, setSelectedProducts] = useState<Map<string, SelectedProduct>>(new Map());
  const [showSelected, setShowSelected] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Tenant isolation check
  if (!currentTenant) {
    return (
      <Card className="p-6 text-center">
        <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">No Business Selected</h3>
        <p className="text-muted-foreground mb-4">
          Please select or create a business before importing products.
        </p>
        <Button onClick={onSkip}>Go Back</Button>
      </Card>
    );
  }

  const categories = useMemo(() => {
    const cats = ugandanCatalog.categories.map(cat => ({
      id: cat.id,
      name: cat.name,
      count: ugandanCatalog.products.filter(p => p.category === cat.id).length
    }));
    return [{ id: "all", name: "All Categories", count: ugandanCatalog.products.length }, ...cats];
  }, []);

  const filteredProducts = useMemo(() => {
    let products = ugandanCatalog.products as CatalogProduct[];
    
    if (selectedCategory !== "all") {
      products = products.filter(p => p.category === selectedCategory);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      products = products.filter(p => 
        p.name.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term) ||
        p.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }
    
    return products;
  }, [searchTerm, selectedCategory]);

  const handleProductToggle = (product: CatalogProduct, checked: boolean) => {
    const newSelected = new Map(selectedProducts);
    
    if (checked) {
      // Select the first variant by default
      const defaultVariant = product.variants[0];
      newSelected.set(product.id, {
        ...product,
        selectedVariant: defaultVariant,
        enabled: true,
      });
    } else {
      newSelected.delete(product.id);
    }
    
    setSelectedProducts(newSelected);
  };

  const handleVariantChange = (productId: string, variantId: string) => {
    const selected = selectedProducts.get(productId);
    if (!selected) return;
    
    const variant = selected.variants.find(v => v.id === variantId);
    if (!variant) return;
    
    const newSelected = new Map(selectedProducts);
    newSelected.set(productId, {
      ...selected,
      selectedVariant: variant,
      customPrice: undefined, // Reset custom price when variant changes
    });
    setSelectedProducts(newSelected);
  };

  const handlePriceChange = (productId: string, price: number) => {
    const selected = selectedProducts.get(productId);
    if (!selected) return;
    
    const newSelected = new Map(selectedProducts);
    newSelected.set(productId, {
      ...selected,
      customPrice: price,
    });
    setSelectedProducts(newSelected);
  };

  const handleImport = async () => {
    if (!currentTenant) {
      toast.error("No business selected");
      return;
    }

    setIsImporting(true);
    
    try {
      const productsToImport = Array.from(selectedProducts.values()).map(product => ({
        name: `${product.name} (${product.selectedVariant.size})`,
        category: CATEGORY_MAPPING[product.category] || "Snacks",
        price: product.customPrice || product.selectedVariant.suggested_price,
        description: product.description,
        image: "🍹", // Default emoji, could be enhanced with proper mapping
        abv: product.is_alcoholic ? 5 : undefined, // Default ABV for alcoholic drinks
        available: product.enabled,
        popular: product.tags.includes("popular") || product.tags.includes("bestseller"),
        // Tenant isolation metadata
        tenantId: currentTenant.id,
        importSource: 'ugandan_catalog',
        importBatchId: `batch_${Date.now()}`,
      }));
      
      // Show import progress
      toast.info(`Importing ${productsToImport.length} products for ${currentTenant.name}...`);
      
      await onImport(productsToImport);
      
      toast.success(`Successfully imported ${productsToImport.length} products to ${currentTenant.name}'s menu!`);
    } catch (error) {
      console.error('Import failed:', error);
      toast.error("Failed to import products. Please try again.");
    } finally {
      setIsImporting(false);
    }
  };

  const selectedCount = selectedProducts.size;
  const totalValue = Array.from(selectedProducts.values()).reduce(
    (sum, product) => sum + (product.customPrice || product.selectedVariant.suggested_price),
    0
  );

  return (
    <div className="space-y-6">
      {/* Tenant Context Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 mt-0.5" />
        <div>
          <h4 className="font-medium text-blue-900">Importing for {currentTenant.name}</h4>
          <p className="text-sm text-blue-700">
            Products will be added to your business menu and will only be visible to your staff and customers.
          </p>
        </div>
      </div>

      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Import Products from Catalog</h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Choose from our curated catalog of popular Ugandan products. You can adjust prices and add custom items later.
        </p>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 rounded-md border border-input bg-background text-sm"
          >
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.count})
              </option>
            ))}
          </select>
          <Button
            variant={showSelected ? "default" : "outline"}
            onClick={() => setShowSelected(!showSelected)}
            className="gap-2"
          >
            <ShoppingCart className="h-4 w-4" />
            Selected ({selectedCount})
          </Button>
        </div>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto">
        {(showSelected ? Array.from(selectedProducts.values()) : filteredProducts).map((product) => {
          const isSelected = selectedProducts.has(product.id);
          const selectedProduct = selectedProducts.get(product.id);
          
          return (
            <Card key={product.id} className={`p-4 ${isSelected ? 'ring-2 ring-primary' : ''}`}>
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={(checked) => handleProductToggle(product, checked as boolean)}
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <h3 className="font-medium text-sm">{product.name}</h3>
                    <p className="text-xs text-muted-foreground">{product.description}</p>
                  </div>
                  
                  {product.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {product.tags.slice(0, 3).map(tag => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  
                  {isSelected && selectedProduct && (
                    <div className="space-y-2 pt-2 border-t">
                      {/* Variant Selection */}
                      {product.variants.length > 1 && (
                        <div>
                          <label className="text-xs text-muted-foreground">Size</label>
                          <select
                            value={selectedProduct.selectedVariant.id}
                            onChange={(e) => handleVariantChange(product.id, e.target.value)}
                            className="w-full text-xs p-1 rounded border"
                          >
                            {product.variants.map(variant => (
                              <option key={variant.id} value={variant.id}>
                                {variant.size} - UGX {variant.suggested_price.toLocaleString()}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      
                      {/* Price Adjustment */}
                      <div>
                        <label className="text-xs text-muted-foreground">Price (UGX)</label>
                        <Input
                          type="number"
                          value={selectedProduct.customPrice || selectedProduct.selectedVariant.suggested_price}
                          onChange={(e) => handlePriceChange(product.id, parseInt(e.target.value) || 0)}
                          className="text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Summary and Actions */}
      <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
        <div>
          <p className="font-medium">{selectedCount} products selected</p>
          <p className="text-sm text-muted-foreground">
            Total menu value: UGX {totalValue.toLocaleString()}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onSkip} disabled={isImporting}>
            Skip for now
          </Button>
          <Button onClick={handleImport} disabled={selectedCount === 0 || isImporting} className="gap-2">
            <Check className="h-4 w-4" />
            {isImporting ? "Importing..." : `Import ${selectedCount} products`}
          </Button>
        </div>
      </div>
    </div>
  );
}