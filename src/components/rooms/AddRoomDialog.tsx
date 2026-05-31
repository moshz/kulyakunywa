import { useState } from "react";
import { useRooms } from "@/hooks/use-rooms";
import { useSubscription } from "@/context/SubscriptionContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X, Plus, Minus } from "lucide-react";
import { HotelRoom, RoomStatus } from "@/types/bar";

interface AddRoomDialogProps {
  onClose: () => void;
  addRoom: (roomData: Omit<HotelRoom, 'id'>) => void;
  onUpdateRoom?: (roomId: string, updates: Partial<HotelRoom>) => void;
  editRoom?: HotelRoom;
  onFloorLimitHit?: () => void;
}

const ROOM_TYPES = [
  "Standard",
  "Deluxe",
  "Suite",
  "Executive",
  "Presidential",
  "Family",
  "Twin",
  "Single",
  "Double",
  "Penthouse"
];

const COMMON_AMENITIES = [
  "WiFi",
  "AC",
  "TV",
  "Minibar",
  "Safe",
  "Balcony",
  "Ocean View",
  "City View",
  "Jacuzzi",
  "Kitchenette",
  "Work Desk",
  "Coffee Machine",
  "Room Service",
  "Laundry Service"
];

export function AddRoomDialog({ onClose, addRoom, onUpdateRoom, editRoom, onFloorLimitHit }: AddRoomDialogProps) {
  const { rooms } = useRooms();
  const { withinLimit } = useSubscription();
  const isEditing = !!editRoom;
  
  const [number, setNumber] = useState(editRoom?.number ?? "");
  const [name, setName] = useState(editRoom?.name ?? "");
  const [type, setType] = useState(editRoom?.type ?? "Standard");
  const [customType, setCustomType] = useState("");
  const [floor, setFloor] = useState(editRoom?.floor ?? 1);
  const [capacity, setCapacity] = useState(editRoom?.capacity ?? 2);
  const [pricePerNight, setPricePerNight] = useState<number | "">(editRoom?.pricePerNight ?? "");
  const [description, setDescription] = useState(editRoom?.description ?? "");
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(editRoom?.amenities ?? []);
  const [customAmenity, setCustomAmenity] = useState("");

  const finalType = type === "__custom__" ? customType.trim() : type;

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities(prev => 
      prev.includes(amenity) 
        ? prev.filter(a => a !== amenity)
        : [...prev, amenity]
    );
  };

  const addCustomAmenity = () => {
    if (customAmenity.trim() && !selectedAmenities.includes(customAmenity.trim())) {
      setSelectedAmenities(prev => [...prev, customAmenity.trim()]);
      setCustomAmenity("");
    }
  };

  const removeAmenity = (amenity: string) => {
    setSelectedAmenities(prev => prev.filter(a => a !== amenity));
  };

  const handleSubmit = () => {
    if (!number.trim() || !finalType) return;

    if (!isEditing) {
      const existingFloors = new Set(rooms.map(r => r.floor));
      const isNewFloor = !existingFloors.has(floor);
      if (isNewFloor && !withinLimit("floors", existingFloors.size)) {
        onFloorLimitHit?.();
        return;
      }
    }

    const roomData = {
      number: number.trim(),
      name: name.trim() || undefined,
      type: finalType,
      status: (editRoom?.status ?? "available") as RoomStatus,
      floor,
      capacity,
      amenities: selectedAmenities.length > 0 ? selectedAmenities : undefined,
      pricePerNight: typeof pricePerNight === "number" ? pricePerNight : undefined,
      description: description.trim() || undefined,
    };

    if (isEditing && onUpdateRoom && editRoom) {
      onUpdateRoom(editRoom.id, roomData);
    } else {
      addRoom(roomData);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">{isEditing ? "Edit Room" : "Add New Room"}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="room-number">Room Number *</Label>
            <Input
              id="room-number"
              placeholder="e.g., 101, 201A, Presidential Suite"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="room-name">Room Name (Optional)</Label>
            <Input
              id="room-name"
              placeholder="e.g., Ocean View Suite"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="room-type">Room Type *</Label>
            <select 
              id="room-type"
              value={type} 
              onChange={(e) => setType(e.target.value)} 
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
              <option value="__custom__">+ Custom type...</option>
            </select>
            {type === "__custom__" && (
              <Input
                placeholder="Enter custom room type"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                autoFocus
              />
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="floor">Floor *</Label>
            <Input
              id="floor"
              type="number"
              min="1"
              value={floor}
              onChange={(e) => setFloor(parseInt(e.target.value) || 1)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="capacity">Max Capacity *</Label>
            <Input
              id="capacity"
              type="number"
              min="1"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value) || 1)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Price per Night (Optional)</Label>
            <Input
              id="price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={pricePerNight}
              onChange={(e) => setPricePerNight(e.target.value ? parseFloat(e.target.value) : "")}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description (Optional)</Label>
          <Textarea
            id="description"
            placeholder="Brief description of the room..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>

        <div className="space-y-4">
          <Label>Amenities (Optional)</Label>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {COMMON_AMENITIES.map((amenity) => (
              <button
                key={amenity}
                type="button"
                onClick={() => toggleAmenity(amenity)}
                className={`p-2 text-sm rounded-md border transition-colors text-left ${
                  selectedAmenities.includes(amenity)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border hover:bg-muted"
                }`}
              >
                {amenity}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Add custom amenity..."
              value={customAmenity}
              onChange={(e) => setCustomAmenity(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && addCustomAmenity()}
            />
            <Button
              type="button"
              variant="outline"
              onClick={addCustomAmenity}
              disabled={!customAmenity.trim()}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {selectedAmenities.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Selected Amenities:</Label>
              <div className="flex flex-wrap gap-2">
                {selectedAmenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary rounded-md text-sm"
                  >
                    {amenity}
                    <button
                      type="button"
                      onClick={() => removeAmenity(amenity)}
                      className="hover:bg-primary/20 rounded-full p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!number.trim() || !finalType}
          >
            {isEditing ? "Save Changes" : "Add Room"}
          </Button>
        </div>
      </Card>
    </div>
  );
}