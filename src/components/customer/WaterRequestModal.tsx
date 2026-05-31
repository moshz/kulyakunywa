import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Droplet, Minus, Plus, X } from "lucide-react";

interface WaterRequestModalProps {
  open: boolean;
  onClose: () => void;
  onRequest: (quantity: number) => void;
}

export function WaterRequestModal({ open, onClose, onRequest }: WaterRequestModalProps) {
  const [quantity, setQuantity] = useState(1);

  if (!open) return null;

  const handleRequest = () => {
    onRequest(quantity);
    onClose();
    setQuantity(1); // Reset for next time
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/30 backdrop-blur-sm" onClick={onClose}>
      <Card 
        className="w-full max-w-sm bg-card border border-border shadow-xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplet className="h-5 w-5 text-blue-500" />
            <h3 className="text-lg font-semibold text-foreground">Request Water</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            How many bottles of water would you like?
          </p>

          <div className="flex items-center justify-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="h-10 w-10 p-0"
            >
              <Minus className="h-4 w-4" />
            </Button>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-foreground">{quantity}</div>
              <div className="text-xs text-muted-foreground">bottle{quantity !== 1 ? 's' : ''}</div>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => setQuantity(quantity + 1)}
              className="h-10 w-10 p-0"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleRequest} className="flex-1 gap-2">
              <Droplet className="h-4 w-4" />
              Request {quantity} bottle{quantity !== 1 ? 's' : ''}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}