import { useEffect, useRef } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { useAuth } from './useAuth';
import {
  subscribeToCollection,
  addCollectionItem,
  updateCollectionItem,
  deleteCollectionItem,
} from '../services/firestoreService';

export function useFirestoreCollection(localKey, collectionName, initialValue) {
  const [localItems, setLocalItems] = useLocalStorage(localKey, initialValue);
  const { currentUser } = useAuth();
  const hasMigratedRef = useRef(false);
  const localItemsRef = useRef(localItems);

  useEffect(() => {
    localItemsRef.current = localItems;
  }, [localItems]);

  useEffect(() => {
    if (!currentUser) return;
    hasMigratedRef.current = false;

    const unsubscribe = subscribeToCollection(currentUser.uid, collectionName, async (data) => {
      // Safeguard: if Firestore is empty on first connect and local items exist, migrate them
      if (data.length === 0 && !hasMigratedRef.current && Array.isArray(localItemsRef.current) && localItemsRef.current.length > 0) {
        hasMigratedRef.current = true;
        try {
          for (const item of localItemsRef.current) {
            const rest = { ...item };
            delete rest.id;
            await addCollectionItem(currentUser.uid, collectionName, rest);
          }
        } catch (error) {
          console.error(`Error migrating ${collectionName} to Firestore:`, error);
        }
        return;
      }

      hasMigratedRef.current = true;
      if (data.length > 0) {
        const sortedData = [...data].sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return timeA - timeB;
        });
        setLocalItems(sortedData);
      }
    });

    return () => unsubscribe();
  }, [currentUser, collectionName, setLocalItems]);

  const addItem = async (itemData) => {
    const tempId = 'temp_' + Date.now();
    const tempItem = { id: tempId, ...itemData };
    setLocalItems((prev) => [...prev, tempItem]);

    if (currentUser) {
      try {
        await addCollectionItem(currentUser.uid, collectionName, itemData);
      } catch (error) {
        console.error(`Error adding to ${collectionName}:`, error);
        setLocalItems((prev) => prev.filter((item) => item.id !== tempId));
      }
    }
    return tempId;
  };

  const updateItem = async (itemId, updatedData) => {
    setLocalItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...updatedData } : item))
    );

    if (currentUser && !itemId.toString().startsWith('temp_')) {
      try {
        await updateCollectionItem(currentUser.uid, collectionName, itemId, updatedData);
      } catch (error) {
        console.error(`Error updating ${collectionName}:`, error);
      }
    }
  };

  const deleteItem = async (itemId) => {
    setLocalItems((prev) => prev.filter((item) => item.id !== itemId));

    if (currentUser && !itemId.toString().startsWith('temp_')) {
      try {
        await deleteCollectionItem(currentUser.uid, collectionName, itemId);
      } catch (error) {
        console.error(`Error deleting from ${collectionName}:`, error);
      }
    }
  };

  const replaceAll = (newItems) => {
    setLocalItems(newItems);
  };

  return {
    items: localItems,
    addItem,
    updateItem,
    deleteItem,
    replaceAll,
  };
}
