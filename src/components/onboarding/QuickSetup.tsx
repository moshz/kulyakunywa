import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, Clock, CheckCircle, ArrowRight } from "lucide-react";
import { getStarterPack, getRecommendedProducts, convertToImportableProducts } from "@/lib/product-catalog";
import { DrinkCategory } from "@/types/bar";

interface QuickSetupProps {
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
  onCustomSetup: () => void;
}

export default function QuickSetup({ onImport, onCustomSetup }: QuickSetupProps) {
  const [selectedPack, setSelectedPack] = useState<"starter" | "recommended" | null>(null);
  
  const starterPack = getStarterPack();
  const recommendedPack = getRecommendedProducts();
  
  const handleQuickImport = (packType: "starter" | "recommended") => {
    const products = packType === "starter" ? starterPack : recommendedPack;
    const importableProducts = convertToImportableProducts(products);
    onImport(importableProducts);
  };
  
  const starterValue = starterPack.reduce((sum, product) => 
    sum + (product.variants[0]?.suggested_price || 0), 0
  );
  
  const recommendedValue = recommendedPack.reduce((sum, product) => 
    sum + (product.variants[0]?.suggested_price || 0), 0
  );

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Zap className="h-5 w-5 text-primary" />
          <h2 className="text-2xl font-semibold">Quick Setup</h2>
        </div>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Get started instantly with our curated product packs, or customize your own selection.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Starter Pack */}
        <Card className={`p-6 cursor-pointer transition-all ${
          selectedPack === "starter" ? "ring-2 ring-primary bg-primary/5" : "hover:border-primary/40"
        }`} onClick={() => setSelectedPack("starter")}>
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  Essential Pack
                  <Badge variant="secondary" className="text-xs">
                    <Clock className="h-3 w-3 mr-1" />
                    30 seconds
                  </Badge>
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Perfect for small bars and quick launches
                </p>
              </div>
              {selectedPack === "starter" && (
                <CheckCircle className="h-5 w-5 text-primary" />
              )}
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Products:</span>
                <span className="font-medium">{starterPack.length} items</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Menu value:</span>
                <span className="font-medium">UGX {starterValue.toLocaleString()}</span>
              </div>
            </div>
            
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Includes:</p>
              <div className="flex flex-wrap gap-1">
                {starterPack.slice(0, 6).map(product => (
                  <Badge key={product.id} variant="outline" className="text-xs">
                    {product.name}
                  </Badge>
                ))}
                {starterPack.length > 6 && (
                  <Badge variant="outline" className="text-xs">
                    +{starterPack.length - 6} more
                  </Badge>
                )}
              </div>
            </div>
            
            {selectedPack === "starter" && (
              <Button 
                onClick={(e) => {
                  e.stopPropagation();
                  handleQuickImport("starter");
                }}
                className="w-full gap-2"
              >
                Import Essential Pack <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>

        {/* Recommended Pack */}
        <Card className={`p-6 cursor-pointer transition-all ${
          selectedPack === "recommended" ? "ring-2 ring-primary bg-primary/5" : "hover:border-primary/40"
        }`} onClick={() => setSelectedPack("recommended")}>
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  Popular Pack
                  <Badge className="text-xs">
                    Recommended
                  </Badge>
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Comprehensive selection for full-service bars
                </p>
              </div>
              {selectedPack === "recommended" && (
                <CheckCircle className="h-5 w-5 text-primary" />
              )}
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Products:</span>
                <span className="font-medium">{recommendedPack.length} items</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Menu value:</span>
                <span className="font-medium">UGX {recommendedValue.toLocaleString()}</span>
              </div>
            </div>
            
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Includes:</p>
              <div className="flex flex-wrap gap-1">
                {recommendedPack.slice(0, 6).map(product => (
                  <Badge key={product.id} variant="outline" className="text-xs">
                    {product.name}
                  </Badge>
                ))}
                {recommendedPack.length > 6 && (
                  <Badge variant="outline" className="text-xs">
                    +{recommendedPack.length - 6} more
                  </Badge>
                )}
              </div>
            </div>
            
            {selectedPack === "recommended" && (
              <Button 
                onClick={(e) => {
                  e.stopPropagation();
                  handleQuickImport("recommended");
                }}
                className="w-full gap-2"
              >
                Import Popular Pack <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Custom Setup Option */}
      <div className="text-center">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">or</span>
          </div>
        </div>
        
        <div className="mt-6">
          <Button variant="outline" onClick={onCustomSetup} className="gap-2">
            Browse Full Catalog
            <span className="text-xs text-muted-foreground ml-1">(2-3 minutes)</span>
          </Button>
        </div>
      </div>

      {/* Benefits */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
            <Zap className="h-4 w-4" />
          </div>
          <h4 className="text-sm font-medium">Instant Setup</h4>
          <p className="text-xs text-muted-foreground">
            Start serving customers in under a minute
          </p>
        </div>
        <div className="text-center space-y-2">
          <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
            <CheckCircle className="h-4 w-4" />
          </div>
          <h4 className="text-sm font-medium">Proven Products</h4>
          <p className="text-xs text-muted-foreground">
            Popular items with market-tested pricing
          </p>
        </div>
        <div className="text-center space-y-2">
          <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto">
            <ArrowRight className="h-4 w-4" />
          </div>
          <h4 className="text-sm font-medium">Easy to Expand</h4>
          <p className="text-xs text-muted-foreground">
            Add more products anytime from the menu
          </p>
        </div>
      </div>
    </div>
  );
}