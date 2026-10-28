import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";

import { firebaseAuth } from "./firebase";

export function useAuthUser() {
  const [user, setUser] = useState<User | null>(
    () => firebaseAuth.currentUser,
  );

  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      firebaseAuth,
      (nextUser) => {
        setUser(nextUser);
        setIsAuthLoading(false);
      },
      (error) => {
        console.error("[Noor Firebase Auth]", error.code);
        setUser(null);
        setIsAuthLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  return { user, isAuthLoading };
}
