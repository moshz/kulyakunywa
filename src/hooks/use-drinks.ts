import { useState, useEffect, useCallback } from 'react';
import { Drink } from '@/types/bar';
import { DrinksService } from '@/services/drinks';
import { useTenant } from '@/context/TenantContext';
import { toast } from 'sonner';

export function useDrinks(branchId?: string) {
  const { currentTenant } = useTenant();
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const tenantId = currentTenant?.id;

  // Load drinks from database
  const loadDrinks = useCallback(async () => {
    if (!tenantId) {
      setDrinks([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const fetchedDrinks = await DrinksService.getDrinks(tenantId, branchId);
      setDrinks(fetchedDrinks);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load drinks';
      setError(errorMessage);
      console.error('Error loading drinks:', err);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [tenantId, branchId]);

  // Load drinks when tenant changes
  useEffect(() => {
    loadDrinks();
  }, [loadDrinks]);

  // Add drink
  const addDrink = useCallback(async (drinkData: Omit<Drink, 'id'>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      const newDrink = await DrinksService.createDrink(tenantId, drinkData, branchId);
      setDrinks(prev => [...prev, newDrink]);
      toast.success(`${newDrink.name} added to menu`);
      return newDrink;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to add drink';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, branchId]);

  // Update drink
  const updateDrink = useCallback(async (drinkId: string, updates: Partial<Drink>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      const updatedDrink = await DrinksService.updateDrink(tenantId, drinkId, updates);
      setDrinks(prev => prev.map(drink => 
        drink.id === drinkId ? updatedDrink : drink
      ));
      return updatedDrink;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update drink';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId]);

  // Remove drink
  const removeDrink = useCallback(async (drinkId: string) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      await DrinksService.deleteDrink(tenantId, drinkId);
      setDrinks(prev => prev.filter(drink => drink.id !== drinkId));
      toast.success('Item removed from menu');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to remove drink';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId]);

  // Import drinks
  const importDrinks = useCallback(async (drinksData: Omit<Drink, 'id'>[]) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      const importedDrinks = await DrinksService.importDrinks(tenantId, drinksData, branchId);
      setDrinks(prev => [...prev, ...importedDrinks]);
      toast.success(`${importedDrinks.length} items imported successfully`);
      return importedDrinks;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to import drinks';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, branchId]);

  // Get drink by ID
  const getDrink = useCallback((drinkId: string) => {
    return drinks.find(drink => drink.id === drinkId);
  }, [drinks]);

  return {
    drinks,
    loading,
    error,
    addDrink,
    updateDrink,
    removeDrink,
    importDrinks,
    getDrink,
    refreshDrinks: loadDrinks,
  };
}