import { useState } from "react";
import { HotelRoom, RoomStatus } from "@/types/bar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  X, Users, Building, Bed, Wifi, Car, Coffee, 
  Utensils, Tv, Wind, Shield, Eye, MapPin, Trash2 
} from "lucide-react";

interface RoomDetailDialogProps {
  room: HotelRoom;
  onClose: () => void;
  onUpdateStatus: (roomId: string, status: RoomStatus) => Promise<void>;
  onRemoveRoom: (roomId: string) => Promise<void>;
  canManage: boolean;
  formatPrice: (price: number) => string;
}

const statusColor: Record<RoomStatus, string> = {
  available: "bg-success/15 text-success border-success/30",
  occupied: "bg-destructive/15 text-destructive border-destructive/30",
  reserved: "bg-warning/15 text-warning border-warning/30",
  maintenance: "bg-blue/15 text-blue-600 border-blue/30",
  out_of_order: "bg-gray/15 text-gray-600 border-gray/30",
  cleaning: "bg-muted text-muted-foreground border-border/30",
};

const AMENITY_ICONS: Record<string, any> = {
  "WiFi": Wifi,
  "AC": Wind,
  "TV": Tv,
  "Minibar": Coffee,
  "Safe": Shield,
  "Balcony": Eye,
  "Ocean View": Eye,
  "City View": Eye,
  "Parking": Car,
  "Room Service": Utensils,
};

export function RoomDetailDialog({ 
  room, 
  onClose, 
  onUpdateStatus, 
  onRemoveRoom, 
  canManage,
  formatPrice 
}: RoomDetailDialogProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleStatusUpdate = async (status: RoomStatus) => {
    if (!canManage) return;
    
    setIsUpdating(true);
    try {
      await onUpdateStatus(room.id, status);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemove = async () => {
    if (!canManage) return;
    
    if (confirm(`Remove room ${room.number}? This action cannot be undone.`)) {
      try {
        await onRemoveRoom(room.id);
        onClose();
      } catch (error) {
        // Error handling is done in the parent component
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-foreground">Room {room.number}</h2>
              <Badge className={statusColor[room.status]}>
                {room.status.replace('_', ' ')}
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Building className="h-4 w-4" />
                <span>Floor {room.floor}</span>
              </div>
              <div className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                <span>Up to {room.capacity} guests</span>
              </div>
              <div className="flex items-center gap-1">
                <Bed className="h-4 w-4" />
                <span>{room.type}</span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {room.name && (
          <div>
            <h3 className="font-semibold text-lg text-foreground">{room.name}</h3>
          </div>
        )}

        {room.description && (
          <div>
            <h4 className="font-medium text-foreground mb-2">Description</h4>
            <p className="text-muted-foreground">{room.description}</p>
          </div>
        )}

        {room.pricePerNight && (
          <div>
            <h4 className="font-medium text-foreground mb-2">Rate</h4>
            <p className="text-2xl font-bold text-primary">
              {formatPrice(room.pricePerNight)}
              <span className="text-sm font-normal text-muted-foreground">/night</span>
            </p>
          </div>
        )}

        {room.amenities && room.amenities.length > 0 && (
          <div>
            <h4 className="font-medium text-foreground mb-3">Amenities</h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {room.amenities.map((amenity) => {
                const IconComponent = AMENITY_ICONS[amenity];
                return (
                  <div key={amenity} className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
                    {IconComponent ? (
                      <IconComponent className="h-4 w-4 text-primary" />
                    ) : (
                      <div className="h-4 w-4 rounded-full bg-primary/20" />
                    )}
                    <span className="text-sm">{amenity}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {canManage && (
          <div className="space-y-4 pt-4 border-t">
            <div>
              <h4 className="font-medium text-foreground mb-3">Room Status</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {(["available", "occupied", "reserved", "maintenance", "out_of_order"] as RoomStatus[]).map((status) => {
                  const isActive = room.status === status;
                  return (
                    <Button
                      key={status}
                      variant={isActive ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleStatusUpdate(status)}
                      disabled={isUpdating || isActive}
                      className="justify-start"
                    >
                      {status.replace('_', ' ')}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="destructive"
                onClick={handleRemove}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Remove Room
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}