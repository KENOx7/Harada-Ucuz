"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";

const Ctx = createContext<any>(null);
export const useApp = () => useContext(Ctx);

function roleOf(jwt: string | null) {
  try {
    return JSON.parse(atob(jwt!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setTokenState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [basket, setBasket] = useState<any>(null);
  const [toastText, setToastText] = useState("");
  const tokenRef = useRef<string | null>(null);
  const basketRef = useRef<any>(null);
  const writes = useRef<Promise<any>>(Promise.resolve());
  const timer = useRef<any>(null);

  const setBasketBoth = (value: any) => {
    basketRef.current = value;
    setBasket(value);
  };
  const toast = useCallback((text: string) => {
    setToastText(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastText(""), 2800);
  }, []);

  const setToken = useCallback((value: string | null) => {
    tokenRef.current = value;
    setTokenState(value);
    setBasketBoth(null);
    if (value) localStorage.setItem("userToken", value);
    else localStorage.removeItem("userToken");
  }, []);

  // Token tələb edən sorğular. Vaxtı bitibsə istifadəçi giriş səhifəsinə göndərilir.
  const authed = useCallback(
    async (path: string, { quiet, ...options }: any = {}) => {
      try {
        return await api(path, { ...options, token: tokenRef.current });
      } catch (err: any) {
        if (err.status === 401) {
          setToken(null);
          if (!quiet) router.push("/giris"); // səhifə açılanda köhnə token sakitcə silinir, istifadəçi başqa səhifədən qovulmur
        }
        throw err;
      }
    },
    [router, setToken],
  );

  const loadBasket = useCallback(async (quiet = false) => {
    if (!tokenRef.current) return null;
    const [first] = await authed("/me/baskets", { quiet });
    const { id } = first ?? (await authed("/me/baskets", { method: "POST", body: { name: "Səbətim" }, quiet }));
    const full = await authed(`/me/baskets/${id}`, { quiet });
    setBasketBoth(full);
    return full;
  }, [authed]);

  useEffect(() => {
    const saved = localStorage.getItem("userToken");
    tokenRef.current = saved;
    setTokenState(saved);
    setReady(true);
    if (saved) loadBasket(true).catch(() => {});
  }, [loadBasket]);

  const quantityOf = useCallback((productId: string) => basket?.items.find((i: any) => i.productId === productId)?.quantity ?? 0, [basket]);

  // Ekran dərhal dəyişir, server arxada yenilənir; alınmasa geri qaytarılır.
  const changeQuantity = useCallback(
    async (product: { id: string; name: string }, wanted: number) => {
      if (!tokenRef.current) {
        sessionStorage.setItem("pending", product.id);
        toast("Səbət üçün əvvəlcə daxil ol");
        router.push("/giris");
        return;
      }
      try {
        if (!basketRef.current) await loadBasket();
      } catch (err: any) {
        toast(err.message);
        return;
      }
      const next = Math.max(0, Math.min(100, wanted));
      const current = basketRef.current;
      const before = structuredClone(current.items);
      let items = current.items.filter((i: any) => i.productId !== product.id);
      const existing = current.items.find((i: any) => i.productId === product.id);
      if (next) items = existing ? current.items.map((i: any) => (i.productId === product.id ? { ...i, quantity: next } : i)) : [...items, { productId: product.id, quantity: next, product: { name: product.name } }];
      setBasketBoth({ ...current, items });

      const path = `/me/baskets/${current.id}/items/${product.id}`;
      const request = () => (next ? authed(path, { method: "PUT", body: { quantity: next } }) : authed(path, { method: "DELETE" }));
      writes.current = writes.current.then(request).catch((err: any) => {
        setBasketBoth({ ...basketRef.current, items: before });
        toast(err.message);
      });
      await writes.current;
    },
    [authed, loadBasket, router, toast],
  );

  const value = useMemo(
    () => ({ token, ready, basket, role: roleOf(token), setToken, authed, loadBasket, quantityOf, changeQuantity, toast }),
    [token, ready, basket, setToken, authed, loadBasket, quantityOf, changeQuantity, toast],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      <div id="toast" role="status" aria-live="polite" hidden={!toastText}>
        {toastText}
      </div>
    </Ctx.Provider>
  );
}
