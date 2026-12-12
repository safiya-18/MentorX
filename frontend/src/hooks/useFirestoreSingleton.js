import { useEffect, useRef, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { useAuth } from './useAuth';
import { subscribeToDocument, setUserDataDocument } from '../services/firestoreService';

export function useFirestoreSingleton(localKey, docName, initialValue) {
  const [localValue, setLocalValue] = useLocalStorage(localKey, initialValue);
  const { currentUser } = useAuth();
  const hasMigratedRef = useRef(false);
  const localValueRef = useRef(localValue);

  useEffect(() => {
    localValueRef.current = localValue;
  }, [localValue]);

  useEffect(() => {
    if (!currentUser) return;
    hasMigratedRef.current = false;

    const unsubscribe = subscribeToDocument(currentUser.uid, docName, async (data) => {
      if (data) {
        hasMigratedRef.current = true;
        const cleanData = { ...data };
        delete cleanData.id;

        if (Array.isArray(initialValue) && Array.isArray(cleanData.items)) {
          setLocalValue(cleanData.items);
        } else if ('value' in cleanData && (typeof initialValue !== 'object' || initialValue === null)) {
          setLocalValue(cleanData.value);
        } else {
          setLocalValue(cleanData);
        }
      } else if (!hasMigratedRef.current) {
        // Safeguard: seed existing localStorage data to Firestore if remote doc doesn't exist yet
        hasMigratedRef.current = true;
        const currentLocal = localValueRef.current;
        const hasLocalData = Array.isArray(currentLocal)
          ? currentLocal.length > 0
          : currentLocal !== null && currentLocal !== undefined && currentLocal !== '';

        if (hasLocalData) {
          const payload = Array.isArray(currentLocal)
            ? { items: currentLocal }
            : typeof currentLocal === 'object'
            ? currentLocal
            : { value: currentLocal };
          try {
            await setUserDataDocument(currentUser.uid, docName, payload);
          } catch (error) {
            console.error(`Error migrating ${docName} to Firestore:`, error);
          }
        }
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, docName, setLocalValue]);

  const setValue = useCallback(
    async (newValue) => {
      const valueToStore = newValue instanceof Function ? newValue(localValueRef.current) : newValue;
      setLocalValue(valueToStore);

      if (currentUser && valueToStore !== null && valueToStore !== undefined) {
        const payload = Array.isArray(valueToStore)
          ? { items: valueToStore }
          : typeof valueToStore === 'object'
          ? valueToStore
          : { value: valueToStore };
        try {
          await setUserDataDocument(currentUser.uid, docName, payload);
        } catch (error) {
          console.error(`Error syncing ${docName} to Firestore:`, error);
        }
      }
    },
    [currentUser, docName, setLocalValue]
  );

  return [localValue, setValue];
}
