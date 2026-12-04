import { useState } from 'react';
import { ItemType } from '@/lib/types/shelf';

export interface ManualEntryData {
  title: string;
  creator: string;
  image_url: string;
  external_url: string;
  notes: string;
  rating: number | null;
}

const EMPTY_MANUAL_DATA: ManualEntryData = {
  title: '',
  creator: '',
  image_url: '',
  external_url: '',
  notes: '',
  rating: null,
};

export function useManualEntry() {
  const [manualMode, setManualMode] = useState(false);
  const [manualData, setManualData] = useState<ManualEntryData>(EMPTY_MANUAL_DATA);
  const [adding, setAdding] = useState(false);

  const handleManualAdd = async (shelfId: string, itemType: ItemType, onSuccess: (data?: unknown) => void) => {
    if (!manualData.title || !manualData.creator) {
      alert('Title and creator are required');
      return;
    }

    setAdding(true);
    try {
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shelf_id: shelfId,
          type: itemType,
          ...manualData,
        }),
      });

      if (res.ok) {
        // Clear the form so a finished add doesn't look like it is still
        // waiting for input, then hand back the created item.
        let data: unknown;
        try {
          data = await res.json();
        } catch {
          data = undefined;
        }
        setManualData(EMPTY_MANUAL_DATA);
        onSuccess(data);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to add item');
      }
    } catch (error) {
      console.error('Add error:', error);
      alert('Failed to add item');
    } finally {
      setAdding(false);
    }
  };

  return {
    manualMode,
    setManualMode,
    manualData,
    setManualData,
    adding,
    handleManualAdd,
  };
}
